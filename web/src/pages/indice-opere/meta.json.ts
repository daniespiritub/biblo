// Secondo indice delle parole (opere antiche e lessici): tabelle delle pagine e delle voci (lib/ftbuild2.ts).
import { ftBuild2 } from "../../lib/ftbuild2";

export function GET() {
  return new Response(JSON.stringify(ftBuild2().meta), { headers: { "Content-Type": "application/json" } });
}
