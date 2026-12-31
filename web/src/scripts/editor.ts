// Editor di testo per le note e il quaderno: formattazione essenziale, riferimenti biblici riconosciuti
// mentre si scrive (con anteprima del versetto), HTML sempre ripulito prima di salvarlo o mostrarlo.
import { unseal } from "../lib/protect";
import { findRefs, refKey, type Ref } from "../lib/refs";

export interface EdText {
  bold: string; italic: string; underline: string; heading: string; bullets: string; numbers: string; quote: string; clear: string;
  refs: string; open: string; loading: string; noText: string;
  title: string; rule: string; table: string; rowAdd: string; colAdd: string; rowDel: string; colDel: string; tableDel: string;
}
export const ED_T: Record<"it" | "es" | "en", EdText> = {
  it: {
    bold: "Grassetto (Ctrl+B)", italic: "Corsivo (Ctrl+I)", underline: "Sottolineato (Ctrl+U)", heading: "Titoletto",
    bullets: "Elenco puntato", numbers: "Elenco numerato", quote: "Citazione", clear: "Togli la formattazione",
    refs: "Riferimenti in questa nota", open: "Apri nella Bibbia", loading: "Carico il testo…",
    noText: "Testo non disponibile in questa edizione: apri il passo per leggerlo.",
    title: "Titolo", rule: "Linea di separazione", table: "Tabella", rowAdd: "Aggiungi una riga sotto", colAdd: "Aggiungi una colonna a destra",
    rowDel: "Elimina la riga", colDel: "Elimina la colonna", tableDel: "Elimina la tabella",
  },
  es: {
    bold: "Negrita (Ctrl+B)", italic: "Cursiva (Ctrl+I)", underline: "Subrayado (Ctrl+U)", heading: "Subtítulo",
    bullets: "Lista con viñetas", numbers: "Lista numerada", quote: "Cita", clear: "Quitar el formato",
    refs: "Citas en esta nota", open: "Abrir en la Biblia", loading: "Cargando el texto…",
    noText: "Texto no disponible en esta edición: abre el pasaje para leerlo.",
    title: "Título", rule: "Línea de separación", table: "Tabla", rowAdd: "Añadir una fila debajo", colAdd: "Añadir una columna a la derecha",
    rowDel: "Eliminar la fila", colDel: "Eliminar la columna", tableDel: "Eliminar la tabla",
  },
  en: {
    bold: "Bold (Ctrl+B)", italic: "Italic (Ctrl+I)", underline: "Underline (Ctrl+U)", heading: "Subheading",
    bullets: "Bulleted list", numbers: "Numbered list", quote: "Quote", clear: "Clear formatting",
    refs: "References in this note", open: "Open in the Bible", loading: "Loading the text…",
    noText: "Text not available in this edition: open the passage to read it.",
    title: "Heading", rule: "Divider line", table: "Table", rowAdd: "Add a row below", colAdd: "Add a column to the right",
    rowDel: "Delete the row", colDel: "Delete the column", tableDel: "Delete the table",
  },
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};

// ---------------------------------------------------------------- pulizia dell'HTML
const KEEP: Record<string, string> = {
  B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", P: "p", DIV: "p", BR: "br",
  H1: "h2", H2: "h2", H3: "h3", H4: "h3", H5: "h3", H6: "h3", UL: "ul", OL: "ol", LI: "li", BLOCKQUOTE: "blockquote", HR: "hr",
  TABLE: "table", THEAD: "tbody", TBODY: "tbody", TFOOT: "tbody", TR: "tr", TH: "th", TD: "td",
};
const VOID = new Set(["br", "hr"]);
const DROP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "HEAD", "TITLE", "META", "LINK", "NOSCRIPT"]);

