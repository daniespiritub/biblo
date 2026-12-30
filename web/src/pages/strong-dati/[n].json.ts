// Dizionari di Strong e rese della KJV, un file per lettera e centinaio (H74 = H7400–H7499): il lettore scarica
// solo il file del numero toccato. Formato: { "H7425": StrongEntry } (vedi lib/data.ts).
import { strongData, strongShard } from "../../lib/data";

export function getStaticPaths() {
  return [...new Set(Object.keys(strongData()).map(strongShard))].map((n) => ({ params: { n } }));
}

export function GET({ params }: { params: { n: string } }) {
  const out = Object.fromEntries(Object.entries(strongData()).filter(([k]) => strongShard(k) === params.n));
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
