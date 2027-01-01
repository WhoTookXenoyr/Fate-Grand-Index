#!/usr/bin/env python3
"""Fetch JP scripts for J-flagged chapters from Atlas Academy and translate them
to English with Gemini while preserving FGO / Librorum control codes.

Usage:
    export GEMINI_API_KEY="YOUR_API_KEY"
    python3 tools/translate_jp.py                    # all J-flagged chapters (405, 406, 407, 500, 501)
    python3 tools/translate_jp.py 405 406 407 500 501
    python3 tools/translate_jp.py --dry-run          # list scripts without calling Gemini
    python3 tools/translate_jp.py --limit 1 406      # test-translate one script
"""
import argparse, gzip, json, os, re, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB = ROOT / "librorum"
OUT_DIR = LIB / "tl"
DEFAULT_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")

# Free-tier pacing: ~15 RPM max -> 4.5s between calls leaves safe headroom
DEFAULT_INTERVAL = 4.5
MAX_RETRIES = 6

# Same split used in librorum/src/app.js for war 406 vs 407
SHARED = {
    406: (407, lambda q: q["id"] < 4000700),
    407: (407, lambda q: q["id"] >= 4000700),
}

SYSTEM_PROMPT = """You are translating a Fate/Grand Order visual novel script from Japanese into natural, literary English.
Strictly preserve ALL structural syntax and control tags:
- Lines starting with ＄, ＃, //, or [selectionUse ...] must be returned unchanged.
- Lines consisting only of bracketed engine commands (like [charaFadein ...], [bgm ...], [se ...], [wt ...], [scene ...], [fadeout ...], [fadein ...], [charaSet ...], [imageSet ...], [branch ...], [label ...], [messageOff], [end]) must be returned unchanged.
- Lines starting with ＠ are speaker headers (e.g. ＠A：マシュ or ＠マシュ=spot[A]). Keep ＠, slot letters (A：), and =spot[...] EXACTLY as-is; translate only the speaker name (use the glossary names when provided).
- Lines starting with ？ are choices (e.g. ？1：はい or ？1,100：はい). Keep ？, choice numbers, any comma-separated label/branch number, full-width colons (：), and ？！ EXACTLY as-is; translate only the choice text.
- Preserve every bracketed tag EXACTLY as written: [k], [r], [sr], [csr], [lr], [page], [q], [%1], [line ...], [image ...], [wait ...], [bgm ...], [f ...], [-], [XXXXXX], etc.
- For gender-branched tags [&male:female], translate both sides inside the brackets: [&he:she].
- For ruby tags [#kanji:reading], translate into natural English (or drop the ruby and keep the translated term if ruby isn't needed).
- Do NOT add explanations, markdown code fences, or commentary. Output ONLY the translated script lines.
- Avoid em-dash spam, robotic phrasing, and melodramatic slop. Match character voices (Mash is polite and earnest; Da Vinci is bright and analytical; Goredolf is blustery).
"""

_last_call = 0.0
_choice_start = re.compile(r"^？\d+")
_choice_end = re.compile(r"^？！")
_fence_re = re.compile(r"^\s*```[a-zA-Z0-9_-]*\s*\n(.*?)\n\s*```\s*$", re.S)


def _wait_turn(min_interval: float):
    global _last_call
    elapsed = time.monotonic() - _last_call
    if elapsed < min_interval:
        time.sleep(min_interval - elapsed)
    _last_call = time.monotonic()


def default_war_ids() -> list[int]:
    """Read J-flagged chapter IDs from librorum/notes/chapters.txt."""
    path = LIB / "notes" / "chapters.txt"
    ids = []
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith("J"):
                head = line.split("|", 1)[0][1:]
                if head.isdigit():
                    ids.append(int(head))
    return ids or [405, 406, 407, 500, 501]


