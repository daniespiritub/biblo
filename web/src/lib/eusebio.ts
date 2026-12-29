// Sezioni ammoniane e canoni di Eusebio: accesso ai dati e testi dell'interfaccia.
import fs from "node:fs";
import path from "node:path";
import type { Lang } from "./data";

export interface Sec { canone: string; da: [number, number]; a: [number, number]; nota?: string }
export interface EusData {
  sezioni: Record<string, Record<string, Sec>>;
  tavole: Record<string, { vangeli: string[]; righe?: (number | null)[][]; propri?: Record<string, number[]> }>;
  rapporto: Record<string, unknown>;
}
let _e: EusData | undefined;
export const eusebio = (): EusData =>
  (_e ??= JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "../data/build/eusebio.json"), "utf-8")));

export const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
export const GOS = ["Matt", "Mark", "Luke", "John"];

/** Righe dei canoni che contengono la sezione n del Vangelo osis: [[canone, [[osis, n] ...]] ...] */
export function parallels(osis: string, n: number): [string, [string, number][], number][] {
  const e = eusebio(), out: [string, [string, number][], number][] = [];
  for (let i = 1; i <= 9; i++) {
    const t = e.tavole[String(i)];
    const col = t.vangeli.indexOf(osis);
    if (col < 0) continue;
    (t.righe ?? []).forEach((row, ri) => {
      if (row[col] === n) out.push([ROMAN[i], t.vangeli.map((g, k) => [g, row[k]] as [string, number]).filter(([, x]) => x != null), ri + 1]);
    });
  }
  return out;
}

/** intervallo di una sezione: "3,16–18" (it/es) o "3:16–18" (en) */
export const secRange = (s: Sec, lang?: Lang) => {
  const sep = lang === "en" ? ":" : ",";
  return s.da[0] === s.a[0] ? (s.da[1] === s.a[1] ? `${s.da[0]}${sep}${s.da[1]}` : `${s.da[0]}${sep}${s.da[1]}–${s.a[1]}`) : `${s.da[0]}${sep}${s.da[1]}–${s.a[0]}${sep}${s.a[1]}`;
};

export const ET = {
  it: {
    title: "Canoni di Eusebio",
    nav: "Armonia",
    lede: "La più antica armonia dei Vangeli che si conservi nei manoscritti. Eusebio di Cesarea (IV secolo) divise ogni Vangelo in sezioni numerate e le raccolse in dieci tavole: chi leggeva un passo trovava subito, nel margine, dove gli altri evangelisti raccontano la stessa cosa. Qui le tavole sono complete e ogni riga si può leggere in parallelo.",
    canons: {
      I: "Matteo, Marco, Luca e Giovanni", II: "Matteo, Marco e Luca", III: "Matteo, Luca e Giovanni", IV: "Matteo, Marco e Giovanni",
      V: "Matteo e Luca", VI: "Matteo e Marco", VII: "Matteo e Giovanni", VIII: "Luca e Marco", IX: "Luca e Giovanni", X: "passi propri di un solo Vangelo",
    } as Record<string, string>,
    canon: (r: string) => `Canone ${r}`,
    rows: (n: number) => (n === 1 ? "1 riga" : `${n} righe`),
    readParallel: "Leggi in parallelo",
    hide: "Chiudi",
    textFrom: "Testo",
    section: "Sezione",
    own: "Passi propri",
    marginTitle: (n: number, c: string) => `Sezione ${n}${c ? `, canone ${c}` : ", senza canone"} (Eusebio)`,
    panelTitle: "Canoni di Eusebio",
    noCanon: "Questa sezione non ha un canone: nel sistema di Eusebio non era collegata ad altri Vangeli.",
    onlyHere: "Canone X: il passo è proprio di questo Vangelo.",
    openTable: "Apri la tavola completa",
    note: "Le sezioni e i canoni sono quelli del sistema di Eusebio; la tabella digitale viene dal progetto hypomnema (MIT) ed è stata verificata a campione. I numeri dei versetti sono quelli moderni.",
    loading: "Caricamento del testo…",
  },
  es: {
    title: "Cánones de Eusebio",
    nav: "Armonía",
    lede: "La armonía de los Evangelios más antigua que se conserva en los manuscritos. Eusebio de Cesarea (siglo IV) dividió cada Evangelio en secciones numeradas y las reunió en diez tablas: quien leía un pasaje encontraba enseguida, en el margen, dónde los otros evangelistas cuentan lo mismo. Aquí las tablas están completas y cada fila se puede leer en paralelo.",
    canons: {
      I: "Mateo, Marcos, Lucas y Juan", II: "Mateo, Marcos y Lucas", III: "Mateo, Lucas y Juan", IV: "Mateo, Marcos y Juan",
      V: "Mateo y Lucas", VI: "Mateo y Marcos", VII: "Mateo y Juan", VIII: "Lucas y Marcos", IX: "Lucas y Juan", X: "pasajes propios de un solo Evangelio",
    },
    canon: (r: string) => `Canon ${r}`,
    rows: (n: number) => (n === 1 ? "1 fila" : `${n} filas`),
    readParallel: "Leer en paralelo",
    hide: "Cerrar",
    textFrom: "Texto",
    section: "Sección",
    own: "Pasajes propios",
    marginTitle: (n: number, c: string) => `Sección ${n}${c ? `, canon ${c}` : ", sin canon"} (Eusebio)`,
    panelTitle: "Cánones de Eusebio",
    noCanon: "Esta sección no tiene canon: en el sistema de Eusebio no estaba enlazada con otros Evangelios.",
    onlyHere: "Canon X: el pasaje es propio de este Evangelio.",
    openTable: "Abrir la tabla completa",
    note: "Las secciones y los cánones son los del sistema de Eusebio; la tabla digital procede del proyecto hypomnema (MIT) y se verificó por muestreo. Los números de versículo son los modernos.",
    loading: "Cargando el texto…",
  },
  en: {
    title: "Eusebian Canons",
    nav: "Harmony",
    lede: "The oldest harmony of the Gospels preserved in the manuscripts. Eusebius of Caesarea (4th century) divided each Gospel into numbered sections and gathered them into ten tables: a reader looking at a passage could find right away, in the margin, where the other evangelists tell the same thing. Here the tables are complete and every row can be read in parallel.",
    canons: {
      I: "Matthew, Mark, Luke and John", II: "Matthew, Mark and Luke", III: "Matthew, Luke and John", IV: "Matthew, Mark and John",
      V: "Matthew and Luke", VI: "Matthew and Mark", VII: "Matthew and John", VIII: "Luke and Mark", IX: "Luke and John", X: "passages found in only one Gospel",
    },
    canon: (r: string) => `Canon ${r}`,
    rows: (n: number) => (n === 1 ? "1 row" : `${n} rows`),
    readParallel: "Read in parallel",
    hide: "Close",
    textFrom: "Text",
    section: "Section",
    own: "Passages unique to this Gospel",
    marginTitle: (n: number, c: string) => `Section ${n}${c ? `, canon ${c}` : ", no canon"} (Eusebius)`,
    panelTitle: "Eusebian Canons",
    noCanon: "This section has no canon: in Eusebius's system it was not linked to other Gospels.",
    onlyHere: "Canon X: the passage is unique to this Gospel.",
    openTable: "Open the full table",
    note: "The sections and canons are those of Eusebius's system; the digital table comes from the hypomnema project (MIT) and has been spot-checked. Verse numbers are the modern ones.",
    loading: "Loading the text…",
  },
} satisfies Record<Lang, unknown>;
