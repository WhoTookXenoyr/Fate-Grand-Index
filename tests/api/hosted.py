"""Runs the hosted site for a test: a local copy of Cloudflare (wrangler pages dev, with its own empty D1 database and R2
bucket in a temporary folder) and the Discord/Google stand-in. Used by test_api.py and test_hosted_ui.py.

    with hosted.server(seeded=True) as (base, mock_port): ...
    with hosted.server(bindings={"OWNER": code}, state=folder) as ...   (0.54.1: Cloudflare variables, and a database
                                                                       kept in `folder` from one start to the next)
"""
import contextlib, os, random, shutil, socket, subprocess, sys, tempfile, time, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(ROOT, "tools", "dev"))
import oauth_mock, serve

def free_port():
    # not one the system hands out by itself (32768 and up): between this check and wrangler's start, a connection of
    # somebody else's could get it ("bind(): Address already in use" on GitHub, 2 Jan 2027)
    for _ in range(200):
        p = random.randrange(20000, 32000)
        with socket.socket() as s:
            try: s.bind(("127.0.0.1", p)); return p
            except OSError: pass
    raise SystemExit("no free port between 20000 and 32000")

@contextlib.contextmanager
def server(seeded=True, d1_pics=False, bindings=None, state=None):
    # the site's port is picked while the stand-in already holds its own. Picked right after each other they were the same one
    # about once in 18,000 starts, and then the stand-in answered the test instead of the site ("FAIL an account (400)")
    mport = free_port(); mock = oauth_mock.start(mport); port = free_port()
    keep = state is not None
    state = state or tempfile.mkdtemp(prefix="fgi-hosted-")
    env = dict(os.environ, WRANGLER_SEND_METRICS="false", NO_PROXY="127.0.0.1,localhost", no_proxy="127.0.0.1,localhost")
    # (0.72.0: the Packs' bots stay out unless a test asks for them: they'd change what other tests count)
    bindings = dict({"GACHA_BOTS": "off"}, **(bindings or {}))
    cmd = serve.command(port=port, seeded=seeded, d1_pics=d1_pics, mock_oauth="http://127.0.0.1:%d" % mport, state=state, bindings=bindings)
    log = open(os.path.join(state, "wrangler.log"), "w")
    proc = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    ok = False
    try:
        for _ in range(120):
            if proc.poll() is not None: break
            try: urllib.request.urlopen(base + "/api/me", timeout=2); ok = True; break
            except urllib.error.HTTPError: ok = True; break
            except Exception: time.sleep(0.5)
        if not ok: raise SystemExit("the local Cloudflare didn't start:\n" + open(os.path.join(state, "wrangler.log")).read()[-3000:])
        yield base, mport
    finally:
        proc.terminate()
        try: proc.wait(10)
        except Exception: proc.kill()
        mock.shutdown()
        server.log = open(os.path.join(state, "wrangler.log")).read()
        if not keep: shutil.rmtree(state, ignore_errors=True)
server.log = ""
