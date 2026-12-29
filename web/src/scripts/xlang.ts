// Interfaccia in altre lingue (oltre a italiano, spagnolo e inglese). Le pagine inglesi si traducono sul dispositivo
// con un file di traduzione (/i18n/<codice>.json): si sostituiscono solo le frasi dell'interfaccia presenti nel
// catalogo (menù, pulsanti, spiegazioni). Testi biblici, testi delle fonti e contenuti dell'utente non si toccano:
// i loro contenitori sono elencati in lib/xlang-skip.json, e vale anche l'attributo HTML translate="no".
// Una frase che manca nel file resta in inglese.
import SKIP_LIST from "../lib/xlang-skip.json";

interface Pack { post?: Record<string, string>; lang: string; name: string; dir?: "ltr" | "rtl"; status?: "provisional" | "reviewed"; note?: string; guide?: string; t: Record<string, string> }

const root = document.documentElement;
const code = root.dataset.xl;
const SKIP = (SKIP_LIST as string[]).join(",");
const ATTRS = ["title", "placeholder", "aria-label", "alt"];
const NEVER = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT", "TEMPLATE", "svg"]);

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let T: Record<string, string> = {};
// correzioni dopo la sostituzione dei numeri («约翰1书» -> «约翰一书»): campo "post" del file di traduzione
let POST: [string, string][] = [];
const fix = (v: string) => { for (const [a, b] of POST) if (v.includes(a)) v = v.split(a).join(b); return v; };
// frasi con parti variabili ({0}, {1}…): espressioni regolari, raggruppate per l'inizio fisso della frase
const PAT = new Map<string, { re: RegExp; out: string }[]>();
const ANY: { re: RegExp; out: string }[] = [];

function compile() {
  for (const [k, v] of Object.entries(T)) {
    if (!/\{\d\}/.test(k) || !v) continue;
    const parts = k.split(/\{(\d)\}/);
    let src = "^", names: number[] = [];
    parts.forEach((p, i) => { if (i % 2) { names.push(+p); src += "(.{1,160}?)"; } else src += esc(p); });
    const re = new RegExp(src + "$");
    let out = v;
    // il segnaposto {i} della traduzione prende il valore del gruppo corrispondente
    const order = names;
    const item = { re, out: out.replace(/\{(\d)\}/g, (_, d) => `\u0000${order.indexOf(+d)}\u0000`) };
    const head = parts[0].slice(0, 2);
    if (head.length < 2) ANY.push(item);
    else (PAT.get(head) ?? PAT.set(head, []).get(head)!).push(item);
  }
}

/** traduzione esatta (le cifre contano come {n}), o null */
function exact(s: string): string | null {
  if (!s || s.length > 2000) return null;
  const hit = T[s];
  if (hit) return hit;
  // nome proprio di un libro numerato («1 John» -> «约翰一书»), seguito da capitolo e versetti
  const r = /^([123] \p{L}[\p{L} ]*?)(?: (\d[\d,:.;–\- ]*))?$/u.exec(s);
  if (r && T[r[1]]) return T[r[1]] + (r[2] ? " " + r[2] : "");
  if (/\d/.test(s)) {
    const nums = s.match(/\d+/g)!;
    const v = T[s.replace(/\d+/g, "{n}")];
    // {n} prende i numeri nell'ordine della frase inglese; {n1}, {n2}… scelgono il numero, se la lingua cambia l'ordine
    if (v) { let i = 0; return v.replace(/\{n(\d?)\}/g, (_, d) => (d ? nums[+d - 1] : nums[i++]) ?? ""); }
  }
  return null;
}

/** traduzione di una frase (già normalizzata), anche con parti variabili, o null */
function look(s: string, depth = 0): string | null {
  const e = exact(s);
  if (e || !s) return e;
  if (s.length < 300) {
    for (const p of [...(PAT.get(s.slice(0, 2)) ?? []), ...ANY]) {
      const m = p.re.exec(s);
      if (!m) continue;
      return p.out.replace(/\u0000(\d+)\u0000/g, (_, i) => {
        const g = m[+i + 1] ?? "";
        return (depth < 2 && look(g, depth + 1)) || g;
      });
    }
  }
  if (depth < 3) { const c = compose(s, depth); if (c) return c; }
  // riferimenti «John 7,47–49»: si traduce il nome del libro
  const r = /^(.+?) (\d[\d,:.;–\- ]*)$/.exec(s);
  if (r) { const b = exact(r[1]); if (b) return b + " " + r[2]; }
  // titoli composti «Giovanni 3 · Biblo», «Fonte · licenza»
  if (depth < 2 && s.includes(" · ")) {
    const segs = s.split(" · ");
    const tr = segs.map((x) => look(x, depth + 1));
    if (tr.some(Boolean)) return segs.map((x, i) => tr[i] || x).join(" · ");
  }
  return null;
}

/** frasi composte di parti note: «— damaged letter», «Mode:», «Strong's number: G3056»,
 *  «Pentateuch (Genesis–Deuteronomy)», «Together with: Images, Dictionary» */
