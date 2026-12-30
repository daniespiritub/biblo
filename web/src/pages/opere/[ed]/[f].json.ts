// Opere di consultazione (Flavio Giuseppe...): indice.json e un file per parte o libro, scaricati dalla pagina «Opere antiche».
import { workFiles, workFile } from "../../../lib/data";

export function getStaticPaths() {
  return workFiles().map(([ed, f]) => ({ params: { ed, f } }));
}

export function GET({ params }: { params: { ed: string; f: string } }) {
  return new Response(workFile(params.ed, params.f), { headers: { "Content-Type": "application/json" } });
}