def load_glossary() -> dict[str, str]:
    """Load JP -> EN speaker names from librorum/notes/names.txt (+ JP servants if available)."""
    glossary: dict[str, str] = {}
    sv_path = ROOT / "data" / "atlas" / "jp" / "servants.json.gz"
    if sv_path.exists():
        try:
            with gzip.open(sv_path, "rt", encoding="utf-8") as f:
                for s in json.load(f):
                    jp = s.get("originalName") or ""
                    en = s.get("name") or ""
                    if s.get("collectionNo") and jp and en and jp != en:
                        glossary[jp] = en
        except Exception as e:
            print(f"[warn] Could not read {sv_path}: {e}")
    names_path = LIB / "notes" / "names.txt"
    if names_path.exists():
        for line in names_path.read_text(encoding="utf-8").splitlines():
            if "|" in line:
                jp, en = line.split("|", 1)
                if jp.strip() and en.strip():
                    glossary[jp.strip()] = en.strip()
    return glossary


def glossary_for_chunk(chunk: str, glossary: dict[str, str]) -> str:
    hits = [f"{jp} = {en}" for jp, en in glossary.items() if jp in chunk]
    if not hits:
        return ""
    return "Glossary (use these exact English names when translating):\n" + "\n".join(hits[:80])


def fetch_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "FGL-Translator/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "FGL-Translator/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8-sig")


def clean_output(text: str) -> str:
    text = text.strip()
    m = _fence_re.match(text)
    if m:
        text = m.group(1).strip()
    return text


def validate_chunk(src: str, out: str) -> list[str]:
    issues = []
    if not out.strip():
        issues.append("empty output")
        return issues
    src_end = len(_choice_end.findall("\n".join(l.strip() for l in src.splitlines())))
    out_end = len(_choice_end.findall("\n".join(l.strip() for l in out.splitlines())))
    if src_end != out_end:
        issues.append(f"choice terminator count changed ({src_end} -> {out_end})")
    src_hdr = sum(1 for l in src.splitlines() if l.strip().startswith(("＄", "＃")))
    out_hdr = sum(1 for l in out.splitlines() if l.strip().startswith(("＄", "＃")))
    if src_hdr != out_hdr:
        issues.append(f"＄/＃ line count changed ({src_hdr} -> {out_hdr})")
    src_tail = src.rstrip()
    out_tail = out.rstrip()
    for tag in ("[k]", "[page]", "[q]"):
        if src_tail.endswith(tag) and not out_tail.endswith(tag):
            issues.append(f"chunk ended with {tag} in source but not in output")
            break
    return issues


class NoAnswer(Exception):
    """Gemini answered, but with no text (an empty reply, or one it held back, e.g. finishReason SAFETY). Retrying the
    same chunk rarely helps; a smaller piece of it often does, and otherwise the script is skipped for a later run."""