function compose(s: string, depth: number): string | null {
  const sub = (x: string) => look(x, depth + 1);
  // simboli all'inizio o alla fine (→ ↗ ← ✎ + — ·), segni di punteggiatura finali
  const m = /^([^\p{L}\p{N}«“"(]*(?:文A )?)(.*?)([\s:.,;…→↗←»”"]*)$/u.exec(s);
  if (m && (m[1] || m[3]) && m[2] && m[2] !== s) { const v = sub(m[2]); if (v) return m[1] + v + m[3]; }
  // «etichetta: valore»
  const lv = /^([^:]{2,60}): (.+)$/.exec(s);
  if (lv) { const l = exact(lv[1]); if (l) return l + ": " + (sub(lv[2]) ?? lv[2]); }
  // «nome (precisazione)»
  const pr = /^(.+?) \((.+)\)$/.exec(s);
  if (pr) { const a = sub(pr[1]); if (a) return a + " (" + (sub(pr[2]) ?? pr[2]) + ")"; }
  // elenchi «A, B, C» e intervalli «A–B»: solo se si traduce almeno metà delle parti
  for (const sep of [", ", "–"]) {
    if (!s.includes(sep)) continue;
    const parts = s.split(sep), tr = parts.map((x) => sub(x.trim()));
    if (tr.filter(Boolean).length * 2 >= parts.length) return parts.map((x, i) => tr[i] ?? x).join(sep);
  }
  return null;
}

/** true se l'elemento (o un suo antenato) contiene testi da non tradurre */
function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    const tr = e.getAttribute("translate");
    if (tr === "yes") return false;
    if (tr === "no" || NEVER.has(e.tagName) || e.isContentEditable || (SKIP && e.matches(SKIP))) return true;
  }
  return false;
}

const lastText = new WeakMap<Node, string>();
// frasi mostrate senza traduzione (per completare il catalogo: window.__xlMiss)
const MISS = new Set<string>();
(window as any).__xlMiss = MISS;
const lastAttr = new WeakMap<Element, Record<string, string>>();

function doText(n: Text) {
  const raw = n.data;
  if (lastText.get(n) === raw || !/\p{L}/u.test(raw)) return;
  const s = norm(raw);
  let v = look(s);
  if (!v && s.length < 300 && !/^https?:/.test(s)) MISS.add(s);
  if (v && v !== s) {
    v = fix(v);
    const lead = raw.match(/^\s*/)![0], tail = raw.match(/\s*$/)![0];
    n.data = lead + v + tail;
  }
  lastText.set(n, n.data);
}

function doAttrs(el: Element, strict = false) {
  const seen = lastAttr.get(el) ?? {};
  for (const a of strict ? ["title", "aria-label"] : ATTRS) {
    const raw = el.getAttribute(a);
    if (!raw || seen[a] === raw) continue;
    const v = strict ? exact(norm(raw)) : look(norm(raw));
    if (v) el.setAttribute(a, fix(v));
    seen[a] = el.getAttribute(a)!;
  }
  if (!strict && el instanceof HTMLInputElement && /^(button|submit|reset)$/.test(el.type) && el.value) {
    const v = look(norm(el.value)); if (v) el.value = v;
  }
  lastAttr.set(el, seen);
}

// dentro i testi da non tradurre restano traducibili solo i suggerimenti dell'interfaccia (title, aria-label),
// e solo se corrispondono esattamente a una frase del catalogo
function tooltips(el: Element) {
  if (NEVER.has(el.tagName)) return;
  doAttrs(el, true);
  el.querySelectorAll("[title],[aria-label]").forEach((x) => doAttrs(x, true));
}

function walk(start: Node) {
  if (start.nodeType === 3) { if (!skipped(start.parentElement)) doText(start as Text); return; }
  if (start.nodeType !== 1) return;
  if (skipped(start as Element)) { tooltips(start as Element); return; }
  doAttrs(start as Element);
  const w = document.createTreeWalker(start, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
      const e = n as Element;
      if (e.getAttribute("translate") === "yes") return NodeFilter.FILTER_ACCEPT;
      if (e.getAttribute("translate") === "no" || NEVER.has(e.tagName) || (SKIP && e.matches(SKIP))) { tooltips(e); return NodeFilter.FILTER_REJECT; }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) doText(n as Text); else doAttrs(n as Element);
  }
}

function notice(p: Pack) {
  if (p.status === "reviewed" || !p.note) return;
  const main = document.getElementById("main");
  if (!main || document.querySelector(".xl-note")) return;
  const box = document.createElement("p"); box.className = "xl-note"; box.setAttribute("translate", "no"); box.lang = p.lang;
  box.append(p.note + " ");
  if (p.guide) {
    const a = document.createElement("a"); a.href = p.guide; a.rel = "noopener"; a.target = "_blank"; a.textContent = "↗";
    a.setAttribute("aria-label", p.guide); box.append(a);
  }
  main.prepend(box);
}

function langMenu(p: Pack) {
  const sum = document.querySelector(".langsel summary");
  if (sum) sum.textContent = p.lang.toUpperCase();
  document.querySelectorAll(".langsel [aria-current]").forEach((x) => x.removeAttribute("aria-current"));
  document.querySelector(`.langsel [data-setlang="${p.lang}"]`)?.setAttribute("aria-current", "true");
}

async function start(c: string) {
  const done = () => root.classList.remove("xl-wait");
  let p: Pack;
  try {
    p = await ((window as any).__xl ?? fetch(`/i18n/${c}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
  } catch { done(); return; }
  T = p.t || {};
  POST = Object.entries(p.post || {});
  compile();
  // per gli script che confrontano ciò che l'utente scrive con le etichette inglesi (comandi, ricerca)
  (window as any).__xlLook = (x: string) => look(norm(x)) ?? x;
  (window as any).__xlT = T;   // lib/refs.ts: nomi dei libri in questa lingua
  root.lang = p.lang; if (p.dir) root.dir = p.dir;
  walk(document.querySelector("title")!);
  walk(document.body);
  langMenu(p); notice(p);
  done();
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "childList") m.addedNodes.forEach((n) => walk(n));
      else if (m.type === "characterData") { const n = m.target as Text; if (!skipped(n.parentElement)) doText(n); }
      else if (m.type === "attributes") doAttrs(m.target as Element, skipped(m.target as Element));
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

if (code) start(code);
