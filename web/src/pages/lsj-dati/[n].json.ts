// LSJ (STEPBible) per numero Strong greco, un file per centinaio (G26 = G2600–G2699): la scheda del lemma
// scarica solo il file che le serve. Formato: { "G2617": [[greco, glossa, html], ...] } (vedi lib/data.ts).
import { lsjData, strongShard } from "../../lib/data";

export function getStaticPaths() {
  return [...new Set(Object.keys(lsjData()).map(strongShard))].map((n) => ({ params: { n } }));
}

export function GET({ params }: { params: { n: string } }) {
  const out = Object.fromEntries(Object.entries(lsjData()).filter(([k]) => strongShard(k) === params.n));
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
