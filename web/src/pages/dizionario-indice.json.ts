// Indice delle voci dei dizionari storici per la ricerca: [[chiave, titolo, "dizionari separati da virgola"]].
import { dictionaries, dictionary } from "../lib/data";
import { dictKey, dictTitle } from "../lib/dict";

export function GET() {
  const by = new Map<string, [string, Set<string>]>();
  for (const d of dictionaries()) for (const h of Object.keys(dictionary(d.id))) {
    const k = dictKey(h); if (!k) continue;
    if (!by.has(k)) by.set(k, [dictTitle(h), new Set()]);
    by.get(k)![1].add(d.id);
  }
  const rows = [...by].sort((a, z) => a[0].localeCompare(z[0])).map(([k, [t, s]]) => [k, t, [...s].join(",")]);
  return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json" } });
}
