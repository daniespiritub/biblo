// Testi di un capitolo in ordine cronologico per il pannello «Storia del passo»: testo originale (edizioni e
// trascrizioni), versioni antiche e traduzioni italiane e spagnole, con la data scritta da ciascuna fonte.
// Formato: { eds: [[id, sigla, lingua, dir, categoria, anno, {it,es} titolo, {it,es} data]], v: { riga: [[indice, testo]] } }
import { books, chapter, sources, libraryBook } from "../../../lib/data";
import { sortYear, histCategory } from "../../../lib/history";

export function getStaticPaths() {
  return books().flatMap((b) => Array.from({ length: b.capitoli }, (_, i) => ({ params: { book: b.osis.toLowerCase(), c: String(i + 1) } })));
}

const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export function GET({ params }: { params: { book: string; c: string } }) {
  const b = books().find((x) => x.osis.toLowerCase() === params.book)!;
  const c = Number(params.c);
  const ch = chapter(b.osis, c);
  const cands = sources()
    .map((s) => ({ s, cat: histCategory(s), y: sortYear(s.data_testo?.es || s.data_testo?.it) }))
    .filter((x) => x.cat && x.y !== null && !x.s.nessuna_copia && !x.s.protetto && (x.s.biblioteca ? (b.biblioteca ?? []).includes(x.s.id) : b.edizioni.includes(x.s.id)));
  const eds: unknown[] = [];
  const v: Record<string, [number, string][]> = {};
  for (const { s, cat, y } of cands) {
    let verses = s.biblioteca ? (libraryBook(s.id, b.osis).c[String(c)] ?? []) : (ch.editions[s.id] ?? []);
    if (!verses.length) continue;
    const i = eds.length;
    eds.push([s.id, s.sigla, s.lingua, s.dir, cat, y, s.titolo, s.data_testo]);
    for (const x of verses) {
      let t = "";
      if (x.tokens) {
        const words: string[] = [];
        for (const tk of x.tokens) { if (tk.g !== undefined) { if (words.length) words[words.length - 1] += tk.g; continue; } if (tk.p || tk.t === undefined) continue; words.push(tk.t); }
        t = words.join(" ");
      } else t = x.text ? strip(x.text) : strip(x.html ?? "");
      if (!t) continue;
      const row = (v[x.s] ??= []);
      const prev = row.find((r) => r[0] === i);
      if (prev) prev[1] += " " + t; else row.push([i, t]);
    }
  }
  return new Response(JSON.stringify({ eds, v }), { headers: { "Content-Type": "application/json" } });
}
