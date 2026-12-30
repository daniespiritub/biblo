// Testo dei passi per le anteprime (canoni di Eusebio): usa i file di ricerca /cerca/<ed>.json.
import { unseal } from "../lib/protect";
interface EdData { ed: string; books: string[]; v: any[][] }
const cache: Record<string, Promise<{ d: EdData; idx: Map<string, number> }>> = {};

export function loadEd(ed: string) {
  return (cache[ed] ??= fetch(`/cerca/${ed}.json`).then((r) => r.json()).then((d) => unseal<EdData>(ed, d)).then((d: EdData) => {
    const idx = new Map<string, number>();
    d.v.forEach((row, i) => { const k = `${d.books[row[0]]}.${row[1]}.${row[2]}`; if (!idx.has(k)) idx.set(k, i); });
    return { d, idx };
  }));
}

const rowText = (row: any[]) => (Array.isArray(row[4]) ? (row[4] as string[]).map((w, k, ws) => (k && !ws[k - 1].endsWith("־") ? " " : "") + w).join("") : String(row[4]));

/** Testo da (c1,v1) a (c2,v2) nella griglia standard, con i numeri propri dei versetti. */
export async function rangeText(ed: string, osis: string, c1: number, v1: number, c2: number, v2: number, max = 40) {
  const { d, idx } = await loadEd(ed);
  const a = idx.get(`${osis}.${c1}.${v1}`);
  if (a === undefined) return [];
  const out: { n: string; t: string }[] = [];
  for (let i = a; i < d.v.length && out.length < max; i++) {
    const row = d.v[i];
    if (d.books[row[0]] !== osis) break;
    const c = row[1], v = Number(row[2]);
    if (c > c2 || (c === c2 && v > v2)) break;
    out.push({ n: String(row[3]), t: rowText(row) });
  }
  return out;
}
