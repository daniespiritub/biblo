// Quaderno di studio: diario per data, quaderni tematici e note sui versetti, con ricerca (parole, etichette
// o passi citati), esportazione in Markdown e stampa/PDF. Tutto nel browser (stesso archivio del lettore).
import { ST } from "../lib/study-i18n";
import { load, save, allTags, newId, type Store, type Page } from "./store";
import { createEditor, renderRich, ED_T, plain, textToHtml, toMarkdown, refsIn, passage, wireRefs, hidePop, type RefCtx, type Editor } from "./editor";
import { norm, findRefs } from "../lib/refs";

export interface NbCfg {
  lang: "it" | "es" | "en";
  base: string;
  books: Record<string, [string, string, number, string]>;   // osis -> [nome, slug, capitoli, testamento]
  eds: [string, string][];                                    // [id, sigla] delle edizioni per il testo dei versetti
}

type Sec = "diary" | "verses" | "search" | `nb:${string}` | `tag:${string}`;
interface Item { kind: "page" | "note"; id: string; title: string; meta: string; t: string; h: string; tags: string[]; sort: number | string; refs: string }

export function initNotebook(box: HTMLElement, C: NbCfg, getEd: () => string) {
  const T = ST[C.lang], N = T.nb;
  const ctx: RefCtx = { lang: C.lang, base: C.base, ed: getEd, T: ED_T[C.lang] };
  const order = Object.keys(C.books);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
  };
  const btn = (cls: string, text: string, fn: () => void, title?: string) => {
    const b = el("button", cls, text); b.type = "button"; b.onclick = fn; if (title) { b.title = title; b.setAttribute("aria-label", title); } return b;
  };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const fmtDay = (iso?: string) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(C.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };
  const fmtTime = (t: number) => new Date(t).toLocaleString(C.lang, { dateStyle: "medium", timeStyle: "short" });
  const parseRef = (ref: string) => { const [b, c, v] = ref.split("."); return { b, c: +c, v }; };
  const refLabel = (ref: string) => { const { b, c, v } = parseRef(ref); return C.lang === "en" ? `${C.books[b]?.[0] ?? b} ${c}:${v === "tit" ? "title" : v}` : `${C.books[b]?.[0] ?? b} ${c},${v === "tit" ? "tit." : v}`; };
  const refHref = (ref: string) => { const { b, c, v } = parseRef(ref); return `${C.base}${C.books[b]?.[1] ?? b.toLowerCase()}/${c}/#v${v === "tit" ? "0" : v}`; };
  const sigla = (id: string) => C.eds.find((e) => e[0] === id)?.[1] ?? id;
  const refSort = (ref: string) => { const { b, c, v } = parseRef(ref); return (order.indexOf(b) + 1) * 1e6 + c * 1e3 + (v === "tit" ? 0 : +v); };

  // ---------------------------------------------------------------- stato
  let sec: Sec = "diary";
  try { const s = localStorage.getItem("nb:sec") as Sec | null; if (s && !s.startsWith("tag:")) sec = s; } catch {}
  let q = "";
  let open: string | null = null;            // id della pagina o "note:<ref>"
  let editor: Editor | null = null, flush: (() => void) | null = null;

  const write = (fn: (s: Store) => void): { s: Store; ok: boolean } => { const s = load(); fn(s); return { s, ok: save(s) }; };

  // ---------------------------------------------------------------- struttura fissa
  const side = el("aside", "nb-side");
  const search = el("input", "nb-search"); search.type = "search"; search.placeholder = N.search; search.setAttribute("aria-label", N.search);
  const newEntryBtn = btn("nb-primary", "+ " + N.newEntry, () => newPage("d"));
  const nav = el("nav", "nb-nav"); nav.setAttribute("aria-label", T.nb.tabs.nb);
  const tagsBox = el("div", "nb-tagsbox");
  side.append(search, newEntryBtn, nav, tagsBox, el("p", "nb-tip", N.tip));
  const main = el("section", "nb-main"); main.setAttribute("aria-live", "polite");
  box.classList.add("nb");
  box.replaceChildren(side, main);
  wireRefs(main, ctx);

  let sT = 0;
  search.addEventListener("input", () => {
    clearTimeout(sT);
    sT = window.setTimeout(() => { q = search.value.trim(); if (q) go("search"); else if (sec === "search") go("diary"); else renderMain(); }, 180);
  });

  // ---------------------------------------------------------------- dati per gli elenchi
  const pageItem = (p: Page, s: Store): Item => ({
    kind: "page", id: p.id, h: p.h, t: p.t, tags: p.tags,
    title: p.title.trim() || (p.k === "d" ? fmtDay(p.date) : N.untitled),
    meta: p.k === "d" ? (p.title.trim() ? fmtDay(p.date) : "") : (s.nbs[p.nb ?? ""]?.name ?? ""),
    sort: p.k === "d" ? `${p.date ?? ""}|${p.created}` : p.upd, refs: p.title + " " + p.t,
  });
  const noteItem = (ref: string, s: Store): Item => {
    const n = s.notes[ref];
    return { kind: "note", id: "note:" + ref, title: refLabel(ref), meta: N.verses, t: n.t, h: n.h ?? textToHtml(n.t), tags: n.tags, sort: refSort(ref), refs: n.t };
  };
  const allItems = (s: Store) => [
    ...Object.values(s.pages).map((p) => pageItem(p, s)),
    ...Object.keys(s.notes).map((r) => noteItem(r, s)),
  ];

  function itemsFor(s: Store, which: Sec): Item[] {
    if (which === "diary") return Object.values(s.pages).filter((p) => p.k === "d").map((p) => pageItem(p, s)).sort((a, z) => String(z.sort).localeCompare(String(a.sort)));
    if (which === "verses") return Object.keys(s.notes).map((r) => noteItem(r, s)).sort((a, z) => (a.sort as number) - (z.sort as number));
    if (which.startsWith("nb:")) { const id = which.slice(3); return Object.values(s.pages).filter((p) => p.k === "t" && p.nb === id).map((p) => pageItem(p, s)).sort((a, z) => (z.sort as number) - (a.sort as number)); }
    if (which.startsWith("tag:")) { const t = which.slice(4); return allItems(s).filter((i) => i.tags.includes(t)); }
    return searchItems(s, q);
  }

  // ricerca: un passo citato ("Gv 3,16") trova le note su quel versetto e le pagine che lo citano; altrimenti tutte le parole
  function searchItems(s: Store, query: string): Item[] {
    const qrefs = findRefs(query);
    const items = allItems(s);
    if (qrefs.length) {
      const hit = (osis: string, c: number, v?: number, v2?: number) => qrefs.some((r) =>
        r.osis === osis && r.c === c && (!r.v || !v || (v <= (r.v2 ?? r.v) && (v2 ?? v) >= r.v)));
      return items.filter((i) => {
        if (i.kind === "note") { const { b, c, v } = parseRef(i.id.slice(5)); if (hit(b, c, v === "tit" ? undefined : +v)) return true; }
        return refsIn(i.refs).some((r) => hit(r.osis, r.c, r.v, r.v2));
      });
    }
    const words = norm(query).split(/\s+/).filter(Boolean);
    return items.filter((i) => { const hay = norm(`${i.title} ${i.meta} ${i.t} ${i.tags.join(" ")}`); return words.every((w) => hay.includes(w)); })
      .sort((a, z) => norm(z.title).includes(words[0]) ? 1 : norm(a.title).includes(words[0]) ? -1 : 0);
  }

  // ---------------------------------------------------------------- barra laterale
  function renderSide() {
    const s = load();
    const count = (which: Sec) => itemsFor(s, which).length;
    const navBtn = (which: Sec, label: string, n: number) => {
      const b = btn("nb-navbtn" + (sec === which ? " on" : ""), "", () => go(which));
      if (sec === which) b.setAttribute("aria-current", "true");
      const lab = el("span", "nb-navlab", label);
      if (which.startsWith("nb:")) lab.setAttribute("translate", "no");   // nome scelto dall'utente
      b.append(lab, el("span", "nb-n", String(n)));
      const li = el("li"); li.append(b); return li;
    };
    const ul = el("ul");
    ul.append(navBtn("diary", N.diary, count("diary")), navBtn("verses", N.verses, count("verses")));
    const head = el("li", "nb-navhead"); head.append(el("span", undefined, N.topics));
    const add = btn("nb-add", "+", () => showNbForm(), N.newNb); head.append(add);
    ul.append(head);
    const form = el("li", "nb-form"); form.hidden = true; form.id = "nb-form";
    const inp = el("input"); inp.type = "text"; inp.placeholder = N.nbName; inp.maxLength = 80; inp.setAttribute("aria-label", N.nbName);
    const ok = btn("nb-small", N.create, () => createNb(inp.value));
    const no = btn("nb-small ghost", N.cancel, () => { form.hidden = true; });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); createNb(inp.value); } if (e.key === "Escape") form.hidden = true; });
    form.append(inp, ok, no);
    ul.append(form);
    const nbs = Object.entries(s.nbs).sort((a, z) => a[1].name.localeCompare(z[1].name, C.lang));
    for (const [id, nb] of nbs) ul.append(navBtn(`nb:${id}`, nb.name, count(`nb:${id}`)));
    if (!nbs.length) { const li = el("li", "nb-hint", N.emptyTopics); ul.append(li); }
    nav.replaceChildren(ul);

    const tags = allTags(s);
    tagsBox.replaceChildren();
    if (tags.length) {
      tagsBox.append(el("p", "nb-sidehead", N.tags));
      const wrap = el("div", "nb-tagchips");
      for (const t of tags) {
        const on = sec === `tag:${t}`;
        const b = btn("chip" + (on ? " on" : ""), t, () => go(on ? "diary" : `tag:${t}`));
        b.setAttribute("aria-pressed", String(on));
        wrap.append(b);
      }
      tagsBox.append(wrap);
    }
  }
  function showNbForm() { const f = document.getElementById("nb-form") as HTMLElement; f.hidden = false; (f.querySelector("input") as HTMLInputElement).focus(); }
  function createNb(name: string) {
    name = name.trim(); if (!name) return;
    const id = newId();
    write((s) => { s.nbs[id] = { name, created: Date.now(), upd: Date.now() }; });
    go(`nb:${id}`);
  }

  // ---------------------------------------------------------------- navigazione
  function go(which: Sec, page: string | null = null) {
    closeEditor();
    sec = which; open = page;
    if (which !== "search") { q = ""; search.value = ""; }
    try { if (!which.startsWith("tag:") && which !== "search") localStorage.setItem("nb:sec", which); } catch {}
    renderSide(); renderMain();
  }

  function closeEditor() {
    flush?.(); flush = null;
    if (open && !open.startsWith("note:")) {
      // pagine lasciate vuote: non restano nell'elenco
      write((s) => { const p = s.pages[open!]; if (p && !p.title.trim() && !p.t.trim() && !p.tags.length) delete s.pages[open!]; });
    }
    editor = null; hidePop();
    box.classList.remove("nb-editing");
  }

  function newPage(k: "d" | "t", nb?: string) {
    const id = newId(), now = Date.now();
    const p: Page = { id, k, title: "", h: "", t: "", tags: [], created: now, upd: now, ...(k === "d" ? { date: today() } : { nb }) };
    write((s) => { s.pages[id] = p; });
    go(k === "d" ? "diary" : `nb:${nb}`, id);
  }

  // ---------------------------------------------------------------- area principale
  const sectionTitle = (s: Store, which: Sec) =>
    which === "diary" ? N.diary : which === "verses" ? N.verses : which === "search" ? N.results(searchItems(s, q).length)
      : which.startsWith("tag:") ? `${N.tags}: ${which.slice(4)}` : s.nbs[which.slice(3)]?.name ?? N.topics;

  function renderMain() {
    const s = load();
    if (sec.startsWith("nb:") && !s.nbs[sec.slice(3)]) sec = "diary";
    if (open) return renderPage(s);
    const items = itemsFor(s, sec);
    const head = el("div", "nb-head");
    const h2 = el("h2", undefined, sectionTitle(s, sec));
    head.append(h2);
    const acts = el("div", "nb-acts");
    if (sec.startsWith("nb:")) {
      const id = sec.slice(3);
      acts.append(btn("nb-primary", "+ " + N.newPage, () => newPage("t", id)));
      acts.append(btn("gbtn", "✎", () => renameNb(id, h2), N.rename));
    }
    if (items.length) {
      acts.append(btn("gbtn", N.exportMd, () => exportMd(sectionTitle(s, sec), items)));
      acts.append(btn("gbtn", N.print, () => printItems(sectionTitle(s, sec), items)));
    }
    if (sec.startsWith("nb:")) {
      const id = sec.slice(3);
      acts.append(btn("gbtn danger", N.deleteNb, () => {
        const n = items.length;
        if (!confirm(N.confirmDeleteNb(s.nbs[id].name, n))) return;
        write((x) => { delete x.nbs[id]; for (const p of Object.values(x.pages)) if (p.k === "t" && p.nb === id) delete x.pages[p.id]; });
        go("diary");
      }));
    }
    head.append(acts);
    const list = el("ul", "nb-list");
    if (!items.length) {
      const msg = sec === "diary" ? N.emptyDiary : sec === "verses" ? N.emptyVerses : sec === "search" || sec.startsWith("tag:") ? N.noResults : N.emptyNb;
      main.replaceChildren(head, el("p", "nb-empty", msg));
      return;
    }
    const words = sec === "search" && !findRefs(q).length ? norm(q).split(/\s+/).filter(Boolean) : [];
    for (const it of items) list.append(card(it, words, sec === "search" || sec.startsWith("tag:")));
    main.replaceChildren(head, list);
  }

  function card(it: Item, words: string[], showMeta: boolean) {
    const li = el("li");
    const b = el("button", "nb-card"); b.type = "button";
    b.onclick = () => {
      if (it.kind === "note") go(sec, it.id);
      else { const p = load().pages[it.id]; go(sec === "search" || sec.startsWith("tag:") ? sec : p?.k === "d" ? "diary" : `nb:${p?.nb}`, it.id); }
    };
    const top = el("span", "nb-ctop");
    top.append(el("span", "nb-ctitle", it.title));
    const meta = showMeta || (it.kind === "page" && sec === "diary") ? it.meta : "";
    if (meta) top.append(el("span", "nb-cmeta", meta));
    b.append(top);
    const snip = el("span", "nb-csnip");
    const text = it.t.replace(/\s+/g, " ").trim();
    if (words.length) mark(snip, text, words); else snip.textContent = text.length > 220 ? text.slice(0, 220) + "…" : text;
    if (text) b.append(snip);
    if (it.tags.length) { const tg = el("span", "nb-ctags"); it.tags.forEach((t) => tg.append(el("span", "chip", t))); b.append(tg); }
    li.append(b);
    return li;
  }

  // estratto con le parole cercate evidenziate
  function mark(into: HTMLElement, text: string, words: string[]) {
    const low = [...text].map((ch) => norm(ch)).join("");
    if (low.length !== text.length) { into.textContent = text.slice(0, 220); return; }
    const first = Math.min(...words.map((w) => { const i = low.indexOf(w); return i < 0 ? Infinity : i; }));
    const from = Number.isFinite(first) ? Math.max(0, first - 60) : 0;
    const to = Math.min(text.length, from + 240);
    const seg = text.slice(from, to), segLow = low.slice(from, to);
    const ranges: [number, number][] = [];
    for (const w of words) { let i = segLow.indexOf(w); while (i >= 0) { ranges.push([i, i + w.length]); i = segLow.indexOf(w, i + w.length); } }
    ranges.sort((a, z) => a[0] - z[0]);
    let pos = 0;
    if (from > 0) into.append("…");
    for (const [a, z] of ranges) { if (a < pos) continue; into.append(seg.slice(pos, a), el("mark", undefined, seg.slice(a, z))); pos = z; }
    into.append(seg.slice(pos) + (to < text.length ? "…" : ""));
  }

  function renameNb(id: string, h2: HTMLElement) {
    const inp = el("input", "nb-rename"); inp.type = "text"; inp.value = load().nbs[id]?.name ?? ""; inp.maxLength = 80; inp.setAttribute("aria-label", N.rename);
    const done = (keep: boolean) => {
      const v = inp.value.trim();
      if (keep && v) write((s) => { if (s.nbs[id]) { s.nbs[id].name = v; s.nbs[id].upd = Date.now(); } });
      renderSide(); renderMain();
    };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(true); if (e.key === "Escape") done(false); });
    inp.addEventListener("blur", () => done(true));
    h2.replaceWith(inp); inp.focus(); inp.select();
  }

  // ---------------------------------------------------------------- pagina aperta
  function renderPage(s: Store) {
    box.classList.add("nb-editing");
    const isNote = open!.startsWith("note:");
    const ref = isNote ? open!.slice(5) : "";
    const page = isNote ? null : s.pages[open!];
    if (!isNote && !page) { open = null; return renderMain(); }
    if (isNote && !s.notes[ref]) { open = null; return renderMain(); }

    const back = btn("nb-back", "← " + (sec === "search" ? N.results(searchItems(s, q).length) : sectionTitle(s, sec)), () => go(sec));
    const head = el("div", "nb-head nb-edhead");
    const acts = el("div", "nb-acts");
    head.append(back, acts);
    const status = el("p", "nb-status", "");
    const body: HTMLElement[] = [];
    let tags = [...(isNote ? s.notes[ref].tags : page!.tags)];
    let title: HTMLInputElement | null = null, date: HTMLInputElement | null = null, nbSel: HTMLSelectElement | null = null;

    if (isNote) {
      const h = el("h2", "nb-reftitle"); const a = el("a", undefined, refLabel(ref)); a.href = refHref(ref); a.title = N.openVerse; h.append(a);
      const vt = el("blockquote", "nb-verse");
      passage(getEd(), ref).then((ps) => { if (ps.length) { vt.textContent = ps.join(" ") + " "; vt.append(el("cite", undefined, "— " + sigla(getEd()))); } else vt.remove(); });
      body.push(h, vt);
    } else {
      title = el("input", "nb-title"); title.type = "text"; title.value = page!.title; title.placeholder = page!.k === "d" ? fmtDay(page!.date) : N.titlePh; title.setAttribute("aria-label", N.titlePh);
      const meta = el("div", "nb-meta");
      if (page!.k === "d") {
        const l = el("label"); date = el("input"); date.type = "date"; date.value = page!.date ?? today(); date.required = true;
        l.append(N.date + " ", date); meta.append(l);
        date.addEventListener("change", () => { if (title && !title.value) title.placeholder = fmtDay(date!.value); queue(); });
      } else {
        const l = el("label"); nbSel = el("select");
        for (const [id, nb] of Object.entries(s.nbs).sort((a, z) => a[1].name.localeCompare(z[1].name, C.lang))) { const o = el("option", undefined, nb.name); o.value = id; nbSel.append(o); }
        nbSel.value = page!.nb ?? "";
        l.append(N.notebook + " ", nbSel); meta.append(l);
        nbSel.addEventListener("change", () => { queue(); sec = `nb:${nbSel!.value}`; renderSide(); back.textContent = "← " + sectionTitle(load(), sec); });
      }
      if (page!.upd > page!.created + 1000) status.textContent = N.saved(fmtTime(page!.upd));
      title.addEventListener("input", queue);
      body.push(title, meta);
    }
    if (isNote && s.notes[ref].upd) status.textContent = N.saved(fmtTime(s.notes[ref].upd));

    editor = createEditor({ html: isNote ? (s.notes[ref].h ?? textToHtml(s.notes[ref].t)) : page!.h, placeholder: N.notePh, ctx, onChange: queue, label: isNote ? refLabel(ref) : N.titlePh, minRows: 12 });

    // etichette
    const tagWrap = el("div", "nb-tagedit");
    const tagChips = el("div", "sn-tags");
    const tagIn = el("input", "sn-taginput"); tagIn.type = "text"; tagIn.placeholder = T.tagsPh; tagIn.setAttribute("aria-label", N.tags);
    const dl = el("datalist"); dl.id = "nb-taglist"; allTags(s).forEach((t) => { const o = el("option"); o.value = t; dl.append(o); });
    tagIn.setAttribute("list", "nb-taglist");
    const drawTags = () => tagChips.replaceChildren(...tags.map((t) => {
      const c = el("span", "chip-tag", t);
      c.append(btn("", "×", () => { tags = tags.filter((y) => y !== t); drawTags(); queue(); }, "× " + t));
      return c;
    }));
    tagIn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        const v = tagIn.value.trim().replace(/,$/, "");
        if (v && !tags.includes(v)) { tags.push(v); drawTags(); queue(); }
        tagIn.value = "";
      }
    });
    tagIn.addEventListener("blur", () => { const v = tagIn.value.trim(); if (v && !tags.includes(v)) { tags.push(v); drawTags(); queue(); } tagIn.value = ""; });
    drawTags();
    tagWrap.append(el("span", "sn-label", N.tags), tagChips, tagIn, dl);

    // salvataggio (con ritardo breve mentre si scrive)
    let timer = 0;
    function persist() {
      clearTimeout(timer); flush = null;
      if (!editor) return;
      const h = editor.html(), t = plain(h), now = Date.now();
      const { s: ns, ok } = write((x) => {
        if (isNote) {
          if (!t.trim() && !tags.length) delete x.notes[ref];
          else x.notes[ref] = { t, h, tags: [...tags], upd: now };
        } else {
          const p = x.pages[open!]; if (!p) return;
          Object.assign(p, { title: title!.value, h, t, tags: [...tags], upd: now });
          if (date) p.date = date.value || p.date || today();
          if (nbSel && x.nbs[nbSel.value]) p.nb = nbSel.value;
        }
      });
      status.textContent = ok ? (isNote && !ns.notes[ref] ? "" : N.saved(fmtTime(now))) : N.saveErr;
      status.classList.toggle("err", !ok);
    }
    function queue() { clearTimeout(timer); timer = window.setTimeout(persist, 400); flush = persist; }

    acts.append(btn("gbtn", N.exportMd, () => { persist(); const x = load(); exportMd(isNote ? refLabel(ref) : (x.pages[open!]?.title || N.untitled), [isNote ? noteItem(ref, x) : pageItem(x.pages[open!], x)]); }));
    acts.append(btn("gbtn", N.print, () => { persist(); const x = load(); printItems(isNote ? refLabel(ref) : (x.pages[open!]?.title || N.untitled), [isNote ? noteItem(ref, x) : pageItem(x.pages[open!], x)]); }));
    acts.append(btn("gbtn danger", isNote ? T.deleteNote : N.deletePage, () => {
      if (!confirm(isNote ? T.confirmDelete : N.confirmDeletePage)) return;
      clearTimeout(timer); flush = null;
      write((x) => { if (isNote) delete x.notes[ref]; else delete x.pages[open!]; });
      editor = null; open = null; box.classList.remove("nb-editing"); renderSide(); renderMain();
    }));

    main.replaceChildren(head, ...body, editor.root, tagWrap, status);
    if (!isNote && !page!.title && !page!.t) { if (page!.k === "d") editor.focus(); else title?.focus(); }
    window.scrollTo({ top: Math.min(window.scrollY, box.getBoundingClientRect().top + window.scrollY - 70) });
  }

  // ---------------------------------------------------------------- esportazione e stampa
  const stamp = () => new Date().toLocaleDateString(C.lang, { dateStyle: "long" });
  const slug = (t: string) => norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "quaderno";

  async function exportMd(name: string, items: Item[]) {
    const ed = getEd();
    const parts = [`# ${name}`, `_${N.printedOn(stamp())}_`];
    for (const it of items) {
      const sec2 = [`## ${it.title}`];
      if (it.meta && it.kind === "page" && it.meta !== name) sec2.push(`_${it.meta}_`);
      if (it.kind === "note") { const ps = await passage(ed, it.id.slice(5)); if (ps.length) sec2.push(ps.map((p) => `> ${p}`).join("\n") + `\n>\n> — ${sigla(ed)}`); }
      const body = toMarkdown(it.h); if (body) sec2.push(body);
      if (it.tags.length) sec2.push(`${N.tags}: ${it.tags.map((t) => "#" + t.replace(/\s+/g, "_")).join(" ")}`);
      parts.push(sec2.join("\n\n"));
    }
    const blob = new Blob([parts.join("\n\n") + "\n"], { type: "text/markdown;charset=utf-8" });
    const a = el("a"); a.href = URL.createObjectURL(blob); a.download = `biblo-${slug(name)}-${today()}.md`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function printItems(name: string, items: Item[]) {
    document.getElementById("nb-print")?.remove();
    const ed = getEd();
    const pr = el("div"); pr.id = "nb-print"; pr.lang = C.lang;
    pr.append(el("h1", undefined, name), el("p", "nb-pstamp", N.printedOn(stamp())));
    for (const it of items) {
      const art = el("article");
      art.append(el("h2", undefined, it.title));
      if (it.meta && it.kind === "page" && it.meta !== name) art.append(el("p", "nb-pmeta", it.meta));
      if (it.kind === "note") { const ps = await passage(ed, it.id.slice(5)); if (ps.length) art.append(el("blockquote", undefined, `${ps.join(" ")} — ${sigla(ed)}`)); }
      art.append(renderRich(it.h, ctx));
      if (it.tags.length) art.append(el("p", "nb-pmeta", `${N.tags}: ${it.tags.join(", ")}`));
      pr.append(art);
    }
    document.body.append(pr);
    document.documentElement.classList.add("nb-printing");
    const done = () => { document.documentElement.classList.remove("nb-printing"); pr.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  }

  // ---------------------------------------------------------------- avvio e sincronizzazione tra schede
  window.addEventListener("storage", (e) => { if (e.key === "studio:v1" && !editor) { renderSide(); renderMain(); } });
  window.addEventListener("pagehide", () => flush?.());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush?.(); });
  renderSide(); renderMain();

  return {
    refresh: () => { if (!editor) { renderSide(); renderMain(); } },
    openNote: (ref: string) => go("verses", "note:" + ref),
    openPage: (id: string) => { const p = load().pages[id]; if (p) go(p.k === "d" ? "diary" : `nb:${p.nb}`, id); return !!p; },
  };
}
