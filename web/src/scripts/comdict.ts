// Pannelli «Commenti storici» e «Dizionario» del lettore. I dati di un capitolo (/commenti/<libro>/<c>.json)
// si scaricano solo all'apertura; le voci dei dizionari arrivano dai file /dizionario-dati/<n>.json.
// Testi in inglese, mostrati come sono: niente traduzioni né riassunti.
import { CT } from "../lib/com-i18n";
import { dictKey, dictShard, dictTitle } from "../lib/dict";
import { wireRefs, ED_T, type RefCtx } from "./editor";
import { SLUG } from "../lib/i18n";

interface SCfg { lang: "it" | "es" | "en"; osis: string; c: number; book: string; title: string; base: string }
type Src = [string, string, string, number, Record<string, string>, Record<string, string>];
type ChapterData = Record<string, unknown> & { _diz?: Record<string, [string, string][]>; _ter?: Record<string, string[]> };


const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};

let srcP: Promise<Map<string, Src>> | null = null;
export const sourcesList = () => (srcP ??= fetch("/fonti-commenti.json").then((r) => r.json()).then((rows: Src[]) => new Map(rows.map((r) => [r[0], r]))).catch(() => new Map()));
const shards = new Map<number, Promise<Record<string, [string, string, string][]>>>();
export const dictEntry = (key: string) => {
  const n = dictShard(key);
  if (!shards.has(n)) shards.set(n, fetch(`/dizionario-dati/${n}.json`).then((r) => r.json()).catch(() => ({})));
  return shards.get(n)!.then((d) => d[key] ?? []);
};

/** I rimandi biblici delle fonti (<a class="vr" data-r>) diventano link al lettore con anteprima. */
export function fixRefs(root: HTMLElement, base: string) {
  root.querySelectorAll<HTMLAnchorElement>("a.vr").forEach((a) => {
    const [o, c, v] = (a.dataset.r ?? "").split(".");
    if (!o || !c) return;
    a.className = "vref"; a.dataset.ref = `${o}.${c}${v ? "." + v : ""}`;
    a.href = `${base}${o.toLowerCase()}/${c}/#v${v ?? 1}`;
  });
}

/** Testo lungo: si mostra l'inizio, con un pulsante per leggere tutto. */
export function clamp(box: HTMLElement, more: string, less: string) {
  requestAnimationFrame(() => {
    if (box.scrollHeight <= 420) return;
    box.classList.add("cd-clamp");
    const b = el("button", "linkbtn cd-more", more); b.type = "button";
    b.onclick = () => { const open = box.classList.toggle("cd-open"); b.textContent = open ? less : more; if (!open) box.scrollIntoView({ block: "nearest" }); };
    box.after(b);
  });
}

