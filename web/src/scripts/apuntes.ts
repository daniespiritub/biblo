// Pannello «Apunti» fluttuante: presente in tutte le pagine, condiviso tra le schede del browser.
// Raccoglie testi selezionati (con riferimento e link per tornare), note libere e una nota rapida;
// si possono riordinare, tradurre (aiuto automatico), copiare come schema, esportare e mandare al quaderno.
import { loadA, updateA, KEY, EVT, type Clip } from "./apuntes-store";
import { translateBox, needsHelp } from "./translate";
import { update as updateStudy, newId } from "./store";

type UI = "it" | "es" | "en";
const ui: UI = (["es", "en"] as const).find((l) => l === document.documentElement.dataset.ui) ?? "it";
const T = {
  it: { open: "Apunti", title: "Apunti", hint: "Seleziona un testo in qualsiasi pagina e premi «Salva la selezione», oppure usa «Aggiungi agli apunti» dal menu del versetto. Restano qui anche se cambi pagina o scheda.",
        memo: "Nota rapida (schema, idee per la predicazione…)", save: "＋ Salva la selezione", noSel: "Seleziona prima un testo nella pagina.", addNote: "＋ Nota",
        copyAll: "Copia lo schema", exportMd: "Esporta (.md)", toNb: "Al quaderno", clear: "Svuota", clearConfirm: "Premi di nuovo per svuotare",
        copied: "Copiato", sentNb: "Aggiunto al diario del quaderno", up: "Sposta su", down: "Sposta giù", del: "Elimina", tr: "Traduci", note: "Nota personale…",
        go: "Apri", empty: "Nessun apunto per ora.", min: "Riduci", close: "Chiudi", count: (n: number) => `${n} apunti`, nbTitle: "Apunti", freeNote: "Nota" },
  es: { open: "Apuntes", title: "Apuntes", hint: "Selecciona un texto en cualquier página y pulsa «Guardar la selección», o usa «Añadir a apuntes» en el menú del versículo. Siguen aquí aunque cambies de página o de pestaña.",
        memo: "Nota rápida (bosquejo, ideas para la prédica…)", save: "＋ Guardar la selección", noSel: "Primero selecciona un texto en la página.", addNote: "＋ Nota",
        copyAll: "Copiar el bosquejo", exportMd: "Exportar (.md)", toNb: "Al cuaderno", clear: "Vaciar", clearConfirm: "Pulsa otra vez para vaciar",
        copied: "Copiado", sentNb: "Añadido al diario del cuaderno", up: "Subir", down: "Bajar", del: "Borrar", tr: "Traducir", note: "Nota personal…",
        go: "Abrir", empty: "Todavía no hay apuntes.", min: "Minimizar", close: "Cerrar", count: (n: number) => `${n} apuntes`, nbTitle: "Apuntes", freeNote: "Nota" },
  en: { open: "Clippings", title: "Clippings", hint: "Select text on any page and press “Save selection”, or use “Add to clippings” in the verse menu. They stay here even if you change page or tab.",
        memo: "Quick note (outline, sermon ideas…)", save: "＋ Save selection", noSel: "First select some text on the page.", addNote: "＋ Note",
        copyAll: "Copy the outline", exportMd: "Export (.md)", toNb: "To notebook", clear: "Clear", clearConfirm: "Press again to clear",
        copied: "Copied", sentNb: "Added to the notebook journal", up: "Move up", down: "Move down", del: "Delete", tr: "Translate", note: "Personal note…",
        go: "Open", empty: "No clippings yet.", min: "Minimize", close: "Close", count: (n: number) => `${n} clippings`, nbTitle: "Clippings", freeNote: "Note" },
}[ui];

const UIKEY = "apuntes:ui";
interface UIState { open: boolean; x?: number; y?: number; w?: number; h?: number }
const getUI = (): UIState => { try { return JSON.parse(localStorage.getItem(UIKEY) || "{}"); } catch { return { open: false }; } };
const setUI = (p: Partial<UIState>) => { try { localStorage.setItem(UIKEY, JSON.stringify({ ...getUI(), ...p })); } catch {} };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};
const btn = (cls: string, text: string, title?: string) => { const b = el("button", cls, text); b.type = "button"; if (title) { b.title = title; b.setAttribute("aria-label", title); } return b; };

