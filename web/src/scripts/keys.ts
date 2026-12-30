// Scorciatoie da tastiera, su tutte le pagine (quelle del lettore valgono dove c'è il lettore).
// Nessuna scorciatoia mentre si scrive in un campo, né con Ctrl/Alt/Cmd (restano quelle del browser).
//   ?  aiuto · g  vai a un passo · /  cerca · ← →  capitolo precedente/successivo · + −  testo più grande/piccolo
//   t  tema · e  edizioni · l  ascolta · s  spazio di studio · a  apuntes · j k  versetto (spazio di studio)
import { findRefs } from "../lib/refs";

type L = "it" | "es" | "en";
const lang = ((document.documentElement.dataset.ui as L) || "en") as L;
const BIBLE = { it: "/it/bibbia/", es: "/es/biblia/", en: "/en/bible/" }[lang];
const SEARCH = { it: "/it/cerca/", es: "/es/buscar/", en: "/en/search/" }[lang];

const TX = {
  it: { title: "Scorciatoie da tastiera", help: "Questo aiuto", go: "Vai a un passo", goPh: "Es. Gv 3,16 · Salmi 23", goBad: "Passo non riconosciuto", search: "Cerca", prevNext: "Capitolo precedente / successivo", size: "Testo più grande / più piccolo", theme: "Tema (chiaro, seppia, scuro)", eds: "Edizioni visibili", listen: "Ascolta / pausa", studio: "Spazio di studio", apuntes: "Apuntes", verse: "Versetto successivo / precedente (spazio di studio)", palette: "Tavolozza dei comandi (escritorio)", close: "Chiudi", reader: "Nel lettore" },
  es: { title: "Atajos de teclado", help: "Esta ayuda", go: "Ir a un pasaje", goPh: "Ej. Jn 3,16 · Salmos 23", goBad: "Pasaje no reconocido", search: "Buscar", prevNext: "Capítulo anterior / siguiente", size: "Texto más grande / más pequeño", theme: "Tema (claro, sepia, oscuro)", eds: "Ediciones visibles", listen: "Escuchar / pausa", studio: "Espacio de estudio", apuntes: "Apuntes", verse: "Versículo siguiente / anterior (espacio de estudio)", palette: "Paleta de comandos (escritorio)", close: "Cerrar", reader: "En el lector" },
  en: { title: "Keyboard shortcuts", help: "This help", go: "Go to a passage", goPh: "E.g. John 3:16 · Psalm 23", goBad: "Passage not recognized", search: "Search", prevNext: "Previous / next chapter", size: "Larger / smaller text", theme: "Theme (light, sepia, dark)", eds: "Visible editions", listen: "Listen / pause", studio: "Study space", apuntes: "Apuntes", verse: "Next / previous verse (study space)", palette: "Command palette (desk)", close: "Close", reader: "In the reader" },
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
  const rows: [string, string][] = [["?", TX.help], ["g", TX.go], ["/", TX.search], ["+  −", TX.size], ["t", TX.theme], ["a", TX.apuntes]];
  const rrows: [string, string][] = [["←  →", TX.prevNext], ["e", TX.eds], ["l", TX.listen], ["s", TX.studio], ["j  k", TX.verse], ["Ctrl K", TX.palette]];
  const table = (list: [string, string][]) => {
    const dl = el("dl", "kd-list");
    for (const [k, t] of list) { const dt = el("dt"); k.split("  ").forEach((x) => dt.append(el("kbd", undefined, x), " ")); dl.append(dt, el("dd", undefined, t)); }
    return dl;
  };
  d.replaceChildren(head(TX.title), table(rows), el("h3", undefined, TX.reader), table(rrows));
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
  else done = false;
  if (done) e.preventDefault();
});
