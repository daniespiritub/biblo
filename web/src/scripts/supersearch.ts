// Ricerca nelle altre fonti, insieme alla ricerca nella Bibbia: commentari e dizionari storici (con l'indice
// /indice-fonti, lib/ftindex.ts) e appunti personali (quaderno, note sui versetti, Apunti: solo nel browser).
// Dall'indice si scaricano solo i file delle parole cercate; i testi si scaricano a pagine, quando si mostrano.
import { ftDecode, ftFold, ftMatch, ftParse, ftShard, ftText, type FtTerm } from "../lib/ftindex";
import { dictShard } from "../lib/dict";
import { shardOf } from "../lib/shard";
import { CT } from "../lib/com-i18n";
import { S } from "../lib/search-i18n";
import { load as loadStore } from "./store";
import { loadA } from "./apuntes-store";

type Lang = "it" | "es" | "en";
export interface XCfg { lang: Lang; chapterBase: string; dictBase: string; studyBase: string; worksBase: string; lexBase: string; works: Record<string, { sigla: string; titolo: string }>; books: Record<string, { name: string; slug: string }> }
export interface XQuery { q: string; mode: string; whole: boolean; rx: RegExp | null; inScope: (osis: string) => boolean; src: { coms: boolean; dicts: boolean; notes: boolean; works: boolean; lex: boolean } }
interface Meta { v: 1; ch: [string, number][]; coms: string[]; dicts: string[]; keys: [string, string][] }
type Shard = { c: Record<string, string>; d: Record<string, string> };
interface Meta2 { v: 1; works: string[]; op: [number, string][]; lx: string[]; lxs: string[] }
type Shard2 = { o: Record<string, string>; l: Record<string, string> };
type SrcRow = [string, string, string, number, Record<string, string>, Record<string, string>];
interface Hit { ref: string; href: string; src: string; snip: string; title?: string; extra?: { label: string; href?: string; open?: () => void }; kind?: string; own?: boolean; doc?: number }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const WORD = /[\p{L}\p{M}]+/gu;