def gemini_translate(chunk: str, api_key: str, model: str, min_interval: float, glossary_note: str = "") -> str:
    # (the key goes in a header, not the address, so it can't end up in an error message or a log line)
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    system = SYSTEM_PROMPT if not glossary_note else SYSTEM_PROMPT + "\n" + glossary_note + "\n"
    payload = {
        "system_instruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": chunk}]}],
    }
    # gemini-3.5-flash-lite ignores temperature/topP/topK, so only set it for older models if needed.
    if not model.startswith("gemini-3.5-flash-lite"):
        payload["generationConfig"] = {"temperature": 0.2}
    body = json.dumps(payload).encode("utf-8")

    why = ""
    for attempt in range(1, MAX_RETRIES + 1):
        _wait_turn(min_interval)
        req = urllib.request.Request(
            url, data=body, headers={"Content-Type": "application/json", "x-goog-api-key": api_key}
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < MAX_RETRIES:
                retry_after = e.headers.get("Retry-After")
                delay = float(retry_after) if retry_after else min(60, 10 * (2 ** (attempt - 1)))
                print(f"    [retry {attempt}/{MAX_RETRIES}] HTTP {e.code}, waiting {delay:.1f}s...")
                time.sleep(delay)
                continue
            detail = e.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Gemini API error {e.code}: {detail}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < MAX_RETRIES:
                print(f"    [retry {attempt}/{MAX_RETRIES}] {e}, waiting 10s...")
                time.sleep(10)
                continue
            raise RuntimeError(f"Gemini API unreachable: {e}") from e
        cands = data.get("candidates") or []
        parts = ((cands[0].get("content") or {}).get("parts") or []) if cands else []
        text = clean_output("".join(p.get("text", "") for p in parts))
        if text:
            return text
        # no text: say why (finishReason, or the prompt's blockReason), and try once or twice more
        why = (cands[0].get("finishReason") if cands else None) or (data.get("promptFeedback") or {}).get("blockReason") or "empty"
        if attempt >= 3:
            break
        print(f"    [retry {attempt}/3] no text from Gemini ({why}), retrying...")
        time.sleep(5)
    raise NoAnswer(why)


def translate_chunk(ch: str, api_key: str, model: str, interval: float, glossary: dict[str, str], depth: int = 0) -> str:
    """One chunk; when Gemini gives no text for it, its two halves are tried instead (down to a few lines)."""
    try:
        return gemini_translate(ch, api_key, model, interval, glossary_for_chunk(ch, glossary))
    except NoAnswer as e:
        n = len(ch.splitlines())
        halves = chunk_script(ch, max_lines=max(1, n // 2)) if depth < 3 and n >= 16 else []
        if len(halves) < 2:
            raise
        print(f"    [split] no text for {n} lines ({e}); trying {len(halves)} smaller pieces")
        return "\n".join(translate_chunk(h, api_key, model, interval, glossary, depth + 1) for h in halves)


def chunk_script(text: str, max_lines: int = 140) -> list[str]:
    """Split on [k]/[page]/[q]/blank lines without cutting a dialogue box or choice block in half."""
    lines = text.splitlines()
    chunks, buf = [], []
    in_choice = False
    for line in lines:
        s = line.strip()
        if _choice_start.match(s):
            in_choice = True
        elif _choice_end.match(s):
            in_choice = False
        buf.append(line)
        if not in_choice and len(buf) >= max_lines and (not s or "[k]" in s or "[page]" in s or "[q]" in s):
            chunks.append("\n".join(buf))
            buf = []
    if buf:
        chunks.append("\n".join(buf))
    return chunks


def collect_script_urls(war_id: int) -> list[str]:
    """Collect unique script URLs matching librorum/src/app.js war() filtering and ordering."""
    from_id, pred = SHARED.get(war_id, (war_id, lambda q: True))
    w = fetch_json(f"https://api.atlasacademy.io/nice/JP/war/{from_id}?lang=en")
    told = [
        q
        for spot in w.get("spots") or []
        for q in spot.get("quests") or []
        if pred(q)
        and any(ps.get("scripts") for ps in q.get("phaseScripts") or [])
        and "branch" not in (q.get("flags") or [])
    ]
    main_qs = [q for q in told if q.get("type") == "main"]
    qs = main_qs if main_qs else told
    if any((q.get("priority") or 0) < 0 for q in qs):
        qs.sort(key=lambda q: q["id"])
    else:
        qs.sort(key=lambda q: (-(q.get("priority") or 0), q["id"]))

    seen_quests, seen_urls, urls = set(), set(), []
    for q in qs:
        phase_urls = [
            s["script"]
            for ps in sorted(q.get("phaseScripts") or [], key=lambda x: x["phase"])
            for s in ps.get("scripts") or []
            if (s.get("script") or "").startswith("https://static.atlasacademy.io/")
        ]
        key = ",".join(phase_urls)
        if not phase_urls or key in seen_quests:
            continue
        seen_quests.add(key)
        for u in phase_urls:
            if u not in seen_urls:
                seen_urls.add(u)
                urls.append(u)
    return urls


def write_atomic(path: Path, text: str):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def main():
    parser = argparse.ArgumentParser(description="Translate JP-only FGO story scripts using Gemini API.")
    parser.add_argument("war_ids", nargs="*", type=int, help="War IDs (default: J-flagged chapters from chapters.txt)")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"Gemini model ID (default: {DEFAULT_MODEL})")
    parser.add_argument("--interval", type=float, default=DEFAULT_INTERVAL, help=f"Min seconds between API calls (default: {DEFAULT_INTERVAL})")
    parser.add_argument("--limit", type=int, default=0, help="Max number of new scripts to translate (0 = all)")
    parser.add_argument("--overwrite", action="store_true", help="Re-translate files that already exist in librorum/tl/")
    parser.add_argument("--dry-run", action="store_true", help="List scripts without calling Gemini API")
    parser.add_argument("--max-minutes", type=float, default=0, help="Stop cleanly before starting a new script after N minutes (0 = no limit)")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY")
    if not args.dry_run and not api_key:
        raise SystemExit("Set GEMINI_API_KEY in your environment first (or pass --dry-run).")

    war_ids = args.war_ids or default_war_ids()
    glossary = load_glossary()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    deadline = time.monotonic() + args.max_minutes * 60 if args.max_minutes > 0 else None
    translated = 0
    warned = 0
    skipped = []
    stopped_early = False

    for wid in war_ids:
        if stopped_early:
            break
        urls = collect_script_urls(wid)
        cached = sum(1 for u in urls if (OUT_DIR / u.rsplit("/", 1)[-1]).exists())
        print(f"War {wid}: {len(urls)} scripts ({cached} already in {OUT_DIR.relative_to(ROOT)})")
        for u in urls:
            sid = u.rsplit("/", 1)[-1]
            out_path = OUT_DIR / sid
            if out_path.exists() and not args.overwrite:
                print(f"  [skip] {sid}")
                continue
            if args.dry_run:
                print(f"  [todo] {sid}  {u}")
                continue
            if args.limit and translated >= args.limit:
                print(f"Reached --limit {args.limit}; stopping.")
                stopped_early = True
                break
            if deadline and time.monotonic() >= deadline:
                print(f"Reached --max-minutes {args.max_minutes}; stopping cleanly so progress can be saved.")
                stopped_early = True
                break
            raw = fetch_text(u)
            chunks = chunk_script(raw)
            parts = []
            try:
                for idx, ch in enumerate(chunks, 1):
                    print(f"  [run] {sid} ({idx}/{len(chunks)})")
                    out_ch = translate_chunk(ch, api_key, args.model, args.interval, glossary)
                    issues = validate_chunk(ch, out_ch)
                    if issues:
                        warned += 1
                        print(f"    [warn] {sid} ({idx}/{len(chunks)}): {', '.join(issues)}")
                    parts.append(out_ch)
            except NoAnswer as e:
                # (1 Jan 2027: one script Gemini won't answer no longer ends the run and loses the others. It's left
                # out, with no file, so the next run tries it again.)
                skipped.append(sid)
                print(f"  [fail] {sid}: no text from Gemini ({e}); skipped, the next run tries it again")
                continue
            # each script is written as soon as it's done, so whatever stops the run later keeps it
            write_atomic(out_path, "\n".join(parts) + "\n")
            translated += 1
            print(f"  [done] {sid}")

    if not args.dry_run:
        print(f"Translated {translated} script(s)" + (f" ({warned} chunk warning(s))." if warned else "."))
        if skipped:
            print(f"::warning::Gemini gave no text for {len(skipped)} script(s), which were skipped and will be tried on the next run: {', '.join(skipped)}")
        # (nothing done at all and something failed: the run is red, so it's noticed)
        if skipped and not translated:
            raise SystemExit(1)

if __name__ == "__main__":
    main()

