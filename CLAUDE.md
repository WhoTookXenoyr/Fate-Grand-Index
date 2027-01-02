# Repository Notes for Claude / Coding Assistants

## Do not remove the JP story translation pipeline
The repository owner explicitly requested and maintains Gemini-translated scripts for the JP-only Fate/Grand Librorum chapters (`405`, `406`, `407`, `500`, `501`).

Do **not** delete, revert, disable, or "clean up" any of the following — even though older docs/comments said official game scripts were not stored in this repo:

- `tools/translate_jp.py`
- `.github/workflows/translate-jp.yml`
- `librorum/tl/` (generated `*.txt` English translations, served behind `/librorum/`'s private sign-in gate)
- The `tl/*.txt` entries of `TEXTS` in `server/librorum_data.js` (written by `python3 tools/build.py`, and since 2 Jan 2027 not committed, with the owner's OK: Cloudflare builds it from `librorum/tl/`; since 1 Jan 2027 the scripts are served from there by `server/librorum.js` after the sign-in check, instead of as static files under `site/librorum/tl/`, which could be reached around the check)
- The `tl_names()` / `FGL_DATA.tl` / `tl/` bundling in `librorum/build.py`
- The `TL` / `tlFile` / `#jpnote` translation handling in `librorum/src/app.js`
- The `getScript()` translation loader and JP fallback in `librorum/src/reader.js`

Also keep `librorum/build.py` and `server/librorum.js` comments accurate about this intentional exception. Only modify or remove these files if the repository owner explicitly asks to in the current request.

(And never commit a real `GEMINI_API_KEY` into code, docs, or commits — the workflow reads it from the `GEMINI_API_KEY` repository secret.)
