// Dati per la ricerca nel browser, un file per edizione (scaricato solo quando serve).
//
// Formato comune: { ed, books: [osis], v: [[libro, capitolo standard, riga standard, numero proprio, ...]] }
//   traduzioni:  [b, c, s, n, testo]
//   sblgnt:      [b, c, s, n, testo, [indici lemma], [indici codice]]  (parole nell'ordine del testo)
//   wlc:         [b, c, s, n, [parole], [indici lemma], [indici codice]]
// Gli indici puntano alle tabelle lem / ids / mor; -1 = parola senza lemma o senza analisi.
import { books, chapter, editions, library, libraryBook } from "../../lib/data";
import { hebKey } from "../../lib/morph";
import { seal } from "../../lib/protect";

export function getStaticPaths() {
  return [...editions(), ...library().filter((e) => !e.nessuna_copia)].map((e) => ({ params: { ed: e.id } }));
}

// KJV con numeri Strong: k ha un elemento per parola (divisione della pipeline, con l'apostrofo dentro la parola);
// la ricerca divide il testo senza apostrofo, quindi ogni parola della pipeline può valere più parole qui.
const P_WORD = /\p{L}[\p{L}\p{M}’ʼ'᾽]*/gu, S_WORD = /[\p{L}\p{M}]+/gu;
function strongIdx(text: string, k: string, ix: (k: string) => number): number[] {
  const toks = k.split(" "), words = text.match(P_WORD) ?? [];
  if (toks.length !== words.length) return [];
  const out: number[] = [];
  let cur = -1;
  words.forEach((w, i) => {
    const t = toks[i];
    cur = t === "^" ? cur : t === "-" ? -1 : ix(t);
    for (let n = (w.match(S_WORD) ?? []).length; n > 0; n--) out.push(cur);
  });
  return out;
}

const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export async function GET({ params }: { params: { ed: string } }) {
  const ed = params.ed;
  const bs = books().filter((b) => b.edizioni.includes(ed));
  const lem = new Map<string, number>(), mor = new Map<string, number>();
  const ix = (m: Map<string, number>, k: string) => (m.has(k) ? m.get(k)! : (m.set(k, m.size), m.size - 1));
  if (library().some((e) => e.id === ed)) {
    // edizione della biblioteca: [libro, capitolo standard, riga standard, numero proprio, testo]
    const lb = books().filter((b) => (b.biblioteca ?? []).includes(ed));
    // edizioni con parole collegate al lessico (Tischendorf, TR, RP): come la SBLGNT, con indici di lemma e analisi (-1 = assente)
    const rows: unknown[] = [];
    lb.forEach((b, bi) => {
      const d = libraryBook(ed, b.osis);
      for (const [c, vs] of Object.entries(d.c)) for (const x of vs) {
        const head = [bi, Number(c), x.s, x.c !== undefined ? `${x.c},${x.n}` : x.n, strip(x.html ?? "")];
        if (x.w) rows.push([...head, x.w.map(([l]) => (l ? ix(lem, l) : -1)), x.w.map(([, m]) => (m ? ix(mor, m) : -1))]);
        else if (x.k) rows.push([...head, strongIdx(head[4] as string, x.k, (k) => ix(lem, k)), []]);
        else rows.push(head);
      }
    });
    const json = JSON.stringify({ ed, books: lb.map((b) => b.osis), lem: [...lem.keys()], mor: [...mor.keys()], v: rows });
    // edizioni protette: indice cifrato (la ricerca lo decifra solo in memoria)
    return new Response(library().find((e) => e.id === ed)?.protetto ? await seal(ed, json) : json, { headers: { "Content-Type": "application/json" } });
  }
  const v: unknown[] = [];
  bs.forEach((b, bi) => {
    for (let c = 1; c <= b.capitoli; c++) {
      const vs = chapter(b.osis, c).editions[ed];
      if (!vs) continue;
      for (const x of vs) {
        const own = x.c !== undefined ? `${x.c},${x.n}` : x.n;
        const head = [bi, c, x.s, own];
        if (ed === "wlc" && x.tokens) {
          const words: string[] = [], li: number[] = [], mi: number[] = [];
          for (const tk of x.tokens) {
            if (tk.g !== undefined) { if (words.length) words[words.length - 1] += tk.g; continue; }
            if (tk.p || tk.t === undefined) continue;
            words.push(tk.k ? `${tk.t}${tk.q ? ` [${tk.q}]` : ""}` : tk.t);
            const key = tk.k ? "" : hebKey(tk.l ?? "");
            li.push(key ? ix(lem, key) : -1);
            mi.push(tk.m && !tk.k ? ix(mor, tk.m) : -1);
          }
          v.push([...head, words, li, mi]);
        } else if (ed === "sblgnt") {
          const li = x.w ? x.w.map(([l]) => ix(lem, l)) : [];
          const mi = x.w ? x.w.map(([, m]) => ix(mor, m)) : [];
          v.push([...head, x.text ?? "", li, mi]);
        } else {
          v.push([...head, strip(x.html ?? x.text ?? "")]);
        }
      }
    }
  });
  const out = { ed, books: bs.map((b) => b.osis), lem: [...lem.keys()], mor: [...mor.keys()], v };
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
