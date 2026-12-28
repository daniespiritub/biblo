// Voci dei dizionari storici: chiave normalizzata (stessa nel build e nel browser) e titolo leggibile.
export const DICT_SHARDS = 64;
export const dictKey = (h: string) => h.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function dictShard(key: string): number {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
  return h % DICT_SHARDS;
}
/** "ABADDON, OR APOLLYON" → "Abaddon, or Apollyon" */
export const dictTitle = (h: string) => h.toLowerCase().replace(/(^|[\s\-(“"'])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/\b(Or|And|Of|The|In|To|On)\b(?!$)/g, (w, _x, i) => (i === 0 ? w : w.toLowerCase()));
