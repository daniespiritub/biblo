// Decodifica dei codici grammaticali MorphGNT ("V.3AAI-S--") in italiano, spagnolo e inglese.
// Formato: parte del discorso, poi (dopo il punto) persona, tempo, diatesi, modo,
// caso, numero, genere, grado. Le etichette sono terminologia grammaticale standard.
import type { Lang } from "./data";

export const POS = {
  A: ["aggettivo", "adjetivo", "adjective"], C: ["congiunzione", "conjunción", "conjunction"], D: ["avverbio", "adverbio", "adverb"],
  I: ["interiezione", "interjección", "interjection"], N: ["sostantivo", "sustantivo", "noun"], P: ["preposizione", "preposición", "preposition"],
  RA: ["articolo", "artículo", "article"], RD: ["pronome dimostrativo", "pronombre demostrativo", "demonstrative pronoun"],
  RI: ["pronome interrogativo/indefinito", "pronombre interrogativo/indefinido", "interrogative/indefinite pronoun"],
  RP: ["pronome personale", "pronombre personal", "personal pronoun"], RR: ["pronome relativo", "pronombre relativo", "relative pronoun"],
  V: ["verbo", "verbo", "verb"], X: ["particella", "partícula", "particle"],
} as Record<string, [string, string, string]>;

export const FIELDS: Record<string, [string, string, string]>[] = [
  { "1": ["1ª persona", "1.ª persona", "1st person"], "2": ["2ª persona", "2.ª persona", "2nd person"], "3": ["3ª persona", "3.ª persona", "3rd person"] },
  { P: ["presente", "presente", "present"], I: ["imperfetto", "imperfecto", "imperfect"], F: ["futuro", "futuro", "future"], A: ["aoristo", "aoristo", "aorist"],
    X: ["perfetto", "perfecto", "perfect"], Y: ["piuccheperfetto", "pluscuamperfecto", "pluperfect"] },
  { A: ["attivo", "activa", "active"], M: ["medio", "media", "middle"], P: ["passivo", "pasiva", "passive"] },
  { I: ["indicativo", "indicativo", "indicative"], D: ["imperativo", "imperativo", "imperative"], S: ["congiuntivo", "subjuntivo", "subjunctive"],
    O: ["ottativo", "optativo", "optative"], N: ["infinito", "infinitivo", "infinitive"], P: ["participio", "participio", "participle"] },
  { N: ["nominativo", "nominativo", "nominative"], G: ["genitivo", "genitivo", "genitive"], D: ["dativo", "dativo", "dative"], A: ["accusativo", "acusativo", "accusative"],
    V: ["vocativo", "vocativo", "vocative"] },
  { S: ["singolare", "singular", "singular"], P: ["plurale", "plural", "plural"] },
  { M: ["maschile", "masculino", "masculine"], F: ["femminile", "femenino", "feminine"], N: ["neutro", "neutro", "neuter"] },
  { C: ["comparativo", "comparativo", "comparative"], S: ["superlativo", "superlativo", "superlative"] },
];

/** posizione della lingua nelle tuple [it, es, en] */
export const langIndex = (lang: Lang): 0 | 1 | 2 => ({ it: 0, es: 1, en: 2 } as const)[lang];

export function decodeGreek(code: string, lang: Lang): string {
  const i = langIndex(lang);
  const [pos, parse = ""] = code.split(".");
  const out = [POS[pos]?.[i] ?? pos];
  [...parse].forEach((ch, k) => {
    const label = FIELDS[k]?.[ch]?.[i];
    if (label) out.push(label);
  });
  return out.join(", ");
}

