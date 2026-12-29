// Manoscritti: resa delle trascrizioni CNTR (Manuscript Encoding Specification) e metadati.
// Riferimento: CNTR Technical Reference, §1.2.1 (https://greekcntr.org/resources/technical.pdf).
import type { Lang } from "./data";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const MES_T = {
  it: {
    damaged: "lettera danneggiata: ne restano tracce",
    missing: "lettera mancante, integrata dal trascrittore",
    supplied: "parola integrata dal trascrittore (non leggibile sul manoscritto)",
    vid: "parola integrata come molto probabile (vid)",
    vidT: "parola molto probabile, ma l'ordine non è certo",
    ns: "nomen sacrum: parola sacra abbreviata con una linea sopra",
    num: "numero scritto con lettere",
    gap: (n: string) => (n ? `lacuna nella riga: circa ${n} lettere` : "lacuna nella riga"),
    gapV: "lacuna: testo non ricostruito",
    unknown: "lettera presente ma non decifrabile",
    nu: "linea sopra la lettera finale: indica una ν omessa a fine riga",
    corrX: "lezione originale, poi corretta",
    corr1: "correzione dello stesso copista",
    corr2: "correzione di un secondo copista",
    corr3: "correzione di un terzo copista",
    empty: "nessun testo",
    absent: "Versetto assente in questo manoscritto.",
    absentVid: "Versetto probabilmente assente (vid).",
    presentVid: "Versetto probabilmente presente (vid), testo non conservato.",
    quest: "testo incerto",
  },
  es: {
    damaged: "letra dañada: quedan rastros",
    missing: "letra perdida, suplida por el transcriptor",
    supplied: "palabra suplida por el transcriptor (no legible en el manuscrito)",
    vid: "palabra suplida como muy probable (vid)",
    vidT: "palabra muy probable, pero el orden no es seguro",
    ns: "nomen sacrum: palabra sagrada abreviada con una línea encima",
    num: "número escrito con letras",
    gap: (n: string) => (n ? `laguna en la línea: unas ${n} letras` : "laguna en la línea"),
    gapV: "laguna: texto no reconstruido",
    unknown: "letra presente pero indescifrable",
    nu: "línea sobre la letra final: indica una ν omitida a final de línea",
    corrX: "lectura original, luego corregida",
    corr1: "corrección del mismo copista",
    corr2: "corrección de un segundo copista",
    corr3: "corrección de un tercer copista",
    empty: "sin texto",
    absent: "Versículo ausente en este manuscrito.",
    absentVid: "Versículo probablemente ausente (vid).",
    presentVid: "Versículo probablemente presente (vid), texto no conservado.",
    quest: "texto dudoso",
  },
  en: {
    damaged: "damaged letter: traces remain",
    missing: "missing letter, supplied by the transcriber",
    supplied: "word supplied by the transcriber (not legible in the manuscript)",
    vid: "word supplied as very likely (vid)",
    vidT: "very likely word, but the order is uncertain",
    ns: "nomen sacrum: sacred word abbreviated with a line above",
    num: "number written with letters",
    gap: (n: string) => (n ? `gap in the line: about ${n} letters` : "gap in the line"),
    gapV: "gap: text not reconstructed",
    unknown: "letter present but illegible",
    nu: "line above the final letter: marks a ν omitted at the end of the line",
    corrX: "original reading, later corrected",
    corr1: "correction by the same scribe",
    corr2: "correction by a second scribe",
    corr3: "correction by a third scribe",
    empty: "no text",
    absent: "Verse absent in this manuscript.",
    absentVid: "Verse probably absent (vid).",
    presentVid: "Verse probably present (vid), text not preserved.",
    quest: "uncertain text",
  },
};

const LETTER = /[Ͱ-Ͽἀ-῿⳨�]/u;

function word(w: string, t: (typeof MES_T)["it"]): string {
  // segni di impaginazione dentro la parola: si tolgono (il testo scorre continuo)
  w = w.replace(/[\\|/]\d*/g, "").replace(/_/g, "");
  if (!w) return "";
  let out = "";
  // lacune
  const gap = /^&(\d*)/.exec(w);
  if (gap) return `<span class="ms-gap" title="${esc(t.gap(gap[1]))}">⋯</span>` + word(w.slice(gap[0].length), t);
  const vgap = /^\*(\d*)/.exec(w);
  if (vgap) return `<span class="ms-gap" title="${esc(t.gapV)}">⋯</span>` + word(w.slice(vgap[0].length), t);
  let prefix = "";
  while (/^[~+=$]/.test(w)) { prefix += w[0]; w = w.slice(1); }
  const hasMissing = w.includes("^");
  const supplied = /[~+]/.test(prefix) && !hasMissing;
  const vid = prefix.includes("+");
  const trans = prefix.includes("+") && prefix.includes("~");
  const chars = [...w];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], next = chars[i + 1];
    if (ch === "^" || ch === "%") continue;
    if (ch === "&" || ch === "*") {
      const m = /^\d*/.exec(chars.slice(i + 1).join(""))![0];
      out += `<span class="ms-gap" title="${esc(ch === "&" ? t.gap(m) : t.gapV)}">⋯</span>`;
      i += m.length;
      continue;
    }
    if (ch === "¯") { out += `<span class="ms-nu" title="${esc(t.nu)}">¯</span>`; continue; }
    if (ch === "�") { out += `<span class="ms-unk" title="${esc(t.unknown)}">?</span>`; continue; }
    if (!LETTER.test(ch)) { out += esc(ch); continue; }
    if (next === "^") out += `<span class="ms-miss" title="${esc(t.missing)}">${esc(ch)}</span>`;
    else if (next === "%") out += `<span class="ms-dmg" title="${esc(t.damaged)}">${esc(ch)}</span>`;
    else out += esc(ch);
  }
  if (prefix.includes("=")) out = `<span class="ms-ns" title="${esc(t.ns)}">${out}</span>`;
  else if (prefix.includes("$")) out = `<span class="ms-ns" title="${esc(t.num)}">${out}</span>`;
  if (supplied) out = `<span class="${vid ? "ms-vid" : "ms-sup"}" title="${esc(trans ? t.vidT : vid ? t.vid : t.supplied)}">${out}</span>`;
  else if (hasMissing && vid) out = `<span class="ms-vidw" title="${esc(t.vid)}">${out}</span>`;
  return out;
}

