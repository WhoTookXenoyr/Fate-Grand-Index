"""0.99.2: Angel's Bazaar's trades (server/bazaar.js) in a local copy of Cloudflare, with a stand-in for the game's official
site (BAZAAR_MOCK).

- The month's page is read: a date over several rows, full-width digits, pictures and arrows, a new material's name.
- Everyone together asks the official site once; a second visitor gets what's kept.
- When the official site is down, nothing breaks; and an account isn't needed.

    python3 tests/api/test_hosted_bazaar.py
"""
import datetime, http.server, os, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
jp = lambda plus=0: (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9, days=plus)).date()
IC = '<td><img src="/x.png"></td>'
def page():
    a, b = jp(), jp(1); fw = str.maketrans("0123456789", "０１２３４５６７８９")
    return f"""<html><body><h3>{a.month}月{a.day}日(木)～{b.month}月{b.day}日(水)</h3><table><tr><th>日時</th><th colspan="2">必要なアイテム</th><th></th><th colspan="2">入手できるアイテム</th></tr>
<tr><td rowspan="2">{a.month}月{a.day}日(土) 0:00～23:59</td>{IC}<td>キャスターモニュメント</td><td>→</td>{IC}<td>セイバーモニュメント</td></tr>
<tr>{IC}<td>戦馬の幼角</td><td>&rarr;</td>{IC}<td>新しい素材</td></tr>
<tr><td>{f"{b.month}月{b.day}日".translate(fw)}(日)</td>{IC}<td>狂の魔石</td><td></td>{IC}<td>剣の魔石</td></tr></table>
<table><tr><td>お知らせ</td><td>メンテナンス</td></tr></table></body></html>"""
class Site(http.server.BaseHTTPRequestHandler):
    hits, up = [], True
    def do_GET(self):
        Site.hits.append(self.path); t = jp(); ok = Site.up and self.path == f"/{t.year}/{t.month:02d}/angelic_bazaar/"
        body = page().encode() if ok else b"no"
        self.send_response(200 if ok else 503); self.send_header("content-type", "text/html; charset=utf-8"); self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = {"BAZAAR_MOCK": "http://127.0.0.1:%d" % srv.server_address[1]}
with hosted.server(bindings=MOCK) as (base, _):
    s, r, _ = Client(base).get("/api/bazaar")
    check(f"signed out, it answers ({s})", s == 200)
    check(f"the trades of both days ({r})", r["days"] == {str(jp()): [[7105, 7101], [6519, "新しい素材"]], str(jp(1)): [[6107, 6101]]})
    check("with the page they came from", r["src"].startswith("https://news.fate-go.jp/") and r["at"] > 0)
    n = len(Site.hits); s, r2, _ = Client(base).get("/api/bazaar")
    check(f"a second visitor doesn't ask the official site again ({n}, {len(Site.hits)})", r2 == r and len(Site.hits) == n <= 2)
Site.up = False; Site.hits.clear()
with hosted.server(bindings=MOCK) as (base, _):
    s, r, _ = Client(base).get("/api/bazaar"); check(f"with the official site down it answers without trades ({s}, {r})", s == 200 and r["days"] == {})
    n = len(Site.hits); Client(base).get("/api/bazaar"); check("and waits before trying again", len(Site.hits) == n > 0)
srv.shutdown()
print("FAILED:" if fails else "ALL PASS", fails or ""); sys.exit(1 if fails else 0)