// ---------------------------------------------------------------- elementi
const fab = btn("ap-fab", "✎ " + T.open);
fab.setAttribute("aria-haspopup", "dialog");
const badge = el("span", "ap-badge");
fab.append(badge);
const panel = el("section", "ap-panel");
panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", T.title); panel.hidden = true;
const head = el("header", "ap-head");
const h = el("strong", undefined, T.title);
const bMin = btn("ap-x", "–", T.min), bClose = btn("ap-x", "×", T.close);
head.append(h, el("span", "ap-sp"), bMin, bClose);
const body = el("div", "ap-body");
const hint = el("p", "ap-hint", T.hint);
const memo = el("textarea", "ap-memo"); memo.placeholder = T.memo; memo.rows = 3;
const acts = el("div", "ap-acts");
const bSave = btn("ap-btn primary", T.save), bNote = btn("ap-btn", T.addNote);
acts.append(bSave, bNote);
const msg = el("p", "ap-msg"); msg.setAttribute("aria-live", "polite");
const list = el("ol", "ap-list");
const foot = el("footer", "ap-foot");
const bCopy = btn("ap-btn", T.copyAll), bMd = btn("ap-btn", T.exportMd), bNb = btn("ap-btn", T.toNb), bClear = btn("ap-btn danger", T.clear);
foot.append(bCopy, bMd, bNb, bClear);
body.append(hint, memo, acts, msg, list);
panel.append(head, body, foot);
document.body.append(fab, panel);

let flashN = 0;
const flash = (m: string) => { const n = ++flashN; msg.textContent = m; setTimeout(() => { if (n === flashN) msg.textContent = ""; }, 2200); };

// ---------------------------------------------------------------- posizione e apertura
function place() {
  const s = getUI();
  if (s.w) panel.style.width = s.w + "px";
  if (s.h) panel.style.height = s.h + "px";
  if (s.x != null && s.y != null) {
    const x = Math.min(Math.max(0, s.x), innerWidth - 120), y = Math.min(Math.max(0, s.y), innerHeight - 60);
    panel.style.left = x + "px"; panel.style.top = y + "px"; panel.style.right = "auto"; panel.style.bottom = "auto";
  }
}
function open(on: boolean) {
  panel.hidden = !on; fab.hidden = on; setUI({ open: on });
  if (on) { place(); render(); }
}
fab.onclick = () => open(true);
bMin.onclick = bClose.onclick = () => open(false);
window.addEventListener("apuntes:open", () => open(true));
new ResizeObserver(() => { if (!panel.hidden && panel.offsetWidth) setUI({ w: panel.offsetWidth, h: panel.offsetHeight }); }).observe(panel);
// trascinamento dalla testata
head.addEventListener("pointerdown", (e) => {
  if ((e.target as HTMLElement).closest("button")) return;
  const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  head.setPointerCapture(e.pointerId);
  const move = (ev: PointerEvent) => {
    const x = Math.min(Math.max(0, ev.clientX - dx), innerWidth - 120), y = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40);
    panel.style.left = x + "px"; panel.style.top = y + "px"; panel.style.right = "auto"; panel.style.bottom = "auto";
  };
  const up = () => { head.removeEventListener("pointermove", move); head.removeEventListener("pointerup", up); const r2 = panel.getBoundingClientRect(); setUI({ x: r2.left, y: r2.top }); };
  head.addEventListener("pointermove", move); head.addEventListener("pointerup", up);
});

// ---------------------------------------------------------------- selezione della pagina
function selectionClip(): Omit<Clip, "id" | "at"> | null {
  const sel = getSelection();
  const text = sel?.toString().replace(/\s+/g, " ").trim();
  if (!sel || !text || panel.contains(sel.anchorNode)) return null;
  const node = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
  const cell = node?.closest<HTMLElement>(".cell[data-ed]");
  const row = node?.closest<HTMLElement>(".row[id^='v']");
  const langEl = node?.closest<HTMLElement>("[lang]");
  const cfg = (() => { try { return JSON.parse(document.getElementById("studycfg")?.textContent || "null"); } catch { return null; } })();
  const ed = cfg && cell ? [...cfg.eds, ...(cfg.lib ?? [])].find((e: any) => e.id === cell.dataset.ed) : null;
  const s = row ? (row.id === "v0" ? "" : row.id.slice(1)) : "";
  const ref = cfg ? `${cfg.book} ${cfg.c}${s ? (ui === "en" ? ":" : ",") + s : ""}` : document.title.replace(/ · Biblo$/, "");
  const u = new URL(location.href); if (row) u.hash = row.id;
  return { t: text.slice(0, 3000), ref, sig: ed?.sigla ?? cell?.dataset.sig, lang: ed?.lingua ?? langEl?.lang, dir: ed?.dir, nd: !!ed?.nd, url: u.toString() };
}
bSave.addEventListener("mousedown", (e) => e.preventDefault());   // non perdere la selezione
bSave.onclick = () => {
  const c = selectionClip();
  if (!c) { flash(T.noSel); return; }
  updateA((a) => a.items.push({ ...c, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now() }));
  getSelection()?.removeAllRanges();
};
bNote.onclick = () => {
  const id = Date.now().toString(36);
  updateA((a) => a.items.push({ id, t: "", note: "", url: location.href, ref: document.title.replace(/ · Biblo$/, ""), at: Date.now() }));
  setTimeout(() => list.querySelector<HTMLTextAreaElement>(`[data-id="${id}"] textarea`)?.focus(), 50);
};

// ---------------------------------------------------------------- nota rapida
let memoTimer = 0;
memo.addEventListener("input", () => { clearTimeout(memoTimer); memoTimer = window.setTimeout(() => updateA((a) => { a.memo = memo.value; }), 400); });

