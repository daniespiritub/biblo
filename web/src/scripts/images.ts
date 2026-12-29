// Pannello «Immagini» dello spazio di studio: immagini libere da Wikimedia Commons (luoghi, mappe, oggetti, manoscritti),
// sempre con autore e licenza. Commons accetta solo contenuti con licenza libera o di pubblico dominio.
// Nessuna richiesta parte finché l'utente non cerca: Commons è un servizio esterno.
import { addClips } from "./apuntes-store";

type UI = "it" | "es" | "en";
const T = {
  it: { intro: "Immagini libere da Wikimedia Commons (luoghi, mappe, oggetti, manoscritti), con autore e licenza. La ricerca si collega a Wikimedia, un servizio esterno.",
        ph: "Cerca: Gerusalemme, Nazaret, Codex Sinaiticus…", go: "Cerca", sel: "Usa la selezione", more: "Altri risultati", none: "Nessuna immagine trovata.", err: "Wikimedia non risponde: riprova più tardi.",
        loading: "Ricerca…", back: "← Risultati", by: "Autore", lic: "Licenza", open: "Apri su Commons ↗", add: "✎ Aggiungi agli apunti", added: "Aggiunta agli apunti", unknown: "non indicato",
        hint: "Suggerimenti" },
  es: { intro: "Imágenes libres de Wikimedia Commons (lugares, mapas, objetos, manuscritos), con autor y licencia. La búsqueda se conecta a Wikimedia, un servicio externo.",
        ph: "Busca: Jerusalén, Nazaret, Codex Sinaiticus…", go: "Buscar", sel: "Usar la selección", more: "Más resultados", none: "No se encontraron imágenes.", err: "Wikimedia no responde: inténtalo más tarde.",
        loading: "Buscando…", back: "← Resultados", by: "Autor", lic: "Licencia", open: "Abrir en Commons ↗", add: "✎ Añadir a apuntes", added: "Añadida a apuntes", unknown: "no indicado",
        hint: "Sugerencias" },
  en: { intro: "Free images from Wikimedia Commons (places, maps, objects, manuscripts), with author and license. The search connects to Wikimedia, an external service.",
        ph: "Search: Jerusalem, Nazareth, Codex Sinaiticus…", go: "Search", sel: "Use the selection", more: "More results", none: "No images found.", err: "Wikimedia is not responding: try again later.",
        loading: "Searching…", back: "← Results", by: "Author", lic: "License", open: "Open on Commons ↗", add: "✎ Add to clippings", added: "Added to clippings", unknown: "not stated",
        hint: "Suggestions" },
};

interface Img { title: string; thumb: string; big: string; page: string; lic: string; licUrl: string; artist: string; desc: string; w: number; h: number }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};
const strip = (html = "") => { const d = document.createElement("div"); d.innerHTML = html; return (d.textContent || "").replace(/\s+/g, " ").trim(); };

