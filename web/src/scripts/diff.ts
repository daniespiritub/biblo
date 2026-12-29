// Differenze tra edizioni nella stessa lingua: per ogni lingua con almeno due edizioni visibili si sceglie una base
// e nelle altre si evidenziano le parole diverse (aggiunte o cambiate) e, con «‸», le parole della base che mancano.
// Confronto parola per parola (sottosequenza comune più lunga), calcolato nel browser; nessun dato aggiunto.

const UI = (["es", "en"] as const).find((l) => l === (document.documentElement.dataset.ui || "")) ?? "it";
const TX = {
  it: {
    toggle: "Evidenzia le differenze", strict: "Conta anche accenti, maiuscole e grafia antica",
    base: "Base", lang: (l: string) => l, info: "Si confrontano solo edizioni nella stessa lingua: parola per parola, rispetto alla base.",
    none: "Per confrontare servono almeno due edizioni visibili nella stessa lingua (per esempio SBLGNT e Tischendorf, o Diodati e Riveduta).",
    missing: (w: string) => `Manca rispetto alla base: «${w}»`, base_has: (w: string) => `Diversa: nella base «${w}»`, added: "Diversa o aggiunta rispetto alla base", baseTag: "base",
    legendAdd: "parola diversa o aggiunta", legendOm: "parole della base assenti",
  },
  es: {
    toggle: "Resaltar diferencias", strict: "Contar también acentos, mayúsculas y grafía antigua",
    base: "Base", lang: (l: string) => l, info: "Solo se comparan ediciones del mismo idioma: palabra por palabra, respecto a la base.",
    none: "Para comparar hacen falta al menos dos ediciones visibles del mismo idioma (por ejemplo SBLGNT y Tischendorf, o RV1909 y RV1865).",
    missing: (w: string) => `Falta respecto a la base: «${w}»`, base_has: (w: string) => `Distinta: en la base «${w}»`, added: "Distinta o añadida respecto a la base", baseTag: "base",
    legendAdd: "palabra distinta o añadida", legendOm: "palabras de la base ausentes",
  },
  en: {
    toggle: "Highlight differences", strict: "Also count accents, capitals and old spelling",
    base: "Base", lang: (l: string) => l, info: "Only editions in the same language are compared: word by word, against the base.",
    none: "To compare, you need at least two visible editions in the same language (for example SBLGNT and Tischendorf, or KJVA and ASV).",
    missing: (w: string) => `Missing compared to the base: “${w}”`, base_has: (w: string) => `Different: the base has “${w}”`, added: "Different or added compared to the base", baseTag: "base",
    legendAdd: "different or added word", legendOm: "base words missing",
  },
}[UI];

const SKIP = ".vn, .part, details, sup, .fn, .note, .df-om, .cmp-top, .cmp-own, .cmp-absent, button, .tag, .colhead";
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}’ʼ'᾽]*/gu;

interface Tok { node: Text; start: number; end: number; key: string; text: string }

