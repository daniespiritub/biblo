// Indice delle parole di commentari e dizionari, diviso in FT_SHARDS file (lib/ftindex.ts).
import { FT_SHARDS } from "../../lib/ftindex";
import { ftBuild } from "../../lib/ftbuild";

export function getStaticPaths() {
  return Array.from({ length: FT_SHARDS }, (_, n) => ({ params: { n: String(n) } }));
}

export function GET({ params }: { params: { n: string } }) {
  return new Response(JSON.stringify(ftBuild().shards[Number(params.n)]), { headers: { "Content-Type": "application/json" } });
}
