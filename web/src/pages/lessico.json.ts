// Indice compatto del lessico (ebraico e greco) per la ricerca nel browser:
// [id, lemma, traslitterazione, glossa inglese, Strong, occorrenze, glossa it, glossa es, 1 se ebraico]
import { lemmi } from "../lib/data";

export function GET() {
  const rows = Object.entries(lemmi())
    .map(([id, e]) => [id, e.lemma, e.tr ?? "", (e.en ?? []).join("; "), (e.strong ?? []).join(" "), e.n, e.it?.g ?? "", e.es?.g ?? "", e.corpus === "heb" ? 1 : 0])
    .sort((a, z) => (z[5] as number) - (a[5] as number));
  return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json" } });
}
