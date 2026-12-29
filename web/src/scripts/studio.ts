// Spazio di studio libero: il lettore a sinistra e fino a tre colonne di pannelli, ognuna con uno o due gruppi
// a schede. Le schede si trascinano (al centro di un gruppo lo unisce, a un bordo crea una colonna o una riga),
// i divisori si spostano, un pannello si può fissare su un versetto e le disposizioni si salvano con un nome.
// Riusa i pannelli già presenti nella pagina (riferimenti, note, parola, manoscritti, Eusebio, confronto);
// il pannello «Quaderno» scrive nello stesso archivio della pagina «Il mio studio». Tutto resta sul dispositivo.
import { load, save as saveStore, newId, type Store } from "./store";
import { createEditor, ED_T, plain, type Editor, type RefCtx } from "./editor";
import { createImagePanel } from "./images";

type Slot = "refs" | "notes" | "word" | "mss" | "app" | "eus" | "comp" | "nb" | "hist" | "coms" | "dict" | "img";
const SLOTS: Slot[] = ["refs", "notes", "comp", "hist", "coms", "dict", "img", "word", "mss", "app", "eus", "nb"];
interface Group { tabs: Slot[]; cur: Slot; h: number }
interface Col { w: number; groups: Group[] }
interface Layout { main: number; cols: Col[] }
interface Pin { s: string; p: string }
interface State { v: 2; on: boolean; preset: string | null; lay: Layout; saved: Record<string, Layout>; pins: Partial<Record<Slot, Pin>> }
interface Cfg {
  t: {
    toggle: string; exit: string; hint: string; resize: string; notAvail: string;
    layouts: Record<string, string>; slots: Record<Slot, string>; empty: Partial<Record<Slot, string>>;
    add: string; save: string; saveName: string; saveOk: string; cancel: string; delLayout: string;
    pin: string; unpin: string; pinnedAt: string; close: string; move: string; newCol: string; below: string; joinWith: string;
    dragHint: string; allOpen: string;
    nb: { pick: string; diary: string; today: string; newEntry: string; cite: string; untitled: string; saved: string; ph: string; open: string };
  };
}
interface StudyCfg { lang: "it" | "es" | "en"; c: number; book: string; base: string; study: string }

const MAX_COLS = 3, MAX_GROUPS = 2;
const g = (tabs: Slot[], h = 1): Group => ({ tabs, cur: tabs[0], h });
const PRESETS: Record<string, Layout> = {
  lettura: { main: 62, cols: [{ w: 38, groups: [g(["refs"]), g(["notes"])] }] },
  parole: { main: 60, cols: [{ w: 40, groups: [g(["word"], 1.4), g(["notes"])] }] },
  critica: { main: 50, cols: [{ w: 25, groups: [g(["mss"])] }, { w: 25, groups: [g(["app"]), g(["eus"])] }] },
  confronto: { main: 55, cols: [{ w: 45, groups: [g(["comp"])] }] },
  completo: { main: 44, cols: [{ w: 28, groups: [g(["refs", "comp", "hist"]), g(["notes", "nb"])] }, { w: 28, groups: [g(["word"]), g(["mss", "app", "eus"])] }] },
  storia: { main: 52, cols: [{ w: 48, groups: [g(["hist"], 1.7), g(["mss", "app"])] }] },
  commento: { main: 50, cols: [{ w: 50, groups: [g(["coms"], 1.8), g(["dict", "img", "notes"])] }] },
};
const PANEL: Record<Slot, string> = {
  refs: "xrpanel", notes: "studypanel", word: "wordcard", mss: "wpanel", app: "apppanel", eus: "epanel", comp: "comppanel", nb: "nbpanel", hist: "histpanel", coms: "companel", dict: "dictpanel", img: "imgpanel",
};
const KEY = "studio2";
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

const cfgEl = document.getElementById("studiocfg");
const readerEl = document.querySelector<HTMLElement>(".reader");
if (cfgEl && readerEl) init(JSON.parse(cfgEl.textContent!) as Cfg, readerEl);

