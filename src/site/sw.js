/* Fate/Grand Index: the service worker that makes the site an installable app that works offline.
   The page, the files it's made of (app/, tools/split.py) and its icons are kept in a cache named after this build. The
   names in app/ change with what's in them, so a new version takes what stayed the same from the old one's cache. Opening the app shows the kept copy
   at once, online or not; meanwhile the browser checks for a newer sw.js, and when one is there the page offers to
   reload into the new version (40-app.js). /api/ never comes from the cache: the roster syncs itself.
   0.62.0: JP's data (data/jp-<hash>.json, only fetched by a browser that opens the JP Chaldea) is kept with it, and a
   new version that finds it in the old one's cache fetches its own JP data before it takes over, so the JP Chaldea
   still opens offline after an update. 0.64.0: a Grand Servant's card and icon (data/grand/…), once shown, are kept too, and so
   are the quests (data/quests/…, data/svtquests/…) and the turn finder's numbers (data/teams/…) once the page asked for them. */
const V = "fgi-@@version@@", JP = "@@jpdata@@";
const FILES = @@files@@.map((f) => "/" + f);
const SHELL = ["./", "manifest.webmanifest", "icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];
const usedJP = async () => {
  for (const k of await caches.keys()) {
    if (!k.startsWith("fgi-") || k === V) continue;
    const c = await caches.open(k);
    if ((await c.keys()).some((r) => /\/data\/jp-[0-9a-f]+\.json$/.test(new URL(r.url).pathname))) return true;
  }
  return false;
};
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(SHELL.map((u) => new Request(u, {cache: "reload"})));
    await Promise.all(FILES.map(async (u) => {
      const had = await caches.match(u); if (had) { await c.put(u, had); return; }
      // (a picture that fails now is kept when the page shows it; without a script or the styles there's no version to keep)
      try { await c.add(u); } catch (err) { if (/\.(js|css)$/.test(u)) throw err; }
    }));
    if (JP && await usedJP()) { try { await c.add(new Request(JP, {cache: "reload"})); } catch (err) { /* fetched when the page asks */ } }
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("fgi-") && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== self.location.origin || u.pathname.startsWith("/api/")) return;
  // Fate/Grand Librorum is its own site behind a sign-in: never this page, never from this cache
  if (u.pathname === "/librorum" || u.pathname.startsWith("/librorum/")) return;
  // the terms of use (0.89.1) are a page of their own, always the newest
  if (/^\/terms(\.html|\/)?$/.test(u.pathname)) return;
  // the page for any address in the app; a real file (robots.txt, a picture) is fetched as it is
  const page = u.pathname === "/" || u.pathname.endsWith("/index.html") || (r.mode === "navigate" && !/\.[a-z0-9]{2,5}$/i.test(u.pathname));
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = page ? await c.match("./", {ignoreSearch: true}) : await c.match(r, {ignoreSearch: true});
    if (hit) return hit;
    try {
      const res = await fetch(r);
      if (res.ok && !page && (SHELL.some((s) => u.pathname.endsWith(s.replace(/^\.\//, "/"))) || /\/data\/(jp-[0-9a-f]+\.json|(?:quests|svtquests|teams)\/(?:na|jp)-[0-9a-f]+\.json|grand\/[\w-]+\.webp)$/.test(u.pathname) || FILES.includes(u.pathname))) c.put(r, res.clone());
      return res;
    } catch (err) {
      return page ? (await c.match("./", {ignoreSearch: true})) || Response.error() : Response.error();
    }
  })());
});
