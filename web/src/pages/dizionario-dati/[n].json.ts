// Voci dei dizionari storici divise in DICT_SHARDS file: { chiave: [[dizionario, voce, html], ...] }.
import { dictionaries, dictionary } from "../../lib/data";
import { DICT_SHARDS, dictKey, dictShard } from "../../lib/dict";

export function getStaticPaths() {
  return Array.from({ length: DICT_SHARDS }, (_, n) => ({ params: { n: String(n) } }));
}

export function GET({ params }: { params: { n: string } }) {
  const n = Number(params.n);
  const out: Record<string, [string, string, string][]> = {};
  for (const d of dictionaries()) for (const [h, html] of Object.entries(dictionary(d.id))) {
    const k = dictKey(h);
    if (k && dictShard(k) === n) (out[k] ??= []).push([d.id, h, html]);
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