/** Tiene solo i tag della formattazione essenziale, senza attributi; tutto il resto diventa testo. */
export function sanitize(html: string): string {
  const src = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html").body;
  const out = document.createElement("div");
  const walk = (from: Node, to: Node) => {
    for (const n of [...from.childNodes]) {
      if (n.nodeType === 3) { to.appendChild(document.createTextNode(n.textContent ?? "")); continue; }
      if (n.nodeType !== 1) continue;
      const e = n as Element;
      if (DROP.has(e.tagName)) continue;
      const tag = KEEP[e.tagName];
      if (tag) { const x = document.createElement(tag); to.appendChild(x); if (!VOID.has(tag)) walk(e, x); }
      else walk(e, to);   // tag non ammesso (span, a, font…): resta il contenuto
    }
  };
  walk(src, out);
  // tabelle: solo righe di celle (il testo sciolto tra le righe si perde), una tabella vuota sparisce
  out.querySelectorAll("table").forEach((tb) => {
    const rows = [...tb.querySelectorAll("tr")].filter((tr) => tr.closest("table") === tb);
    const body = document.createElement("tbody");
    for (const tr of rows) {
      const cells = [...tr.children].filter((c) => c.tagName === "TD" || c.tagName === "TH");
      if (!cells.length) continue;
      const nr = document.createElement("tr");
      for (const c of cells) { if (!c.childNodes.length) c.append(document.createElement("br")); nr.append(c); }
      body.append(nr);
    }
    if (!body.children.length) { tb.remove(); return; }
    tb.replaceChildren(body);
  });
  out.querySelectorAll("tbody, tr, td, th").forEach((x) => { if (!x.closest("table")) x.replaceWith(...x.childNodes); });
  // il testo libero al primo livello va in paragrafi (un <br> al primo livello chiude la riga)
  const BLOCK = new Set(["P", "H2", "H3", "UL", "OL", "BLOCKQUOTE", "TABLE", "HR"]);
  let para: HTMLElement | null = null;
  for (const n of [...out.childNodes]) {
    if (n.nodeType === 1 && BLOCK.has((n as Element).tagName)) { para = null; continue; }
    if (n.nodeType === 1 && (n as Element).tagName === "BR") {
      if (para) { n.remove(); para = null; } else { const p = document.createElement("p"); out.insertBefore(p, n); p.append(n); }
      continue;
    }
    if (!para) { if (n.nodeType === 3 && !n.textContent?.trim()) { n.remove(); continue; } para = document.createElement("p"); out.insertBefore(para, n); }
    para.append(n);
  }
  out.querySelectorAll("p, h2, h3, blockquote, li, strong, em, u").forEach((e) => { if (!e.childNodes.length) e.remove(); });
  // niente paragrafi vuoti in coda
  while (out.lastChild && out.lastChild.nodeType === 1 && !out.lastChild.textContent?.trim() && !["BR", "HR", "TABLE"].includes((out.lastChild as Element).tagName)) out.lastChild.remove();
  return out.innerHTML;
}

/** Testo semplice (per ricerca, anteprime ed esportazione). */
export function plain(html: string): string {
  const d = document.createElement("div");
  d.innerHTML = sanitize(html);
  // tabelle: una riga di testo per riga, celle separate da « | », senza le celle vuote in coda
  d.querySelectorAll("table").forEach((tb) => {
    const lines = [...(tb as HTMLTableElement).rows].map((tr) => {
      const cs = [...tr.cells].map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim());
      while (cs.length && !cs[cs.length - 1]) cs.pop();
      return cs.join(" | ");
    }).filter(Boolean);
    const p = document.createElement("p"); p.textContent = lines.join("\n"); tb.replaceWith(p);
  });
  d.innerHTML = d.innerHTML.replace(/<br>/g, "\n").replace(/<hr>/g, "\n———\n").replace(/<\/(p|h2|h3|li|blockquote|tr)>/g, "\n");
  return (d.textContent ?? "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export const textToHtml = (t: string) => t.split(/\n/).map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;") || "<br>"}</p>`).join("");

/** Markdown dall'HTML ripulito. */
export function toMarkdown(html: string): string {
  const d = document.createElement("div"); d.innerHTML = sanitize(html);
  const inline = (n: Node): string => [...n.childNodes].map((c) => {
    if (c.nodeType === 3) return (c.textContent ?? "").replace(/([*_`\\])/g, "\\$1");
    const e = c as Element, inner = inline(e);
    if (!inner.trim()) return inner;
    switch (e.tagName) {
      case "STRONG": return `**${inner}**`;
      case "EM": return `*${inner}*`;
      case "U": return `<u>${inner}</u>`;
      case "BR": return "  \n";
      default: return inner;
    }
  }).join("");
  const out: string[] = [];
  for (const b of [...d.childNodes]) {
    if (b.nodeType === 3) { if (b.textContent?.trim()) out.push(inline({ childNodes: [b] } as unknown as Node)); continue; }
    const e = b as Element;
    if (e.tagName === "H2") out.push(`## ${inline(e)}`);
    else if (e.tagName === "H3") out.push(`### ${inline(e)}`);
    else if (e.tagName === "HR") out.push("---");
    else if (e.tagName === "TABLE") {
      // tabella Markdown: la prima riga fa da intestazione
      const rows = [...e.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => inline(c).replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|").trim()));
      const w = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => `| ${[...r, ...Array(w - r.length).fill("")].join(" | ")} |`;
      out.push([line(rows[0]), `|${" --- |".repeat(w)}`, ...rows.slice(1).map(line)].join("\n"));
    }
    else if (e.tagName === "UL") out.push([...e.children].map((li) => `- ${inline(li)}`).join("\n"));
    else if (e.tagName === "OL") out.push([...e.children].map((li, i) => `${i + 1}. ${inline(li)}`).join("\n"));
    else if (e.tagName === "BLOCKQUOTE") out.push(inline(e).split("\n").map((l) => `> ${l}`).join("\n"));
    else if (e.tagName === "BR") continue;
    else out.push(inline(e));
  }
  return out.filter((x) => x.trim()).join("\n\n");
}