// ---------------------------------------------------------------- dati (con cache)
let metaP: Promise<Meta> | null = null;
const meta = () => (metaP ??= fetch("/indice-fonti/meta.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
const shards = new Map<number, Promise<Shard>>();
const shard = (n: number) => {
  if (!shards.has(n)) shards.set(n, fetch(`/indice-fonti/${n}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
  const p = shards.get(n)!; p.catch(() => shards.delete(n)); return p;
};
const chapters = new Map<string, Promise<Record<string, unknown>>>();
const chapterData = (osis: string, c: number) => {
  const k = `${osis}.${c}`;
  if (!chapters.has(k)) { if (chapters.size > 40) chapters.clear(); chapters.set(k, fetch(`/commenti/${osis.toLowerCase()}/${c}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))); }
  return chapters.get(k)!;
};
const dshards = new Map<number, Promise<Record<string, [string, string, string][]>>>();
const dictData = (key: string) => {
  const n = dictShard(key);
  if (!dshards.has(n)) dshards.set(n, fetch(`/dizionario-dati/${n}.json`).then((r) => r.json()).catch(() => ({})));
  return dshards.get(n)!.then((d) => d[key] ?? []);
};
// secondo indice (opere antiche e lessici, lib/ftbuild2.ts): si scarica solo se si cerca lì
let meta2P: Promise<Meta2> | null = null;
const meta2 = () => (meta2P ??= fetch("/indice-opere/meta.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
const shards2 = new Map<number, Promise<Shard2>>();
const shard2 = (n: number) => {
  if (!shards2.has(n)) shards2.set(n, fetch(`/indice-opere/${n}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
  const p = shards2.get(n)!; p.catch(() => shards2.delete(n)); return p;
};
type WPage = { sezioni: [string, string, string][] };
const jsonCache = new Map<string, Promise<any>>();
const getJSON = (url: string) => {
  if (!jsonCache.has(url)) { if (jsonCache.size > 60) jsonCache.clear(); const p = fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null); jsonCache.set(url, p); }
  return jsonCache.get(url)!;
};
/** pagina di un'opera (le opere grandi hanno le pagine in pacchi: indice.pacchi) */
async function workPage(id: string, f: string): Promise<WPage | null> {
  const idx = await getJSON(`/opere/${id}/indice.json`);
  const pk = idx?.pacchi?.[f];
  const d = await getJSON(`/opere/${id}/${pk ?? f}.json`);
  return pk ? d?.pagine?.[f] ?? null : d;
}
const lexEntry = (id: string) => getJSON(`/lessico-dati/${shardOf(id)}.json`).then((d) => d?.[id] ?? null);
const hundred = (s: string) => `${s[0]}${Math.floor(Number(s.slice(1)) / 100)}`;
const strongEntry = (s: string) => getJSON(`/strong-dati/${hundred(s)}.json`).then((d) => d?.[s] ?? null);
const lsjEntries = (s: string): Promise<[string, string, string][]> => (s[0] === "G" ? getJSON(`/lsj-dati/${hundred(s)}.json`).then((d) => d?.[s] ?? []) : Promise.resolve([]));

let srcP: Promise<Map<string, SrcRow>> | null = null;
const sources = () => (srcP ??= fetch("/fonti-commenti.json").then((r) => r.json()).then((rows: SrcRow[]) => new Map(rows.map((r) => [r[0], r]))).catch(() => new Map()));

/** documenti candidati dall'indice: doc -> fonti (bit). null = nessuna parola positiva cercabile */
async function candidates(part: "c" | "d" | "o" | "l", terms: FtTerm[], whole: boolean, any: boolean): Promise<Map<number, number> | null> {
  const pos = terms.filter((t) => !t.neg);
  if (!pos.length) return null;
  const postings = async (w: { w: string; prefix: boolean }) => {
    const out = new Map<number, number>();
    const pre = (w.prefix || !whole) && w.w.length >= 3;
    const sh: Record<string, string> = part === "o" || part === "l" ? (await shard2(ftShard(w.w)))[part] : (await shard(ftShard(w.w)))[part];
    const keys = pre ? Object.keys(sh).filter((k) => k.startsWith(w.w)) : sh[w.w] ? [w.w] : [];
    for (const k of keys) for (const [doc, m] of ftDecode(sh[k])) out.set(doc, (out.get(doc) ?? 0) | m);
    return out;
  };
  const and = (a: Map<number, number>, b: Map<number, number>) => {
    const out = new Map<number, number>();
    for (const [d, m] of a) { const x = m & (b.get(d) ?? 0); if (x) out.set(d, x); }
    return out;
  };
  let acc: Map<number, number> | null = null;
  for (const t of pos) {
    let cur: Map<number, number> | null = null;
    for (const w of t.words) { const p = await postings(w); cur = cur ? and(cur, p) : p; }
    if (!acc) acc = cur!;
    else if (any) { for (const [d, m] of cur!) acc.set(d, (acc.get(d) ?? 0) | m); }
    else acc = and(acc, cur!);
  }
  return acc;
}

/** testo semplice con le parole trovate evidenziate, intorno alla prima */
function snippet(plain: string, terms: FtTerm[], whole: boolean, any: boolean, rx: RegExp | null, len = 320): string | null {
  const spans: [number, number][] = [];
  if (rx) {
    rx.lastIndex = 0;
    for (const m of plain.matchAll(new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : rx.flags + "g"))) { if (!m[0]) break; spans.push([m.index!, m.index! + m[0].length]); }
    if (!spans.length) return null;
  } else {
    const toks: string[] = [], at: [number, number][] = [];
    for (const m of plain.matchAll(WORD)) { const w = ftFold(m[0]); if (!w) continue; toks.push(w); at.push([m.index!, m.index! + m[0].length]); }
    const marks = ftMatch(toks, terms, whole, any);
    if (!marks) return null;
    [...marks].sort((a, z) => a - z).forEach((i) => spans.push(at[i]));
  }
  const first = spans.length ? spans[0][0] : 0;
  let a = Math.max(0, first - Math.round(len * 0.35)), z = Math.min(plain.length, a + len);
  if (a > 0) { const sp = plain.indexOf(" ", a); if (sp >= 0 && sp < first) a = sp + 1; }
  if (z < plain.length) { const sp = plain.lastIndexOf(" ", z); if (sp > first) z = sp; }
  let out = a > 0 ? "… " : "", last = a;
  for (const [s, e] of spans) {
    if (e <= a || s >= z) continue;
    const s2 = Math.max(s, a), e2 = Math.min(e, z);
    out += esc(plain.slice(last, s2)) + "<mark>" + esc(plain.slice(s2, e2)) + "</mark>"; last = e2;
  }
  return out + esc(plain.slice(last, z)) + (z < plain.length ? " …" : "");
}

// ---------------------------------------------------------------- interfaccia
export function initSuper(C: XCfg) {
  const T = S[C.lang].x, CTT = CT[C.lang];
  const box = document.getElementById("xout")!, nav = document.getElementById("xnav")!;
  const loc = (r: Record<string, string>) => r[C.lang] ?? r.en ?? r.it;
  const sep = C.lang === "en" ? ":" : ",";
  let gen = 0;

  function group(id: string, title: string, note: string) {
    const sec = el("section", "xs"); sec.id = id;
    const h = el("h2", "xs-h"); h.append(el("span", undefined, title));
    const n = el("span", "xs-n", T.loading); h.append(n);
    if (note) h.append(el("span", "xs-note", note));
    const list = el("ol", "xs-list");
    const more = el("button", "ghost xs-more", T.more); more.type = "button"; more.hidden = true;
    sec.append(h, list, more); box.append(sec);
    return { sec, n, list, more };
  }

  function item(h: Hit) {
    const li = el("li");
    const head = el("div", "xs-top");
    const a = el("a", "ref", h.ref); a.href = h.href; head.append(a);
    if (h.own) a.setAttribute("translate", "no");   // voci dei dizionari e titoli scritti dall'utente
    if (h.href === "#" && h.extra?.open) { const f = h.extra.open; a.onclick = (e) => { e.preventDefault(); f(); }; }
    if (h.src) { const sg = el("span", "edtag xs-src", h.src); if (h.title) sg.title = h.title; head.append(sg); }
    if (h.kind) head.append(el("span", "xs-kind", h.kind));
    const p = el("p", "xs-snip"); if (h.kind === undefined) p.lang = "en"; p.innerHTML = h.snip;
    li.append(head, p);
    if (h.extra) {
      if (h.extra.href) { const x = el("a", "xs-open", h.extra.label + " →"); x.href = h.extra.href; li.append(x); }
      else if (h.extra.open) { const x = el("button", "linkbtn xs-open", h.extra.label); x.type = "button"; x.onclick = h.extra.open; li.append(x); }
    }
    return li;
  }

  /** mostra i risultati a pagine: si scaricano e si verificano i documenti candidati solo quando servono */
  /** onDone: quando tutti i candidati sono stati verificati, con tutti i risultati mostrati */
  function pager(g: ReturnType<typeof group>, docs: number[], fetchHits: (doc: number) => Promise<Hit[]>, my: number, onDone: (all: Hit[]) => void) {
    let pos = 0, buf: Hit[] = [];
    const all: Hit[] = [];
    const page = async () => {
      g.more.disabled = true;
      while (buf.length < 20 && pos < docs.length) {
        const batch = docs.slice(pos, pos + 6); pos += batch.length;
        const res = await Promise.all(batch.map(fetchHits));
        if (my !== gen) return;
        res.forEach((r) => buf.push(...r));
      }
      const take = buf.splice(0, 20);
      take.forEach((h) => g.list.append(item(h)));
      all.push(...take);
      g.more.disabled = false;
      g.more.hidden = !buf.length && pos >= docs.length;
      if (g.more.hidden) onDone(all);
    };
    g.more.onclick = page;
    return page();
  }

  async function run(Q: XQuery) {
    const my = ++gen;
    box.replaceChildren(); nav.replaceChildren(); nav.hidden = true;
    const any = Q.mode === "any";
    const terms = Q.rx ? [] : ftParse(Q.q, Q.mode);
    if (!terms.length && !Q.rx) return;
    const navItems: HTMLElement[] = [];
    const navAdd = (id: string, label: string) => {
      const a = el("a", "xs-jump", label); a.href = "#" + id; a.dataset.x = id;
      a.onclick = (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
      navItems.push(a);
      nav.replaceChildren(el("span", "xs-lab", T.inOther), ...navItems); nav.hidden = false;
    };
    /** numero definitivo dopo la verifica di tutti i candidati */
    const settle = (g: ReturnType<typeof group>, id: string, title: string, label: string | null) => {
      g.n.textContent = label ?? T.none;
      const a = navItems.find((x) => x.dataset.x === id);
      if (label) { if (a) a.textContent = `${title} · ${label}`; }
      else {
        if (a) { navItems.splice(navItems.indexOf(a), 1); a.remove(); if (!navItems.length) nav.hidden = true; }
        englishHint();
      }
    };
    // verifica necessaria (il numero dell'indice è un massimo): frasi, esclusioni, più parole in uno stesso passo
    const approx = terms.some((t) => t.neg || t.kind === "phrase") || (!any && terms.length > 1);
    let emptyIdx = 0, idxGroups = 0;
    // avviso «testi in inglese»: per chi legge in un'altra lingua (anche le lingue tradotte sul dispositivo, che usano le pagine inglesi)
    const notEn = C.lang !== "en" || !document.documentElement.lang.startsWith("en");
    const englishHint = () => {
      if (!notEn || ++emptyIdx < idxGroups) return;
      const p = el("p", "xs-hint", T.tryEnglish); box.prepend(p);
    };

    if (Q.rx && (Q.src.coms || Q.src.dicts || Q.src.works || Q.src.lex)) box.append(el("p", "xs-hint", T.regex));

    const tasks: Promise<void>[] = [];
    if (!Q.rx && Q.src.coms) tasks.push((async () => {
      idxGroups++;
      const g = group("xs-coms", T.coms, notEn ? T.english : "");
      try {
        const [M, src] = await Promise.all([meta(), sources()]);
        const cand = await candidates("c", terms, Q.whole, any);
        if (my !== gen) return;
        const docs = [...(cand ?? new Map())].filter(([d]) => Q.inScope(M.ch[d][0])).sort((a, z) => a[0] - z[0]);
        const maskOf = new Map(docs);
        g.n.textContent = docs.length ? T.chapters(docs.length, approx) : T.none;
        if (docs.length) navAdd("xs-coms", `${T.coms} · ${T.chapters(docs.length, approx)}`);
        const order = M.coms.map((id, i) => [id, i] as [string, number]).sort((a, z) => (src.get(a[0])?.[3] ?? 0) - (src.get(z[0])?.[3] ?? 0));
        await pager(g, docs.map(([d]) => d), async (doc) => {
          const [osis, c] = M.ch[doc], mask = maskOf.get(doc)!;
          const data = await chapterData(osis, c), b = C.books[osis];
          const out: (Hit & { k: number })[] = [];
          order.forEach(([id, bit], oi) => {
            if (!(mask & (1 << bit))) return;
            const sr = src.get(id);
            for (const [va, vz, html] of (data[id] as [number, number, string][] | undefined) ?? []) {
              const sn = snippet(ftText(html), terms, Q.whole, any, null);
              if (!sn) continue;
              const v = va > 0 ? va : 1;
              const ref = va === -1 ? `${b.name} · ${CTT.introBook}` : va === 0 ? `${b.name} ${c} · ${CTT.introChapter}` : `${b.name} ${c}${sep}${va}${vz !== va ? "–" + vz : ""}`;
              const href = `${C.chapterBase}${b.slug}/${c}/?com=${v}&fonte=${id}#v${v}`;
              out.push({ doc, ref, href, src: sr ? sr[1] : id, title: sr ? loc(sr[4]) : undefined, snip: sn, k: va * 100 + oi });
            }
          });
          // nel capitolo: per versetto (introduzioni prima), poi per commentario in ordine di data
          return out.sort((a, z) => a.k - z.k);
        }, my, (all) => settle(g, "xs-coms", T.coms, all.length ? T.chapters(new Set(all.map((h) => h.doc)).size, false) : null));
      } catch { if (my === gen) g.n.textContent = T.error; }
    })());

    if (!Q.rx && Q.src.dicts) tasks.push((async () => {
      idxGroups++;
      const g = group("xs-dicts", T.dicts, notEn ? T.english : "");
      try {
        const [M, src] = await Promise.all([meta(), sources()]);
        const cand = await candidates("d", terms, Q.whole, any);
        if (my !== gen) return;
        const docs = [...(cand ?? new Map())].sort((a, z) => a[0] - z[0]);
        const n = docs.reduce((s, [, m]) => { let k = 0; for (let x = m; x; x &= x - 1) k++; return s + k; }, 0);
        const maskOf = new Map(docs);
        const dApprox = terms.some((t) => t.neg || t.kind === "phrase");
        g.n.textContent = n ? T.entries(n, dApprox) : T.none;
        if (n) navAdd("xs-dicts", `${T.dicts} · ${T.entries(n, dApprox)}`);
        await pager(g, docs.map(([d]) => d), async (doc) => {
          const [key, title] = M.keys[doc], mask = maskOf.get(doc)!;
          const rows = await dictData(key);
          const out: Hit[] = [];
          for (const [id, h, html] of rows) {
            const bit = M.dicts.indexOf(id);
            if (bit < 0 || !(mask & (1 << bit))) continue;
            const sn = snippet(h + " — " + ftText(html), terms, Q.whole, any, null);
            if (!sn) continue;
            const sr = src.get(id);
            out.push({ own: true, ref: title, href: `${C.dictBase}#${encodeURIComponent(key)}`, src: sr ? sr[1] : id, title: sr ? loc(sr[4]) : undefined, snip: sn });
          }
          return out;
        }, my, (all) => settle(g, "xs-dicts", T.dicts, all.length ? T.entries(all.length, false) : null));
      } catch { if (my === gen) g.n.textContent = T.error; }
    })());

    if (!Q.rx && Q.src.works) tasks.push((async () => {
      idxGroups++;
      const g = group("xs-works", T.works, notEn ? T.english : "");
      try {
        const M = await meta2();
        const cand = await candidates("o", terms, Q.whole, any);
        if (my !== gen) return;
        const docs = [...(cand ?? new Map())].sort((a, z) => a[0] - z[0]);
        g.n.textContent = docs.length ? T.pages(docs.length, approx) : T.none;
        if (docs.length) navAdd("xs-works", `${T.works} · ${T.pages(docs.length, approx)}`);
        await pager(g, docs.map(([d]) => d), async (doc) => {
          const [wi, f] = M.op[doc], id = M.works[wi], w = C.works[id];
          const page = await workPage(id, f);
          const out: Hit[] = [];
          page?.sezioni.forEach(([path, name, html], i) => {
            if (!html) return;
            const sn = snippet(ftText(html), terms, Q.whole, any, null);
            if (!sn) return;
            // opera o volume (abbreviato: «ANF 3») + gli ultimi livelli (libro, capitolo, paragrafo)
            const segs = path.split("/");
            const ref = (segs.length > 1 ? [segs[0].split(" — ")[0], ...segs.slice(1).slice(-3)] : segs).join(" · ") || name;
            out.push({ doc, own: true, ref, href: `${C.worksBase}#${id}/${f}/${i}`, src: w?.sigla ?? id, title: w?.titolo, snip: sn });
          });
          return out;
        }, my, (all) => settle(g, "xs-works", T.works, all.length ? T.pages(new Set(all.map((h) => h.doc)).size, false) : null));
      } catch { if (my === gen) g.n.textContent = T.error; }
    })());

    if (!Q.rx && Q.src.lex) tasks.push((async () => {
      idxGroups++;
      const g = group("xs-lex", T.lex, notEn ? T.english : "");
      try {
        const M = await meta2();
        const cand = await candidates("l", terms, Q.whole, any);
        if (my !== gen) return;
        const docs = [...(cand ?? new Map())].sort((a, z) => a[0] - z[0]);
        const maskOf = new Map(docs);
        const lApprox = terms.some((t) => t.neg || t.kind === "phrase");
        g.n.textContent = docs.length ? T.lemmas(docs.length, lApprox) : T.none;
        if (docs.length) navAdd("xs-lex", `${T.lex} · ${T.lemmas(docs.length, lApprox)}`);
        await pager(g, docs.map(([d]) => d), async (doc) => {
          const id = M.lx[doc], mask = maskOf.get(doc)!;
          const e = await lexEntry(id);
          const nums: string[] = e?.strong ?? [id.replace(/[a-z]$/, "")];
          const head = `${e?.lemma ?? id}${e?.tr ? " (" + e.tr + ")" : ""} · ${id}`;
          const href = `${C.lexBase}${id}/`;
          const texts: [string, string][] = [];
          if (mask & 1 && e) texts.push(["def", (e.def as [string, string][]).map(([h, html]) => `${h} — ${ftText(html)}`).join(" ")]);
          if (mask & 2) {
            const xs = await Promise.all(nums.map(strongEntry));
            texts.push(["strong", xs.filter(Boolean).map((x: any) => [x.w, x.x, x.o, x.d, x.e, x.k].filter(Boolean).join(" ")).join(" ").replace(/\{([GH]\d+[a-z]?)\}/g, "$1")]);
          }
          if (mask & 4) {
            const xs = await Promise.all(nums.map(lsjEntries));
            texts.push(["lsj", xs.flat().map(([gr, gl, html]) => `${gr}, ${gl}: ${ftText(html)}`).join(" ")]);
          }
          const out: Hit[] = [];
          for (const [k, text] of texts) {
            const sn = snippet(text, terms, Q.whole, any, null);
            if (sn) out.push({ doc, own: true, ref: head, href, src: T.lexSrc[k] ?? k, snip: sn });
          }
          return out;
        }, my, (all) => settle(g, "xs-lex", T.lex, all.length ? T.lemmas(new Set(all.map((h) => h.doc)).size, false) : null));
      } catch { if (my === gen) g.n.textContent = T.error; }
    })());

    if (Q.src.notes) {
      const g = group("xs-notes", T.notes, "");
      const s = loadStore(), A = loadA();
      const hits: Hit[] = [];
      const test = (text: string) => snippet(text.replace(/\s+/g, " ").trim(), terms, Q.whole, any, Q.rx, 260);
      const refLabel = (ref: string) => { const [o, c, v] = ref.split("."); return `${C.books[o]?.name ?? o} ${c}${sep}${v === "tit" ? "tit." : v}`; };
      const refHref = (ref: string) => { const [o, c, v] = ref.split("."); return `${C.chapterBase}${C.books[o]?.slug ?? o.toLowerCase()}/${c}/#v${v === "tit" ? "0" : v}`; };
      const order = Object.keys(C.books);
      const verseNotes = Object.entries(s.notes).filter(([r]) => Q.inScope(r.split(".")[0]))
        .sort((a, z) => { const A2 = a[0].split("."), Z = z[0].split("."); return order.indexOf(A2[0]) - order.indexOf(Z[0]) || +A2[1] - +Z[1] || (parseInt(A2[2]) || 0) - (parseInt(Z[2]) || 0); });
      for (const [ref, n] of verseNotes) {
        const sn = test([n.t, ...n.tags].join(" "));
        if (sn) hits.push({ ref: refLabel(ref), href: refHref(ref), src: "", kind: T.verseNote, snip: sn, extra: { label: T.openNotebook, href: `${C.studyBase}#quaderno/n/${encodeURIComponent(ref)}` } });
      }
      for (const p of Object.values(s.pages).sort((a, z) => z.upd - a.upd)) {
        const sn = test([p.title, p.t, ...p.tags].join(" "));
        if (sn) hits.push({ own: true, ref: p.title || "—", href: `${C.studyBase}#quaderno/p/${encodeURIComponent(p.id)}`, src: "", kind: p.k === "d" ? T.diary : `${T.topic}${s.nbs[p.nb ?? ""] ? " · " + s.nbs[p.nb!].name : ""}`, snip: sn });
      }
      const openClips = () => window.dispatchEvent(new CustomEvent("apuntes:open"));
      for (const c of [...A.items].sort((a, z) => z.at - a.at)) {
        const sn = test([c.t, c.note ?? "", c.ref ?? ""].join(" "));
        if (sn) hits.push({ own: !!c.ref, ref: c.ref || T.clip, href: c.url || "#", src: c.sig ?? "", kind: T.clip, snip: sn, extra: { label: T.openClips, open: openClips } });
      }
      if (A.memo.trim()) { const sn = test(A.memo); if (sn) hits.push({ ref: T.memo, href: "#", src: "", kind: T.clip, snip: sn, extra: { label: T.openClips, open: openClips } }); }
      g.n.textContent = hits.length ? T.items(hits.length) : T.none;
      if (hits.length) navAdd("xs-notes", `${T.notes} · ${T.items(hits.length)}`);
      let shown = 0;
      const page = () => { hits.slice(shown, shown + 20).forEach((h) => g.list.append(item(h))); shown += 20; g.more.hidden = shown >= hits.length; };
      g.more.onclick = page; page();
    }
    await Promise.all(tasks);
  }

  return { run, clear: () => { gen++; box.replaceChildren(); nav.replaceChildren(); nav.hidden = true; } };
}
