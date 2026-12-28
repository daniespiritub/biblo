// Testo di un'edizione della biblioteca per un libro intero, scaricato dal lettore solo quando l'edizione viene attivata.
// Formato: { c: { capitolo standard: [versetti {n, s, c?, p?, html}] }, nv: [capitoli con allineamento non verificato] }
import { books, library, libraryBook } from "../../../lib/data";

export function getStaticPaths() {
  return library().flatMap((e) =>
    books().filter((b) => (b.biblioteca ?? []).includes(e.id)).map((b) => ({ params: { ed: e.id, book: b.osis.toLowerCase() } }))
  );
}

export function GET({ params }: { params: { ed: string; book: string } }) {
  const b = books().find((x) => x.osis.toLowerCase() === params.book)!;
  return new Response(JSON.stringify(libraryBook(params.ed, b.osis)), { headers: { "Content-Type": "application/json" } });
}
