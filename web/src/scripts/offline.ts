// Lettura senza connessione: scarica nel browser le pagine dei libri scelti (e i file che servono a mostrarle),
// mostra lo stato di ogni libro e permette di cancellare la copia. Usa la stessa cache del service worker,
// che serve queste pagine quando la rete non c'è. I testi concessi senza copia sul dispositivo (no-store) non si salvano.
interface Cfg {
  lang: string;
  books: [string, string, number, number[], number[]][]; // slug, osis, capitoli, indici della biblioteca, indici di «passi»
  passi: string[]; // traduzioni principali con il testo per le anteprime dei riferimenti
  pack: { mb: number; urls: string[] }; // ricerca e lessico
  eds: string[]; // edizioni della biblioteca che si possono salvare
  chap: string; // modello dell'indirizzo del capitolo: {b} libro, {c} capitolo
  book: string; // modello dell'indirizzo del libro
  kb: number; // dimensione media di una pagina, in KB
  t: Record<string, string>;
}

const CACHE = "biblo-v3";
const root = document.getElementById("offline");
const cfgEl = document.getElementById("offcfg");

if (root && cfgEl && "caches" in window) {
  const C: Cfg = JSON.parse(cfgEl.textContent || "{}");
  const T = C.t;
  const $ = <E extends HTMLElement>(sel: string) => root.querySelector(sel) as E;
  const bar = $<HTMLProgressElement>("progress");
  const status = $<HTMLElement>(".off-status");
  const btnAll = $<HTMLButtonElement>("[data-off=all]");
  const btnPack = $<HTMLButtonElement>("[data-off=pack]");
  const btnDel = $<HTMLButtonElement>("[data-off=del]");
  const btnStop = $<HTMLButtonElement>("[data-off=stop]");
  const withLib = $<HTMLInputElement>("[data-off=lib]");
  const usage = $<HTMLElement>(".off-usage");
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("button[data-offbook]")];
  const byOsis = new Map(C.books.map((b) => [b[1], b]));
  let busy = false, stop = false;
  const seen = new Set<string>(); // file già esaminati in questa sessione (script, stili, caratteri)

  const fmt = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toLocaleString(C.lang, { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(mb))} MB`);
  const pages = (b: Cfg["books"][number]) => [C.book.replace("{b}", b[0]), ...Array.from({ length: b[2] }, (_, i) => C.chap.replace("{b}", b[0]).replace("{c}", String(i + 1)))];
  const storable = (r: Response) => r.ok && !/no-store/i.test(r.headers.get("Cache-Control") || "");

  /** edizioni della biblioteca attivate nel lettore (stessa chiave del lettore), solo quelle che si possono salvare */
  function activeLib(): string[] {
    try {
      const saved = JSON.parse(localStorage.getItem("editions:" + document.documentElement.dataset.ui) || "[]");
      return Array.isArray(saved) ? saved.filter((id: string) => C.eds.includes(id)) : [];
    } catch { return []; }
  }
  const passiUrls = (b: Cfg["books"][number]) => b[4].map((i) => `/passi/${C.passi[i]}/${b[1].toLowerCase()}.json`);
  const libUrls = (b: Cfg["books"][number], eds: string[]) =>
    b[3].map((i) => C.eds[i]).filter((e) => eds.includes(e)).map((e) => `/biblioteca/${e}/${b[1].toLowerCase()}.json`);

  /** script, stili e caratteri usati da una pagina, compresi quelli importati da altri script */
  async function cacheAssets(cache: Cache, html: string) {
    const queue: string[] = [];
    const add = (u: string) => { if (!seen.has(u)) { seen.add(u); queue.push(u); } };
    for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]+?\.(?:js|css|woff2?|svg|png|webmanifest))"/g)) add(m[1]);
    while (queue.length) {
      const u = queue.shift()!;
      let r = await cache.match(u);
      const fresh = !r;
      if (!r) { r = await fetch(u); if (!storable(r)) continue; }
      if (/\.(js|css)$/.test(u)) {
        const txt = await r.clone().text();
        const base = location.origin + u.slice(0, u.lastIndexOf("/") + 1);
        for (const m of txt.matchAll(/["'`(](\.{1,2}\/[^"'`()\s]+?\.(?:js|css|woff2?))["'`)]/g)) add(new URL(m[1], base).pathname);
        for (const m of txt.matchAll(/["'`(](\/_astro\/[^"'`()\s]+?\.(?:js|css|woff2?))["'`)]/g)) add(m[1]);
      }
      if (fresh) await cache.put(u, r);
    }
  }

  async function bookState(cache: Cache, b: Cfg["books"][number]) {
    const urls = pages(b);
    let n = 0;
    for (const u of urls) if (await cache.match(u)) n++;
    return n === urls.length ? "all" : n > 1 ? "part" : "none";
  }

  async function refresh() {
    const cache = await caches.open(CACHE);
    let all = 0, total = 0, missingMB = 0;
    for (const btn of buttons) {
      const b = byOsis.get(btn.dataset.offbook!)!;
      const st = await bookState(cache, b);
      btn.dataset.state = st;
      const label = st === "all" ? T.bookSaved : st === "part" ? T.bookPart : T.bookSave;
      btn.title = `${label}: ${btn.dataset.name} (${fmt(((b[2] + 1) * C.kb) / 1000)})`;
      btn.setAttribute("aria-label", btn.title);
      btn.textContent = st === "all" ? "✓" : "⤓";
      total++;
      if (st === "all") all++; else missingMB += ((b[2] + 1) * C.kb) / 1000;
    }
    btnAll.textContent = all === total ? T.allDone : T.all.replace("{size}", fmt(missingMB));
    btnAll.disabled = busy || all === total;
    let packHave = 0;
    for (const u of C.pack.urls) if (await cache.match(u)) packHave++;
    const packAll = packHave === C.pack.urls.length;
    btnPack.textContent = packAll ? T.packDone : T.pack.replace("{size}", fmt(C.pack.mb * (1 - packHave / C.pack.urls.length)));
    btnPack.disabled = busy || packAll;
    btnDel.hidden = all === 0 && packHave === 0 && !buttons.some((x) => x.dataset.state === "part");
    const n = activeLib().length;
    withLib.disabled = n === 0;
    withLib.parentElement!.querySelector(".off-libn")!.textContent = String(n);
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      usage.textContent = T.usage.replace("{used}", fmt((e.usage || 0) / 1e6)).replace("{free}", fmt(((e.quota || 0) - (e.usage || 0)) / 1e6));
    }
  }

  async function save(list: Cfg["books"], extra: string[] = []) {
    if (busy) return;
    busy = true; stop = false;
    try { await navigator.storage?.persist?.(); } catch {}
    const cache = await caches.open(CACHE);
    const eds = withLib.checked ? activeLib() : [];
    const urls = [...list.flatMap((b) => [...pages(b), ...passiUrls(b), ...libUrls(b, eds)]), ...extra];
    bar.hidden = false; bar.max = urls.length; bar.value = 0;
    btnStop.hidden = false; btnAll.disabled = true; btnPack.disabled = true; buttons.forEach((x) => (x.disabled = true));
    let errors = 0, assetsDone = false;
    for (const u of urls) {
      if (stop) break;
      status.textContent = T.saving.replace("{n}", String(bar.value)).replace("{tot}", String(urls.length));
      try {
        let r = await cache.match(u);
        if (!r) {
          const net = await fetch(u);
          if (storable(net)) { r = net.clone(); await cache.put(u, net); }
          else if (!net.ok) errors++;
        }
        // la prima pagina di ogni tipo porta con sé script e stili: si salvano anche quelli
        // la prima pagina di capitolo e le pagine di ricerca e lessico portano con sé script e stili: si salvano anche quelli
        const isChapter = /\/\d+\/$/.test(u);
        if (r && ((isChapter && !assetsDone) || (extra.includes(u) && u.endsWith("/")))) {
          await cacheAssets(cache, await r.text());
          if (isChapter) assetsDone = true;
        }
      } catch { errors++; }
      bar.value++;
    }
    if (!assetsDone && list.length && !stop) {   // tutto era già salvato: si controllano comunque i file della pagina
      const r = await cache.match(pages(list[0])[1]);
      if (r) await cacheAssets(cache, await r.text());
    }
    status.textContent = stop ? T.stopped : errors ? T.doneErr.replace("{n}", String(errors)) : T.done;
    bar.hidden = true; btnStop.hidden = true; buttons.forEach((x) => (x.disabled = false));
    busy = false;
    await refresh();
  }

  async function remove(list: Cfg["books"]) {
    const cache = await caches.open(CACHE);
    for (const b of list) for (const u of [...pages(b), ...passiUrls(b), ...libUrls(b, C.eds)]) await cache.delete(u);
  }

  btnAll.addEventListener("click", () => save(C.books));
  btnPack.addEventListener("click", () => save([], C.pack.urls));
  btnStop.addEventListener("click", () => { stop = true; });
  btnDel.addEventListener("click", async () => {
    if (busy || !confirmDelete()) return;
    await remove(C.books);
    const cache = await caches.open(CACHE);
    for (const u of C.pack.urls) await cache.delete(u);
    status.textContent = T.deleted;
    await refresh();
  });
  for (const btn of buttons) {
    btn.addEventListener("click", async () => {
      const b = byOsis.get(btn.dataset.offbook!)!;
      if (btn.dataset.state === "all") { await remove([b]); status.textContent = T.bookDeleted.replace("{book}", btn.dataset.name || b[1]); await refresh(); }
      else await save([b]);
    });
  }
  // conferma senza finestre modali del browser: il pulsante chiede una seconda pressione
  let armed = 0;
  function confirmDelete() {
    if (Date.now() - armed < 4000) { armed = 0; btnDel.textContent = T.del; return true; }
    armed = Date.now(); btnDel.textContent = T.delConfirm;
    setTimeout(() => { if (armed) { armed = 0; btnDel.textContent = T.del; } }, 4000);
    return false;
  }
  root.hidden = false;
  refresh();
}