// ---- Ebraico e aramaico: codici OSHB ("HC/Td/Ncfsa"), schema ufficiale
// https://hb.openscriptures.org/parsing/HebrewMorphologyCodes.html
export type Tab = Record<string, [string, string, string]>;
export const H_POS: Tab = {
  A: ["aggettivo", "adjetivo", "adjective"], C: ["congiunzione", "conjunción", "conjunction"], D: ["avverbio", "adverbio", "adverb"], N: ["sostantivo", "sustantivo", "noun"],
  P: ["pronome", "pronombre", "pronoun"], R: ["preposizione", "preposición", "preposition"], S: ["suffisso", "sufijo", "suffix"], T: ["particella", "partícula", "particle"],
  V: ["verbo", "verbo", "verb"], x: ["sconosciuto", "desconocido", "unknown"],
};
export const H_TYPE: Record<string, Tab> = {
  A: { c: ["numerale cardinale", "numeral cardinal", "cardinal number"], g: ["gentilizio", "gentilicio", "gentilic"], o: ["numerale ordinale", "numeral ordinal", "ordinal number"] },
  N: { c: ["comune", "común", "common"], g: ["gentilizio", "gentilicio", "gentilic"], p: ["nome proprio", "nombre propio", "proper noun"] },
  P: { d: ["dimostrativo", "demostrativo", "demonstrative"], f: ["indefinito", "indefinido", "indefinite"], i: ["interrogativo", "interrogativo", "interrogative"], p: ["personale", "personal", "personal"], r: ["relativo", "relativo", "relative"] },
  R: { d: ["con articolo", "con artículo", "with article"] },
  S: { d: ["he direzionale", "he direccional", "directional he"], h: ["he paragogico", "he paragógica", "paragogic he"], n: ["nun paragogico", "nun paragógica", "paragogic nun"], p: ["pronominale", "pronominal", "pronominal"] },
  T: { a: ["affermazione", "afirmación", "affirmation"], d: ["articolo determinativo", "artículo definido", "definite article"], e: ["esortazione", "exhortación", "exhortation"], i: ["interrogativa", "interrogativa", "interrogative"],
       j: ["interiezione", "interjección", "interjection"], m: ["dimostrativa", "demostrativa", "demonstrative"], n: ["negazione", "negación", "negative"], o: ["segno del complemento oggetto", "marca de objeto directo", "direct object marker"], r: ["relativa", "relativa", "relative"] },
};
export const STEM_H: Record<string, string> = { q: "qal", N: "niphal", p: "piel", P: "pual", h: "hiphil", H: "hophal", t: "hithpael", o: "polel", O: "polal", r: "hithpolel",
  m: "poel", M: "poal", k: "palel", K: "pulal", Q: "qal passivo", l: "pilpel", L: "polpal", f: "hithpalpel", D: "nithpael", j: "pealal", i: "pilel", u: "hothpaal",
  c: "tiphil", v: "hishtaphel", w: "nithpalel", y: "nithpoel", z: "hithpoel" };
export const STEM_A: Record<string, string> = { q: "peal", Q: "peil", u: "hithpeel", p: "pael", P: "ithpaal", M: "hithpaal", a: "aphel", h: "haphel", s: "saphel", e: "shaphel",
  H: "hophal", i: "ithpeel", t: "hishtaphel", v: "ishtaphel", w: "hithaphel", o: "polel", z: "ithpoel", r: "hithpolel", f: "hithpalpel", b: "hephal", c: "tiphel",
  m: "poel", l: "palpel", L: "ithpalpel", O: "ithpolel", G: "ittaphal" };
export const CONJ: Tab = { p: ["perfetto (qatal)", "perfecto (qatal)", "perfect (qatal)"], q: ["perfetto sequenziale (weqatal)", "perfecto secuencial (weqatal)", "sequential perfect (weqatal)"],
  i: ["imperfetto (yiqtol)", "imperfecto (yiqtol)", "imperfect (yiqtol)"], w: ["imperfetto sequenziale (wayyiqtol)", "imperfecto secuencial (wayyiqtol)", "sequential imperfect (wayyiqtol)"],
  h: ["coortativo", "cohortativo", "cohortative"], j: ["iussivo", "yusivo", "jussive"], v: ["imperativo", "imperativo", "imperative"], r: ["participio attivo", "participio activo", "active participle"],
  s: ["participio passivo", "participio pasivo", "passive participle"], a: ["infinito assoluto", "infinitivo absoluto", "infinitive absolute"], c: ["infinito costrutto", "infinitivo constructo", "infinitive construct"] };
