// Scorciatoie da tastiera, su tutte le pagine (quelle del lettore valgono dove c'è il lettore).
// Nessuna scorciatoia mentre si scrive in un campo, né con Ctrl/Alt/Cmd (restano quelle del browser).
//   ?  aiuto · g  vai a un passo · /  cerca · ← →  capitolo precedente/successivo · + −  testo più grande/piccolo
//   t  tema · e  edizioni · l  ascolta · s  spazio di studio · a  apuntes · j k  versetto (spazio di studio)
//   [ ]  libro precedente/successivo · m  mappa · i  sezioni · o  opzioni di lettura
//   b  Bibbia · n  il mio studio · x  lessico · d  dizionario · w  opere antiche
import { findRefs } from "../lib/refs";

type L = "it" | "es" | "en";
const lang = ((document.documentElement.dataset.ui as L) || "en") as L;
const BIBLE = { it: "/it/bibbia/", es: "/es/biblia/", en: "/en/bible/" }[lang];
const SEARCH = { it: "/it/cerca/", es: "/es/buscar/", en: "/en/search/" }[lang];
const PAGES = {
  it: { n: "/it/studio/", x: "/it/lessico/", d: "/it/dizionario/", w: "/it/opere/" },
  es: { n: "/es/estudio/", x: "/es/lexico/", d: "/es/diccionario/", w: "/es/obras/" },
  en: { n: "/en/study/", x: "/en/lexicon/", d: "/en/dictionary/", w: "/en/works/" },
}[lang];

const TX = {
  it: { title: "Scorciatoie da tastiera", help: "Questo aiuto", go: "Vai a un passo", goPh: "Es. Gv 3,16 · Salmi 23", goBad: "Passo non riconosciuto", search: "Cerca", prevNext: "Capitolo precedente / successivo", size: "Testo più grande / più piccolo", theme: "Tema (chiaro, seppia, scuro)", eds: "Edizioni visibili", listen: "Ascolta / pausa", studio: "Spazio di studio", apuntes: "Apuntes", verse: "Versetto successivo / precedente (spazio di studio)", palette: "Tavolozza dei comandi (escritorio)", close: "Chiudi", reader: "Nel lettore", book: "Libro precedente / successivo", map: "Mappa dei luoghi", secs: "Sezioni del capitolo", opts: "Opzioni di lettura (carattere, parole di Gesù in rosso)", pages: "Vai a…", bible: "Bibbia (ultimo capitolo letto)", study: "Il mio studio", lex: "Lessico", dict: "Dizionario", works: "Opere antiche" },
  es: { title: "Atajos de teclado", help: "Esta ayuda", go: "Ir a un pasaje", goPh: "Ej. Jn 3,16 · Salmos 23", goBad: "Pasaje no reconocido", search: "Buscar", prevNext: "Capítulo anterior / siguiente", size: "Texto más grande / más pequeño", theme: "Tema (claro, sepia, oscuro)", eds: "Ediciones visibles", listen: "Escuchar / pausa", studio: "Espacio de estudio", apuntes: "Apuntes", verse: "Versículo siguiente / anterior (espacio de estudio)", palette: "Paleta de comandos (escritorio)", close: "Cerrar", reader: "En el lector", book: "Libro anterior / siguiente", map: "Mapa de lugares", secs: "Secciones del capítulo", opts: "Opciones de lectura (letra, palabras de Jesús en rojo)", pages: "Ir a…", bible: "Biblia (último capítulo leído)", study: "Mi estudio", lex: "Léxico", dict: "Diccionario", works: "Obras antiguas" },
  en: { title: "Keyboard shortcuts", help: "This help", go: "Go to a passage", goPh: "E.g. John 3:16 · Psalm 23", goBad: "Passage not recognized", search: "Search", prevNext: "Previous / next chapter", size: "Larger / smaller text", theme: "Theme (light, sepia, dark)", eds: "Visible editions", listen: "Listen / pause", studio: "Study space", apuntes: "Apuntes", verse: "Next / previous verse (study space)", palette: "Command palette (desk)", close: "Close", reader: "In the reader", book: "Previous / next book", map: "Map of places", secs: "Sections of the chapter", opts: "Reading options (font, words of Jesus in red)", pages: "Go to…", bible: "Bible (last chapter read)", study: "My study", lex: "Lexicon", dict: "Dictionary", works: "Ancient works" },
}[lang];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};

// ---------------------------------------------------------------- finestra (aiuto / vai a)
let dlg: HTMLDialogElement | null = null;
function dialog(): HTMLDialogElement {
  if (dlg) return dlg;
  dlg = el("dialog", "kdlg");
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg!.close(); });   // clic fuori dal riquadro
  document.body.append(dlg);
  return dlg;
}
const head = (title: string) => {
  const h = el("div", "kd-head"); h.append(el("h2", undefined, title));
  const x = el("button", "kd-x", "×"); x.type = "button"; x.setAttribute("aria-label", TX.close); x.onclick = () => dlg?.close();
  h.append(x); return h;
};

