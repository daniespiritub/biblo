// Testo semplice di un libro in una traduzione principale, per le anteprime dei riferimenti nelle note.
// Formato: { "capitolo": { "riga standard": "testo" } } — pochi KB per libro invece dell'indice di ricerca intero.
import { books, chapter, editions, library, libraryBook } from "../../../lib/data";

/** edizioni della biblioteca con le anteprime per libro: la KJV è l'edizione inglese di riferimento dell'interfaccia in inglese */
export const PASSI_LIB = ["eng-kjv"];

export function getStaticPaths() {
  const main = editions().filter((e) => e.tipo === "traduzione").flatMap((e) =>
    books().filter((b) => b.edizioni.includes(e.id)).map((b) => ({ params: { ed: e.id, book: b.osis.toLowerCase() } })));
  const lib = library().filter((e) => PASSI_LIB.includes(e.id)).flatMap((e) =>
    books().filter((b) => (b.biblioteca ?? []).includes(e.id)).map((b) => ({ params: { ed: e.id, book: b.osis.toLowerCase() } })));
  return [...main, ...lib];
}

const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export function GET({ params }: { params: { ed: string; book: string } }) {
  const b = books().find((x) => x.osis.toLowerCase() === params.book)!;
  const out: Record<string, Record<string, string>> = {};
  if (PASSI_LIB.includes(params.ed)) {
    for (const [c, vs] of Object.entries(libraryBook(params.ed, b.osis).c)) {
      const ch: Record<string, string> = {};
      for (const x of vs) { const t = x.text ?? strip(x.html ?? ""); if (t) ch[x.s] = ch[x.s] ? ch[x.s] + " " + t : t; }
      out[c] = ch;
    }
    return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
  }
  for (let c = 1; c <= b.capitoli; c++) {
    const vs = chapter(b.osis, c).editions[params.ed];
    if (!vs) continue;
    const ch: Record<string, string> = {};
    for (const x of vs) { const t = x.text ?? strip(x.html ?? ""); if (t) ch[x.s] = ch[x.s] ? ch[x.s] + " " + t : t; }
    out[c] = ch;
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
