// Indice delle parole dei commentari e dei dizionari storici, per la ricerca in tutte le fonti.
// Le stesse funzioni servono nel build (pages/indice-fonti) e nel browser (scripts/supersearch.ts),
// così le parole si dividono e si normalizzano allo stesso modo.
//
// File pubblicati:
//   /indice-fonti/meta.json   { v, ch: [[osis, capitolo]], coms: [id], dicts: [id], keys: [[chiave, titolo]] }
//   /indice-fonti/<n>.json    { c: { parola: "Δ.m,Δ.m,…" }, d: { parola: "Δ.m,…" } }
// c = capitoli con commenti (Δ = distanza dal capitolo precedente, m = fonti che contengono la parola, un bit per fonte);
// d = voci dei dizionari (Δ sulla lista keys, m = dizionari). Numeri in esadecimale.
// Le parole sono minuscole e senza accenti; i file si dividono per le prime tre lettere, quindi una ricerca
// «parola*» (almeno tre lettere) scarica un solo file.
export const FT_SHARDS = 256;

/** minuscole, senza accenti e segni diacritici, sigma finale = sigma */
export const ftFold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC").replace(/ς/g, "σ");

const WORD = /[\p{L}\p{M}]+/gu;
/** parole del testo, normalizzate (stessa divisione della ricerca nella Bibbia per le lingue moderne) */
export function ftWords(plain: string): string[] {
  const out: string[] = [];
  for (const m of plain.matchAll(WORD)) { const w = ftFold(m[0]); if (w) out.push(w); }
  return out;
}

/** testo semplice da un frammento HTML delle fonti (le fonti usano solo &amp; &lt; &gt; &quot;) */
export const ftText = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

export function ftShard(word: string): number {
  const k = word.length >= 3 ? word.slice(0, 3) : word;
  let h = 5381;
  for (let i = 0; i < k.length; i++) h = ((h * 33) ^ k.charCodeAt(i)) >>> 0;
  return h % FT_SHARDS;
}

/** "3.1,a.4" -> [[3, 1], [13, 4]] */
export function ftDecode(s: string): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (const p of s.split(",")) {
    const dot = p.indexOf(".");
    at += parseInt(p.slice(0, dot), 16);
    out.push([at, parseInt(p.slice(dot + 1), 16)]);
  }
  return out;
}

export function ftEncode(list: Map<number, number>): string {
  let prev = 0;
  return [...list.keys()].sort((a, z) => a - z).map((k) => { const s = `${(k - prev).toString(16)}.${list.get(k)!.toString(16)}`; prev = k; return s; }).join(",");
}

// ---------------------------------------------------------------- domanda e verifica (browser)
export interface FtWord { w: string; prefix: boolean }
export interface FtTerm { kind: "word" | "phrase"; words: FtWord[]; neg: boolean }

/** stessa sintassi della ricerca nella Bibbia: parole, "frase esatta", parola*, -parola */
export function ftParse(src: string, mode: string): FtTerm[] {
  const terms: FtTerm[] = [];
  const re = /(-?)"([^"]+)"|(-?)(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const neg = !!(m[1] || m[3]);
    const words = (m[2] ?? m[4]).split(/\s+/).map((w) => ({ w: ftWords(w.replace(/\*$/, "")).join(""), prefix: w.endsWith("*") })).filter((x) => x.w);
    if (words.length) terms.push({ kind: m[2] ? "phrase" : "word", words, neg });
  }
  if (mode === "phrase") {
    const words = terms.filter((t) => !t.neg).flatMap((t) => t.words);
    return words.length ? [{ kind: "phrase", words, neg: false }] : [];
  }
  return terms;
}

/** confronto di una parola del testo con una parola cercata (whole = parola intera; altrimenti: inizia così) */
export const ftHit = (tok: string, w: FtWord, whole: boolean) => (w.prefix || !whole ? tok.startsWith(w.w) : tok === w.w);

/** indici delle parole trovate, o null se il testo non corrisponde */
export function ftMatch(tokens: string[], terms: FtTerm[], whole: boolean, any: boolean): Set<number> | null {
  const hits = new Set<number>();
  let anyHit = false;
  for (const t of terms) {
    const found: number[] = [];
    for (let i = 0; i + t.words.length <= tokens.length; i++) {
      if (t.words.every((w, k) => ftHit(tokens[i + k], w, whole))) for (let k = 0; k < t.words.length; k++) found.push(i + k);
    }
    if (t.neg) { if (found.length) return null; }
    else if (any) { if (found.length) { anyHit = true; found.forEach((i) => hits.add(i)); } }
    else { if (!found.length) return null; found.forEach((i) => hits.add(i)); }
  }
  if (any && !anyHit && terms.some((t) => !t.neg)) return null;
  return hits;
}
