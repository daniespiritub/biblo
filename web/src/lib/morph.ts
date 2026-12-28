// Decodifica dei codici grammaticali MorphGNT ("V.3AAI-S--") in italiano e spagnolo.
// Formato: parte del discorso, poi (dopo il punto) persona, tempo, diatesi, modo,
// caso, numero, genere, grado. Le etichette sono terminologia grammaticale standard.
import type { Lang } from "./data";

export const POS = {
  A: ["aggettivo", "adjetivo"], C: ["congiunzione", "conjunción"], D: ["avverbio", "adverbio"],
  I: ["interiezione", "interjección"], N: ["sostantivo", "sustantivo"], P: ["preposizione", "preposición"],
  RA: ["articolo", "artículo"], RD: ["pronome dimostrativo", "pronombre demostrativo"],
  RI: ["pronome interrogativo/indefinito", "pronombre interrogativo/indefinido"],
  RP: ["pronome personale", "pronombre personal"], RR: ["pronome relativo", "pronombre relativo"],
  V: ["verbo", "verbo"], X: ["particella", "partícula"],
} as Record<string, [string, string]>;

export const FIELDS: Record<string, [string, string]>[] = [
  { "1": ["1ª persona", "1.ª persona"], "2": ["2ª persona", "2.ª persona"], "3": ["3ª persona", "3.ª persona"] },
  { P: ["presente", "presente"], I: ["imperfetto", "imperfecto"], F: ["futuro", "futuro"], A: ["aoristo", "aoristo"],
    X: ["perfetto", "perfecto"], Y: ["piuccheperfetto", "pluscuamperfecto"] },
  { A: ["attivo", "activa"], M: ["medio", "media"], P: ["passivo", "pasiva"] },
  { I: ["indicativo", "indicativo"], D: ["imperativo", "imperativo"], S: ["congiuntivo", "subjuntivo"],
    O: ["ottativo", "optativo"], N: ["infinito", "infinitivo"], P: ["participio", "participio"] },
  { N: ["nominativo", "nominativo"], G: ["genitivo", "genitivo"], D: ["dativo", "dativo"], A: ["accusativo", "acusativo"],
    V: ["vocativo", "vocativo"] },
  { S: ["singolare", "singular"], P: ["plurale", "plural"] },
  { M: ["maschile", "masculino"], F: ["femminile", "femenino"], N: ["neutro", "neutro"] },
  { C: ["comparativo", "comparativo"], S: ["superlativo", "superlativo"] },
];

export function decodeGreek(code: string, lang: Lang): string {
  const i = lang === "it" ? 0 : 1;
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
export type Tab = Record<string, [string, string]>;
export const H_POS: Tab = {
  A: ["aggettivo", "adjetivo"], C: ["congiunzione", "conjunción"], D: ["avverbio", "adverbio"], N: ["sostantivo", "sustantivo"],
  P: ["pronome", "pronombre"], R: ["preposizione", "preposición"], S: ["suffisso", "sufijo"], T: ["particella", "partícula"],
  V: ["verbo", "verbo"], x: ["sconosciuto", "desconocido"],
};
export const H_TYPE: Record<string, Tab> = {
  A: { c: ["numerale cardinale", "numeral cardinal"], g: ["gentilizio", "gentilicio"], o: ["numerale ordinale", "numeral ordinal"] },
  N: { c: ["comune", "común"], g: ["gentilizio", "gentilicio"], p: ["nome proprio", "nombre propio"] },
  P: { d: ["dimostrativo", "demostrativo"], f: ["indefinito", "indefinido"], i: ["interrogativo", "interrogativo"], p: ["personale", "personal"], r: ["relativo", "relativo"] },
  R: { d: ["con articolo", "con artículo"] },
  S: { d: ["he direzionale", "he direccional"], h: ["he paragogico", "he paragógica"], n: ["nun paragogico", "nun paragógica"], p: ["pronominale", "pronominal"] },
  T: { a: ["affermazione", "afirmación"], d: ["articolo determinativo", "artículo definido"], e: ["esortazione", "exhortación"], i: ["interrogativa", "interrogativa"],
       j: ["interiezione", "interjección"], m: ["dimostrativa", "demostrativa"], n: ["negazione", "negación"], o: ["segno del complemento oggetto", "marca de objeto directo"], r: ["relativa", "relativa"] },
};
export const STEM_H: Record<string, string> = { q: "qal", N: "niphal", p: "piel", P: "pual", h: "hiphil", H: "hophal", t: "hithpael", o: "polel", O: "polal", r: "hithpolel",
  m: "poel", M: "poal", k: "palel", K: "pulal", Q: "qal passivo", l: "pilpel", L: "polpal", f: "hithpalpel", D: "nithpael", j: "pealal", i: "pilel", u: "hothpaal",
  c: "tiphil", v: "hishtaphel", w: "nithpalel", y: "nithpoel", z: "hithpoel" };
export const STEM_A: Record<string, string> = { q: "peal", Q: "peil", u: "hithpeel", p: "pael", P: "ithpaal", M: "hithpaal", a: "aphel", h: "haphel", s: "saphel", e: "shaphel",
  H: "hophal", i: "ithpeel", t: "hishtaphel", v: "ishtaphel", w: "hithaphel", o: "polel", z: "ithpoel", r: "hithpolel", f: "hithpalpel", b: "hephal", c: "tiphel",
  m: "poel", l: "palpel", L: "ithpalpel", O: "ithpolel", G: "ittaphal" };
export const CONJ: Tab = { p: ["perfetto (qatal)", "perfecto (qatal)"], q: ["perfetto sequenziale (weqatal)", "perfecto secuencial (weqatal)"],
  i: ["imperfetto (yiqtol)", "imperfecto (yiqtol)"], w: ["imperfetto sequenziale (wayyiqtol)", "imperfecto secuencial (wayyiqtol)"],
  h: ["coortativo", "cohortativo"], j: ["iussivo", "yusivo"], v: ["imperativo", "imperativo"], r: ["participio attivo", "participio activo"],
  s: ["participio passivo", "participio pasivo"], a: ["infinito assoluto", "infinitivo absoluto"], c: ["infinito costrutto", "infinitivo constructo"] };
export const PERSON: Tab = { "1": ["1ª persona", "1.ª persona"], "2": ["2ª persona", "2.ª persona"], "3": ["3ª persona", "3.ª persona"] };
export const GENDER: Tab = { b: ["maschile e femminile", "masculino y femenino"], c: ["comune", "común"], f: ["femminile", "femenino"], m: ["maschile", "masculino"] };
export const NUMBER: Tab = { d: ["duale", "dual"], p: ["plurale", "plural"], s: ["singolare", "singular"] };
export const STATE: Tab = { a: ["assoluto", "absoluto"], c: ["costrutto", "constructo"], d: ["determinato", "determinado"] };

function hSeg(seg: string, aram: boolean, i: 0 | 1): string {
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
  const i = lang === "it" ? 0 : 1;
  const aram = code[0] === "A";
  const segs = code.slice(1).split("/").filter(Boolean).map((s) => hSeg(s, aram, i));
  return (aram ? (i ? "arameo: " : "aramaico: ") : "") + segs.join(" + ");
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
