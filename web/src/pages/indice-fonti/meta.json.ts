// Indice delle parole di commentari e dizionari: tabelle dei capitoli, delle fonti e delle voci (lib/ftindex.ts).
import { ftBuild } from "../../lib/ftbuild";

export function GET() {
  return new Response(JSON.stringify(ftBuild().meta), { headers: { "Content-Type": "application/json" } });
}
