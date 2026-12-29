// Service worker: le pagine già visitate restano leggibili senza rete. Dalla pagina Bibbia si possono salvare
// libri interi o tutta la Bibbia (scripts/offline.ts) nella stessa cache.
const CACHE = "biblo-v3";
// dati che cambiano a ogni pubblicazione: prima la rete, la copia locale solo senza connessione
const DATA = /^\/(cerca|biblioteca|lessico-dati)\/|^\/lessico\.json$/;
// testi concessi senza copia sul dispositivo: il server li manda con Cache-Control no-store e qui non si salvano
const storable = (res) => res.ok && !/no-store/i.test(res.headers.get("Cache-Control") || "");

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/it/", "/es/", "/en/"])));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// senza rete: la copia salvata; per le pagine anche senza parametri (?q=…), e le schede del lessico
// (/it/lessico/<id>/, /es/lexico/<id>/) dalla pagina unica che le mostra
async function offline(req) {
  const hit = await caches.match(req);
  if (hit || req.mode !== "navigate") return hit || Response.error();
  const path = new URL(req.url).pathname;
  const lex = /^\/(it)\/lessico\/[^/]+\/?$|^\/(es|en)\/lexi(?:co|con)\/[^/]+\/?$/.exec(path);
  return (lex && (await caches.match(`/${lex[1] || lex[2]}/scheda-lessico/`)))
    || (await caches.match(req, { ignoreSearch: true }))
    || (await caches.match("/" + (path.split("/")[1] || "it") + "/"))
    || Response.error();
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate" || DATA.test(new URL(req.url).pathname)) {
    // pagine e dati: prima la rete (testi aggiornati), poi la copia locale
    e.respondWith(
      fetch(req)
        .then((res) => { if (storable(res)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
        .catch(() => offline(req))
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
