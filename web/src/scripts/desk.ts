// Escritorio: quando lo spazio di studio è attivo su uno schermo largo, la pagina diventa un'applicazione a tutto
// schermo, come un programma: barra in alto (riferimento, edizioni, vista, audio, disposizione, cerca), navigatore dei
// libri a sinistra, testo e pannelli al centro, barra di stato in basso. Nessun contenuto nuovo: i controlli già
// presenti nella pagina vengono spostati nei menu della barra e rimessi al loro posto all'uscita.
// Tavolozza dei comandi (Ctrl+K o /): passi ("Gv 3,16"), libri, pannelli, disposizioni, opzioni, voci del dizionario.
import { findRefs } from "../lib/refs";
import { dictKey } from "../lib/dict";
import { SLUG } from "../lib/i18n";

const UI = (["es", "en"] as const).find((l) => l === (document.documentElement.dataset.ui || "")) ?? "it";
const TX = {
  it: {
    editions: "Edizioni", view: "Vista", audio: "Ascolta", layout: "Disposizione", notices: "Avvisi", search: "Cerca o vai a…",
    exit: "Esci dall'escritorio", prev: "Capitolo precedente", next: "Capitolo seguente", refPh: "Vai a… (es. Gv 3,16)",
    books: "Libri", collapse: "Nascondi i libri", expand: "Mostra i libri", at: "Antico Testamento", nt: "Nuovo Testamento", dc: "Deuterocanonici",
    columns: "Colonne", parallel: "Affiancate", one: "Una alla volta", size: "Testo", theme: "Tema", lang: "Lingua",
    status: (v: string, n: number) => `${v} · ${n === 1 ? "1 edizione" : n + " edizioni"}`,
    keys: "J/K versetto · Ctrl+K cerca", palette: "Scrivi un passo, un libro, un pannello o un comando",
    go: "Vai a", openBook: "Apri", panel: "Pannello", layoutCmd: "Disposizione", toggle: "Attiva/disattiva", page: "Pagina",
    dict: "Dizionario", searchBible: (q: string) => `Cerca «${q}» nelle Bibbie`, none: "Nessun risultato",
    cmd: {
      diff: "Evidenzia le differenze tra edizioni", titles: "Titoli di sezione", theme: "Cambia tema (chiaro, seppia, scuro)", wj: "Parole di Gesù in rosso (sì / no)",
      bigger: "Testo più grande", smaller: "Testo più piccolo", one: "Una edizione alla volta", parallel: "Edizioni affiancate",
      study: "Il mio studio (quaderno)", dictPage: "Dizionario biblico", lexicon: "Lessico", exit: "Esci dall'escritorio",
    },
  },
  es: {
    editions: "Ediciones", view: "Vista", audio: "Escuchar", layout: "Disposición", notices: "Avisos", search: "Buscar o ir a…",
    exit: "Salir del escritorio", prev: "Capítulo anterior", next: "Capítulo siguiente", refPh: "Ir a… (p. ej. Jn 3,16)",
    books: "Libros", collapse: "Ocultar los libros", expand: "Mostrar los libros", at: "Antiguo Testamento", nt: "Nuevo Testamento", dc: "Deuterocanónicos",
    columns: "Columnas", parallel: "Paralelas", one: "Una a la vez", size: "Texto", theme: "Tema", lang: "Idioma",
    status: (v: string, n: number) => `${v} · ${n === 1 ? "1 edición" : n + " ediciones"}`,
    keys: "J/K versículo · Ctrl+K buscar", palette: "Escribe un pasaje, un libro, un panel o un comando",
    go: "Ir a", openBook: "Abrir", panel: "Panel", layoutCmd: "Disposición", toggle: "Activar/desactivar", page: "Página",
    dict: "Diccionario", searchBible: (q: string) => `Buscar «${q}» en las Biblias`, none: "Ningún resultado",
    cmd: {
      diff: "Resaltar diferencias entre ediciones", titles: "Títulos de sección", theme: "Cambiar tema (claro, sepia, oscuro)", wj: "Palabras de Jesús en rojo (sí / no)",
      bigger: "Texto más grande", smaller: "Texto más pequeño", one: "Una edición a la vez", parallel: "Ediciones en paralelo",
      study: "Mi estudio (cuaderno)", dictPage: "Diccionario bíblico", lexicon: "Léxico", exit: "Salir del escritorio",
    },
  },
  en: {
    editions: "Editions", view: "View", audio: "Listen", layout: "Layout", notices: "Notices", search: "Search or go to…",
    exit: "Exit the desk", prev: "Previous chapter", next: "Next chapter", refPh: "Go to… (e.g. John 3:16)",
    books: "Books", collapse: "Hide the books", expand: "Show the books", at: "Old Testament", nt: "New Testament", dc: "Deuterocanonical",
    columns: "Columns", parallel: "Side by side", one: "One at a time", size: "Text", theme: "Theme", lang: "Language",
    status: (v: string, n: number) => `${v} · ${n === 1 ? "1 edition" : n + " editions"}`,
    keys: "J/K verse · Ctrl+K search", palette: "Type a passage, a book, a panel or a command",
    go: "Go to", openBook: "Open", panel: "Panel", layoutCmd: "Layout", toggle: "Turn on/off", page: "Page",
    dict: "Dictionary", searchBible: (q: string) => `Search for “${q}” in the Bibles`, none: "No results",
    cmd: {
      diff: "Highlight differences between editions", titles: "Section headings", theme: "Change theme (light, sepia, dark)", wj: "Words of Jesus in red (on / off)",
      bigger: "Larger text", smaller: "Smaller text", one: "One edition at a time", parallel: "Editions side by side",
      study: "My study (notebook)", dictPage: "Bible dictionary", lexicon: "Lexicon", exit: "Exit the desk",
    },
  },
}[UI];