function showHelp() {
  const d = dialog();
  const rows: [string, string][] = [["?", TX.help], ["g", TX.go], ["/", TX.search], ["+  −", TX.size], ["t", TX.theme], ["o", TX.opts], ["a", TX.apuntes]];
  const rrows: [string, string][] = [["←  →", TX.prevNext], ["[  ]", TX.book], ["e", TX.eds], ["l", TX.listen], ["m", TX.map], ["i", TX.secs], ["s", TX.studio], ["j  k", TX.verse], ["Ctrl K", TX.palette]];
  const prows: [string, string][] = [["b", TX.bible], ["n", TX.study], ["x", TX.lex], ["d", TX.dict], ["w", TX.works]];
  const table = (list: [string, string][]) => {
    const dl = el("dl", "kd-list");
    for (const [k, t] of list) { const dt = el("dt"); k.split("  ").forEach((x) => dt.append(el("kbd", undefined, x), " ")); dl.append(dt, el("dd", undefined, t)); }
    return dl;
  };
  d.replaceChildren(head(TX.title), table(rows), el("h3", undefined, TX.reader), table(rrows), el("h3", undefined, TX.pages), table(prows));
  d.showModal();
}

function showGo() {
  const d = dialog();
  const form = el("form", "kd-go"); form.method = "dialog";
  const inp = el("input"); inp.type = "text"; inp.placeholder = TX.goPh; inp.setAttribute("aria-label", TX.go); inp.autocomplete = "off";
  const msg = el("p", "kd-msg"); msg.setAttribute("role", "status");
  form.append(inp, msg);
  form.onsubmit = (e) => {
    e.preventDefault();
    const r = findRefs(inp.value.trim())[0] ?? findRefs(inp.value.trim().replace(/^(\p{L})/u, (m) => m.toUpperCase()))[0];
    if (!r) { msg.textContent = TX.goBad; return; }
    location.href = `${BIBLE}${r.osis.toLowerCase()}/${r.c}/${r.v ? "#v" + r.v : ""}`;
  };
  d.replaceChildren(head(TX.go), form);
  d.showModal();
  inp.focus();
}

document.querySelectorAll("[data-keyhelp]").forEach((b) => b.addEventListener("click", showHelp));

// ---------------------------------------------------------------- tasti
const click = (sel: string) => { const x = document.querySelector<HTMLElement>(sel); if (x) { x.click(); return true; } return false; };
/** apre o chiude un pannello <details> (barra del lettore, opzioni di lettura) */
const toggle = (sel: string) => {
  const d = document.querySelector<HTMLDetailsElement>(sel);
  if (!d) return false;
  d.open = !d.open; if (d.open) d.querySelector<HTMLElement>("summary")?.focus();
  return true;
};
/** libro precedente/successivo dal lettore (elenco dei libri: /nav/<lingua>.json, lo stesso dell'escritorio) */
async function bookStep(dir: number) {
  const m = location.pathname.match(new RegExp("^" + BIBLE + "([^/]+)/"));
  if (!m) return;
  const rows: [string, string, number, string][] = await fetch(`/nav/${lang}.json`).then((r) => r.json()).catch(() => []);
  const cur = rows.find((r) => r[0].toLowerCase() === m[1]);
  if (!cur) return;
  // i deuterocanonici si scorrono tra loro; gli altri libri saltano i deuterocanonici
  const list = rows.filter((r) => (r[3] === "DC") === (cur[3] === "DC"));
  const next = list[list.indexOf(cur) + dir];
  if (next) location.href = `${BIBLE}${next[0].toLowerCase()}/1/`;
}
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true'], dialog")) return;
  const k = e.key;
  let done = true;
  if (k === "?") showHelp();
  else if (k === "g") showGo();
  else if (k === "/") { const q = document.querySelector<HTMLInputElement>("#q"); if (q && location.pathname === SEARCH) q.focus(); else location.href = SEARCH; }
  else if (k === "+" || k === "=") done = click('[data-size="1"]');
  else if (k === "-") done = click('[data-size="-1"]');
  else if (k === "t") done = click("header .theme");
  else if (k === "a") window.dispatchEvent(new CustomEvent("apuntes:open"));
  else if (k === "ArrowLeft" || k === "ArrowRight") {
    if (getSelection()?.toString()) return;          // si sta selezionando del testo
    done = click(k === "ArrowLeft" ? 'a[rel="prev"]' : 'a[rel="next"]');
  }
  else if (k === "e") { const d = document.querySelector<HTMLDetailsElement>('.rbar details[data-rb="eds"]'); if (d) { d.open = !d.open; d.querySelector<HTMLElement>("summary")?.focus(); } else done = false; }
  else if (k === "l") {
    const a = document.querySelector<HTMLAudioElement>(".audiobar audio");
    if (a) { if (a.paused) void a.play().catch(() => {}); else a.pause(); } else done = false;
  }
  else if (k === "s") done = click(".sg-toggle");
  else if (k === "[" || k === "]") { if (location.pathname.startsWith(BIBLE)) void bookStep(k === "[" ? -1 : 1); else done = false; }
  else if (k === "m") done = toggle('.rbar details[data-rb="map"]');
  else if (k === "i") done = toggle('.rbar details[data-rb="sec"]');
  else if (k === "o") {
    // nell'escritorio le opzioni stanno nel menu «Vista»: prima si apre il menu
    const pop = document.querySelector(".readopt")?.closest<HTMLElement>(".dk-pop");
    if (pop?.hidden) (pop.previousElementSibling as HTMLElement | null)?.click();
    done = toggle(".readopt");
  }
  else if (k === "b") { let last = ""; try { last = localStorage.getItem("desk:last") || ""; } catch {} location.href = last.startsWith(BIBLE) ? last : BIBLE + "gen/1/"; }
  else if (k === "n" || k === "x" || k === "d" || k === "w") location.href = PAGES[k];
  else done = false;
  if (done) e.preventDefault();
});
