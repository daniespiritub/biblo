// Commenti storici e rimandi ai dizionari per un capitolo (scaricati dal pannello solo quando si apre).
// Formato: { "<commentario>": [[v_da, v_a, html]], "_diz": { "<v>": [[dizionario, voce]] }, "_ter": { "<v>": [voce] } }
import { commentChapters, commentChapter } from "../../../lib/data";

export function getStaticPaths() {
  return commentChapters().map(([o, c]) => ({ params: { book: o.toLowerCase(), c: String(c) }, props: { o } }));
}

export function GET({ params, props }: { params: { c: string }; props: { o: string } }) {
  return new Response(commentChapter(props.o, Number(params.c)), { headers: { "Content-Type": "application/json" } });
}
