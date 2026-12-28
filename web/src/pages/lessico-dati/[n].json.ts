// Dati delle schede del lessico, divisi in LEX_SHARDS file (uguali per italiano e spagnolo).
// Ogni scheda: { lemma, tr, strong, n, heb, it, es, en, forma_en, def, occ, kw }
//   occ = [libro, capitolo proprio, versetto proprio, forma, codice, posizione, [capitolo, versetto] standard?]
//   kw  = contesto (HTML con <mark>) per ogni occorrenza, solo per i lemmi fino a 300 occorrenze
import { lemmi, chapter, type Occ } from "../../lib/data";
import { LEX_SHARDS, shardOf } from "../../lib/shard";

export function getStaticPaths() {
  return Array.from({ length: LEX_SHARDS }, (_, n) => ({ params: { n: String(n) } }));
}

const WORD = /[\p{L}\p{M}][\p{L}\p{M}’ʼ'᾽]*/gu;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cache: Map<string, any[]> = ((globalThis as any).__lexCache ??= new Map());

function kwic(o: Occ, heb: boolean): string {
  const [c] = o[6] ?? [o[1], o[2]];
  const k = `${heb ? "h" : "g"}.${o[0]}.${c}`;
  if (!cache.has(k)) cache.set(k, chapter(o[0], c).editions[heb ? "wlc" : "sblgnt"] ?? []);
  const v = cache.get(k)!.find((x: any) => x.n === o[2] && (x.c ?? c) === o[1]);
  if (heb) {
    if (!v?.tokens) return esc(o[3]);
    let out = "";
    v.tokens.forEach((tk: any, i: number) => {
      const sep = out.endsWith("־") ? "" : " ";
      out += tk.g !== undefined ? esc(tk.g) : tk.p ? ` ${tk.p}` : tk.t ? sep + (i === o[5] ? `<mark>${esc(tk.t)}</mark>` : esc(tk.t)) : "";
    });
    return out.trim();
  }
  if (!v?.text) return esc(o[3]);
  const m = [...v.text.matchAll(WORD)][o[5]];
  if (!m) return esc(v.text);
  const a = m.index!, z = a + m[0].length;
  return esc(v.text.slice(0, a)) + `<mark>${esc(m[0])}</mark>` + esc(v.text.slice(z));
}

export function GET({ params }: { params: { n: string } }) {
  const n = Number(params.n);
  const out: Record<string, unknown> = {};
  for (const [id, e] of Object.entries(lemmi())) {
    if (shardOf(id) !== n) continue;
    const heb = e.corpus === "heb";
    out[id] = {
      lemma: e.lemma, tr: e.tr, strong: e.strong, n: e.n, heb: heb ? 1 : 0, it: e.it, es: e.es, en: e.en, forma_en: e.forma_en,
      def: e.def, occ: e.occ, kw: e.n <= 300 ? e.occ.map((o) => kwic(o, heb)) : undefined,
    };
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