function words(seg: string, t: (typeof MES_T)["it"]): string {
  return seg.split(/\s+/).filter(Boolean).map((w) => word(w, t)).filter(Boolean).join(" ");
}

/** Trascrizione MES -> HTML (stringa sicura: tutto il testo passa da esc). */
export function renderMES(mes: string, lang: Lang): string {
  const t = MES_T[lang];
  const s = mes.trim();
  if (s === "-") return `<em class="ms-note ms-absent">${esc(t.absent)}</em>`;
  if (s === "-~") return `<em class="ms-note ms-absent">${esc(t.absentVid)}</em>`;
  if (s === "+~" || s === "+") return `<em class="ms-note">${esc(t.presentVid)}</em>`;
  let out = "", last = 0;
  const re = /([xab]?)\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    out += words(s.slice(last, m.index), t) + " ";
    const kind = m[1] || "1";
    const label = { x: t.corrX, "1": t.corr1, a: t.corr2, b: t.corr3 }[kind as "x" | "1" | "a" | "b"];
    const sup = { x: "*", "1": "c", a: "c²", b: "c³" }[kind as "x" | "1" | "a" | "b"];
    const inner = words(m[2], t) || `<span class="ms-empty" title="${esc(t.empty)}">∅</span>`;
    out += `<span class="ms-corr ms-c${kind}" title="${esc(label)}">${inner}<sup>${sup}</sup></span> `;
    last = m.index + m[0].length;
  }
  out += words(s.slice(last), t);
  return out.replace(/\[/g, `<span class="ms-q" title="${esc(t.quest)}">[</span>`).replace(/\]/g, `<span class="ms-q" title="${esc(t.quest)}">]</span>`).trim();
}

// ---------------------------------------------------------------- metadati
const PHASE: Record<string, [string, string, string]> = { A: ["inizio", "inicios", "early"], M: ["metà", "mediados", "mid-"], E: ["fine", "finales", "late"] };
export const place = (l: { ist: string; citta: string; segn: string }) => [l.citta, l.ist, l.segn].filter(Boolean).join(", ");

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10 };
/** "III" -> "3rd" */
function ordinal(roman: string): string {
  let n = 0;
  for (let k = 0; k < roman.length; k++) {
    const v = ROMAN[roman[k]] ?? 0, w = ROMAN[roman[k + 1]] ?? 0;
    n += v < w ? -v : v;
  }
  if (!n) return roman;
  const suf = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suf}`;
}

/** Secolo nella notazione del catalogo INTF ("III (A)", "E II - A III", "II/III", "um 200") in italiano, spagnolo o inglese. */
export function formatCentury(c: string, lang: Lang, years?: (string | null)[]): string {
  if (!c) return "";
  const um = /^um (\d+)/.exec(c);
  let out: string;
  if (um) out = ({ it: "circa ", es: "hacia ", en: "ca. " })[lang] + um[1];
  else {
    // italiano: "metà II sec.", "fine II – inizio III sec."; spagnolo: "mediados del s. II"; inglese: "mid-2nd century"
    const fmt = (roman: string, phase?: string, q = "") =>
      lang === "es" ? (phase ? `${PHASE[phase][1]} del s. ${roman}${q}` : `s. ${roman}${q}`)
      : lang === "en" ? (phase ? `${PHASE[phase][2]}${phase === "M" ? "" : " "}${ordinal(roman)}${q}` : `${ordinal(roman)}${q}`)
      : (phase ? `${PHASE[phase][0]} ${roman}${q}` : `${roman}${q}`);
    const parts = c.split(/\s*-\s*|\s*\/\s*/).map((p) => {
      let m = /^([AME])\s+([IVX]+)$/.exec(p);
      if (m) return fmt(m[2], m[1]);
      m = /^([IVX]+)\s*\(([AME?])\)$/.exec(p);
      if (m) return m[2] === "?" ? fmt(m[1], undefined, " (?)") : fmt(m[1], m[2]);
      return fmt(p);
    });
    out = lang === "es" ? parts.join(" – ")
      : lang === "en" ? `${parts.join(parts.some((p) => p.includes(" ") || p.includes("-")) ? " – " : "–")} century`
      : `${parts.join("–")} sec.`;
  }
  const y = years && years[0] && years[1] ? ` (${years[0]}–${years[1]})` : "";
  return out + y;
}

export function msTitle(id: string, nome: string, lang: Lang): string {
  const kind = /^P\d/.test(id) ? ({ it: "Papiro", es: "Papiro", en: "Papyrus" })[lang] + " " + id.slice(1)
    : /^0\d/.test(id) ? ({ it: "Maiuscola", es: "Uncial", en: "Majuscule" })[lang] + " " + id
    : /^O\d/.test(id) ? ({ it: "Ostracon", es: "Óstracon", en: "Ostracon" })[lang] + " " + id.slice(1)
    : id;
  return nome ? `${kind} — ${nome}` : kind;
}

export const ntvmrUrl = (docID: string) => `https://ntvmr.uni-muenster.de/manuscript-workspace?docID=${encodeURIComponent(docID)}`;
