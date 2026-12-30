// Testo di un'edizione della biblioteca per un libro intero, scaricato dal lettore solo quando l'edizione viene attivata.
// Formato: { c: { capitolo standard: [versetti {n, s, c?, p?, html}] }, nv: [capitoli con allineamento non verificato] }
import { books, library, libraryBook } from "../../../lib/data";
import { seal } from "../../../lib/protect";

export function getStaticPaths() {
  return library().flatMap((e) =>
    books().filter((b) => (b.biblioteca ?? []).includes(e.id)).map((b) => ({ params: { ed: e.id, book: b.osis.toLowerCase() } }))
  );
}

export async function GET({ params }: { params: { ed: string; book: string } }) {
  const b = books().find((x) => x.osis.toLowerCase() === params.book)!;
  const json = JSON.stringify(libraryBook(params.ed, b.osis));
  // edizioni protette: file cifrato (decifrato solo in memoria dal lettore)
  const body = library().find((e) => e.id === params.ed)?.protetto ? await seal(params.ed, json) : json;
  return new Response(body, { headers: { "Content-Type": "application/json" } });
}
