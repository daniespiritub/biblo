// Pannello «Storia del passo»: il versetto attivo nel tempo, dai manoscritti antichi alle traduzioni di oggi.
// Mostra solo testi già presenti nel sito, ciascuno con la data scritta dalla sua fonte; l'ordine è approssimativo
// (primo secolo o anno citato). Facoltativo: evidenziare che cosa cambia rispetto al testo precedente nella stessa lingua.
import { markPair } from "./diff";

interface HCfg {
  lang: "it" | "es" | "en"; book: string; osis: string; c: number; title: string;
  mss: Record<string, [string, string, number, string][]>;   // riga -> [sigla, data, anno, luogo]
  t: {
    title: string; sub: string; all: string; cats: Record<string, string>; changes: string; changesHint: string;
    ms: string; msOpen: string; loading: string; none: string; error: string; note: string; open: string; menu: string;
  };
}
type Ed = [string, string, string, "ltr" | "rtl", string, number, Record<string, string>, Record<string, string>];

const cfgEl = document.getElementById("histcfg");
if (cfgEl) init(JSON.parse(cfgEl.textContent!) as HCfg);

function init(C: HCfg) {
  const T = C.t;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
  };
  const panel = el("aside", "xrpanel histpanel"); panel.id = "histpanel"; panel.hidden = true; panel.lang = C.lang;
  panel.setAttribute("aria-labelledby", "hist-h");
  document.body.append(panel);
  let data: Promise<{ eds: Ed[]; v: Record<string, [number, string][]> } | null> | null = null;
  const get = () => (data ??= fetch(`/storia/${C.osis.toLowerCase()}/${C.c}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  let st = { cat: "all", changes: false };
  try { st = { ...st, ...JSON.parse(localStorage.getItem("hist") || "{}") }; } catch {}
  const save = () => { try { localStorage.setItem("hist", JSON.stringify(st)); } catch {} };
  let cur = "";
  const docked = () => document.documentElement.classList.contains("studio") && !!panel.closest(".sg-dock");

  async function show(s: string) {
    cur = s;
    // fuori dallo spazio di studio un solo pannello flottante alla volta
    if (!docked()) document.querySelectorAll<HTMLElement>(".xrpanel:not(#histpanel)").forEach((p) => { if (!p.hidden && !p.closest(".sg-dock")) { const c = p.querySelector<HTMLElement>(".wc-close,[data-close]"); if (c) c.click(); else p.hidden = true; } });
    const head = el("div", "xr-head");
    const h = el("h2", undefined, T.title); h.id = "hist-h";
    const x = el("button", "wc-close", "×"); x.type = "button"; x.setAttribute("aria-label", "×"); x.dataset.close = "";
    x.onclick = () => { if (!docked()) panel.hidden = true; };
    head.append(h, x);
    const sub = el("p", "xr-sub", `${C.book} ${C.c}${C.lang === "en" ? ":" : ","}${s === "tit" ? C.title : s} · ${T.sub}`);
    const body = el("div", "hist-body", T.loading);
    panel.replaceChildren(head, sub, body);
    panel.hidden = false;
    const d = await get();
    if (cur !== s) return;
    if (!d) { body.textContent = T.error; return; }
    render(body, d, s);
  }

  function render(body: HTMLElement, d: { eds: Ed[]; v: Record<string, [number, string][]> }, s: string) {
    type Item = { kind: "ms" | "ed"; cat: string; year: number; date: string; sig: string; title: string; text?: string; lang?: string; dir?: string; place?: string };
    const items: Item[] = [];
    for (const [ms, date, year, place] of C.mss[s] ?? []) items.push({ kind: "ms", cat: "ms", year, date, sig: ms, title: "", place });
    for (const [i, text] of d.v[s] ?? []) {
      const e = d.eds[i];
      items.push({ kind: "ed", cat: e[4], year: e[5], date: e[7][C.lang] ?? e[7].it, sig: e[1], title: e[6][C.lang] ?? e[6].it, text, lang: e[2], dir: e[3] });
    }
    items.sort((a, z) => a.year - z.year || (a.kind === "ms" ? -1 : 1));
    const present = new Set(items.map((x) => x.cat));
    // filtri per categoria
    const bar = el("div", "hist-bar");
    const chips = el("div", "hist-chips"); chips.setAttribute("role", "group");
    for (const k of ["all", "ms", "orig", "ant", "it", "es", "en"]) {
      if (k !== "all" && !present.has(k)) continue;
      const b = el("button", "hist-chip", k === "all" ? T.all : T.cats[k] ?? k); b.type = "button";
      b.setAttribute("aria-pressed", String(st.cat === k));
      b.onclick = () => { st.cat = k; save(); render(body, d, s); };
      chips.append(b);
    }
    const ch = el("label", "hist-changes"); const cb = el("input"); cb.type = "checkbox"; cb.checked = st.changes;
    cb.onchange = () => { st.changes = cb.checked; save(); render(body, d, s); };
    ch.append(cb, " " + T.changes); ch.title = T.changesHint;
    bar.append(chips, ch);
    const shown = items.filter((x) => st.cat === "all" || x.cat === st.cat);
    const list = el("ol", "hist-list");
    const lastByLang = new Map<string, HTMLElement>();
    for (const it of shown) {
      const li = el("li", "hist-item hist-" + it.cat);
      const when = el("div", "hist-when", it.date);
      const what = el("div", "hist-what");
      const top = el("div", "hist-top");
      top.append(el("strong", undefined, it.sig));
      if (it.kind === "ms") {
        top.append(el("span", "hist-meta", [T.ms, it.place].filter(Boolean).join(" · ")));
        const b = el("button", "linkbtn hist-msopen", T.msOpen); b.type = "button";
        b.onclick = () => { const D = (window as any).__dock ?? {}; if (D.wit) D.wit(s); else document.querySelector<HTMLElement>(`.row#v${s === "tit" ? "0" : s} .wb`)?.click(); };
        what.append(top, b);
      } else {
        top.append(el("span", "hist-meta", it.title));
        const p = el("p", "hist-text", it.text); p.lang = it.lang!; p.dir = it.dir!;
        what.append(top, p);
        if (st.changes) {
          const prev = lastByLang.get(it.lang!);
          if (prev) markPair(prev, p, false);
          lastByLang.set(it.lang!, p);
        }
      }
      li.append(when, what);
      list.append(li);
    }
    body.replaceChildren(bar, shown.length ? list : el("p", "sg-empty hist-none", T.none), el("p", "xr-note", T.note));
  }

  ((window as any).__dock ??= {}).hist = (s: string) => { show(s); };
  // fuori dallo spazio di studio: si apre dal menu del versetto
  (window as any).__hist = (s: string) => { show(s); if (!docked()) panel.focus?.(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden && !docked()) panel.hidden = true; });
}