async function search(q: string, lang: UI, offset: number): Promise<{ items: Img[]; next: number | null }> {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  const p: Record<string, string> = {
    action: "query", format: "json", origin: "*", generator: "search", gsrsearch: `${q} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "24",
    gsroffset: String(offset), prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: "320",
    iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName", iiextmetadatalanguage: document.documentElement.dataset.xl || lang, uselang: document.documentElement.dataset.xl || lang,
  };
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
  const r = await fetch(u.toString(), { referrerPolicy: "no-referrer", headers: { "Api-User-Agent": "Biblo/1.0 (https://biblo.pages.dev)" } });
  if (!r.ok) throw new Error(String(r.status));
  const d = await r.json();
  if (d.error) throw new Error(d.error.code);   // per esempio «cirrussearch-too-busy-error»: non è «nessun risultato»
  const pages = Object.values<any>(d.query?.pages ?? {}).sort((a, z) => a.index - z.index);
  const items = pages.map((pg) => {
    const ii = pg.imageinfo?.[0] ?? {}, m = ii.extmetadata ?? {};
    return { title: strip(m.ObjectName?.value) || pg.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""), thumb: ii.thumburl, big: ii.thumburl?.replace(/\/\d+px-/, "/900px-") ?? ii.url,
             page: ii.descriptionurl, lic: strip(m.LicenseShortName?.value), licUrl: m.LicenseUrl?.value ?? "", artist: strip(m.Artist?.value), desc: strip(m.ImageDescription?.value).slice(0, 400),
             w: ii.width, h: ii.height } as Img;
  }).filter((x) => x.thumb && x.page);
  return { items, next: d.continue?.gsroffset ?? null };
}

/** Crea il pannello (vuoto finché non si cerca). `book`: nome del libro corrente, per i suggerimenti. */
export function createImagePanel(lang: UI, book: string, reader: HTMLElement | null): HTMLElement {
  const t = T[lang];
  const panel = el("aside", "xrpanel imgpanel"); panel.id = "imgpanel"; panel.hidden = true;
  const intro = el("p", "img-intro", t.intro);
  const form = el("form", "img-form");
  const input = el("input", "img-q"); input.type = "search"; input.placeholder = t.ph; input.setAttribute("aria-label", t.ph);
  const go = el("button", "img-go", t.go); go.type = "submit";
  form.append(input, go);
  const chips = el("div", "img-chips");
  const chip = (label: string, fn: () => void) => { const b = el("button", "img-chip", label); b.type = "button"; b.onclick = fn; chips.append(b); };
  chip(book, () => run(book));
  chip(`${book} ${{ it: "mappa", es: "mapa", en: "map" }[lang]}`, () => run(`${book} map`));
  const selBtn = el("button", "img-chip", t.sel); selBtn.type = "button";
  selBtn.addEventListener("mousedown", (e) => e.preventDefault());
  selBtn.onclick = () => { const s = getSelection()?.toString().trim(); if (s && (!reader || reader.contains(getSelection()!.anchorNode))) run(s.slice(0, 80)); else input.focus(); };
  chips.append(selBtn);
  const status = el("p", "img-status"); status.setAttribute("aria-live", "polite");
  const grid = el("div", "img-grid");
  const moreBtn = el("button", "img-more", t.more); moreBtn.type = "button"; moreBtn.hidden = true;
  const detail = el("div", "img-detail"); detail.hidden = true;
  panel.append(intro, form, chips, status, grid, moreBtn, detail);

  let q = "", next: number | null = 0, busy = false;
  async function run(query: string, append = false) {
    if (busy || !query.trim()) return;
    busy = true; q = query.trim(); input.value = q;
    if (!append) { grid.replaceChildren(); next = 0; }
    detail.hidden = true; grid.hidden = false;
    status.textContent = t.loading; moreBtn.hidden = true;
    try {
      const res = await search(q, lang, next ?? 0);
      next = res.next;
      for (const im of res.items) grid.append(card(im));
      status.textContent = grid.children.length ? "" : t.none;
      moreBtn.hidden = next == null;
    } catch { status.textContent = t.err; }
    busy = false;
  }
  function card(im: Img) {
    const b = el("button", "img-card"); b.type = "button"; b.title = im.title;
    const img = el("img"); img.src = im.thumb; img.alt = im.title; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
    b.append(img, el("span", "img-lic", im.lic || "?"));
    b.onclick = () => show(im);
    return b;
  }
  function show(im: Img) {
    grid.hidden = true; moreBtn.hidden = true;
    const back = el("button", "img-chip", t.back); back.type = "button";
    back.onclick = () => { detail.hidden = true; grid.hidden = false; moreBtn.hidden = next == null; };
    const img = el("img", "img-big"); img.src = im.big; img.alt = im.title; img.referrerPolicy = "no-referrer";
    const meta = el("dl", "img-meta");
    meta.append(el("dt", undefined, t.by), el("dd", undefined, im.artist || t.unknown), el("dt", undefined, t.lic));
    const dd = el("dd"); if (im.licUrl) { const a = el("a", undefined, im.lic); a.href = im.licUrl; a.target = "_blank"; a.rel = "noopener noreferrer"; dd.append(a); } else dd.textContent = im.lic || t.unknown;
    meta.append(dd);
    const open = el("a", "ext", t.open); open.href = im.page; open.target = "_blank"; open.rel = "noopener noreferrer";
    const add = el("button", "img-chip", t.add); add.type = "button";
    add.onclick = () => { addClips([{ t: "", ref: `${im.title} — ${im.artist || t.unknown}, ${im.lic}`, sig: "Commons", url: im.page, note: "" }]); add.textContent = t.added; add.disabled = true; };
    detail.replaceChildren(back, el("h3", "img-title", im.title), img, ...(im.desc ? [el("p", "img-desc", im.desc)] : []), meta, open, add);
    detail.hidden = false;
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); });
  moreBtn.onclick = () => run(q, true);
  return panel;
}