interface SCfg { lang: "it" | "es" | "en"; osis: string; c: number; book: string; title: string; base: string; study: string }
type NavBook = [string, string, number, string];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
};
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} } };

const cfgEl = document.getElementById("studycfg");
const readerEl = document.querySelector<HTMLElement>(".reader");
if (cfgEl && readerEl) init(JSON.parse(cfgEl.textContent!) as SCfg, readerEl);

function init(C: SCfg, reader: HTMLElement) {
  const html = document.documentElement;
  const wide = matchMedia("(min-width: 1000px)");
  let mounted = false;
  const moved: [Node, Node | null, Node | null][] = [];
  const parts: HTMLElement[] = [];
  let navP: Promise<NavBook[]> | null = null;
  const nav = () => (navP ??= fetch(`/nav/${C.lang}.json`).then((r) => r.json()).catch(() => []));
  const chapterUrl = (osis: string, c: number, v?: number) => `${C.base}${osis.toLowerCase()}/${c}/${v ? `#v${v}` : ""}`;
  const go = (osis: string, c: number, v?: number) => {
    if (osis === C.osis && c === C.c) { if (v) (window as any).__studio?.go(String(v)); return; }
    location.href = chapterUrl(osis, c, v);
  };
  const move = (node: Element | null, into: HTMLElement) => { if (!node) return; moved.push([node, node.parentNode, node.nextSibling]); into.append(node); };
  const visibleEds = () => [...reader.querySelectorAll<HTMLElement>(".headrow > .colhead")].filter((h) => !reader.classList.contains("off-" + h.dataset.ed));

  // ---------------------------------------------------------------- menu a comparsa
  let openPop: HTMLElement | null = null;
  const closePop = () => { if (openPop) { openPop.hidden = true; openPop.previousElementSibling?.setAttribute("aria-expanded", "false"); openPop = null; } };
  function menu(label: string, icon: string, fill: (box: HTMLElement) => void, wideBox = false) {
    const wrap = el("div", "dk-menu");
    const b = el("button", "dk-btn"); b.type = "button"; b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
    b.innerHTML = `<span class="dk-ico" aria-hidden="true">${icon}</span>`; b.append(el("span", "dk-lab", label));
    const box = el("div", "dk-pop" + (wideBox ? " dk-pop-wide" : "")); box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", label);
    fill(box);
    b.onclick = (e) => { e.stopPropagation(); const was = !box.hidden; closePop(); if (!was) { box.hidden = false; b.setAttribute("aria-expanded", "true"); openPop = box; } };
    box.addEventListener("click", (e) => e.stopPropagation());
    wrap.append(b, box);
    return { wrap, button: b, box };
  }
  document.addEventListener("click", () => closePop());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });

  // ---------------------------------------------------------------- una edizione alla volta
  const oneStyle = el("style");
  const oneBar = el("div", "dk-onebar"); oneBar.setAttribute("role", "tablist");
  function applyOne() {
    const on = store.get("desk:one") === "1" && mounted;
    const eds = visibleEds();
    let cur = store.get("desk:oneEd") ?? "";
    if (!eds.some((h) => h.dataset.ed === cur)) cur = eds[0]?.dataset.ed ?? "";
    oneStyle.textContent = on && cur ? `.reader .cell[data-ed]:not([data-ed="${CSS.escape(cur)}"]){display:none!important}.reader{--cols:1!important}` : "";
    oneBar.hidden = !on;
    oneBar.replaceChildren(...eds.map((h) => {
      const b = el("button", "dk-onetab", h.querySelector(".sigla")?.textContent ?? h.dataset.ed!); b.type = "button";
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(h.dataset.ed === cur));
      b.onclick = () => { store.set("desk:oneEd", h.dataset.ed!); applyOne(); };
      return b;
    }));
    html.classList.toggle("dk-one", on);
  }
  new MutationObserver(() => { if (mounted) { applyOne(); updateStatus(); } }).observe(reader, { attributes: true, attributeFilter: ["class"] });

  // ---------------------------------------------------------------- barra di stato
  const status = el("footer", "dk-status");
  const stLeft = el("span", "dk-st-l"), stRight = el("span", "dk-st-r", TX.keys);
  status.append(stLeft, stRight);
  let activeS = "";
  const updateStatus = () => {
    const v = activeS ? `${C.book} ${C.c}${C.lang === "en" ? ":" : ","}${activeS === "tit" ? C.title : activeS}` : `${C.book} ${C.c}`;
    stLeft.textContent = TX.status(v, visibleEds().length);
  };
  document.addEventListener("studio:active", (e) => { activeS = (e as CustomEvent).detail; updateStatus(); });

  // ---------------------------------------------------------------- navigatore dei libri
  const rail = el("nav", "dk-rail"); rail.setAttribute("aria-label", TX.books);
  async function fillRail() {
    const books = await nav();
    rail.replaceChildren();
    const head = el("div", "dk-rail-h");
    head.append(el("span", undefined, TX.books));
    const col = el("button", "dk-iconbtn", "«"); col.type = "button"; col.title = TX.collapse; col.setAttribute("aria-label", TX.collapse);
    col.onclick = () => { store.set("desk:rail", "0"); html.classList.add("dk-norail"); };
    head.append(col);
    rail.append(head);
    const list = el("div", "dk-rail-list");
    const groups: [string, string][] = [["AT", TX.at], ["DC", TX.dc], ["NT", TX.nt]];
    for (const [t, lab] of groups) {
      const bs = books.filter((b) => b[3] === t);
      if (!bs.length) continue;
      list.append(el("p", "dk-rail-t", lab));
      for (const [osis, name, n] of bs) {
        const d = el("details", "dk-book"); if (osis === C.osis) { d.open = true; d.classList.add("cur"); }
        const sm = el("summary", undefined, name);
        d.append(sm);
        const grid = el("div", "dk-chs");
        const fill = () => {
          if (grid.childElementCount) return;
          for (let c = 1; c <= n; c++) {
            const a = el("a", "dk-ch" + (osis === C.osis && c === C.c ? " cur" : ""), String(c)); a.href = chapterUrl(osis, c);
            if (osis === C.osis && c === C.c) a.setAttribute("aria-current", "page");
            grid.append(a);
          }
        };
        if (d.open) fill();
        d.addEventListener("toggle", () => { if (d.open) fill(); });
        d.append(grid);
        list.append(d);
      }
    }
    rail.append(list);
    requestAnimationFrame(() => list.querySelector(".dk-book.cur")?.scrollIntoView({ block: "center" }));
  }

  // ---------------------------------------------------------------- barra in alto
  function buildBar() {
    const bar = el("header", "dk-bar");
    // marchio (torna alla home)
    const brand = document.querySelector<HTMLAnchorElement>("header .brand")?.cloneNode(true) as HTMLAnchorElement | undefined;
    if (brand) { brand.className = "brand dk-brand"; brand.querySelector(".badge")?.remove(); bar.append(brand); }
    const railBtn = el("button", "dk-iconbtn dk-railbtn", "☰"); railBtn.type = "button"; railBtn.title = TX.expand; railBtn.setAttribute("aria-label", TX.expand);
    railBtn.onclick = () => { const hidden = html.classList.toggle("dk-norail"); store.set("desk:rail", hidden ? "0" : "1"); };
    bar.append(railBtn);
    // riferimento con capitolo precedente e seguente
    const refBox = el("form", "dk-ref");
    const prevA = document.querySelector<HTMLAnchorElement>(".pager a[rel=prev]"), nextA = document.querySelector<HTMLAnchorElement>(".pager a[rel=next]");
    const prev = el("a", "dk-iconbtn", "‹"); prev.title = TX.prev; prev.setAttribute("aria-label", TX.prev); if (prevA) prev.href = prevA.href; else prev.setAttribute("aria-disabled", "true");
    const next = el("a", "dk-iconbtn", "›"); next.title = TX.next; next.setAttribute("aria-label", TX.next); if (nextA) next.href = nextA.href; else next.setAttribute("aria-disabled", "true");
    const inp = el("input", "dk-refinp"); inp.type = "text"; inp.value = `${C.book} ${C.c}`; inp.placeholder = TX.refPh; inp.setAttribute("aria-label", TX.refPh); inp.spellcheck = false;
    inp.addEventListener("focus", () => inp.select());
    refBox.onsubmit = async (e) => { e.preventDefault(); const r = await resolve(inp.value); if (r) go(...r); else openPalette(inp.value); };
    refBox.append(prev, inp, next);
    bar.append(refBox);
    for (const a of [prevA, nextA]) if (a) { const l = el("link"); l.rel = "prefetch"; l.href = a.href; document.head.append(l); parts.push(l as unknown as HTMLElement); }

    // edizioni
    const nEd = () => visibleEds().length;
    const edM = menu(`${TX.editions} · ${nEd()}`, "▤", (box) => {
      move(document.querySelector("fieldset.picker"), box);
      move(document.querySelector("details.libpicker"), box);
    }, true);
    new MutationObserver(() => { const l = edM.button.querySelector(".dk-lab"); if (l) l.textContent = `${TX.editions} · ${nEd()}`; }).observe(reader, { attributes: true, attributeFilter: ["class"] });
    // vista: colonne, dimensione del testo, tema, lingua, titoli, differenze, sommario
    const viewM = menu(TX.view, "◐", (box) => {
      const seg = el("div", "dk-seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", TX.columns);
      const mk = (lab: string, one: boolean) => {
        const b = el("button", "dk-segbtn", lab); b.type = "button";
        const sync = () => b.setAttribute("aria-pressed", String((store.get("desk:one") === "1") === one));
        b.onclick = () => { store.set("desk:one", one ? "1" : "0"); applyOne(); seg.querySelectorAll("button").forEach((x) => (x as any)._sync?.()); };
        (b as any)._sync = sync; sync(); return b;
      };
      seg.append(mk(TX.parallel, false), mk(TX.one, true));
      const row = (lab: string, ctl: Node) => { const r = el("div", "dk-row"); r.append(el("span", "dk-rowlab", lab), ctl); return r; };
      box.append(row(TX.columns, seg));
      const tools = document.querySelector("header .tools");
      if (tools) { const holder = el("div", "dk-tools"); move(tools, holder); box.append(row(`${TX.size} · ${TX.theme} · ${TX.lang}`, holder)); }
      const opts = el("div", "dk-opts");
      move(document.querySelector(".secbar"), opts);
      move(document.querySelector(".dfbar"), opts);
      move(document.querySelector("details.tsko"), opts);
      move(document.querySelector(".wrap > p.hint"), opts);
      box.append(opts);
    }, true);
    bar.append(edM.wrap, viewM.wrap);
    const audios = [...document.querySelectorAll(".audiobar")];   // una registrazione per lingua (RV, KJV)
    if (audios.length) bar.append(menu(TX.audio, "♪", (box) => audios.forEach((a) => move(a, box))).wrap);
    const mapb = document.querySelector<HTMLElement>(".mapbox");   // mappa dei luoghi del capitolo
    if (mapb) bar.append(menu(mapb.dataset.label || "Map", "⌖", (box) => move(mapb, box), true).wrap);
    const sgBar = document.querySelector(".sg-bar");
    bar.append(menu(TX.layout, "▦", (box) => move(sgBar, box), true).wrap);
    const notes = [...document.querySelectorAll<HTMLElement>(".wrap > p.note")];
    if (notes.length) bar.append(menu(`${TX.notices} · ${notes.length}`, "ⓘ", (box) => notes.forEach((n) => move(n, box)), true).wrap);

    const sp = el("span", "dk-sp");
    const find = el("button", "dk-find"); find.type = "button";
    find.append(el("span", "dk-ico", "⌕"), el("span", "dk-lab", TX.search), el("kbd", undefined, "Ctrl K"));
    find.onclick = (e) => { e.stopPropagation(); openPalette(""); };
    const exit = el("button", "dk-exit", TX.exit); exit.type = "button";
    exit.onclick = () => document.querySelector<HTMLButtonElement>(".sg-toggle")?.click();
    bar.append(sp, find, exit);
    return bar;
  }

  // ---------------------------------------------------------------- riferimenti scritti
  async function resolve(q: string): Promise<[string, number, number?] | null> {
    const r = findRefs(q)[0];
    if (r) return [r.osis, r.c, r.v];
    const books = await nav();
    const m = /^\s*(.+?)\s*(\d+)?(?:[,:.](\d+))?\s*$/.exec(q);
    if (!m) return null;
    const name = dictKey(m[1]);
    const b = books.find((x) => dictKey(x[1]).startsWith(name) && name.length >= 2);
    if (!b) return null;
    const c = Math.min(Number(m[2] ?? 1), b[2]);
    return [b[0], c, m[3] ? Number(m[3]) : undefined];
  }

  // ---------------------------------------------------------------- tavolozza dei comandi
  const pal = el("div", "dk-palwrap"); pal.hidden = true;
  const palBox = el("div", "dk-pal"); palBox.setAttribute("role", "dialog"); palBox.setAttribute("aria-label", TX.search);
  const palInp = el("input", "dk-palinp"); palInp.type = "text"; palInp.placeholder = TX.palette; palInp.setAttribute("aria-label", TX.palette);
  palInp.setAttribute("role", "combobox"); palInp.setAttribute("aria-expanded", "true"); palInp.setAttribute("aria-controls", "dk-pallist"); palInp.spellcheck = false;
  const palList = el("ul", "dk-pallist"); palList.id = "dk-pallist"; palList.setAttribute("role", "listbox");
  palBox.append(palInp, palList); pal.append(palBox);
  pal.addEventListener("click", (e) => { if (e.target === pal) closePalette(); });
  document.body.append(pal);
  type Cmd = { kind: string; label: string; run: () => void; hint?: string; raw?: boolean };
  let cmds: Cmd[] = [], sel = 0, dictIdx: [string, string, string][] | null = null, dictP: Promise<void> | null = null;
  const loadDict = () => (dictP ??= fetch("/dizionario-indice.json").then((r) => r.json()).then((d) => { dictIdx = d; }).catch(() => { dictIdx = []; }));
  const click = (sel: string) => () => document.querySelector<HTMLElement>(sel)?.click();
  const check = (sel: string) => () => { const i = document.querySelector<HTMLInputElement>(sel); if (i) { i.checked = !i.checked; i.dispatchEvent(new Event("change", { bubbles: true })); } };
  function staticCmds(): Cmd[] {
    const S = (window as any).__studio;
    const out: Cmd[] = [];
    for (const [k, lab, open] of S?.slots?.() ?? []) if (!open) out.push({ kind: TX.panel, label: lab, run: () => S.add(k) });
    for (const [k, lab, mine] of S?.presets?.() ?? []) out.push({ kind: TX.layoutCmd, label: lab, raw: !!mine, run: () => S.preset(k, mine) });
    out.push(
      { kind: TX.toggle, label: TX.cmd.diff, run: check(".dftoggle input") },
      { kind: TX.toggle, label: TX.cmd.titles, run: check("#showtit") },
      { kind: TX.toggle, label: store.get("desk:one") === "1" ? TX.cmd.parallel : TX.cmd.one, run: () => { store.set("desk:one", store.get("desk:one") === "1" ? "0" : "1"); applyOne(); } },
      { kind: TX.view, label: TX.cmd.theme, run: click(".dk-tools .theme, header .theme") },
      { kind: TX.toggle, label: TX.cmd.wj, run: check('.readopt input[data-ro="wj"]') },
      { kind: TX.view, label: TX.cmd.bigger, run: click('[data-size="1"]') },
      { kind: TX.view, label: TX.cmd.smaller, run: click('[data-size="-1"]') },
      { kind: TX.page, label: TX.cmd.study, run: () => { location.href = C.study; } },
      { kind: TX.page, label: TX.cmd.dictPage, run: () => { location.href = `/${C.lang}/${SLUG[C.lang].dictionary}/`; } },
      { kind: TX.page, label: TX.cmd.lexicon, run: () => { location.href = `/${C.lang}/${SLUG[C.lang].lexicon}/`; } },
      { kind: TX.page, label: TX.cmd.exit, run: () => document.querySelector<HTMLButtonElement>(".sg-toggle")?.click() },
    );
    return out;
  }
  const norm = (s: string) => dictKey(s);
  async function refresh() {
    const q = palInp.value.trim(), nq = norm(q);
    const out: Cmd[] = [];
    if (q) {
      const r = findRefs(q)[0];
      const books = await nav();
      if (r) {
        const b = books.find((x) => x[0] === r.osis);
        out.push({ kind: TX.go, label: `${b?.[1] ?? r.osis} ${r.c}${r.v ? (C.lang === "en" ? ":" : ",") + r.v : ""}`, run: () => go(r.osis, r.c, r.v) });
      }
      for (const b of books.filter((x) => norm(x[1]).includes(nq)).slice(0, 6)) {
        const m = /(\d+)(?:[,:.](\d+))?\s*$/.exec(q);
        const c = m ? Math.min(Number(m[1]), b[2]) : 1;
        if (!r || r.osis !== b[0]) out.push({ kind: TX.openBook, label: `${b[1]}${m ? " " + c : ""}`, run: () => go(b[0], c, m?.[2] ? Number(m[2]) : undefined) });
      }
    }
    // interfaccia tradotta sul dispositivo (xlang.ts): si confronta anche con l'etichetta tradotta
    const xl: (x: string) => string = (window as any).__xlLook ?? ((x: string) => x);
    for (const c of staticCmds()) if (!q || norm(c.label).includes(nq) || norm(c.kind).includes(nq) || norm(xl(c.label)).includes(nq)) out.push(c);
    if (q.length >= 3) {
      if (!dictIdx) { loadDict().then(() => { if (!pal.hidden) refresh(); }); }
      else for (const [k, t] of dictIdx.filter((x) => x[0].startsWith(nq)).sort((a, z) => a[0].length - z[0].length).slice(0, 5))
        out.push({ kind: TX.dict, label: t, raw: true, run: () => { window.open(`/${C.lang}/${SLUG[C.lang].dictionary}/#${encodeURIComponent(k)}`, "_blank", "noopener"); } });
      out.push({ kind: TX.page, label: TX.searchBible(q), run: () => { location.href = `/${C.lang}/${SLUG[C.lang].search}/#q=${encodeURIComponent(q)}`; } });
    }
    cmds = out; sel = 0; draw();
  }
  function draw() {
    palList.replaceChildren();
    if (!cmds.length) { palList.append(el("li", "dk-palnone", TX.none)); return; }
    cmds.slice(0, 40).forEach((c, i) => {
      const li = el("li", "dk-palitem" + (i === sel ? " on" : "")); li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(i === sel)); li.id = `dk-opt-${i}`;
      const lab = el("span", "dk-pallab", c.label);
      if (c.raw) lab.setAttribute("translate", "no");   // voce del dizionario o disposizione dell'utente
      li.append(el("span", "dk-palkind", c.kind), lab);
      li.onmousemove = () => { if (sel !== i) { sel = i; draw(); } };
      li.onclick = () => runSel(i);
      palList.append(li);
    });
    palInp.setAttribute("aria-activedescendant", `dk-opt-${sel}`);
    palList.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }
  function runSel(i = sel) { const c = cmds[i]; if (!c) return; closePalette(); c.run(); }
  let palT = 0;
  palInp.addEventListener("input", () => { clearTimeout(palT); palT = window.setTimeout(refresh, 60); });
  palInp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(cmds.length - 1, sel + 1); draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === "Enter") { e.preventDefault(); runSel(); }
    else if (e.key === "Escape") { e.preventDefault(); closePalette(); }
  });
  let lastFocus: HTMLElement | null = null;
  function openPalette(q: string) { closePop(); lastFocus = document.activeElement as HTMLElement; pal.hidden = false; palInp.value = q; refresh(); palInp.focus(); }
  function closePalette() { pal.hidden = true; lastFocus?.focus?.(); }
  document.addEventListener("keydown", (e) => {
    if (!mounted) return;
    const t = e.target as HTMLElement;
    const typing = t.closest("input, textarea, select, [contenteditable]");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPalette("") : closePalette(); }
    else if (e.key === "/" && !typing && pal.hidden) { e.preventDefault(); openPalette(""); }
  });

  // ---------------------------------------------------------------- montaggio
  function mount() {
    mounted = true;
    store.set("desk:last", location.pathname);
    html.classList.add("desk");
    if (store.get("desk:rail") === "0") html.classList.add("dk-norail");
    const bar = buildBar();
    document.body.prepend(bar, rail);
    document.body.append(status);
    document.head.append(oneStyle);
    parts.push(bar, rail, status);
    reader.before(oneBar);
    // intestazioni di colonna compatte: il tipo resta nel suggerimento
    reader.querySelectorAll<HTMLElement>(".headrow > .colhead").forEach((h) => { h.title = [...h.querySelectorAll(".tag")].map((t) => t.textContent).join(" · "); });
    fillRail();
    applyOne();
    activeS = (window as any).__studio?.active?.() ?? "";
    updateStatus();
    window.scrollTo(0, 0);
  }
  function unmount() {
    mounted = false;
    closePop(); closePalette();
    for (const [node, parent, next] of moved.splice(0).reverse()) if (parent) parent.insertBefore(node, next && next.parentNode === parent ? next : null);
    parts.splice(0).forEach((p) => p.remove());
    oneBar.remove(); oneStyle.remove();
    html.classList.remove("desk", "dk-one");
  }
  const update = () => {
    const want = html.classList.contains("studio") && wide.matches;
    if (want && !mounted) mount(); else if (!want && mounted) unmount();
  };
  new MutationObserver(update).observe(html, { attributes: true, attributeFilter: ["class"] });
  wide.addEventListener("change", update);
  update();
}
