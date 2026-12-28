// Libri per il navigatore dell'escritorio: [[osis, nome, capitoli, testamento]] (un file per lingua, scaricato una volta).
import { books, type Lang } from "../../lib/data";
import { LANGS } from "../../lib/i18n";

export function getStaticPaths() {
  return LANGS.map((lang) => ({ params: { lang } }));
}

export function GET({ params }: { params: { lang: Lang } }) {
  const rows = books().map((b) => [b.osis, b.nome[params.lang], b.capitoli, b.testamento]);
  return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json" } });
}
