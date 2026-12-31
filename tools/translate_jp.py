#!/usr/bin/env python3
"""Fetch JP scripts for J-flagged chapters from Atlas Academy and translate them
to English with Gemini 3.5 Flash-Lite while preserving FGO / Librorum control codes.

Usage:
    export GEMINI_API_KEY="AIzaSyBf6ImDOzqEqOVHBAhi5yQjZO7ZQhuokDI"
    python3 tools/translate_jp.py 406 407 500 501
"""
import json, os, sys, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "librorum" / "tl"
API_KEY = os.environ.get("GEMINI_API_KEY")
MODEL = "gemini-3.5-flash-lite"

# Free-tier pacing: ~15 RPM max -> 4.5s between calls leaves safe headroom
MIN_INTERVAL = 4.5
MAX_RETRIES = 6

# Same split used in librorum/src/app.js for war 406 vs 407
SHARED = {
    406: (407, lambda q: q["id"] < 4000700),
    407: (407, lambda q: q["id"] >= 4000700),
}

SYSTEM_PROMPT = """You are translating a Fate/Grand Order visual novel script from Japanese into natural, literary English.
Strictly preserve ALL structural syntax and control tags:
- Lines starting with ＄, ＃, or // must be returned unchanged.
- Lines starting with ＠ are speaker headers (e.g. ＠A：マシュ or ＠マシュ=spot[A]). Keep ＠, slot letters (A：), and =spot[...] EXACTLY as-is; translate only the speaker name.
- Lines starting with ？ are choices (e.g. ？1：はい). Keep ？1：, ？2：, branch numbers, and ？！ EXACTLY as-is; translate only the choice text.
- Preserve every bracketed tag EXACTLY as written: [k], [r], [sr], [page], [q], [%1], [line ...], [image ...], [wait ...], [bgm ...], etc.
- For gender-branched tags [&male:female], translate both sides inside the brackets: [&he:she].
- For ruby tags [#kanji:reading], translate into natural English (or drop the ruby and keep the translated term if ruby isn't needed).
- Do NOT add explanations, markdown code fences, or commentary. Output ONLY the translated script lines.
- Avoid em-dash spam, robotic phrasing, and melodramatic slop. Match character voices (Mash is polite and earnest; Da Vinci is bright and analytical; Gordolf is blustery).
"""

_last_call = 0.0

def _wait_turn():
    global _last_call
    elapsed = time.monotonic() - _last_call
    if elapsed < MIN_INTERVAL:
        time.sleep(MIN_INTERVAL - elapsed)
    _last_call = time.monotonic()

def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "FGL-Translator/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def fetch_text(url):
    req = urllib.request.Request(url, headers={"User-Agent": "FGL-Translator/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8-sig")

def gemini_translate(chunk: str) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key={API_KEY}"
    payload = {
        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": chunk}]}],
        "generationConfig": {"temperature": 0.2},
    }
    body = json.dumps(payload).encode("utf-8")

    for attempt in range(1, MAX_RETRIES + 1):
        _wait_turn()
        req = urllib.request.Request(
            url, data=body, headers={"Content-Type": "application/json"}
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = json.load(r)
            return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < MAX_RETRIES:
                retry_after = e.headers.get("Retry-After")
                delay = float(retry_after) if retry_after else min(60, 10 * (2 ** (attempt - 1)))
                print(f"    [retry {attempt}/{MAX_RETRIES}] HTTP {e.code}, waiting {delay:.1f}s...")
                time.sleep(delay)
                continue
            detail = e.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Gemini API error {e.code}: {detail}") from e

def chunk_script(text: str, max_lines: int = 140) -> list[str]:
    """Split on [k]/[page]/blank lines so we never cut a dialogue box in half."""
    lines = text.splitlines()
    chunks, buf = [], []
    for line in lines:
        buf.append(line)
        if len(buf) >= max_lines and (not line.strip() or "[k]" in line or "[page]" in line):
            chunks.append("\n".join(buf))
            buf = []
    if buf:
        chunks.append("\n".join(buf))
    return chunks

def collect_script_urls(war_id: int) -> list[str]:
    from_id, pred = SHARED.get(war_id, (war_id, lambda q: True))
    w = fetch_json(f"https://api.atlasacademy.io/nice/JP/war/{from_id}?lang=en")
    seen, urls = set(), []
    for spot in w["spots"]:
        for q in spot["quests"]:
            if not pred(q) or "branch" in (q.get("flags") or []):
                continue
            for ps in sorted(q.get("phaseScripts", []), key=lambda x: x["phase"]):
                for s in ps.get("scripts", []):
                    u = s["script"]
                    if u.startswith("https://static.atlasacademy.io/") and u not in seen:
                        seen.add(u)
                        urls.append(u)
    return urls

def main():
    if not API_KEY:
        raise SystemExit("Set GEMINI_API_KEY in your environment first.")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    war_ids = [int(x) for x in sys.argv[1:]] or [406, 407, 500, 501]

    for wid in war_ids:
        urls = collect_script_urls(wid)
        print(f"War {wid}: {len(urls)} scripts")
        for u in urls:
            sid = u.rsplit("/", 1)[-1]
            out_path = OUT_DIR / sid
            if out_path.exists():
                print(f"  [skip] {sid}")
                continue
            raw = fetch_text(u)
            chunks = chunk_script(raw)
            parts = []
            for idx, ch in enumerate(chunks, 1):
                print(f"  [run] {sid} ({idx}/{len(chunks)})")
                parts.append(gemini_translate(ch))
            out_path.write_text("\n".join(parts) + "\n", encoding="utf-8")
            print(f"  [done] {sid}")

if __name__ == "__main__":
    main()
