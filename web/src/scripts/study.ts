// Studio personale nel lettore: menu del versetto, evidenziazioni, note ed etichette,
// segnalibri, copia con formati e fonte, confronto di tutte le edizioni.
import { ST, COLORS } from "../lib/study-i18n";
import { load, update, type Store } from "./store";
import { createEditor, ED_T, plain, textToHtml, type RefCtx } from "./editor";
import { markPair } from "./diff";
import { addClips } from "./apuntes-store";
import { translateBox, needsHelp } from "./translate";

interface Ed { id: string; sigla: string; titolo: string; licenza: string; fonte: string; lingua: string; dir: string; nd?: boolean }
interface Cfg { lang: "it" | "es" | "en"; osis: string; c: number; book: string; title: string; eds: Ed[]; lib?: Ed[]; study: string; base: string }

const cfgEl = document.getElementById("studycfg");
const reader = document.querySelector<HTMLElement>(".reader");
if (cfgEl && reader) init(JSON.parse(cfgEl.textContent!) as Cfg, reader);

function init(C: Cfg, reader: HTMLElement) {
  const T = ST[C.lang];
  const rows = [...reader.querySelectorAll<HTMLElement>(".row[id^='v']")];
  const sOf = (row: HTMLElement) => (row.id === "v0" ? "tit" : row.id.slice(1));
  const refOf = (s: string) => `${C.osis}.${C.c}.${s}`;
  const vsep = C.lang === "en" ? ":" : ",";   // separatore capitolo/versetto: "Gv 3,16", "John 3:16"
  const label = (s: string) => `${C.book} ${C.c}${vsep}${s === "tit" ? C.title : s}`;
  const rowOf = (s: string) => document.getElementById(s === "tit" ? "v0" : `v${s}`) as HTMLElement | null;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x;
  };
  const fmtDate = (t: number) => new Date(t).toLocaleString(C.lang, { dateStyle: "medium", timeStyle: "short" });

  // ---------------------------------------------------------------- indicatori sulle righe
  function paint(s: Store = load()) {
    for (const row of rows) {
      const ref = refOf(sOf(row));
      const hl = s.hl[ref];
      if (hl) row.dataset.hl = hl; else delete row.dataset.hl;
      let marks = row.querySelector<HTMLElement>(".smarks");
      const note = s.notes[ref], bm = s.bm[ref];
      if (!note && !bm) { marks?.remove(); continue; }
      if (!marks) {
        marks = el("span", "smarks");
        const first = row.querySelector(".cell .vn");
        first?.after(marks);
      }
      marks.replaceChildren();
      if (bm) { const b = el("span", "sm-bm", "★"); b.title = T.indicatorBm; marks.append(b); }
      if (note) {
        const n = el("button", "sm-note", "✎"); n.type = "button"; n.title = T.indicatorNote + (note.tags.length ? ` · ${note.tags.join(", ")}` : "");
        n.onclick = (e) => { e.stopPropagation(); openNote(sOf(row)); };
        marks.append(n);
      }
    }
  }
  paint();
  window.addEventListener("storage", (e) => { if (e.key === "studio:v1") { paint(); paintAllWords(); } });

  // ---------------------------------------------------------------- parole evidenziate (10 colori)
  // Si seleziona del testo in un versetto di qualsiasi edizione e si sceglie un colore. Si salvano le posizioni delle
  // parole (stessa divisione in parole per salvare e per ridisegnare), per edizione e versetto proprio.
  const WH_RE = /\p{L}[\p{L}\p{M}’ʼ'᾽]*/gu;
  const whKey = (v: HTMLElement) => {
    const cell = v.closest<HTMLElement>(".cell[data-ed]"), row = v.closest<HTMLElement>(".row[id^='v']");
    return cell && row ? `${cell.dataset.ed}|${refOf(sOf(row))}|${v.querySelector(".vn")?.textContent?.trim() ?? ""}` : "";
  };
  const textNodes = (root: Node) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const out: Text[] = []; let n: Node | null;
    while ((n = w.nextNode())) out.push(n as Text);
    return out;
  };
  function paintWords(v: HTMLElement, s: Store) {
    const tx = v.querySelector<HTMLElement>(".txt"); if (!tx) return;
    tx.querySelectorAll("mark.whl").forEach((m) => { const p = m.parentNode!; m.replaceWith(...m.childNodes); p.normalize(); });
    const map = s.wh?.[whKey(v)]; if (!map) return;
    let i = 0;
    for (const t of textNodes(tx)) {
      // parole vicine dello stesso colore: un solo segno, spazio compreso
      const spans: [number, number, string][] = [];
      let prevIdx = -2;
      for (const m of t.data.matchAll(WH_RE)) {
        const c = map[i];
        if (c) {
          const last = spans[spans.length - 1];
          if (last && last[2] === c && prevIdx === i - 1) last[1] = m.index! + m[0].length;
          else spans.push([m.index!, m.index! + m[0].length, c]);
          prevIdx = i;
        }
        i++;
      }
      for (const [a, z, c] of spans.reverse()) {   // dalla fine: le posizioni precedenti restano valide
        const r = document.createRange(); r.setStart(t, a); r.setEnd(t, z);
        const mk = el("mark", "whl"); mk.dataset.c = c; r.surroundContents(mk);
      }
    }
  }
  function paintAllWords(s: Store = load(), root: ParentNode = reader) {
    if (!s.wh || !Object.keys(s.wh).length) { root.querySelectorAll("mark.whl").forEach((m) => { const p = m.parentNode!; m.replaceWith(...m.childNodes); p.normalize(); }); return; }
    root.querySelectorAll<HTMLElement>(".cell[data-ed] .verse").forEach((v) => paintWords(v, s));
  }
  paintAllWords();
  // edizioni della biblioteca caricate dopo: si colorano quando compaiono
  new MutationObserver((ms) => {
    const s = load(); if (!s.wh) return;
    for (const m of ms) m.addedNodes.forEach((n) => { if (n instanceof HTMLElement && n.matches(".cell[data-ed]")) paintAllWords(s, n); });
  }).observe(reader, { childList: true, subtree: true });

  const whBar = el("div", "whbar"); whBar.hidden = true; whBar.setAttribute("role", "toolbar"); whBar.setAttribute("aria-label", T.wordHl);
  document.body.append(whBar);
  // punto (n, o) rispetto al punto (n2, o2): -1 prima, 0 uguale, 1 dopo
  const cmp = (n: Node, o: number, n2: Node, o2: number) => { const r = document.createRange(); r.setStart(n2, o2); return r.comparePoint(n, o); };
  function selectedWords() {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    const vOf = (n: Node) => (n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest<HTMLElement>(".verse");
    const v = vOf(range.startContainer);
    if (!v || v !== vOf(range.endContainer) || !reader.contains(v) || !v.closest(".cell[data-ed]")) return null;
    const tx = v.querySelector(".txt"); if (!tx) return null;
    const idx: number[] = []; let i = 0;
    for (const t of textNodes(tx)) for (const m of t.data.matchAll(WH_RE)) {
      if (cmp(t, m.index! + m[0].length, range.startContainer, range.startOffset) === 1 && cmp(t, m.index!, range.endContainer, range.endOffset) === -1) idx.push(i);
      i++;
    }
    return idx.length ? { v, idx, rect: range.getBoundingClientRect() } : null;
  }
  function showWhBar() {
    const info = selectedWords();
    if (!info) { whBar.hidden = true; return; }
    const st = load(), key = whKey(info.v), cur = st.wh?.[key] ?? {};
    whBar.replaceChildren(el("span", "wh-t", T.wordHl));
    const apply = (c: string) => {
      const now = update((x) => {
        x.wh = x.wh ?? {};
        const m = { ...(x.wh[key] ?? {}) };
        info.idx.forEach((i) => { if (c) m[i] = c; else delete m[i]; });
        if (Object.keys(m).length) x.wh[key] = m; else delete x.wh[key];
      });
      paintWords(info.v, now);
      getSelection()?.removeAllRanges();
      whBar.hidden = true;
    };
    for (const c of COLORS) {
      const b = el("button", "vm-sw"); b.type = "button"; b.dataset.c = c;
      b.title = `${T.wordHl}: ${st.labels[c] || T.colors[c]}`; b.setAttribute("aria-label", b.title);
      b.onmousedown = (e) => e.preventDefault();   // la selezione non si perde
      b.onclick = (e) => { e.stopPropagation(); apply(c); };
      whBar.append(b);
    }
    if (info.idx.some((i) => cur[i])) {
      const x = el("button", "vm-sw none", "×"); x.type = "button"; x.title = T.wordHlErase; x.setAttribute("aria-label", T.wordHlErase);
      x.onmousedown = (e) => e.preventDefault();
      x.onclick = (e) => { e.stopPropagation(); apply(""); };
      whBar.append(x);
    }
    whBar.hidden = false;
    const r = info.rect, bw = whBar.offsetWidth, bh = whBar.offsetHeight;
    let left = r.left + window.scrollX + r.width / 2 - bw / 2;
    left = Math.max(window.scrollX + 8, Math.min(left, window.scrollX + document.documentElement.clientWidth - bw - 8));
    // sopra la selezione (sotto, se non c'è spazio): sul telefono il menu nativo di solito sta sopra, quindi sotto
    const touch = matchMedia("(pointer: coarse)").matches;
    let top = touch || r.top - bh - 10 < 64 ? r.bottom + window.scrollY + 10 : r.top + window.scrollY - bh - 10;
    whBar.style.left = left + "px"; whBar.style.top = top + "px";
  }
  let whTimer = 0;
  document.addEventListener("selectionchange", () => { clearTimeout(whTimer); whTimer = window.setTimeout(showWhBar, 350); });
  document.addEventListener("mousedown", (e) => { if (!whBar.hidden && !e.composedPath().includes(whBar)) whBar.hidden = true; });

  // ---------------------------------------------------------------- testo dalle celle
  function cellVerses(row: HTMLElement, ed: string) {
    const cell = row.querySelector<HTMLElement>(`.cell[data-ed="${ed}"]`);
    if (!cell) return [];
    return [...cell.querySelectorAll<HTMLElement>(".verse")].map((v) => ({
      n: v.querySelector(".vn")?.textContent?.trim() ?? "",
      own: v.querySelector(".vn")?.classList.contains("own") ?? false,
      text: (v.querySelector(".txt")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    })).filter((x) => x.text);
  }

  // ---------------------------------------------------------------- pannello laterale
  const panel = el("aside", "xrpanel studypanel"); panel.hidden = true; panel.setAttribute("lang", C.lang);
  document.body.append(panel);
  let opener: HTMLElement | null = null;
  panel.id = "studypanel";
  // pannello separato per il confronto: nello spazio di studio può stare accanto alle note
  const cpanel = el("aside", "xrpanel studypanel comppanel"); cpanel.hidden = true; cpanel.setAttribute("lang", C.lang); cpanel.id = "comppanel";
  document.body.append(cpanel);
  const docked = () => document.documentElement.classList.contains("studio") && !!panel.closest(".sg-dock");
  const cpDocked = () => document.documentElement.classList.contains("studio") && !!cpanel.closest(".sg-dock");
  function openPanel(title: string, sub: string, ...body: Node[]) { openIn(panel, title, sub, ...body); }
  function openIn(target: HTMLElement, title: string, sub: string, ...body: Node[]) {
    if (target === cpanel) {
      const head = el("div", "xr-head"); head.append(el("h2", undefined, title));
      target.replaceChildren(head, el("p", "xr-sub", sub), ...body); target.hidden = false; target.scrollTop = 0;
      return;
    }
    if (!docked()) document.querySelectorAll<HTMLElement>(".xrpanel:not(.studypanel)").forEach((p) => { if (!p.hidden) p.querySelector<HTMLElement>(".wc-close,[data-close]")?.click(); });
    const head = el("div", "xr-head");
    const h = el("h2", undefined, title);
    const x = el("button", "wc-close", "×"); x.type = "button"; x.setAttribute("aria-label", "×"); x.onclick = closePanel;
    head.append(h, x);
    target.replaceChildren(head, el("p", "xr-sub", sub), ...body);
    target.hidden = false; target.scrollTop = 0;
    if (!docked()) x.focus({ preventScroll: true });
  }
  function closePanel() { if (docked()) return; panel.hidden = true; opener?.focus({ preventScroll: true }); }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!menu.hidden) closeMenu(); else if (!panel.hidden) closePanel(); } });
  document.addEventListener("click", (e) => {
    const path = e.composedPath();
    if (!panel.hidden && !docked() && !path.includes(panel) && !path.includes(menu)) closePanel();
    if (!menu.hidden && !path.includes(menu)) closeMenu();
  });

  // ---------------------------------------------------------------- menu del versetto
  const menu = el("div", "vmenu"); menu.hidden = true; menu.setAttribute("role", "menu");
  document.body.append(menu);
  let menuS = "";
  function closeMenu() { menu.hidden = true; document.querySelectorAll(".row.vsel").forEach((r) => r.classList.remove("vsel")); }

  function openMenu(vn: HTMLElement) {
    const row = vn.closest<HTMLElement>(".row")!;
    const s = sOf(row), ref = refOf(s), st = load();
    menuS = s; opener = vn;
    document.querySelectorAll(".row.vsel").forEach((r) => r.classList.remove("vsel"));
    row.classList.add("vsel");
    menu.replaceChildren();
    menu.append(el("p", "vm-title", T.menuTitle(label(s))));
    const item = (text: string, fn: () => void, cls = "") => {
      const b = el("button", "vm-item " + cls, text); b.type = "button"; b.setAttribute("role", "menuitem");
      b.onclick = (e) => { e.stopPropagation(); closeMenu(); fn(); };
      menu.append(b);
    };
    // colori
    const sw = el("div", "vm-colors"); sw.setAttribute("aria-label", T.highlight);
    for (const c of COLORS) {
      const b = el("button", "vm-sw"); b.type = "button"; b.dataset.c = c;
      const name = st.labels[c] || T.colors[c];
      b.title = `${T.highlight}: ${name}`; b.setAttribute("aria-label", b.title);
      if (st.hl[ref] === c) b.classList.add("on");
      b.onclick = (e) => { e.stopPropagation(); const now = update((x) => { if (x.hl[ref] === c) delete x.hl[ref]; else x.hl[ref] = c; }); paint(now); closeMenu(); };
      sw.append(b);
    }
    if (st.hl[ref]) {
      const r = el("button", "vm-sw none", "×"); r.type = "button"; r.title = T.noHighlight; r.setAttribute("aria-label", T.noHighlight);
      r.onclick = (e) => { e.stopPropagation(); paint(update((x) => { delete x.hl[ref]; })); closeMenu(); };
      sw.append(r);
    }
    menu.append(sw);
    item(T.note, () => openNote(s));
    item(st.bm[ref] ? T.unbookmark : T.bookmark, () => paint(update((x) => { if (x.bm[ref]) delete x.bm[ref]; else x.bm[ref] = Date.now(); })));
    item(T.copy, () => openCopy(s));
    item(T.compare, () => openCompare(s));
    item(T.addApuntes, () => {
      // le edizioni visibili nel lettore, una voce per edizione
      const u = new URL(location.href); u.hash = row.id;
      const clips = [...C.eds, ...(C.lib ?? [])].filter((e) => !reader.classList.contains("off-" + e.id)).map((e) => {
        const vs = cellVerses(row, e.id);
        return vs.length ? { t: vs.map((v) => v.text).join(" "), ref: label(s), sig: e.sigla, lang: e.lingua, dir: e.dir, nd: !!e.nd, url: u.toString() } : null;
      }).filter(Boolean) as Parameters<typeof addClips>[0];
      if (clips.length) { addClips(clips); toast(T.addedApuntes); }
    });
    if ((window as any).__hist) item(T.history, () => (window as any).__hist(s));
    const CD = (window as any).__comdict;
    if (CD) { item(T.comments, () => CD.coms(s)); item(T.dictionary, () => CD.dict(s)); }
    item(T.link, async () => {
      const u = new URL(location.href); u.hash = row.id;
      try { await navigator.clipboard.writeText(u.toString()); toast(T.linkCopied); } catch { prompt(T.link, u.toString()); }
    });
    menu.hidden = false;
    const r = vn.getBoundingClientRect();
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    let left = r.left + window.scrollX, top = r.bottom + window.scrollY + 6;
    left = Math.max(window.scrollX + 8, Math.min(left, window.scrollX + document.documentElement.clientWidth - mw - 8));
    if (r.bottom + mh + 10 > window.innerHeight && r.top - mh - 6 > 70) top = r.top + window.scrollY - mh - 6;
    menu.style.left = left + "px"; menu.style.top = top + "px";
    (menu.querySelector(".vm-item") as HTMLElement)?.focus({ preventScroll: true });
  }

  reader.addEventListener("click", (e) => {
    const vn = (e.target as HTMLElement).closest<HTMLElement>(".vn");
    if (!vn) return;
    e.preventDefault(); e.stopPropagation();
    history.replaceState(null, "", "#" + vn.closest(".row")!.id);
    if (!menu.hidden && menuS === sOf(vn.closest(".row")!)) closeMenu(); else openMenu(vn);
  });

  // ---------------------------------------------------------------- nota ed etichette
  function openNote(s: string) {
    const ref = refOf(s);
    const st = load();
    const note = st.notes[ref] ?? { t: "", tags: [], upd: 0 };
    // edizione delle anteprime: per l'inglese la KJV della biblioteca (nessuna traduzione inglese tra le principali)
    const defEd = { it: "diodati", es: "rv1909", en: "eng-kjv" }[C.lang];
    const ctx: RefCtx = {
      lang: C.lang, base: C.base, T: ED_T[C.lang],
      ed: () => { try { return localStorage.getItem("xrpreview") || defEd; } catch { return defEd; } },
    };
    const ed = createEditor({ html: note.h ?? textToHtml(note.t), placeholder: T.notePh, ctx, label: T.noteTitle, minRows: 7,
      onChange: () => { clearTimeout(timer); timer = window.setTimeout(persist, 400); } });
    const status = el("p", "sn-status", note.upd ? T.saved(fmtDate(note.upd)) : "");
    const tagsBox = el("div", "sn-tags");
    const tagInput = el("input", "sn-taginput"); tagInput.type = "text"; tagInput.placeholder = T.tagsPh;
    const list = el("datalist"); list.id = "sn-taglist";
    const known = [...new Set(Object.values(st.notes).flatMap((n) => n.tags))];
    known.forEach((t) => { const o = el("option"); o.value = t; list.append(o); });
    tagInput.setAttribute("list", "sn-taglist");
    let tags = [...note.tags];
    const renderTags = () => {
      tagsBox.replaceChildren(...tags.map((t) => {
        const chip = el("span", "chip-tag", t);
        const x = el("button", undefined, "×"); x.type = "button"; x.setAttribute("aria-label", "×");
        x.onclick = () => { tags = tags.filter((y) => y !== t); renderTags(); persist(); };
        chip.append(x); return chip;
      }));
    };
    let timer = 0;
    const persist = () => {
      const now = update((x) => {
        const h = ed.html(), t = plain(h);
        if (!t.trim() && !tags.length) delete x.notes[ref];
        else x.notes[ref] = { t, h, tags, upd: Date.now() };
      });
      status.textContent = now.notes[ref] ? T.saved(fmtDate(now.notes[ref].upd)) : "";
      paint(now);
    };
    tagInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        const v = tagInput.value.trim().replace(/,$/, "");
        if (v && !tags.includes(v)) { tags.push(v); renderTags(); persist(); }
        tagInput.value = "";
      }
    });
    renderTags();
    const del = el("button", "ghostbtn", T.deleteNote); del.type = "button";
    del.onclick = () => { if (confirm(T.confirmDelete)) { ed.set(""); tags = []; renderTags(); persist(); closePanel(); } };
    const preview = el("div", "sn-preview");
    const first = C.eds.find((e) => !reader.classList.contains("off-" + e.id) && cellVerses(rowOf(s)!, e.id).length);
    if (first) cellVerses(rowOf(s)!, first.id).forEach((v) => { const p = el("p", undefined, v.text); p.lang = first.lingua; p.dir = first.dir; preview.append(p); });
    const tl = el("label", "sn-label", T.tags);
    openPanel(T.noteTitle, label(s), preview, ed.root, status, tl, tagsBox, tagInput, list, del);
    if (!docked()) ed.focus();
  }

  // ---------------------------------------------------------------- copia
  function openCopy(s: string) {
    const visible = C.eds.filter((e) => !reader.classList.contains("off-" + e.id));
    const form = el("form", "sc-form");
    const edBox = el("fieldset", "sc-eds"); edBox.append(el("legend", undefined, T.editions));
    for (const e of C.eds) {
      const l = el("label"); const cb = el("input"); cb.type = "checkbox"; cb.value = e.id; cb.checked = visible.includes(e);
      l.append(cb, document.createTextNode(` ${e.sigla}`)); edBox.append(l);
    }
    const fmtSel = el("select"); Object.entries(T.formats).forEach(([k, v]) => { const o = el("option", undefined, v); o.value = k; fmtSel.append(o); });
    const untilSel = el("select");
    const idx = rows.findIndex((r) => sOf(r) === s);
    rows.slice(idx, idx + 60).forEach((r) => { const o = el("option", undefined, sOf(r) === "tit" ? C.title : sOf(r)); o.value = sOf(r); untilSel.append(o); });
    const num = el("input"); num.type = "checkbox"; num.checked = true;
    const src = el("input"); src.type = "checkbox"; src.checked = true;
    const out = el("textarea", "sc-out"); out.readOnly = true; out.rows = 8;
    const field = (lab: string, ctl: HTMLElement) => { const l = el("label", "sc-field"); l.append(el("span", undefined, lab), ctl); return l; };
    const check = (lab: string, ctl: HTMLInputElement) => { const l = el("label", "sc-check"); l.append(ctl, document.createTextNode(" " + lab)); return l; };
    const btn = el("button", "primarybtn", T.doCopy); btn.type = "submit";

    const build = () => {
      const eds = [...edBox.querySelectorAll<HTMLInputElement>("input:checked")].map((x) => C.eds.find((e) => e.id === x.value)!);
      const end = rows.findIndex((r) => sOf(r) === untilSel.value);
      const span = rows.slice(idx, Math.max(idx, end) + 1);
      const f = fmtSel.value;
      const first = sOf(span[0]), last = sOf(span[span.length - 1]);
      const refTxt = `${C.book} ${C.c}${vsep}${first === "tit" ? C.title : first}${span.length > 1 ? `–${last}` : ""}`;
      const blocks = eds.map((e) => {
        const vs = span.flatMap((r) => cellVerses(r, e.id));
        if (!vs.length) return "";
        const ownNote = vs.some((v) => v.own) ? ` [${vs.map((v) => v.n).join(", ")}]` : "";
        const join = (sep: string) => vs.map((v) => (num.checked ? `${v.n} ` : "") + v.text).join(sep);
        const srcLine = src.checked ? `${e.titolo}. ${e.fonte}${e.fonte.includes(e.licenza) ? "" : ` (${e.licenza})`}` : "";
        switch (f) {
          case "testo": return join(" ") + (srcLine ? `\n(${srcLine})` : "");
          case "citazione": return `«${vs.map((v) => v.text).join(" ")}» (${refTxt}, ${e.sigla}${ownNote})` + (srcLine ? `\n${srcLine}` : "");
          case "md": return `> ${join(" ")}\n>\n> — ${refTxt}, ${e.sigla}${ownNote}` + (srcLine ? `\n\n<small>${srcLine}</small>` : "");
          case "righe": return `${refTxt} (${e.sigla})\n` + vs.map((v) => `${v.n} ${v.text}`).join("\n") + (srcLine ? `\n${srcLine}` : "");
          default: return `${refTxt} (${e.sigla}${ownNote})\n${join(" ")}` + (srcLine ? `\n${srcLine}` : "");
        }
      }).filter(Boolean);
      out.value = blocks.join("\n\n");
    };
    form.addEventListener("input", build); form.addEventListener("change", build);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      try { await navigator.clipboard.writeText(out.value); } catch { out.select(); document.execCommand("copy"); }
      btn.textContent = T.copied; setTimeout(() => (btn.textContent = T.doCopy), 1500);
    });
    form.append(edBox, field(T.format, fmtSel), field(T.until, untilSel), check(T.numbers, num), check(T.source, src), out, btn);
    build();
    openPanel(T.copyTitle, label(s), form);
  }

  // ---------------------------------------------------------------- confronto
  function openCompare(s: string) {
    const row = rowOf(s)!;
    const list = el("ol", "cmp-list");
    const L = (window as any).__lib as { load: (id: string) => Promise<boolean>; done: Set<string>; ids: string[] } | undefined;
    // edizioni della biblioteca già scaricate (le celle esistono anche se la colonna è nascosta)
    const libLoaded = (C.lib ?? []).filter((e) => L?.done.has(e.id));
    for (const e of [...C.eds, ...libLoaded]) {
      const li = el("li");
      const top = el("div", "cmp-top");
      top.append(el("strong", undefined, e.sigla), el("span", "cmp-title", e.titolo));
      if (reader.classList.contains("off-" + e.id)) {
        const b = el("button", "linkbtn", T.showInReader); b.type = "button";
        b.onclick = () => { const cb = document.querySelector<HTMLInputElement>(`[data-toggle="${e.id}"]`); if (cb) { cb.checked = true; cb.dispatchEvent(new Event("change")); } b.remove(); };
        top.append(b);
      }
      li.append(top);
      const vs = cellVerses(row, e.id);
      if (!vs.length) li.append(el("p", "cmp-absent", T.absent));
      for (const v of vs) {
        if (v.own) li.append(el("p", "cmp-own", T.ownNum(v.n)));
        const p = el("p", "cmp-text", v.text); p.lang = e.lingua; p.dir = e.dir; li.append(p);
      }
      if (vs.length) {
        const text = vs.map((v) => v.text).join(" ");
        const tools = el("div", "cmp-tools");
        if (needsHelp(e.lingua, C.lang)) {
          const bt = el("button", "linkbtn", "文A " + T.translateHelp); bt.type = "button";
          bt.onclick = () => { const ex = li.querySelector(".tr-box"); if (ex) ex.remove(); else li.append(translateBox(text, e.lingua, C.lang, !!e.nd)); };
          tools.append(bt);
        }
        const ba = el("button", "linkbtn", "✎ " + T.addApuntes); ba.type = "button";
        ba.onclick = () => { const u = new URL(location.href); u.hash = row.id; addClips([{ t: text, ref: label(s), sig: e.sigla, lang: e.lingua, dir: e.dir, nd: !!e.nd, url: u.toString() }]); toast(T.addedApuntes); };
        tools.append(ba);
        li.append(tools);
      }
      list.append(li);
    }
    // differenze tra edizioni della stessa lingua, se attive nel lettore
    const DF = (window as any).__diff as { on: boolean; strict: boolean; base: (l: string) => string | undefined } | undefined;
    if (DF?.on) {
      const items = [...list.children] as HTMLElement[];
      const eds = [...C.eds, ...libLoaded];
      const byLang = new Map<string, [HTMLElement, string][]>();
      items.forEach((li, k) => { const e = eds[k]; if (!e || !li.querySelector(".cmp-text")) return; const l = e.lingua.split("-")[0]; byLang.set(l, [...(byLang.get(l) ?? []), [li, e.id]]); });
      for (const [l, arr] of byLang) {
        if (arr.length < 2) continue;
        const base = arr.find(([, id]) => id === DF.base(l)) ?? arr[0];
        base[0].classList.add("df-base");
        for (const [li] of arr) if (li !== base[0]) markPair(base[0], li, DF.strict);
      }
    }
    const extra: Node[] = [];
    const missing = (C.lib ?? []).filter((e) => !libLoaded.includes(e));
    if (L && missing.length) {
      const b = el("button", "ghostbtn", T.loadLibrary(missing.length)); b.type = "button";
      b.onclick = async () => { b.disabled = true; b.textContent = T.loadingLibrary; await Promise.all(missing.map((e) => L.load(e.id))); openCompare(s); };
      extra.push(b);
    }
    if (cpDocked()) openIn(cpanel, T.compareTitle, label(s), list, ...extra);
    else openPanel(T.compareTitle, label(s), list, ...extra);
  }
  // spazio di studio: nota e confronto seguono il versetto attivo
  ((window as any).__dock ??= {}).note = (s: string) => { if (rowOf(s)) openNote(s); };
  (window as any).__dock.compare = (s: string) => { if (rowOf(s)) openCompare(s); };

  // ---------------------------------------------------------------- avviso breve
  function toast(msg: string) {
    const t = el("div", "toast", msg); t.setAttribute("role", "status");
    document.body.append(t); setTimeout(() => t.remove(), 1800);
  }
}
