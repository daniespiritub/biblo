// Nomi delle lingue delle edizioni, in italiano o spagnolo. Le lingue antiche hanno un nome fisso
// (Intl non le conosce tutte o le chiama in modo poco chiaro); per le altre si usa Intl.DisplayNames.
import type { Lang } from "./data";

const FIXED: Record<string, [string, string]> = {
  he: ["Ebraico", "Hebreo"], hbo: ["Ebraico", "Hebreo"], grc: ["Greco", "Griego"], la: ["Latino", "Latín"],
  cop: ["Copto", "Copto"], syr: ["Siriaco", "Siríaco"], got: ["Gotico", "Gótico"], cu: ["Slavo ecclesiastico", "Eslavo eclesiástico"],
  gez: ["Ge'ez (etiopico antico)", "Ge'ez (etíope antiguo)"], lzh: ["Cinese classico (wenli)", "Chino clásico (wenli)"],
  el: ["Greco moderno", "Griego moderno"], luo: ["Luo", "Luo"], nag: ["Nagamese", "Nagamés"], ceb: ["Cebuano", "Cebuano"],
};
// ordine: lingue originali e versioni antiche, poi italiano e spagnolo, poi le altre in ordine alfabetico
export const PRIORITY = ["he", "grc", "la", "syr", "cop", "got", "cu", "gez", "lzh", "it", "es"];
const cache = new Map<string, Intl.DisplayNames>();

export function langName(code: string, lang: Lang): string {
  const f = FIXED[code];
  if (f) return f[lang === "it" ? 0 : 1];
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
