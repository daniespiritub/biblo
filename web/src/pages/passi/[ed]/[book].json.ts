// Testo semplice di un libro in una traduzione principale, per le anteprime dei riferimenti nelle note.
// Formato: { "capitolo": { "riga standard": "testo" } } — pochi KB per libro invece dell'indice di ricerca intero.
import { books, chapter, editions } from "../../../lib/data";

export function getStaticPaths() {
  return editions().filter((e) => e.tipo === "traduzione").flatMap((e) =>
    books().filter((b) => b.edizioni.includes(e.id)).map((b) => ({ params: { ed: e.id, book: b.osis.toLowerCase() } })));
}

const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export function GET({ params }: { params: { ed: string; book: string } }) {
  const b = books().find((x) => x.osis.toLowerCase() === params.book)!;
  const out: Record<string, Record<string, string>> = {};
  for (let c = 1; c <= b.capitoli; c++) {
    const vs = chapter(b.osis, c).editions[params.ed];
    if (!vs) continue;
    const ch: Record<string, string> = {};
    for (const x of vs) { const t = x.text ?? strip(x.html ?? ""); if (t) ch[x.s] = ch[x.s] ? ch[x.s] + " " + t : t; }
    out[c] = ch;
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
