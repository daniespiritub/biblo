// Elenco dei commentari e dizionari storici per i pannelli: [[id, sigla, tipo, anno, {it,es} titolo, {it,es} data]].
import { commentaries, dictionaries } from "../lib/data";
import { sortYear } from "../lib/history";

export function GET() {
  const rows = [...commentaries(), ...dictionaries()].map((s) => [s.id, s.sigla, s.tipo, sortYear(s.data_testo.es) ?? 0, s.titolo, s.data_testo]);
  return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json" } });
}
