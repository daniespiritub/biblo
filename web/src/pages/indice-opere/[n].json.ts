// Secondo indice delle parole (opere antiche e lessici), diviso in FT_SHARDS file (lib/ftbuild2.ts).
import { FT_SHARDS } from "../../lib/ftindex";
import { ftBuild2 } from "../../lib/ftbuild2";

export function getStaticPaths() {
  return Array.from({ length: FT_SHARDS }, (_, n) => ({ params: { n: String(n) } }));
}

export function GET({ params }: { params: { n: string } }) {
  return new Response(JSON.stringify(ftBuild2().shards[Number(params.n)]), { headers: { "Content-Type": "application/json" } });
}
