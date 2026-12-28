// Service worker: le pagine già visitate restano leggibili senza rete. Dalla pagina Bibbia si possono salvare
// libri interi o tutta la Bibbia (scripts/offline.ts) nella stessa cache.
const CACHE = "biblo-v3";
// dati che cambiano a ogni pubblicazione: prima la rete, la copia locale solo senza connessione
const DATA = /^\/(cerca|biblioteca|lessico-dati)\/|^\/lessico\.json$/;
// testi concessi senza copia sul dispositivo: il server li manda con Cache-Control no-store e qui non si salvano
const storable = (res) => res.ok && !/no-store/i.test(res.headers.get("Cache-Control") || "");

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/it/", "/es/"])));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate" || DATA.test(new URL(req.url).pathname)) {
    // pagine e dati: prima la rete (testi aggiornati), poi la copia locale
    e.respondWith(
      fetch(req)
        .then((res) => { if (storable(res)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
        .catch(() => caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("/it/") : Response.error())))
    );
  } else {
    // risorse statiche (font, css, js): prima la copia locale
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (storable(res)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
