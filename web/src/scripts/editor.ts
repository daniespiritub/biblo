// Editor di testo per le note e il quaderno: formattazione essenziale, riferimenti biblici riconosciuti
// mentre si scrive (con anteprima del versetto), HTML sempre ripulito prima di salvarlo o mostrarlo.
import { unseal } from "../lib/protect";
import { findRefs, refKey, type Ref } from "../lib/refs";

export interface EdText {
  bold: string; italic: string; underline: string; heading: string; bullets: string; numbers: string; quote: string; clear: string;
  refs: string; open: string; loading: string; noText: string;
}
export const ED_T: Record<"it" | "es" | "en", EdText> = {
  it: {
    bold: "Grassetto (Ctrl+B)", italic: "Corsivo (Ctrl+I)", underline: "Sottolineato (Ctrl+U)", heading: "Titoletto",
    bullets: "Elenco puntato", numbers: "Elenco numerato", quote: "Citazione", clear: "Togli la formattazione",
    refs: "Riferimenti in questa nota", open: "Apri nella Bibbia", loading: "Carico il testo…",
    noText: "Testo non disponibile in questa edizione: apri il passo per leggerlo.",
  },
  es: {
    bold: "Negrita (Ctrl+B)", italic: "Cursiva (Ctrl+I)", underline: "Subrayado (Ctrl+U)", heading: "Subtítulo",
    bullets: "Lista con viñetas", numbers: "Lista numerada", quote: "Cita", clear: "Quitar el formato",
    refs: "Citas en esta nota", open: "Abrir en la Biblia", loading: "Cargando el texto…",
    noText: "Texto no disponible en esta edición: abre el pasaje para leerlo.",
  },
  en: {
    bold: "Bold (Ctrl+B)", italic: "Italic (Ctrl+I)", underline: "Underline (Ctrl+U)", heading: "Subheading",
    bullets: "Bulleted list", numbers: "Numbered list", quote: "Quote", clear: "Clear formatting",
    refs: "References in this note", open: "Open in the Bible", loading: "Loading the text…",
    noText: "Text not available in this edition: open the passage to read it.",
  },
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};

// ---------------------------------------------------------------- pulizia dell'HTML
const KEEP: Record<string, string> = {
  B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", P: "p", DIV: "p", BR: "br",
  H1: "h3", H2: "h3", H3: "h3", H4: "h3", H5: "h3", H6: "h3", UL: "ul", OL: "ol", LI: "li", BLOCKQUOTE: "blockquote",
};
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
      if (tag) { const x = document.createElement(tag); to.appendChild(x); if (tag !== "br") walk(e, x); }
      else walk(e, to);   // tag non ammesso (span, a, font…): resta il contenuto
    }
  };
  walk(src, out);
  // il testo libero al primo livello va in paragrafi (un <br> al primo livello chiude la riga)
  const BLOCK = new Set(["P", "H3", "UL", "OL", "BLOCKQUOTE"]);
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
  out.querySelectorAll("p, h3, blockquote, li, strong, em, u").forEach((e) => { if (!e.childNodes.length) e.remove(); });
  // niente paragrafi vuoti in coda
  while (out.lastChild && out.lastChild.nodeType === 1 && !out.lastChild.textContent?.trim() && (out.lastChild as Element).tagName !== "BR") out.lastChild.remove();
  return out.innerHTML;
}

/** Testo semplice (per ricerca, anteprime ed esportazione). */
export function plain(html: string): string {
  const d = document.createElement("div");
  d.innerHTML = sanitize(html).replace(/<br>/g, "\n").replace(/<\/(p|h3|li|blockquote)>/g, "\n");
  return (d.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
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
    if (e.tagName === "H3") out.push(`### ${inline(e)}`);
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
  const btns: [string, string, string, () => void, string?][] = [
    ["B", T.bold, "b", () => exec("bold"), "bold"],
    ["I", T.italic, "i", () => exec("italic"), "italic"],
    ["U", T.underline, "u", () => exec("underline"), "underline"],
    ["T", T.heading, "h", () => block("h3")],
    ["•", T.bullets, "ul", () => exec("insertUnorderedList"), "insertUnorderedList"],
    ["1.", T.numbers, "ol", () => exec("insertOrderedList"), "insertOrderedList"],
    ["❝", T.quote, "q", () => block("blockquote")],
    ["⌫", T.clear, "x", () => { exec("removeFormat"); exec("formatBlock", "p"); }],
  ];
  const stateBtns: [HTMLButtonElement, string][] = [];
  for (const [txt, title, cls, fn, state] of btns) {
    const b = el("button", "rte-btn rte-" + cls, txt); b.type = "button"; b.title = title; b.setAttribute("aria-label", title);
    b.addEventListener("mousedown", (e) => e.preventDefault());   // non perdere la selezione
    b.addEventListener("click", fn);
    if (state) { b.setAttribute("aria-pressed", "false"); stateBtns.push([b, state]); }
    bar.append(b);
  }
  const refreshBar = () => {
    if (!area.contains(getSelection()?.anchorNode ?? null)) return;
    const inRef = !!getSelection()?.anchorNode?.parentElement?.closest("a.vref");
    for (const [b, s] of stateBtns) b.setAttribute("aria-pressed", String(document.queryCommandState(s) && !(s === "underline" && inRef)));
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
    const blk = (node.parentElement?.closest("p, div, h3, li, blockquote") ?? area) as HTMLElement;
    if (blk.tagName === "LI") return;
    const before = (node.textContent ?? "").slice(0, sel.anchorOffset);
    const pre = document.createRange(); pre.selectNodeContents(blk); pre.setEnd(node, sel.anchorOffset);
    if (pre.toString() !== before) return;   // non è l'inizio della riga
    const rule = ({ "-": "ul", "*": "ul", "1.": "ol", ">": "q", "##": "h" } as Record<string, string>)[before];
    if (!rule) return;
    e.preventDefault();
    const r = document.createRange(); r.setStart(node, 0); r.setEnd(node, before.length);
    sel.removeAllRanges(); sel.addRange(r);
    document.execCommand("delete");
    if (rule === "ul") document.execCommand("insertUnorderedList");
    else if (rule === "ol") document.execCommand("insertOrderedList");
    else document.execCommand("formatBlock", false, rule === "q" ? "blockquote" : "h3");
    changed(); refreshBar();
  });
  area.addEventListener("input", () => {
    if (!area.textContent?.trim() && !area.querySelector("li")) area.innerHTML = "";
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
    if (e.key === "Tab" && getSelection()?.anchorNode?.parentElement?.closest("li")) { e.preventDefault(); document.execCommand(e.shiftKey ? "outdent" : "indent"); }
  });
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch {}

  root.append(bar, area, chips);
  wireRefs(root, ctx);
  const set = (html: string) => { area.innerHTML = sanitize(html); linkify(area, ctx.base); renderChips(); };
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
