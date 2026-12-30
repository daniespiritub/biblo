// Costruzione (nel build) dell'indice delle parole di commentari e dizionari: formato in lib/ftindex.ts.
import { books, commentaries, commentChapters, commentChapter, dictionaries, dictionary } from "./data";
import { dictKey, dictTitle } from "./dict";
import { FT_SHARDS, ftEncode, ftShard, ftText, ftWords } from "./ftindex";

export interface FtMeta { v: 1; ch: [string, number][]; coms: string[]; dicts: string[]; keys: [string, string][] }
interface Built { meta: FtMeta; shards: { c: Record<string, string>; d: Record<string, string> }[] }

let built: Built | null = null;

export function ftBuild(): Built {
  if (built) return built;
  const order = books().map((b) => b.osis);
  const canon = new Map(order.map((o) => [o.toLowerCase(), o]));
  const coms = commentaries().map((s) => s.id), dicts = dictionaries().map((s) => s.id);
  const cBit = new Map(coms.map((id, i) => [id, 1 << i])), dBit = new Map(dicts.map((id, i) => [id, 1 << i]));

  // capitoli in ordine canonico
  const ch = commentChapters()
    .map(([dir, c]) => [canon.get(dir.toLowerCase()) ?? dir, dir, c] as [string, string, number])
    .sort((a, z) => order.indexOf(a[0]) - order.indexOf(z[0]) || a[2] - z[2]);
  const cIdx = new Map<string, Map<number, number>>();
  const add = (idx: Map<string, Map<number, number>>, w: string, doc: number, bit: number) => {
    let m = idx.get(w);
    if (!m) idx.set(w, (m = new Map()));
    m.set(doc, (m.get(doc) ?? 0) | bit);
  };
  ch.forEach(([, dir, c], doc) => {
    const data = JSON.parse(commentChapter(dir, c)) as Record<string, unknown>;
    for (const [id, rows] of Object.entries(data)) {
      const bit = cBit.get(id);
      if (!bit || !Array.isArray(rows)) continue;
      for (const r of rows as [number, number, string][]) for (const w of new Set(ftWords(ftText(r[2])))) add(cIdx, w, doc, bit);
    }
  });

  // voci dei dizionari, in ordine alfabetico del titolo (come l'indice del dizionario)
  const byKey = new Map<string, { t: string; parts: [string, string, string][] }>();
  for (const id of dicts) for (const [h, html] of Object.entries(dictionary(id))) {
    const k = dictKey(h); if (!k) continue;
    if (!byKey.has(k)) byKey.set(k, { t: dictTitle(h), parts: [] });
    byKey.get(k)!.parts.push([id, h, html]);
  }
  const keys = [...byKey].sort((a, z) => a[1].t.localeCompare(z[1].t));
  const dIdx = new Map<string, Map<number, number>>();
  keys.forEach(([, e], doc) => {
    for (const [id, h, html] of e.parts) for (const w of new Set(ftWords(h + " " + ftText(html)))) add(dIdx, w, doc, dBit.get(id)!);
  });

  const shards = Array.from({ length: FT_SHARDS }, () => ({ c: {} as Record<string, string>, d: {} as Record<string, string> }));
  for (const [w, m] of cIdx) shards[ftShard(w)].c[w] = ftEncode(m);
  for (const [w, m] of dIdx) shards[ftShard(w)].d[w] = ftEncode(m);
  built = { meta: { v: 1, ch: ch.map(([o, , c]) => [o, c] as [string, number]), coms, dicts, keys: keys.map(([k, e]) => [k, e.t]) }, shards };
  return built;
}