const loose = (w: string) => {
  let k = w.normalize("NFD").replace(/[\p{M}’ʼ'᾽]/gu, "").toLowerCase().replace(/ς/g, "σ");
  // greco: ny efelcistico (ἑώρακεν / ἑώρακε) e οὕτως / οὕτω sono grafia, non varianti
  if (/[α-ω]/.test(k)) { if (k.length > 3 && /(ε|ι)ν$/.test(k)) k = k.slice(0, -1); if (k === "ουτωσ") k = "ουτω"; }
  return k;
};
const strictKey = (w: string) => w.normalize("NFC");

function tokens(container: HTMLElement, strict: boolean): Tok[] {
  const out: Tok[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => ((n.parentElement?.closest(SKIP) && container.contains(n.parentElement.closest(SKIP))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    for (const m of node.data.matchAll(WORD)) out.push({ node, start: m.index!, end: m.index! + m[0].length, text: m[0], key: strict ? strictKey(m[0]) : loose(m[0]) });
  }
  return out;
}

/** Allineamento: per ogni parola dell'altra edizione, true se è comune con la base; e le parole della base mancanti, per posizione. */
function align(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const same = new Array<boolean>(m).fill(false);
  const missing = new Map<number, number[]>();   // posizione in b -> indici di a mancanti prima di essa
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { same[j] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { missing.set(j, [...(missing.get(j) ?? []), i]); i++; }
    else j++;
  }
  while (i < n) { missing.set(m, [...(missing.get(m) ?? []), i]); i++; }
  return { same, missing, common: L[0][0] };
}

export function clearMarks(root: HTMLElement) {
  root.querySelectorAll(".df-om").forEach((x) => x.remove());
  root.querySelectorAll("mark.df").forEach((mk) => mk.replaceWith(...mk.childNodes));
  root.querySelectorAll(".df-base").forEach((x) => x.classList.remove("df-base"));
  root.normalize();
}

/** Evidenzia in `other` le differenze rispetto a `base`. */
export function markPair(base: HTMLElement, other: HTMLElement, strict: boolean) {
  const A = tokens(base, strict), B = tokens(other, strict);
  if (!A.length || !B.length) return;
  const { same, missing } = align(A.map((t) => t.key), B.map((t) => t.key));
  // marcatori di omissione (prima di inserirli si calcolano le posizioni: i nodi di testo cambiano dopo)
  const oms: [Tok | null, string][] = [];
  for (const [pos, idx] of missing) oms.push([B[pos] ?? null, idx.map((k) => A[k].text).join(" ")]);
  // parole diverse: si avvolgono dall'ultima alla prima, così gli indici nei nodi restano validi
  const byNode = new Map<Text, Tok[]>();
  B.forEach((t, k) => { if (!same[k]) byNode.set(t.node, [...(byNode.get(t.node) ?? []), t]); });
  const wrapped = new Map<Tok, HTMLElement>();
  for (const [node, list] of byNode) {
    // parole consecutive diverse nello stesso nodo: un solo segno
    const runs: Tok[][] = [];
    for (const t of list) { const last = runs[runs.length - 1]; if (last && /^\s*$/.test(node.data.slice(last[last.length - 1].end, t.start)) && B.indexOf(t) === B.indexOf(last[last.length - 1]) + 1) last.push(t); else runs.push([t]); }
    for (const run of runs.reverse()) {
      const s = run[0].start, e = run[run.length - 1].end;
      const mid = node.splitText(s); mid.splitText(e - s);
      const mk = document.createElement("mark"); mk.className = "df"; mk.title = TX.added;
      mid.replaceWith(mk); mk.append(mid);
      for (const t of run) wrapped.set(t, mk);
    }
  }
  for (const [before, words] of oms) {
    // sostituzione: la parola nella stessa posizione è già evidenziata; basta dire che cosa ha la base
    const repl = before && wrapped.get(before);
    if (repl && repl.firstChild && (repl.textContent ?? "").startsWith(before!.text)) {
      repl.title = TX.base_has(words); repl.classList.add("df-sub");
      continue;
    }
    const om = document.createElement("span"); om.className = "df-om"; om.textContent = "‸"; om.title = TX.missing(words);
    om.setAttribute("aria-label", TX.missing(words)); om.tabIndex = 0;
    if (before) {
      const anchor = wrapped.get(before);
      if (anchor) anchor.before(om);
      else {
        // la parola successiva non è stata toccata: il suo nodo può essere stato diviso, si cerca per posizione
        const n = before.node;
        if (n.isConnected && n.data.length >= before.end && n.data.slice(before.start, before.end) === before.text) { const rest = n.splitText(before.start); rest.before(om); }
        else n.parentNode?.insertBefore(om, n);
      }
    } else {
      const last = other.querySelectorAll(".txt");
      (last[last.length - 1] ?? other).append(" ", om);
    }
  }
}

// ---------------------------------------------------------------- lettore
const reader = document.querySelector<HTMLElement>(".reader");
if (reader) initReader(reader);

function initReader(reader: HTMLElement) {
  const KEY = "diff";
  type St = { on: boolean; strict: boolean; base: Record<string, string> };
  let st: St = { on: false, strict: false, base: {} };
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const names = (() => { try { return new Intl.DisplayNames([UI], { type: "language" }); } catch { return null; } })();
  const langName = (l: string) => { try { return names?.of(l) ?? l; } catch { return l; } };

  const bar = document.createElement("div"); bar.className = "dfbar";
  const lab = document.createElement("label"); lab.className = "dftoggle";
  const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = st.on;
  lab.append(cb, " " + TX.toggle);
  const opts = document.createElement("div"); opts.className = "dfopts";
  bar.append(lab, opts);
  const slot = document.getElementById("rb-diff");
  if (slot) slot.append(bar); else reader.before(bar);

  const visibleCells = (row: Element) => [...row.querySelectorAll<HTMLElement>(":scope > .cell[data-ed]")]
    .filter((c) => !c.classList.contains("colhead") && !reader.classList.contains("off-" + c.dataset.ed));
  const langOf = (c: HTMLElement) => (c.lang || c.closest("[lang]")?.getAttribute("lang") || "").split("-")[0];

  // edizioni visibili per lingua (dall'intestazione delle colonne e dalle righe)
  function groups() {
    const by = new Map<string, Map<string, string>>();   // lingua -> ed -> sigla
    for (const row of reader.querySelectorAll(".row[id^='v']")) for (const c of visibleCells(row)) {
      const l = langOf(c); if (!l) continue;
      if (!by.has(l)) by.set(l, new Map());
      by.get(l)!.set(c.dataset.ed!, c.dataset.sig || c.dataset.ed!);
    }
    return new Map([...by].filter(([, m]) => m.size >= 2));
  }

  let observer: MutationObserver | null = null;
  let lastCls = reader.className.split(/\s+/).filter((c) => c.startsWith("off-")).sort().join(" ");
  const colObs = new MutationObserver(() => {
    const now = reader.className.split(/\s+/).filter((c) => c.startsWith("off-")).sort().join(" ");
    if (now !== lastCls) { lastCls = now; later(); }
  });
  let timer = 0;
  function run() {
    observer?.disconnect(); colObs.disconnect();
    clearMarks(reader);
    reader.classList.toggle("df-on", st.on);
    const G = groups();
    renderOpts(G);
    if (st.on) {
      for (const row of reader.querySelectorAll(".row[id^='v']")) {
        const cells = visibleCells(row);
        const byLang = new Map<string, HTMLElement[]>();
        for (const c of cells) { const l = langOf(c); if (G.has(l)) byLang.set(l, [...(byLang.get(l) ?? []), c]); }
        for (const [l, list] of byLang) {
          if (list.length < 2) continue;
          const base = list.find((c) => c.dataset.ed === st.base[l]) ?? list[0];
          base.classList.add("df-base");
          for (const c of list) if (c !== base) markPair(base, c, st.strict);
        }
      }
    }
    observer?.observe(reader, { childList: true, subtree: true });
    colObs.observe(reader, { attributes: true, attributeFilter: ["class"] });
  }

  function renderOpts(G: Map<string, Map<string, string>>) {
    opts.replaceChildren();
    if (!st.on) return;
    if (!G.size) { const p = document.createElement("span"); p.className = "dfnone"; p.textContent = TX.none; opts.append(p); return; }
    for (const [l, eds] of G) {
      const wrap = document.createElement("label"); wrap.className = "dfbase";
      const sel = document.createElement("select");
      for (const [id, sig] of eds) { const o = document.createElement("option"); o.value = id; o.textContent = sig; sel.append(o); }
      sel.value = eds.has(st.base[l]) ? st.base[l] : [...eds.keys()][0];
      sel.onchange = () => { st.base[l] = sel.value; save(); run(); };
      wrap.append(`${TX.base} (${langName(l)}) `, sel);
      opts.append(wrap);
    }
    const sl = document.createElement("label"); sl.className = "dfstrict";
    const sc = document.createElement("input"); sc.type = "checkbox"; sc.checked = st.strict;
    sc.onchange = () => { st.strict = sc.checked; save(); run(); };
    sl.append(sc, " " + TX.strict);
    const legend = document.createElement("span"); legend.className = "dflegend";
    const m = document.createElement("mark"); m.className = "df"; m.textContent = "abc";
    const o = document.createElement("span"); o.className = "df-om"; o.textContent = "‸";
    legend.append(m, ` ${TX.legendAdd} · `, o, ` ${TX.legendOm}`);
    legend.title = TX.info;
    opts.append(sl, legend);
  }

  // le edizioni della biblioteca arrivano dopo (nuove celle); le colonne si mostrano e nascondono con le classi del lettore
  const later = () => { clearTimeout(timer); timer = window.setTimeout(run, 150); };
  observer = new MutationObserver((list) => {
    if (list.some((m) => [...m.addedNodes].some((n) => n instanceof HTMLElement && (n.classList.contains("cell") || n.classList.contains("row"))))) later();
  });
  cb.onchange = () => { st.on = cb.checked; save(); run(); };
  run();
  (window as any).__diff = { get on() { return st.on; }, get strict() { return st.strict; }, base: (l: string) => st.base[l] };
}