export const PERSON: Tab = { "1": ["1ª persona", "1.ª persona", "1st person"], "2": ["2ª persona", "2.ª persona", "2nd person"], "3": ["3ª persona", "3.ª persona", "3rd person"] };
export const GENDER: Tab = { b: ["maschile e femminile", "masculino y femenino", "masculine and feminine"], c: ["comune", "común", "common"], f: ["femminile", "femenino", "feminine"], m: ["maschile", "masculino", "masculine"] };
export const NUMBER: Tab = { d: ["duale", "dual", "dual"], p: ["plurale", "plural", "plural"], s: ["singolare", "singular", "singular"] };
export const STATE: Tab = { a: ["assoluto", "absoluto", "absolute"], c: ["costrutto", "constructo", "construct"], d: ["determinato", "determinado", "determined"] };

function hSeg(seg: string, aram: boolean, i: 0 | 1 | 2): string {
  const pos = seg[0], rest = seg.slice(1);
  const out: string[] = [H_POS[pos]?.[i] ?? pos];
  const add = (tab: Tab, ch?: string) => { const v = ch && ch !== "x" ? tab[ch]?.[i] : undefined; if (v) out.push(v); };
  if (pos === "V") {
    const stem = (aram ? STEM_A : STEM_H)[rest[0]];
    if (stem) out.push(stem);
    const conj = rest[1];
    add(CONJ, conj);
    const f = rest.slice(2);
    if (conj === "r" || conj === "s") { add(GENDER, f[0]); add(NUMBER, f[1]); add(STATE, f[2]); }
    else if (conj === "a" || conj === "c") { add(GENDER, f[0]); add(NUMBER, f[1]); add(STATE, f[2]); }
    else { add(PERSON, f[0]); add(GENDER, f[1]); add(NUMBER, f[2]); }
  } else if (pos === "A" || pos === "N") {
    add(H_TYPE[pos], rest[0]); add(GENDER, rest[1]); add(NUMBER, rest[2]); add(STATE, rest[3]);
  } else if (pos === "P" || pos === "S") {
    add(H_TYPE[pos], rest[0]); add(PERSON, rest[1]); add(GENDER, rest[2]); add(NUMBER, rest[3]);
  } else if (pos === "R" || pos === "T") {
    add(H_TYPE[pos], rest[0]);
  }
  return out.join(", ");
}

export function decodeHebrew(code: string, lang: Lang): string {
  if (!code) return "";
  const i = langIndex(lang);
  const aram = code[0] === "A";
  const segs = code.slice(1).split("/").filter(Boolean).map((s) => hSeg(s, aram, i));
  return (aram ? ["aramaico: ", "arameo: ", "Aramaic: "][i] : "") + segs.join(" + ");
}

/** 'c/d/776' -> 'H0776'; '5921 a' -> 'H5921a'; prefissi senza numero -> "" (stessa regola della pipeline) */
export function hebKey(lemma: string): string {
  const m = /^(\d+)\s*([a-z])?\+?$/.exec(lemma.split("/").pop()!.trim());
  return m ? `H${m[1].padStart(4, "0")}${m[2] ?? ""}` : "";
}

/** Tratti di un segmento OSHB, per i filtri della ricerca. */
export interface HFeat { pos: string; type?: string; stem?: string; conj?: string; person?: string; gender?: string; number?: string; state?: string }

export function hebrewFeatures(code: string): { aram: boolean; segs: HFeat[] } {
  const aram = code[0] === "A";
  const segs = code.slice(1).split("/").filter(Boolean).map((seg): HFeat => {
    const pos = seg[0], r = seg.slice(1);
    const x = (ch?: string) => (ch && ch !== "x" ? ch : undefined);
    if (pos === "V") {
      const conj = r[1], f = r.slice(2);
      const nonFinite = "rsac".includes(conj ?? "");
      return nonFinite
        ? { pos, stem: x(r[0]), conj: x(conj), gender: x(f[0]), number: x(f[1]), state: x(f[2]) }
        : { pos, stem: x(r[0]), conj: x(conj), person: x(f[0]), gender: x(f[1]), number: x(f[2]) };
    }
    if (pos === "A" || pos === "N") return { pos, type: x(r[0]), gender: x(r[1]), number: x(r[2]), state: x(r[3]) };
    if (pos === "P" || pos === "S") return { pos, type: x(r[0]), person: x(r[1]), gender: x(r[2]), number: x(r[3]) };
    return { pos, type: x(r[0]) };
  });
  return { aram, segs };
}