// ---------------------------------------------------------------- riferimenti come link
export interface RefCtx { lang: "it" | "es" | "en"; base: string; ed: () => string; T: EdText }

export const refHref = (base: string, r: Pick<Ref, "osis" | "c" | "v">) => `${base}${r.osis.toLowerCase()}/${r.c}/#v${r.v ?? 1}`;

/** Avvolge i riferimenti dei nodi di testo in <a class="vref">; quelli già avvolti vengono rifatti da capo. */
export function linkify(root: HTMLElement, base: string) {
  root.querySelectorAll("a.vref").forEach((a) => a.replaceWith(...a.childNodes));
  root.normalize();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const t of nodes) {
    const refs = findRefs(t.data);
    for (const r of refs.reverse()) {
      const mid = t.splitText(r.start); mid.splitText(r.end - r.start);
      const a = el("a", "vref"); a.href = refHref(base, r); a.dataset.ref = refKey(r);
      mid.replaceWith(a); a.append(mid);
    }
  }
}

/** Riferimenti distinti contenuti in un testo, nell'ordine in cui compaiono. */
export function refsIn(text: string): Ref[] {
  const seen = new Set<string>();
  return findRefs(text).filter((r) => { const k = refKey(r); if (seen.has(k)) return false; seen.add(k); return true; });
}

// testo dei versetti: un file piccolo per libro (traduzioni principali in /passi/, biblioteca in /biblioteca/)
type BookText = Record<string, Record<string, string>>;
const books: Record<string, Promise<BookText | null>> = {};
const strip = (h: string) => { const d = document.createElement("div"); d.innerHTML = h; return (d.textContent ?? "").replace(/\s+/g, " ").trim(); };
const getJson = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const bookText = (ed: string, osis: string) => (books[`${ed}/${osis}`] ??= (async () => {
  const slug = osis.toLowerCase();
  const core = await getJson(`/passi/${ed}/${slug}.json`);
  if (core) return core as BookText;
  const lib: any = await getJson(`/biblioteca/${ed}/${slug}.json`).then((d) => unseal(ed, d)).catch(() => null);
  if (!lib?.c) return null;
  const out: BookText = {};
  for (const [c, vs] of Object.entries(lib.c as Record<string, { s: string; html?: string }[]>)) {
    const ch: Record<string, string> = {};
    for (const x of vs) { const t = strip(x.html ?? ""); if (t) ch[x.s] = ch[x.s] ? ch[x.s] + " " + t : t; }
    out[c] = ch;
  }
  return out;
})());

export async function passage(ed: string, key: string): Promise<string[]> {
  const [osis, c, vv] = key.split(".");
  const ch = (await bookText(ed, osis))?.[c];
  if (!ch) return [];
  let a = 1, z = 3;
  if (vv) { const [x, y] = vv.split("-"); a = +x; z = y ? Math.min(+y, a + 7) : a; }
  const out: string[] = [];
  for (let v = a; v <= z; v++) { const t = ch[String(v)]; if (t) out.push((a !== z ? v + " " : "") + t); }
  if (!vv && out.length) out.push("…");
  return out;
}

// ---------------------------------------------------------------- anteprima del passo (una sola per pagina)
let pop: HTMLElement | null = null, popFor: HTMLElement | null = null, hideT = 0, showT = 0, popCtx: RefCtx | null = null;