function init(C: Cfg, reader: HTMLElement) {
  const T = C.t;
  const SC = JSON.parse(document.getElementById("studycfg")?.textContent || "{}") as StudyCfg;
  const html = document.documentElement;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
  };
  const btn = (cls: string, text: string, fn: (e: MouseEvent) => void, title?: string) => {
    const b = el("button", cls, text); b.type = "button"; b.onclick = fn; if (title) { b.title = title; b.setAttribute("aria-label", title); } return b;
  };
  const PIN_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M14 2l8 8-2 2-1-1-4 4 1 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5 1 4-4-1-1z"/></svg>';
  const vLabel = (s: string) => SC.lang === "en" ? `${SC.c}:${s === "tit" ? "title" : s}` : `${SC.c},${s === "tit" ? "tit." : s}`;

  // ---------------------------------------------------------------- stato (con migrazione dalla versione a 4 disposizioni)
  const validLayout = (l: unknown): l is Layout => {
    const x = l as Layout;
    return !!x && typeof x.main === "number" && Array.isArray(x.cols) && x.cols.every((c) => Array.isArray(c.groups) && c.groups.every((gr) => Array.isArray(gr.tabs)));
  };
  const read = (): State => {
    // su computer l'escritorio è il modo predefinito; chi lo chiude, lo ritrova chiuso (la scelta resta salvata)
    const base: State = { v: 2, on: matchMedia("(min-width: 1000px)").matches, preset: "lettura", lay: clone(PRESETS.lettura), saved: {}, pins: {} };
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && s.v === 2 && validLayout(s.lay)) {
        const saved: Record<string, Layout> = {};
        for (const [n, l] of Object.entries(s.saved ?? {})) if (validLayout(l)) saved[n] = l;
        return { ...base, ...s, saved, pins: s.pins ?? {} };
      }
      const old = JSON.parse(localStorage.getItem("studio") || "null");
      if (old && PRESETS[old.layout]) return { ...base, on: !!old.on, preset: old.layout, lay: clone(PRESETS[old.layout]) };
    } catch { /* memoria non disponibile */ }
    return base;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* memoria piena o non disponibile */ } };

  // ---------------------------------------------------------------- operazioni sulla disposizione
  function normalize(l: Layout) {
    const seen = new Set<Slot>();
    for (const c of l.cols) for (const gr of c.groups) {
      gr.tabs = gr.tabs.filter((k) => SLOTS.includes(k) && !seen.has(k) && (seen.add(k), true));
      if (!gr.tabs.includes(gr.cur)) gr.cur = gr.tabs[0];
      gr.h = gr.h > 0 ? gr.h : 1;
    }
    for (const c of l.cols) { c.groups = c.groups.filter((gr) => gr.tabs.length).slice(0, MAX_GROUPS); c.w = c.w > 0 ? c.w : 25; }
    l.cols = l.cols.filter((c) => c.groups.length).slice(0, MAX_COLS);
    if (!(l.main > 0)) l.main = 60;
  }
  const st = read();
  // ?escritorio nell'indirizzo (link «Apri l'escritorio»): si entra direttamente nello spazio di studio
  if (new URLSearchParams(location.search).has("escritorio")) { st.on = true; history.replaceState(null, "", location.pathname + location.hash); }
  normalize(st.lay);
  for (const [k, p] of Object.entries(st.pins)) if (!p || p.p !== location.pathname) delete st.pins[k as Slot];

  const openSlots = () => st.lay.cols.flatMap((c) => c.groups.flatMap((gr) => gr.tabs));
  const findSlot = (k: Slot) => {
    for (const c of st.lay.cols) for (const gr of c.groups) if (gr.tabs.includes(k)) return { c, gr };
    return null;
  };
  const changed = () => { st.preset = null; save(); renderBar(); };

  type Zone = "center" | "left" | "right" | "top" | "bottom";
  /** Sposta una scheda in un gruppo (centro) o accanto a esso (nuova colonna / nuova riga). */
  function moveSlot(k: Slot, target: Group, zone: Zone, tCol: Col) {
    const L = st.lay;
    const src = findSlot(k);
    if (src) { src.gr.tabs = src.gr.tabs.filter((x) => x !== k); if (src.gr.cur === k) src.gr.cur = src.gr.tabs[0]; }
    const liveCols = L.cols.filter((c) => c.groups.some((gr) => gr.tabs.length)).length;
    if ((zone === "left" || zone === "right") && liveCols >= MAX_COLS && tCol.groups.some((gr) => gr.tabs.length)) zone = "center";
    if ((zone === "top" || zone === "bottom") && tCol.groups.filter((gr) => gr.tabs.length).length >= MAX_GROUPS) zone = "center";
    if (zone === "center") { target.tabs.push(k); target.cur = k; }
    else if (zone === "left" || zone === "right") {
      const w = tCol.w / 2; tCol.w = w;
      L.cols.splice(L.cols.indexOf(tCol) + (zone === "right" ? 1 : 0), 0, { w, groups: [g([k])] });
    } else {
      const h = target.h / 2; target.h = h;
      tCol.groups.splice(tCol.groups.indexOf(target) + (zone === "bottom" ? 1 : 0), 0, g([k], h));
    }
    normalize(L); changed(); build();
  }
  function addSlot(k: Slot) {
    const L = st.lay;
    if (!L.cols.length) L.cols.push({ w: 38, groups: [g([k])] });
    else { const last = L.cols[L.cols.length - 1]; const gr = last.groups[last.groups.length - 1]; gr.tabs.push(k); gr.cur = k; }
    normalize(L); changed(); build();
  }
  function closeSlot(k: Slot) {
    const src = findSlot(k); if (!src) return;
    src.gr.tabs = src.gr.tabs.filter((x) => x !== k);
    delete st.pins[k];
    normalize(st.lay); changed(); build();
  }

  // ---------------------------------------------------------------- barra
  const bar = el("div", "sg-bar");
  const toggle = el("button", "sg-toggle"); toggle.type = "button";
  const lays = el("div", "sg-lays"); lays.setAttribute("role", "group");
  const tools = el("div", "sg-tools");
  const hint = el("span", "sg-hint", T.hint);
  bar.append(toggle, lays, tools, hint);
  const slot = document.getElementById("rb-studio");
  if (slot) slot.append(bar); else reader.before(bar);

  function renderBar() {
    lays.replaceChildren();
    const chip = (name: string, label: string, lay: Layout, mine: boolean) => {
      const id = (mine ? "my:" : "") + name;
      const wrap = el("span", "sg-laywrap" + (mine ? " mine" : ""));
      const b = btn("sg-lay", label, () => { st.preset = id; st.lay = clone(lay); normalize(st.lay); save(); build(); toTop(); });
      b.setAttribute("aria-pressed", String(st.preset === id));
      wrap.append(b);
      if (mine) wrap.append(btn("sg-laydel", "×", () => { delete st.saved[name]; if (st.preset === id) st.preset = null; save(); renderBar(); }, `${T.delLayout} «${name}»`));
      lays.append(wrap);
    };
    for (const k of Object.keys(PRESETS)) chip(k, T.layouts[k], PRESETS[k], false);
    for (const [name, lay] of Object.entries(st.saved)) chip(name, name, lay, true);

    tools.replaceChildren();
    const add = el("details", "sg-add");
    add.append(el("summary", "sg-toolbtn", T.add));
    const menu = el("div", "sg-menu"); menu.setAttribute("role", "menu");
    const closed = SLOTS.filter((k) => !openSlots().includes(k));
    if (!closed.length) menu.append(el("p", "sg-menuempty", T.allOpen));
    for (const k of closed) menu.append(btn("sg-menuitem", T.slots[k], () => { add.open = false; addSlot(k); }));
    add.append(menu);
    const saveBox = el("span", "sg-savebox");
    saveBox.append(btn("sg-toolbtn", T.save, () => {
      const inp = el("input", "sg-savename"); inp.type = "text"; inp.placeholder = T.saveName; inp.maxLength = 40; inp.setAttribute("aria-label", T.saveName);
      const done = (keep: boolean) => {
        const v = inp.value.trim();
        if (keep && v) { st.saved[v] = clone(st.lay); st.preset = "my:" + v; save(); }
        renderBar();
      };
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(true); if (e.key === "Escape") done(false); });
      saveBox.replaceChildren(inp, btn("sg-toolbtn sg-strong", T.saveOk, () => done(true)), btn("sg-toolbtn", T.cancel, () => done(false)));
      inp.focus();
    }));
    tools.append(add, saveBox);
  }

  // pannello dell'apparato critico (copia i dettagli dell'apparato del versetto attivo)
  const app = el("aside", "xrpanel apppanel"); app.id = "apppanel"; app.hidden = true;
  document.body.append(app);
  const fillApp = (s: string) => {
    const row = rowOf(s);
    app.replaceChildren();
    if (!row) return;
    row.querySelectorAll<HTMLDetailsElement>("details.app").forEach((d) => {
      const cell = d.closest<HTMLElement>(".cell");
      const box = el("section", "sg-appbox");
      box.append(el("h3", "sg-appsig", cell?.dataset.sig ?? ""));
      const c = d.cloneNode(true) as HTMLDetailsElement; c.open = true;
      box.append(c); app.append(box);
    });
    app.hidden = false;
  };

  // ---------------------------------------------------------------- pannello «Immagini» (Wikimedia Commons, su richiesta)
  document.body.append(createImagePanel(SC.lang ?? "it", SC.book ?? "", reader));

  // ---------------------------------------------------------------- pannello «Quaderno»
  const nbp = makeNotebookPanel();
  function makeNotebookPanel() {
    const N = T.nb;
    const lang = SC.lang ?? "it";
    const panel = el("aside", "xrpanel nbpanel"); panel.id = "nbpanel"; panel.hidden = true;
    document.body.append(panel);
    // edizione delle anteprime: per l'inglese la KJV della biblioteca (nessuna traduzione inglese tra le principali)
    const defEd = { it: "diodati", es: "rv1909", en: "eng-kjv" }[lang];
    const ctx: RefCtx = { lang, base: SC.base ?? "/", T: ED_T[lang], ed: () => { try { return localStorage.getItem("xrpreview") || defEd; } catch { return defEd; } } };
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    let page: string | null = null;           // null = nuova voce di diario, creata al primo carattere
    try { page = localStorage.getItem("nbp:page"); } catch {}
    let ed: Editor | null = null, timer = 0, lastRange: Range | null = null, cur = "";
    const sel = el("select", "nbp-sel"); sel.setAttribute("aria-label", N.pick);
    const cite = btn("nbp-cite", "", () => insertCite());
    const status = el("p", "nbp-status");
    const open = el("a", "nbp-open", N.open); open.href = (SC.study ?? "/") + (lang === "es" ? "#quaderno" : "#quaderno");
    const top = el("div", "nbp-top"); top.append(sel, cite);
    const body = el("div", "nbp-body");
    const foot = el("div", "nbp-foot"); foot.append(status, open);
    panel.append(top, body, foot);

    const fillSelect = (s: Store) => {
      sel.replaceChildren();
      const o0 = el("option", undefined, `${N.newEntry} · ${N.today}`); o0.value = ""; sel.append(o0);
      const diary = Object.values(s.pages).filter((p) => p.k === "d").sort((a, z) => `${z.date}${z.created}`.localeCompare(`${a.date}${a.created}`));
      if (diary.length) {
        const og = el("optgroup"); og.label = N.diary;
        for (const p of diary.slice(0, 60)) { const o = el("option", undefined, `${p.date ?? ""} · ${p.title || plain(p.h).slice(0, 40) || N.untitled}`); o.value = p.id; og.append(o); }
        sel.append(og);
      }
      for (const [id, nb] of Object.entries(s.nbs).sort((a, z) => a[1].name.localeCompare(z[1].name))) {
        const ps = Object.values(s.pages).filter((p) => p.k === "t" && p.nb === id).sort((a, z) => z.upd - a.upd);
        if (!ps.length) continue;
        const og = el("optgroup"); og.label = nb.name;
        for (const p of ps) { const o = el("option", undefined, p.title || N.untitled); o.value = p.id; og.append(o); }
        sel.append(og);
      }
      if (page && !s.pages[page]) page = null;
      sel.value = page ?? "";
    };
    const persist = () => {
      clearTimeout(timer);
      if (!ed) return;
      const h = ed.html(), t = plain(h), s = load(), now = Date.now();
      if (!page) {
        if (!t.trim()) return;
        page = newId();
        s.pages[page] = { id: page, k: "d", title: "", h, t, tags: [], date: today(), created: now, upd: now };
        try { localStorage.setItem("nbp:page", page); } catch {}
        fillSelect(s);
      } else if (s.pages[page]) {
        if (s.pages[page].h === h) return;
        Object.assign(s.pages[page], { h, t, upd: now });
      } else return;
      status.textContent = saveStore(s) ? N.saved.replace("{t}", new Date(now).toLocaleTimeString(lang, { timeStyle: "short" })) : "";
    };
    const mount = () => {
      const s = load();
      fillSelect(s);
      ed = createEditor({ html: page ? s.pages[page]?.h ?? "" : "", placeholder: N.ph, ctx, minRows: 8, label: N.pick,
        onChange: () => { clearTimeout(timer); timer = window.setTimeout(persist, 400); } });
      ed.area.addEventListener("blur", persist);
      ed.area.addEventListener("keyup", keep); ed.area.addEventListener("mouseup", keep);
      body.replaceChildren(ed.root);
      status.textContent = "";
    };
    function keep() { const r = getSelection(); if (r && r.rangeCount && ed?.area.contains(r.anchorNode)) lastRange = r.getRangeAt(0).cloneRange(); }
    function insertCite() {
      if (!ed || !cur) return;
      ed.area.focus();
      const s = getSelection()!;
      if (lastRange && ed.area.contains(lastRange.startContainer)) { s.removeAllRanges(); s.addRange(lastRange); }
      else { const r = document.createRange(); r.selectNodeContents(ed.area); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
      document.execCommand("insertText", false, `${SC.book} ${vLabel(cur)} `);
      keep();
    }
    sel.onchange = () => {
      persist(); page = sel.value || null; lastRange = null;
      try { if (page) localStorage.setItem("nbp:page", page); else localStorage.removeItem("nbp:page"); } catch {}
      mount();
    };
    window.addEventListener("storage", (e) => { if (e.key === "studio:v1" && ed && document.activeElement !== ed.area) mount(); });
    window.addEventListener("pagehide", persist);
    return {
      show: () => { if (!ed) mount(); panel.hidden = false; },
      setRef: (s: string) => { cur = s; cite.textContent = N.cite.replace("{r}", vLabel(s)); },
    };
  }

  // ---------------------------------------------------------------- griglia
  let grid: HTMLElement | null = null;
  const moved: [HTMLElement, Node | null, Node | null][] = [];
  let active = "";
  const shown: Partial<Record<Slot, string>> = {};     // versetto mostrato da ciascun pannello
  const rowOf = (s: string) => document.getElementById("v" + (s === "tit" ? "0" : s));
  const sOfRow = (r: Element) => { const n = r.id.slice(1); return n === "0" ? "tit" : n; };
  const mobile = matchMedia("(max-width: 900px)");

  function restore() {
    for (const [node, parent, next] of moved.splice(0)) {
      if (parent) parent.insertBefore(node, next && next.parentNode === parent ? next : null);
      if (node.classList.contains("xrpanel") || node.classList.contains("wordcard")) node.hidden = true;
    }
    if (grid) { grid.before(reader); grid.remove(); grid = null; }
    document.querySelectorAll(".row.sg-on, .row.sg-pinrow").forEach((r) => r.classList.remove("sg-on", "sg-pinrow"));
  }
  function place(k: Slot, into: HTMLElement) {
    const p = document.getElementById(PANEL[k]);
    if (!p) { into.append(el("p", "sg-empty sg-na", T.notAvail)); return; }
    moved.push([p, p.parentNode, p.nextSibling]);
    into.append(p);
    if (k === "nb") nbp.show();
    into.append(el("p", "sg-empty", T.empty[k] ?? ""));
  }

  function refresh(k: Slot, s: string) {
    const D = (window as any).__dock ?? {};
    shown[k] = s;
    if (k === "refs") D.xr?.(s);
    else if (k === "notes") D.note?.(s);
    else if (k === "comp") D.compare?.(s);
    else if (k === "mss") D.wit?.(s);
    else if (k === "eus") D.eus?.(s);
    else if (k === "app") fillApp(s);
    else if (k === "nb") nbp.setRef(s);
    else if (k === "hist") D.hist?.(s);
    else if (k === "coms") D.coms?.(s);
    else if (k === "dict") D.dict?.(s);
  }
  const visibleSlots = () => [...document.querySelectorAll<HTMLElement>(".sg-slot.cur")].map((x) => x.dataset.k as Slot);
  const colTemplate = () => ["minmax(0, " + st.lay.main + "fr)", ...st.lay.cols.flatMap((c) => ["10px", `minmax(0, ${c.w}fr)`])].join(" ");
  const rowTemplate = (col: Col) => col.groups.map((x) => `minmax(0, ${x.h}fr)`).join(" 8px ");

  function build() {
    restore();
    html.classList.toggle("studio", st.on);
    toggle.textContent = st.on ? T.exit : T.toggle;
    toggle.setAttribute("aria-pressed", String(st.on));
    renderBar();
    for (const k of SLOTS) delete shown[k];
    if (!st.on) return;
    html.style.setProperty("--sg-top", (document.querySelector<HTMLElement>("header")?.offsetHeight ?? 0) + "px");

    grid = el("div", "studio-grid");
    const main = el("div", "sg-main");
    reader.before(grid);
    main.append(reader);
    grid.append(main);

    if (mobile.matches) {
      // telefono: un solo foglio in basso con tutte le schede
      const tabs = openSlots();
      grid.classList.add("sg-mobile");
      if (tabs.length) {
        const all: Group = { tabs, cur: tabs[0], h: 1 };
        try { const m = localStorage.getItem("studio:mtab") as Slot | null; if (m && tabs.includes(m)) all.cur = m; } catch {}
        grid.append(groupEl(all, null, true));
      }
    } else {
      st.lay.cols.forEach((col, ci) => {
        grid!.append(gutter("col", ci));
        const colEl = el("div", "sg-col");
        col.groups.forEach((gr, gi) => {
          if (gi) colEl.append(gutter("row", ci, gi));
          colEl.append(groupEl(gr, col));
        });
        colEl.style.gridTemplateRows = rowTemplate(col);
        grid!.append(colEl);
      });
      grid.style.gridTemplateColumns = colTemplate();
    }

    // pannelli fissati: il loro versetto resta (anche dopo il ricaricamento della pagina)
    for (const [k, p] of Object.entries(st.pins) as [Slot, Pin][]) {
      if (!openSlots().includes(k) || !rowOf(p.s)) { delete st.pins[k]; continue; }
      rowOf(p.s)!.classList.add("sg-pinrow");
      if (visibleSlots().includes(k)) refresh(k, p.s);
    }
    const start = (active && rowOf(active)) || (location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))?.closest(".row[id^='v']")) || reader.querySelector(".row[id^='v']");
    active = "";
    if (start) setActive(sOfRow(start), !!location.hash);
  }

  function groupEl(gr: Group, col: Col | null, sheet = false) {
    const box = el("section", "sg-group sg-dock" + (sheet ? " sg-sheet" : ""));
    const head = el("div", "sg-ghead");
    const tabs = el("div", "sg-tabs"); tabs.setAttribute("role", "tablist");
    const acts = el("div", "sg-gacts");
    head.append(tabs, acts);
    box.append(head);
    const secs = new Map<Slot, HTMLElement>();
    const tabBtns = new Map<Slot, HTMLButtonElement>();
    for (const k of gr.tabs) {
      const sec = el("div", "sg-slot sg-body" + (k === gr.cur ? " cur" : "")); sec.dataset.k = k;
      sec.setAttribute("role", "tabpanel");
      place(k, sec);
      secs.set(k, sec); box.append(sec);
      const tb = el("button", "sg-tab" + (k === gr.cur ? " on" : "")); tb.type = "button"; tb.dataset.k = k;
      tb.setAttribute("role", "tab"); tb.setAttribute("aria-selected", String(k === gr.cur));
      tb.append(el("span", "sg-tlab", T.slots[k]));
      const pin = st.pins[k];
      if (pin) {
        const pb = el("span", "sg-tpin"); pb.innerHTML = PIN_SVG; pb.append(" " + vLabel(pin.s));
        tb.append(pb); tb.title = T.pinnedAt.replace("{r}", vLabel(pin.s));
      }
      tb.addEventListener("click", () => {
        if (dragJustEnded) return;
        gr.cur = k;
        secs.forEach((x, kk) => x.classList.toggle("cur", kk === k));
        tabBtns.forEach((x, kk) => { x.classList.toggle("on", kk === k); x.setAttribute("aria-selected", String(kk === k)); });
        if (sheet) { try { localStorage.setItem("studio:mtab", k); } catch {} } else save();
        drawActs();
        const want = st.pins[k]?.s ?? active;
        if (want && shown[k] !== want) refresh(k, want);
      });
      if (!sheet && col) enableDrag(tb, k);
      tabBtns.set(k, tb); tabs.append(tb);
    }
    // azioni della scheda corrente: fissa, sposta, chiudi
    const drawActs = () => {
      acts.replaceChildren();
      const k = gr.cur;
      const pinned = !!st.pins[k];
      if (k !== "word" && k !== "nb") {
        const pb = btn("sg-act" + (pinned ? " on" : ""), "", () => togglePin(k), pinned ? T.unpin : T.pin);
        pb.innerHTML = PIN_SVG; pb.setAttribute("aria-pressed", String(pinned));
        acts.append(pb);
      }
      if (!sheet && col) {
        const mv = el("details", "sg-move");
        const sm = el("summary", "sg-act", "⋮"); sm.title = T.move; sm.setAttribute("aria-label", T.move);
        const menu = el("div", "sg-menu sg-menu-r"); menu.setAttribute("role", "menu");
        if (st.lay.cols.length < MAX_COLS && (gr.tabs.length > 1 || col.groups.length > 1)) menu.append(btn("sg-menuitem", T.newCol, () => moveSlot(k, gr, "right", col)));
        if (col.groups.length < MAX_GROUPS && gr.tabs.length > 1) menu.append(btn("sg-menuitem", T.below, () => moveSlot(k, gr, "bottom", col)));
        for (const c2 of st.lay.cols) for (const g2 of c2.groups) {
          if (g2 === gr) continue;
          menu.append(btn("sg-menuitem", T.joinWith.replace("{p}", g2.tabs.map((x) => T.slots[x]).join(", ")), () => moveSlot(k, g2, "center", c2)));
        }
        menu.append(btn("sg-menuitem sg-danger", T.close, () => closeSlot(k)));
        mv.append(sm, menu);
        acts.append(mv);
      } else acts.append(btn("sg-act", "×", () => closeSlot(k), T.close));
    };
    drawActs();
    return box;
  }

  function togglePin(k: Slot) {
    if (st.pins[k]) { delete st.pins[k]; save(); build(); return; }
    if (!active) return;
    st.pins[k] = { s: active, p: location.pathname };
    save(); build();
  }

  // ---------------------------------------------------------------- divisori
  function gutter(kind: "col" | "row", ci: number, gi = 0) {
    const gu = el("div", kind === "col" ? "sg-gutter" : "sg-rgutter");
    gu.setAttribute("role", "separator"); gu.setAttribute("aria-label", T.resize); gu.tabIndex = 0;
    gu.setAttribute("aria-orientation", kind === "col" ? "vertical" : "horizontal");
    const get = (): [number, number] => kind === "col"
      ? [ci === 0 ? st.lay.main : st.lay.cols[ci - 1].w, st.lay.cols[ci].w]
      : [st.lay.cols[ci].groups[gi - 1].h, st.lay.cols[ci].groups[gi].h];
    const set = (a: number, b: number) => {
      if (kind === "col") { if (ci === 0) st.lay.main = a; else st.lay.cols[ci - 1].w = a; st.lay.cols[ci].w = b; grid!.style.gridTemplateColumns = colTemplate(); }
      else { st.lay.cols[ci].groups[gi - 1].h = a; st.lay.cols[ci].groups[gi].h = b; gu.parentElement!.style.gridTemplateRows = rowTemplate(st.lay.cols[ci]); }
    };
    gu.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      gu.setPointerCapture(e.pointerId);
      const prev = gu.previousElementSibling as HTMLElement, next = gu.nextElementSibling as HTMLElement;
      const r1 = prev.getBoundingClientRect(), r2 = next.getBoundingClientRect();
      const px1 = kind === "col" ? r1.width : r1.height, px2 = kind === "col" ? r2.width : r2.height;
      const [f1, f2] = get(), per = (f1 + f2) / (px1 + px2);
      const start = kind === "col" ? e.clientX : e.clientY;
      const minPx = kind === "col" ? 220 : 90;
      gu.classList.add("drag");
      const mv = (ev: PointerEvent) => {
        const d = (kind === "col" ? ev.clientX : ev.clientY) - start;
        const a = Math.max(minPx, Math.min(px1 + px2 - minPx, px1 + d));
        set(a * per, (px1 + px2 - a) * per);
      };
      const up = () => { gu.classList.remove("drag"); gu.removeEventListener("pointermove", mv); gu.removeEventListener("pointerup", up); changed(); };
      gu.addEventListener("pointermove", mv); gu.addEventListener("pointerup", up);
    });
    gu.addEventListener("keydown", (e) => {
      const back = kind === "col" ? "ArrowLeft" : "ArrowUp", fwd = kind === "col" ? "ArrowRight" : "ArrowDown";
      if (e.key !== back && e.key !== fwd) return;
      e.preventDefault();
      const [a, b] = get(), step = (a + b) * 0.04 * (e.key === fwd ? 1 : -1);
      if (a + step <= (a + b) * 0.12 || b - step <= (a + b) * 0.12) return;
      set(a + step, b - step); changed();
    });
    return gu;
  }

  // ---------------------------------------------------------------- trascinamento delle schede
  let dragJustEnded = false;
  function enableDrag(tb: HTMLButtonElement, k: Slot) {
    tb.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const x0 = e.clientX, y0 = e.clientY;
      let ghost: HTMLElement | null = null, drop: HTMLElement | null = null;
      let target: { gr: Group; col: Col; zone: Zone } | null = null;
      const groupOf = (box: HTMLElement) => {
        const cols = [...grid!.querySelectorAll<HTMLElement>(":scope > .sg-col")];
        const col = st.lay.cols[cols.indexOf(box.parentElement as HTMLElement)];
        const gi = [...box.parentElement!.querySelectorAll(":scope > .sg-group")].indexOf(box);
        return col && col.groups[gi] ? { col, gr: col.groups[gi] } : null;
      };
      const mv = (ev: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          ghost = el("div", "sg-ghost", T.slots[k]); document.body.append(ghost);
          drop = el("div", "sg-drop"); drop.hidden = true; document.body.append(drop);
          html.classList.add("sg-dragging");
        }
        ghost.style.transform = `translate(${ev.clientX + 12}px, ${ev.clientY + 10}px)`;
        const under = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const box = under?.closest<HTMLElement>(".sg-group");
        target = null; drop!.hidden = true;
        if (!box || !grid?.contains(box)) return;
        const info = groupOf(box); if (!info) return;
        const r = box.getBoundingClientRect();
        const fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
        let zone: Zone = "center";
        if (!under!.closest(".sg-ghead")) {
          const d: [Zone, number][] = [["left", fx], ["right", 1 - fx], ["top", fy], ["bottom", 1 - fy]];
          const [best, v] = d.sort((a, z) => a[1] - z[1])[0];
          if (v < 0.25) zone = best;
        }
        const alone = info.gr.tabs.length === 1 && info.gr.tabs[0] === k;
        if ((zone === "left" || zone === "right") && st.lay.cols.length >= MAX_COLS && !(alone && info.col.groups.length === 1)) zone = "center";
        if ((zone === "top" || zone === "bottom") && info.col.groups.length >= MAX_GROUPS && !info.col.groups.some((x) => x.tabs.length === 1 && x.tabs[0] === k)) zone = "center";
        if (zone === "center" && info.gr.tabs.includes(k)) return;   // stessa posizione
        if (alone && zone !== "center" && info.col.groups.length === 1 && (zone === "top" || zone === "bottom")) return;
        target = { ...info, zone };
        const z: Record<Zone, number[]> = {
          left: [r.left, r.top, r.width / 2, r.height], right: [r.left + r.width / 2, r.top, r.width / 2, r.height],
          top: [r.left, r.top, r.width, r.height / 2], bottom: [r.left, r.top + r.height / 2, r.width, r.height / 2], center: [r.left, r.top, r.width, r.height],
        };
        const [lx, ly, lw, lh] = z[zone];
        Object.assign(drop!.style, { left: lx + "px", top: ly + "px", width: lw + "px", height: lh + "px" });
        drop!.hidden = false;
      };
      const up = () => {
        document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
        if (!ghost) return;
        ghost.remove(); drop?.remove(); html.classList.remove("sg-dragging");
        dragJustEnded = true; setTimeout(() => { dragJustEnded = false; }, 0);
        if (target) moveSlot(k, target.gr, target.zone, target.col);
      };
      // ascolto sul documento: durante il trascinamento il puntatore lascia la scheda
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
    });
  }

  // ---------------------------------------------------------------- versetto attivo
  function setActive(s: string, scroll: boolean) {
    if (!st.on) return;
    const row = rowOf(s);
    if (!row) return;
    document.querySelectorAll(".row.sg-on").forEach((r) => r.classList.remove("sg-on"));
    row.classList.add("sg-on");
    if (scroll) row.scrollIntoView({ block: "nearest" });
    document.dispatchEvent(new CustomEvent("studio:active", { detail: s }));
    if (s === active) return;
    active = s;
    // solo i pannelli visibili e non fissati; gli altri si aggiornano quando si apre la loro scheda
    for (const k of visibleSlots()) if (!st.pins[k] && shown[k] !== s) refresh(k, s);
    if (openSlots().includes("nb")) nbp.setRef(s);
  }

  reader.addEventListener("click", (e) => {
    if (!st.on) return;
    const row = (e.target as HTMLElement).closest(".row[id^='v']");
    if (row) setActive(sOfRow(row), false);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (!st.on || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key !== "j" && e.key !== "k") return;
    const rows = [...reader.querySelectorAll(".row[id^='v']")];
    const i = rows.findIndex((r) => r.classList.contains("sg-on"));
    const n = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "j" ? 1 : -1)))];
    if (n) { e.preventDefault(); setActive(sOfRow(n), true); }
  });
  document.addEventListener("click", (e) => {
    // i menu a tendina si chiudono cliccando fuori
    document.querySelectorAll<HTMLDetailsElement>(".sg-add[open], .sg-move[open]").forEach((d) => { if (!d.contains(e.target as Node)) d.open = false; });
  });
  mobile.addEventListener("change", () => { if (st.on) build(); });

  // interfaccia per l'escritorio (desk.ts) e la tavolozza dei comandi
  (window as any).__studio = {
    slots: () => SLOTS.map((k) => [k, T.slots[k], openSlots().includes(k)] as [Slot, string, boolean]),
    add: (k: Slot) => { if (!openSlots().includes(k)) addSlot(k); },
    presets: () => [...Object.keys(PRESETS).map((k) => [k, T.layouts[k], false]), ...Object.keys(st.saved).map((k) => [k, k, true])] as [string, string, boolean][],
    preset: (name: string, mine = false) => { const lay = mine ? st.saved[name] : PRESETS[name]; if (!lay) return; st.preset = (mine ? "my:" : "") + name; st.lay = clone(lay); normalize(st.lay); save(); build(); },
    active: () => active,
    go: (s: string) => setActive(s, true),
  };
  const toTop = () => { const y = bar.getBoundingClientRect().top + window.scrollY - (document.querySelector<HTMLElement>("header")?.offsetHeight ?? 0) - 8; window.scrollTo({ top: y }); };
  toggle.onclick = () => { st.on = !st.on; save(); build(); if (st.on) toTop(); else rowOf(active)?.scrollIntoView({ block: "center" }); };
  hint.title = T.dragHint;
  // aspetta che gli altri script abbiano registrato i loro pannelli (study.ts crea il suo al caricamento)
  const begin = () => build();
  if (document.readyState === "complete") setTimeout(begin, 0); else window.addEventListener("load", begin);
}
