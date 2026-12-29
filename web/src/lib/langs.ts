// Nomi delle lingue delle edizioni, nella lingua dell'interfaccia (italiano, spagnolo o inglese). Le lingue antiche hanno un nome fisso
// (Intl non le conosce tutte o le chiama in modo poco chiaro); per le altre si usa Intl.DisplayNames.
import type { Lang } from "./data";

const FIXED: Record<string, [string, string, string]> = {
  he: ["Ebraico", "Hebreo", "Hebrew"], hbo: ["Ebraico", "Hebreo", "Hebrew"], grc: ["Greco", "Griego", "Greek"], la: ["Latino", "Latín", "Latin"],
  cop: ["Copto", "Copto", "Coptic"], syr: ["Siriaco", "Siríaco", "Syriac"], got: ["Gotico", "Gótico", "Gothic"], cu: ["Slavo ecclesiastico", "Eslavo eclesiástico", "Church Slavonic"],
  gez: ["Ge'ez (etiopico antico)", "Ge'ez (etíope antiguo)", "Ge'ez (Classical Ethiopic)"], lzh: ["Cinese classico (wenli)", "Chino clásico (wenli)", "Classical Chinese (Wenli)"],
  el: ["Greco moderno", "Griego moderno", "Modern Greek"], luo: ["Luo", "Luo", "Luo"], nag: ["Nagamese", "Nagamés", "Nagamese"], ceb: ["Cebuano", "Cebuano", "Cebuano"],
};
// ordine: lingue originali e versioni antiche, poi italiano e spagnolo, poi le altre in ordine alfabetico
export const PRIORITY = ["he", "grc", "la", "syr", "cop", "got", "cu", "gez", "lzh", "it", "es", "en"];
const cache = new Map<string, Intl.DisplayNames>();

export function langName(code: string, lang: Lang): string {
  const f = FIXED[code];
  if (f) return f[lang === "it" ? 0 : lang === "es" ? 1 : 2];
  try {
    let dn = cache.get(lang);
    if (!dn) { dn = new Intl.DisplayNames([lang], { type: "language" }); cache.set(lang, dn); }
    const n = dn.of(code);
    if (n && n !== code) return n.charAt(0).toUpperCase() + n.slice(1);
  } catch { /* codice sconosciuto */ }
  return code;
}

export function sortLangs(codes: string[], lang: Lang): string[] {
  const pri = (c: string) => (PRIORITY.includes(c) ? PRIORITY.indexOf(c) : 1000);
  return [...new Set(codes)].sort((a, z) => pri(a) - pri(z) || langName(a, lang).localeCompare(langName(z, lang), lang));
}
