/* Kiné Béchar service worker: keeps the app itself available offline and brings new versions.
   Lessons (PDF) and content (catalog/fiches) are saved by the app in their own caches. */
const V = "__APP_VERSION__";
const SHELL = "kine-shell-" + V;
const FILES = ["./", "index.html", "styles.css", "app.js", "config.js", "i18n.js", "manifest.webmanifest",
  "lib/pdf.min.js", "lib/pdf.worker.min.js",
  "fonts/readex-pro-arabic-400-normal.woff2", "fonts/readex-pro-arabic-700-normal.woff2",
  "fonts/readex-pro-latin-400-normal.woff2", "fonts/readex-pro-latin-700-normal.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "content/catalog.json", "content/fiches.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kine-shell-") && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const path = url.pathname;
  if (/\/(cours|livres|content|app)\//.test(path)) return; // handled by the app
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("index.html")));
    return;
  }
  if (/\/lib\/(cmaps|standard_fonts)\//.test(path)) {
    e.respondWith(caches.open("kine-libdata").then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r;
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