function showPop(a: HTMLElement, ctx: RefCtx, pinned = false) {
  clearTimeout(hideT);
  if (!pop) {
    pop = el("div", "refpop"); pop.setAttribute("role", "dialog"); document.body.append(pop);
    pop.addEventListener("mouseenter", () => clearTimeout(hideT));
    pop.addEventListener("mouseleave", () => { if (!pop!.dataset.pinned) hideT = window.setTimeout(hidePop, 200); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hidePop(); });
    document.addEventListener("pointerdown", (e) => { const t = e.target as HTMLElement; if (pop && !pop.contains(t) && !t.closest(".vref, .refchip")) hidePop(); });
  }
  popFor = a; popCtx = ctx;
  if (pinned) pop.dataset.pinned = "1"; else delete pop.dataset.pinned;
  const key = a.dataset.ref!, [osis, c, vv] = key.split(".");
  const head = el("div", "rp-head"); head.append(el("strong", undefined, a.textContent ?? key));
  const link = el("a", "rp-open", ctx.T.open); link.href = refHref(ctx.base, { osis, c: +c, v: vv ? +vv.split("-")[0] : undefined });
  head.append(link);
  const body = el("div", "rp-body", ctx.T.loading);
  pop.replaceChildren(head, body);
  pop.hidden = false;
  place(a);
  passage(ctx.ed(), key).then((ps) => {
    if (popFor !== a) return;
    body.replaceChildren(...(ps.length ? ps.map((p) => el("p", undefined, p)) : [el("p", "rp-none", ctx.T.noText)]));
    place(a);
  });
}
function place(a: HTMLElement) {
  if (!pop) return;
  const r = a.getBoundingClientRect(), w = Math.min(380, document.documentElement.clientWidth - 16);
  pop.style.width = w + "px";
  let left = r.left + window.scrollX, top = r.bottom + window.scrollY + 6;
  left = Math.max(window.scrollX + 8, Math.min(left, window.scrollX + document.documentElement.clientWidth - w - 8));
  if (r.bottom + pop.offsetHeight + 10 > window.innerHeight && r.top - pop.offsetHeight - 6 > 8) top = r.top + window.scrollY - pop.offsetHeight - 6;
  pop.style.left = left + "px"; pop.style.top = top + "px";
}
export function hidePop() { if (pop) { pop.hidden = true; delete pop.dataset.pinned; } popFor = null; }

/** Anteprime al passaggio del mouse e al tocco per tutti i riferimenti dentro `scope`. */
export function wireRefs(scope: HTMLElement, ctx: RefCtx) {
  const fine = matchMedia("(hover: hover)").matches;
  scope.addEventListener("mouseover", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>(".vref, .refchip");
    if (!a || !fine || a === popFor) return;
    clearTimeout(showT); showT = window.setTimeout(() => showPop(a, ctx), 250);
  });
  scope.addEventListener("mouseout", (e) => {
    const a = (e.target as HTMLElement).closest(".vref, .refchip");
    if (!a) return;
    clearTimeout(showT);
    if (pop && !pop.dataset.pinned) hideT = window.setTimeout(hidePop, 250);
  });
  scope.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>(".vref, .refchip");
    if (!a) return;
    const me = e as MouseEvent;
    if (a.tagName === "A" && (me.ctrlKey || me.metaKey) && !a.isContentEditable) return;   // nuova scheda
    if (a.isContentEditable) { if (me.ctrlKey || me.metaKey) { e.preventDefault(); showPop(a, ctx, true); } return; }   // nell'editor il clic sposta il cursore
    e.preventDefault();
    if (popFor === a && pop && !pop.hidden) hidePop(); else showPop(a, ctx, true);
  });
}