// ---------------------------------------------------------------- elenco
function render() {
  const a = loadA();
  badge.textContent = a.items.length ? String(a.items.length) : "";
  badge.hidden = !a.items.length;
  if (document.activeElement !== memo) memo.value = a.memo;
  if (panel.hidden) return;
  const focused = (document.activeElement as HTMLElement)?.closest?.("[data-id]")?.getAttribute("data-id");
  if (focused && list.contains(document.activeElement)) return;   // non interrompere chi sta scrivendo una nota
  list.replaceChildren();
  if (!a.items.length) list.append(el("li", "ap-empty", T.empty));
  a.items.forEach((c, i) => {
    const li = el("li", "ap-item"); li.dataset.id = c.id;
    if (c.t) { const q = el("blockquote", "ap-q", c.t); if (c.lang) q.lang = c.lang; if (c.dir) q.dir = c.dir; li.append(q); }
    const meta = el("div", "ap-meta");
    const label = [c.sig, c.ref].filter(Boolean).join(" · ") || T.freeNote;
    if (c.url) { const l = el("a", undefined, label); l.href = c.url; meta.append(l); } else meta.append(el("span", undefined, label));
    meta.append(el("span", "ap-sp"));
    const bUp = btn("ap-x", "↑", T.up), bDown = btn("ap-x", "↓", T.down), bDel = btn("ap-x", "×", T.del);
    bUp.disabled = i === 0; bDown.disabled = i === a.items.length - 1;
    bUp.onclick = () => updateA((x) => { const k = x.items.findIndex((y) => y.id === c.id); if (k > 0) [x.items[k - 1], x.items[k]] = [x.items[k], x.items[k - 1]]; });
    bDown.onclick = () => updateA((x) => { const k = x.items.findIndex((y) => y.id === c.id); if (k >= 0 && k < x.items.length - 1) [x.items[k + 1], x.items[k]] = [x.items[k], x.items[k + 1]]; });
    bDel.onclick = () => updateA((x) => { x.items = x.items.filter((y) => y.id !== c.id); });
    if (c.t && c.lang && needsHelp(c.lang, ui)) {
      const bTr = btn("ap-x tr", "文A", T.tr);
      bTr.onclick = () => { const ex = li.querySelector(".tr-box"); if (ex) ex.remove(); else li.insertBefore(translateBox(c.t, c.lang!, ui, c.nd), meta.nextSibling); };
      meta.append(bTr);
    }
    meta.append(bUp, bDown, bDel);
    li.append(meta);
    const n = el("textarea", "ap-note"); n.placeholder = T.note; n.rows = c.note ? 2 : 1; n.value = c.note ?? "";
    let tm = 0;
    n.addEventListener("input", () => { clearTimeout(tm); tm = window.setTimeout(() => updateA((x) => { const y = x.items.find((z) => z.id === c.id); if (y) y.note = n.value; }), 400); });
    li.append(n);
    list.append(li);
  });
}
window.addEventListener(EVT, render);
window.addEventListener("storage", (e) => { if (e.key === KEY) render(); });

// ---------------------------------------------------------------- schema, esportazione, quaderno
function outline(md = false): string {
  const a = loadA();
  const lines: string[] = [];
  if (a.memo.trim()) lines.push(a.memo.trim(), "");
  for (const c of a.items) {
    const label = [c.ref, c.sig ? `(${c.sig})` : ""].filter(Boolean).join(" ");
    if (c.t) lines.push(md ? `> ${c.t}\n>\n> — ${label}` : `«${c.t}» — ${label}`);
    else if (label && !c.note) lines.push(md ? `**${label}**` : label);
    if (c.note?.trim()) lines.push(c.note.trim());
    lines.push("");
  }
  return lines.join("\n").trim();
}
bCopy.onclick = async () => { try { await navigator.clipboard.writeText(outline()); flash(T.copied); } catch {} };
bMd.onclick = () => {
  const blob = new Blob([`# ${T.nbTitle}\n\n${outline(true)}\n`], { type: "text/markdown" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = `${T.nbTitle.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.md`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
bNb.onclick = () => {
  const text = outline();
  if (!text) return;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const now = Date.now(), date = new Date().toISOString().slice(0, 10);
  updateStudy((s) => { const id = newId(); s.pages[id] = { id, k: "d", title: `${T.nbTitle} — ${new Date().toLocaleDateString(ui)}`, h: html, t: text, date, tags: [], created: now, upd: now }; });
  flash(T.sentNb);
};
let armed = 0;
bClear.onclick = () => {
  if (Date.now() - armed < 4000) { armed = 0; bClear.textContent = T.clear; updateA((a) => { a.items = []; a.memo = ""; }); memo.value = ""; return; }
  armed = Date.now(); bClear.textContent = T.clearConfirm;
  setTimeout(() => { if (armed) { armed = 0; bClear.textContent = T.clear; } }, 4000);
};

// ---------------------------------------------------------------- avvio
render();
if (getUI().open) open(true);
