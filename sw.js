/* Service Worker der Trainings-App: App-Dateien (inkl. Übungsbilder) offline verfügbar machen. Aufrufe an den Daten-Hub (hub.ruecker-cloud.de) laufen nie über den Cache.
   Seite: zuerst Netz (damit Updates ankommen), sonst Cache. Übrige App-Dateien: Cache, sonst Netz. */
const CACHE = "training-hub-29beb8738f";
const FILES = ["./", "index.html", "apple-touch-icon.png", "icon-512.png",
  "img/a1_1.jpg","img/a1_2.jpg","img/a2_1.jpg","img/a2_2.jpg","img/b1_1.jpg","img/b1_2.jpg","img/b2_1.jpg","img/b2_2.jpg","img/c1_1.jpg","img/c1_2.jpg","img/c2_1.jpg","img/c2_2.jpg",
  "img/d1_1.jpg","img/d1_2.jpg","img/d2_1.jpg","img/d2_2.jpg","img/fw_1.jpg","img/fw_2.jpg","img/hd_1.jpg","img/hd_2.jpg","img/hu_1.jpg","img/hu_2.jpg","img/ru_1.jpg","img/ru_2.jpg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("training-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
        const r = await fetch(req, { signal: ctl.signal }); clearTimeout(t);
        if (r.ok) { const c = await caches.open(CACHE); c.put("index.html", r.clone()); }
        return r;
      } catch (err) { return (await caches.match("index.html", { ignoreSearch: true })) || (await caches.match("./")) || Response.error(); }
    })());
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