// ---------------------------------------------------------------- posizione del cursore (per ricollegare i riferimenti mentre si scrive)
function caretOffset(root: HTMLElement): number | null {
  const sel = getSelection();
  if (!sel || !sel.rangeCount || !root.contains(sel.anchorNode)) return null;
  const r = sel.getRangeAt(0).cloneRange();
  r.selectNodeContents(root); r.setEnd(sel.focusNode!, sel.focusOffset);
  return r.toString().length;
}
function setCaret(root: HTMLElement, off: number) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n: Text | null = null, left = off;
  while (walker.nextNode()) {
    n = walker.currentNode as Text;
    if (left <= n.data.length) break;
    left -= n.data.length;
  }
  if (!n) return;
  // alla fine di un riferimento il cursore va fuori dal link, così ciò che si scrive dopo resta testo normale
  if (left === n.data.length && n.parentElement?.classList.contains("vref")) {
    const a = n.parentElement, next = a.nextSibling;
    const t = next && next.nodeType === 3 ? (next as Text) : a.parentNode!.insertBefore(document.createTextNode(""), a.nextSibling);
    n = t as Text; left = 0;
  }
  const r = document.createRange(); r.setStart(n, Math.min(left, n.data.length)); r.collapse(true);
  const sel = getSelection()!; sel.removeAllRanges(); sel.addRange(r);
}

// ---------------------------------------------------------------- editor
export interface Editor {
  root: HTMLElement; area: HTMLElement;
  html(): string; text(): string; set(html: string): void; focus(): void;
}

