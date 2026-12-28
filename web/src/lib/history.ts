// Ordine cronologico per il pannello «Storia del passo». La data mostrata è sempre quella scritta nella fonte
// (data_testo); qui se ne ricava solo un anno approssimativo per ordinare (prima data citata: secolo o anno).
import type { Source } from "./data";

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 };
const roman = (r: string) => [...r].reduce((acc, ch, i, a) => (ROMAN[a[i + 1]] > ROMAN[ch] ? acc - ROMAN[ch] : acc + ROMAN[ch]), 0);

/** Anno per ordinare, dalla prima data del testo ("siglos III–I a. C.; …" → -300, "1607/1641" → 1607, "siglo XXI" → 2000). */
export function sortYear(s: string | undefined): number | null {
  if (!s) return null;
  const bc = /a\.\s?C\.|a\.C\.|BC/.test(s);
  const m = /(?:s(?:iglos?|ecoli?|ec\.|\.)\s*)([IVXL]+)\b|\b([IVXL]+)\s*(?:sec|secolo)|\b(\d{3,4})\b/i.exec(s);
  if (!m) return null;
  if (m[3]) return bc ? -Number(m[3]) : Number(m[3]);
  const c = roman((m[1] ?? m[2]).toUpperCase());
  return bc ? -c * 100 : (c - 1) * 100;
}

const ANCIENT = new Set(["la", "syr", "cop", "got", "cu", "arc", "geez", "gez", "hy", "ka"]);
/** Categoria: testo originale (edizioni e trascrizioni), versione antica, traduzione moderna (per lingua). */
export function histCategory(s: Source): string | null {
  if (s.tipo === "dataset") return null;
  if ((s.lingua === "grc" || s.lingua === "he") && s.tipo !== "traduzione") return "orig";
  if (ANCIENT.has(s.lingua) || (s.lingua === "grc" && s.tipo === "traduzione")) return "ant";
  if (s.lingua === "it" || s.lingua === "es") return s.lingua;
  return null;
}
