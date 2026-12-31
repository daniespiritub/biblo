// Costruzione (nel build) del secondo indice delle parole: opere antiche (Giuseppe Flavio, Padri) e lessici.
// È separato da quello di commentari e dizionari (lib/ftbuild.ts) perché è grande: si scarica solo se si cerca qui.
//
// File pubblicati:
//   /indice-opere/meta.json   { v, works: [id], op: [[opera, file]], lx: [id lemma], lxs: ["def", "strong", "lsj"] }
//   /indice-opere/<n>.json    { o: { parola: "Δ.m,…" }, l: { parola: "Δ.m,…" } }
// o = pagine delle opere (doc = posizione in op, m = opera: un bit per opera);
// l = voci del lessico (doc = posizione in lx, m = 1 definizioni del lessico, 2 Strong, 4 LSJ).
// Stesso formato e stesse funzioni di lib/ftindex.ts.
import { lemmi, lsjData, strongData, workFile, workFiles } from "./data";
import { FT_SHARDS, ftEncode, ftShard, ftText, ftWords } from "./ftindex";

export interface FtMeta2 { v: 1; works: string[]; op: [number, string][]; lx: string[]; lxs: string[] }
interface Built { meta: FtMeta2; shards: { o: Record<string, string>; l: Record<string, string> }[] }
type Page = { sezioni: [string, string, string][] };

let built: Built | null = null;

export function ftBuild2(): Built {
  if (built) return built;
  const add = (idx: Map<string, Map<number, number>>, w: string, doc: number, bit: number) => {
    let m = idx.get(w);
    if (!m) idx.set(w, (m = new Map()));
    m.set(doc, (m.get(doc) ?? 0) | bit);
  };

  // ---- opere: una pagina (file dell'indice) = un documento
  const works = [...new Set(workFiles().map(([id]) => id))].sort();
  const op: [number, string][] = [];
  const oIdx = new Map<string, Map<number, number>>();
  works.forEach((id, wi) => {
    const idx = JSON.parse(workFile(id, "indice")) as { parti: [string, string, number, string][]; pacchi?: Record<string, string> };
    const packs = idx.pacchi ?? {};
    const cache = new Map<string, Record<string, Page>>();
    for (const f of [...new Set(idx.parti.map((p) => p[3]))]) {
      let page: Page | undefined;
      if (packs[f]) {
        if (!cache.has(packs[f])) { cache.clear(); cache.set(packs[f], JSON.parse(workFile(id, packs[f])).pagine); }
        page = cache.get(packs[f])![f];
      } else page = JSON.parse(workFile(id, f));
      if (!page) continue;
      const doc = op.length;
      op.push([wi, f]);
      const words = new Set<string>();
      for (const [, name, html] of page.sezioni) for (const w of ftWords(name + " " + ftText(html))) words.add(w);
      for (const w of words) add(oIdx, w, doc, 1 << wi);
    }
  });

  // ---- lessici: una voce (lemma) = un documento; greco poi ebraico, per numero
  const L = lemmi(), S = strongData(), J = lsjData();
  const lx = Object.keys(L).sort((a, z) => (a[0] === z[0] ? a.localeCompare(z, "en", { numeric: true }) : a[0] === "G" ? -1 : 1));
  const lIdx = new Map<string, Map<number, number>>();
  lx.forEach((id, doc) => {
    const e = L[id];
    const put = (text: string, bit: number) => { for (const w of new Set(ftWords(text))) add(lIdx, w, doc, bit); };
    put(e.def.map(([h, html]) => h + " " + ftText(html)).join(" "), 1);
    const nums = e.strong ?? [];
    put(nums.map((s) => { const x = S[s]; return x ? [x.w, x.x, x.o, x.d, x.e, x.k].filter(Boolean).join(" ") : ""; }).join(" "), 2);
    put(nums.map((s) => (J[s] ?? []).map(([g, gl, html]) => `${g} ${gl} ${ftText(html)}`).join(" ")).join(" "), 4);
  });

  const shards = Array.from({ length: FT_SHARDS }, () => ({ o: {} as Record<string, string>, l: {} as Record<string, string> }));
  for (const [w, m] of oIdx) shards[ftShard(w)].o[w] = ftEncode(m);
  for (const [w, m] of lIdx) shards[ftShard(w)].l[w] = ftEncode(m);
  built = { meta: { v: 1, works, op, lx, lxs: ["def", "strong", "lsj"] }, shards };
  return built;
}