export function createEditor(opts: { html: string; placeholder: string; ctx: RefCtx; onChange: () => void; label?: string; minRows?: number }): Editor {
  const { ctx } = opts, T = ctx.T;
  const root = el("div", "rte");
  const bar = el("div", "rte-bar"); bar.setAttribute("role", "toolbar");
  const area = el("div", "rte-area");
  area.contentEditable = "true"; area.spellcheck = true; area.lang = ctx.lang;
  area.setAttribute("role", "textbox"); area.setAttribute("aria-multiline", "true");
  if (opts.label) area.setAttribute("aria-label", opts.label);
  area.dataset.ph = opts.placeholder;
  if (opts.minRows) area.style.minHeight = `${opts.minRows * 1.6}em`;
  const chips = el("div", "rte-refs"); chips.setAttribute("aria-label", T.refs);

  const exec = (cmd: string, val?: string) => { area.focus(); document.execCommand(cmd, false, val); changed(); refreshBar(); };
  const block = (tag: string) => {
    const cur = (document.queryCommandValue("formatBlock") || "").toLowerCase().replace(/[<>]/g, "");
    exec("formatBlock", cur === tag ? "p" : tag);
  };
  // ---- tabelle: cella del cursore, righe e colonne
  const cellAt = () => { const n = getSelection()?.anchorNode ?? null; const c = (n?.nodeType === 1 ? n as Element : n?.parentElement)?.closest("td, th"); return c && area.contains(c) ? c as HTMLTableCellElement : null; };
  const caretIn = (x: Node, end = false) => { const r = document.createRange(); r.selectNodeContents(x); r.collapse(!end); const sl = getSelection()!; sl.removeAllRanges(); sl.addRange(r); };
  const newCell = (tag: string) => { const c = document.createElement(tag); c.append(document.createElement("br")); return c; };
  const tableOp = (op: "row" | "col" | "delRow" | "delCol" | "del") => {
    const c = cellAt(); if (!c) return;
    const tr = c.parentElement as HTMLTableRowElement, tb = c.closest("table")!, i = c.cellIndex;
    const rows = [...tb.querySelectorAll("tr")];
    if (op === "row") { const nr = document.createElement("tr"); for (let k = 0; k < tr.cells.length; k++) nr.append(newCell("td")); tr.after(nr); caretIn(nr.cells[0]); }
    else if (op === "col") { for (const r of rows) { const ref = r.cells[Math.min(i, r.cells.length - 1)]; ref.after(newCell(ref.tagName.toLowerCase())); } caretIn(tr.cells[i + 1]); }
    else if (op === "delRow") { if (rows.length < 2) return tableOp("del"); const to = rows[rows.indexOf(tr) + 1] ?? rows[rows.indexOf(tr) - 1]; tr.remove(); caretIn(to.cells[Math.min(i, to.cells.length - 1)]); }
    else if (op === "delCol") { if (tr.cells.length < 2) return tableOp("del"); for (const r of rows) r.cells[Math.min(i, r.cells.length - 1)]?.remove(); caretIn(tr.cells[Math.max(0, i - 1)]); }
    else { const p = document.createElement("p"); p.append(document.createElement("br")); tb.replaceWith(p); caretIn(p); }
    changed(); refreshBar();
  };
  const insertTable = () => {
    area.focus();
    if (cellAt()) return;   // niente tabelle dentro le tabelle
    const tb = document.createElement("table"), body = document.createElement("tbody");
    for (let r = 0; r < 3; r++) { const tr = document.createElement("tr"); for (let k = 0; k < 3; k++) tr.append(newCell(r === 0 ? "th" : "td")); body.append(tr); }
    tb.append(body);
    const after = document.createElement("p"); after.append(document.createElement("br"));
    const sel = getSelection();
    const blk = sel?.anchorNode && area.contains(sel.anchorNode) ? ((sel.anchorNode.nodeType === 1 ? sel.anchorNode as Element : sel.anchorNode.parentElement)?.closest("p, h2, h3, blockquote, ul, ol") as HTMLElement | null) : null;
    if (blk && area.contains(blk) && blk !== area) {
      if (blk.textContent?.trim()) blk.after(tb, after); else blk.replaceWith(tb, after);
    } else area.append(tb, after);
    caretIn(tb.querySelector("th")!);
    changed(); refreshBar();
  };
  const insertRule = () => {
    area.focus();
    if (cellAt()) return;
    document.execCommand("insertHorizontalRule");
    changed();
  };
  const btns: [string, string, string, () => void, string?][] = [
    ["B", T.bold, "b", () => exec("bold"), "bold"],
    ["I", T.italic, "i", () => exec("italic"), "italic"],
    ["U", T.underline, "u", () => exec("underline"), "underline"],
    ["H", T.title, "h2", () => block("h2")],
    ["T", T.heading, "h", () => block("h3")],
    ["•", T.bullets, "ul", () => exec("insertUnorderedList"), "insertUnorderedList"],
    ["1.", T.numbers, "ol", () => exec("insertOrderedList"), "insertOrderedList"],
    ["❝", T.quote, "q", () => block("blockquote")],
    ["―", T.rule, "hr", insertRule],
    ["▦", T.table, "tb", insertTable],
    ["⌫", T.clear, "x", () => { exec("removeFormat"); if (!cellAt()) exec("formatBlock", "p"); }],
  ];
  // comandi della tabella: compaiono solo con il cursore in una cella
  const tbtns: [string, string, Parameters<typeof tableOp>[0]][] = [
    ["+≡", T.rowAdd, "row"], ["+⫴", T.colAdd, "col"], ["−≡", T.rowDel, "delRow"], ["−⫴", T.colDel, "delCol"], ["✕▦", T.tableDel, "del"],
  ];
  const stateBtns: [HTMLButtonElement, string][] = [];
  for (const [txt, title, cls, fn, state] of btns) {
    const b = el("button", "rte-btn rte-" + cls, txt); b.type = "button"; b.title = title; b.setAttribute("aria-label", title);
    b.addEventListener("mousedown", (e) => e.preventDefault());   // non perdere la selezione
    b.addEventListener("click", fn);
    if (state) { b.setAttribute("aria-pressed", "false"); stateBtns.push([b, state]); }
    bar.append(b);
  }
  const tgroup = el("span", "rte-tgroup"); tgroup.hidden = true;
  for (const [txt, title, op] of tbtns) {
    const b = el("button", "rte-btn rte-t", txt); b.type = "button"; b.title = title; b.setAttribute("aria-label", title);
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => tableOp(op));
    tgroup.append(b);
  }
  bar.append(tgroup);
  const refreshBar = () => {
    if (!area.contains(getSelection()?.anchorNode ?? null)) return;
    const inRef = !!getSelection()?.anchorNode?.parentElement?.closest("a.vref");
    for (const [b, s] of stateBtns) b.setAttribute("aria-pressed", String(document.queryCommandState(s) && !(s === "underline" && inRef)));
    tgroup.hidden = !cellAt();
  };
  document.addEventListener("selectionchange", refreshBar);

  const renderChips = () => {
    const refs = refsIn(area.textContent ?? "");
    chips.replaceChildren();
    if (!refs.length) { chips.hidden = true; return; }
    chips.hidden = false;
    chips.append(el("span", "rte-refs-lab", T.refs));
    for (const r of refs) {
      const c = el("button", "refchip", r.text.replace(/\s+/g, " ")); c.type = "button"; c.dataset.ref = refKey(r);
      chips.append(c);
    }
  };

  let linkT = 0;
  const relink = () => {
    const off = document.activeElement === area ? caretOffset(area) : null;
    linkify(area, ctx.base);
    if (off != null) setCaret(area, off);
  };
  const changed = () => { opts.onChange(); clearTimeout(linkT); linkT = window.setTimeout(() => { relink(); renderChips(); }, 500); };

  // scorciatoie da inizio riga: "- " elenco, "1. " numerato, "> " citazione, "## " titoletto
  area.addEventListener("beforeinput", (e) => {
    if (e.inputType !== "insertText" || e.data !== " ") return;
    const sel = getSelection();
    const node = sel?.anchorNode;
    if (!sel || !sel.isCollapsed || !node || node.nodeType !== 3) return;
    const blk = (node.parentElement?.closest("p, div, h2, h3, li, blockquote, td, th") ?? area) as HTMLElement;
    if (blk.tagName === "LI" || blk.tagName === "TD" || blk.tagName === "TH") return;
    const before = (node.textContent ?? "").slice(0, sel.anchorOffset);
    const pre = document.createRange(); pre.selectNodeContents(blk); pre.setEnd(node, sel.anchorOffset);
    if (pre.toString() !== before) return;   // non è l'inizio della riga
    const rule = ({ "-": "ul", "*": "ul", "1.": "ol", ">": "q", "#": "h2", "##": "h" } as Record<string, string>)[before];
    if (!rule) return;
    e.preventDefault();
    const r = document.createRange(); r.setStart(node, 0); r.setEnd(node, before.length);
    sel.removeAllRanges(); sel.addRange(r);
    document.execCommand("delete");
    if (rule === "ul") document.execCommand("insertUnorderedList");
    else if (rule === "ol") document.execCommand("insertOrderedList");
    else document.execCommand("formatBlock", false, rule === "q" ? "blockquote" : rule === "h2" ? "h2" : "h3");
    changed(); refreshBar();
  });
  area.addEventListener("input", () => {
    if (!area.textContent?.trim() && !area.querySelector("li, table, hr")) area.innerHTML = "";
    changed();
  });
  area.addEventListener("blur", () => { clearTimeout(linkT); linkify(area, ctx.base); renderChips(); });
  area.addEventListener("paste", (e) => {
    const dt = e.clipboardData; if (!dt) return;
    e.preventDefault();
    const h = dt.getData("text/html");
    if (h) {
      // un solo paragrafo incollato resta nella riga corrente
      let clean = sanitize(h);
      if (/^<p>(?:(?!<p>)[\s\S])*<\/p>$/.test(clean)) clean = clean.slice(3, -4);
      document.execCommand("insertHTML", false, clean);
    }
    else document.execCommand("insertText", false, dt.getData("text/plain"));
  });
  area.addEventListener("keydown", (e) => {
    // Tab negli elenchi: rientro; fuori dagli elenchi lascia passare il focus
    if (e.key === "Tab" && getSelection()?.anchorNode?.parentElement?.closest("li")) { e.preventDefault(); document.execCommand(e.shiftKey ? "outdent" : "indent"); return; }
    // Tab nelle tabelle: cella successiva / precedente; dall'ultima cella aggiunge una riga
    const c = e.key === "Tab" ? cellAt() : null;
    if (c) {
      e.preventDefault();
      const cells = [...c.closest("table")!.querySelectorAll("td, th")], i = cells.indexOf(c);
      const to = cells[i + (e.shiftKey ? -1 : 1)];
      if (to) caretIn(to, true); else if (!e.shiftKey) tableOp("row");
    }
  });
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch {}

  root.append(bar, area, chips);
  wireRefs(root, ctx);
  // dopo una tabella o una linea in fondo resta sempre una riga vuota, per continuare a scrivere sotto
  const tail = () => { const l = area.lastElementChild; if (l && (l.tagName === "TABLE" || l.tagName === "HR")) { const p = document.createElement("p"); p.append(document.createElement("br")); area.append(p); } };
  area.addEventListener("input", tail);
  const set = (html: string) => { area.innerHTML = sanitize(html); tail(); linkify(area, ctx.base); renderChips(); };
  set(opts.html);
  return {
    root, area,
    html: () => sanitize(area.innerHTML),
    text: () => plain(area.innerHTML),
    set,
    focus: () => { area.focus(); const r = document.createRange(); r.selectNodeContents(area); r.collapse(false); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); },
  };
}

/** Mostra un contenuto salvato (sola lettura) con i riferimenti collegati. */
export function renderRich(html: string, ctx: RefCtx, cls = "rich"): HTMLElement {
  const d = el("div", cls); d.innerHTML = sanitize(html); linkify(d, ctx.base); return d;
}