function init(C: SCfg) {
  const T = CT[C.lang];
  // edizione delle anteprime: per l'inglese la KJV della biblioteca (nessuna traduzione inglese tra le principali)
  const defEd = { it: "diodati", es: "rv1909", en: "eng-kjv" }[C.lang];
  // nomi e date delle fonti: se manca la lingua, l'italiano
  const loc = (r: Record<string, string>) => r[C.lang] ?? r.it;
  const ctx: RefCtx = {
    lang: C.lang, base: C.base, T: ED_T[C.lang],
    ed: () => { try { return localStorage.getItem("xrpreview") || defEd; } catch { return defEd; } },
  };
  let dataP: Promise<ChapterData | null> | null = null;
  const chapterData = () => (dataP ??= fetch(`/commenti/${C.osis.toLowerCase()}/${C.c}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => null));
  const label = (s: string) => `${C.book} ${C.c}${C.lang === "en" ? ":" : ","}${s === "tit" ? C.title : s}`;

  const mkPanel = (id: string, title: string) => {
    const p = el("aside", "xrpanel cdpanel"); p.id = id; p.hidden = true; p.lang = C.lang;
    document.body.append(p);
    wireRefs(p, ctx);
    const docked = () => document.documentElement.classList.contains("studio") && !!p.closest(".sg-dock");
    const head = () => {
      const h = el("div", "xr-head"); const h2 = el("h2", undefined, title);
      const x = el("button", "wc-close", "×"); x.type = "button"; x.dataset.close = ""; x.setAttribute("aria-label", "×");
      x.onclick = () => { if (!docked()) p.hidden = true; };
      h.append(h2, x); return h;
    };
    const open = () => {
      if (!docked()) document.querySelectorAll<HTMLElement>(`.xrpanel:not(#${id})`).forEach((o) => { if (!o.hidden && !o.closest(".sg-dock")) { const c = o.querySelector<HTMLElement>(".wc-close,[data-close]"); if (c) c.click(); else o.hidden = true; } });
      p.hidden = false;
    };
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !p.hidden && !docked()) p.hidden = true; });
    return { p, head, open };
  };

  // ---------------------------------------------------------------- commenti
  const CP = mkPanel("companel", T.coms);
  let off = new Set<string>();
  try { off = new Set(JSON.parse(localStorage.getItem("coms:off") || "[]")); } catch {}
  let comCur = "";
  async function showComs(s: string, focus = "") {
    comCur = s;
    const body = el("div", "cd-body", T.loading);
    CP.p.replaceChildren(CP.head(), el("p", "xr-sub", label(s)), body);
    CP.open();
    const [d, src] = await Promise.all([chapterData(), sourcesList()]);
    if (comCur !== s) return;
    if (!d) { body.textContent = T.error; return; }
    const ids = Object.keys(d).filter((k) => !k.startsWith("_") && src.has(k)).sort((a, z) => (src.get(a)![3] - src.get(z)![3]));
    body.replaceChildren();
    const note = el("details", "cd-notice"); note.append(el("summary", undefined, "ⓘ"), el("p", undefined, T.notice));
    if (!ids.length) { body.append(el("p", "cd-none", T.noneChapter)); return; }
    // filtro dei commentari
    const chips = el("div", "cd-chips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", T.filter);
    for (const id of ids) {
      const sr = src.get(id)!;
      const b = el("button", "cd-chip", sr[1]); b.type = "button"; b.title = `${loc(sr[4])} · ${loc(sr[5])}`;
      b.setAttribute("aria-pressed", String(!off.has(id)));
      b.onclick = () => { off.has(id) ? off.delete(id) : off.add(id); try { localStorage.setItem("coms:off", JSON.stringify([...off])); } catch {} showComs(s); };
      chips.append(b);
    }
    body.append(chips, note);
    const v = s === "tit" ? 0 : parseInt(s, 10);
    let any = false;
    const intros: [string, number, string][] = [];
    for (const id of ids) {
      if (off.has(id)) continue;
      const sr = src.get(id)!;
      for (const [a, z, html] of d[id] as [number, number, string][]) {
        if (a <= 0) { intros.push([id, a, html]); continue; }
        if (v < a || v > z) continue;
        any = true;
        const art = el("article", "cd-art"); art.dataset.src = id;
        const h = el("header", "cd-h");
        h.append(el("strong", undefined, loc(sr[4])), el("span", "cd-date", loc(sr[5]) + (a !== z ? ` · ${T.range(a, z)}` : "")));
        const txt = el("div", "cd-text rich"); txt.lang = "en"; txt.innerHTML = html;
        fixRefs(txt, C.base);
        art.append(h, txt); body.append(art);
        clamp(txt, T.more, T.less);
      }
    }
    if (!any) body.append(el("p", "cd-none", T.noneVerse));
    // dalla ricerca: si porta in vista il commentario trovato
    const hit = focus && body.querySelector<HTMLElement>(`.cd-art[data-src="${CSS.escape(focus)}"]`);
    if (hit) {
      hit.classList.add("cd-found");
      const sc = hit.closest<HTMLElement>(".xrpanel");
      const go = () => {
        if (comCur !== s) return;
        if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTop += hit.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
        else hit.scrollIntoView({ block: "nearest" });
      };
      go(); setTimeout(go, 350);   // di nuovo dopo che i testi lunghi sono stati accorciati (clamp)
    }
    for (const [kind, title] of [[0, T.introChapter], [-1, T.introBook]] as [number, string][]) {
      const list = intros.filter((x) => x[1] === kind);
      if (!list.length) continue;
      const det = el("details", "cd-intro"); det.append(el("summary", undefined, `${title} · ${list.length}`));
      for (const [id, , html] of list) {
        const sr = src.get(id)!;
        const art = el("article", "cd-art");
        art.append(el("header", "cd-h", loc(sr[4])));
        const txt = el("div", "cd-text rich"); txt.lang = "en"; txt.innerHTML = html; fixRefs(txt, C.base);
        art.append(txt); det.append(art);
        det.addEventListener("toggle", () => { if (det.open) clamp(txt, T.more, T.less); }, { once: true });
      }
      body.append(det);
    }
  }

  // ---------------------------------------------------------------- dizionario
  const DP = mkPanel("dictpanel", T.dict);
  let dictCur = "";
  async function showDict(s: string) {
    dictCur = s;
    const body = el("div", "cd-body", T.loading);
    DP.p.replaceChildren(DP.head(), el("p", "xr-sub", label(s)), body);
    DP.open();
    const [d, src] = await Promise.all([chapterData(), sourcesList()]);
    if (dictCur !== s) return;
    if (!d) { body.textContent = T.error; return; }
    body.replaceChildren();
    const note = el("details", "cd-notice"); note.append(el("summary", undefined, "ⓘ"), el("p", undefined, T.notice));
    body.append(note);
    const reader = el("div", "cd-entry");
    const openEntry = async (key: string, btn: HTMLElement, wrap: HTMLElement) => {
      reader.querySelectorAll(".cd-art").forEach((x) => x.remove());
      body.querySelectorAll(".cd-term[aria-pressed='true']").forEach((x) => x.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      wrap.after(reader);
      reader.replaceChildren(el("p", "cd-loading", T.loading));
      const rows = await dictEntry(key);
      reader.replaceChildren();
      for (const [id, h, html] of rows) {
        const sr = src.get(id);
        const art = el("article", "cd-art");
        const hd = el("header", "cd-h");
        hd.append(el("strong", undefined, dictTitle(h)), el("span", "cd-date", sr ? `${loc(sr[4])} · ${loc(sr[5])}` : id));
        const txt = el("div", "cd-text rich"); txt.lang = "en"; txt.innerHTML = html; fixRefs(txt, C.base);
        art.append(hd, txt); reader.append(art);
        clamp(txt, T.more, T.less);
      }
      const a = el("a", "cd-open", T.openDict + " →"); a.href = `/${C.lang}/${SLUG[C.lang].dictionary}/#${encodeURIComponent(key)}`;
      reader.append(a);
    };
    const section = (title: string, hint: string | null, keys: [string, string][]) => {
      if (!keys.length) return;
      const h = el("h3", "cd-sec", title); if (hint) h.title = hint;
      const wrap = el("div", "cd-terms");
      for (const [key, lab] of keys) {
        const b = el("button", "cd-term", lab); b.type = "button"; b.setAttribute("aria-pressed", "false");
        b.onclick = () => { if (b.getAttribute("aria-pressed") === "true") { b.setAttribute("aria-pressed", "false"); reader.remove(); } else openEntry(key, b, wrap); };
        wrap.append(b);
      }
      body.append(h, wrap);
    };
    const ter = (d._ter?.[s] ?? []).map((h) => [dictKey(h), dictTitle(h)] as [string, string]);
    section(T.terms, T.termsHint, ter);
    const seen = new Set<string>();
    const cit = (d._diz?.[s] ?? []).map(([, h]) => [dictKey(h), dictTitle(h)] as [string, string]).filter(([k]) => !seen.has(k) && (seen.add(k), true));
    section(T.citing, null, cit);
    if (!ter.length && !cit.length) body.append(el("p", "cd-none", T.noneDict));
  }

  const D = ((window as any).__dock ??= {});
  D.coms = (s: string) => { showComs(s); };
  D.dict = (s: string) => { showDict(s); };
  (window as any).__comdict = { coms: showComs, dict: showDict, T };

  // ?com=<versetto>&fonte=<commentario>: arriva dalla ricerca, apre i commenti di quel versetto
  const P = new URLSearchParams(location.search), want = P.get("com");
  if (want && /^\d+$/.test(want)) {
    const f = P.get("fonte") ?? "";
    if (off.has(f)) off.delete(f);   // solo per questa pagina: la scelta salvata non cambia
    showComs(want, f);
  }
}

// avvio (in fondo al modulo: le funzioni e le costanti sopra sono già definite)
const cfgEl = document.getElementById("studycfg");
if (cfgEl && document.querySelector(".reader")) init(JSON.parse(cfgEl.textContent!) as SCfg);
