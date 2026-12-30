// Accesso ai dati prodotti dalla pipeline (data/build). Usato solo in fase di build.
import fs from "node:fs";
import path from "node:path";

const BUILD = path.resolve(process.cwd(), "../data/build");

export type Lang = "it" | "es" | "en";

export interface Source {
  id: string;
  sigla: string;
  lingua: string;
  dir: "ltr" | "rtl";
  testamento: string[];
  tipo: "trascrizione_manoscritto" | "edizione_critica" | "edizione_storica" | "traduzione" | "dataset" | "commento" | "dizionario" | "opera";
  licenza_nota?: Record<Lang, string>;
  titolo: Record<Lang, string>;
  descrizione: Record<Lang, string>;
  data_testo: Record<Lang, string>;
  licenza: string;
  licenza_url: string;
  attribuzione: string;
  stato_licenza: "verificata" | "fonte_secondaria" | "da_verificare";
  biblioteca?: boolean;
  /** testo concesso con permesso che vieta copie sul dispositivo: niente file di ricerca, niente Storia del passo, niente copia locale (no-store) */
  nessuna_copia?: boolean;
  /** testo concesso solo cifrato sul dispositivo (lib/protect.ts): file del libro e indice di ricerca cifrati */
  protetto?: boolean;
  rischio?: Record<Lang, string>;
  origine: Record<string, string>;
  home: string;
}

export interface Book {
  osis: string;
  usfm: string;
  testamento: "AT" | "NT" | "DC";
  capitoli_base?: number;
  nome: Record<Lang, string>;
  capitoli: number;
  edizioni: string[];
  biblioteca?: string[];
}

export interface Token { t?: string; l?: string; m?: string; k?: 1; q?: string; g?: string; p?: string }
export interface AppEntry { lemma?: string; ed?: string[]; alts?: { r: string; ed: string[] }[]; raw: string }
export interface Verse { n: string; s: string; c?: number; p?: 1; html?: string; text?: string; tokens?: Token[]; app?: AppEntry[]; w?: [string, string][]; k?: string }
export interface Chapter { book: string; chapter: number; editions: Record<string, Verse[]>; non_verificato?: string[];
  xref?: Record<string, [string, number][]>; wit?: Record<string, [string, string, string?][]> }
export interface MsInfo { id: string; secolo: string; anni: string[]; luoghi: { ist: string; citta: string; segn: string; url: string }[]; docID: string; nome: string; versetti: number;
  assenti: [string, number, number, boolean][]; libri: Record<string, [number, number, number][]>; lettere: [number, number] }
let _mss: Record<string, MsInfo> | undefined;
/** Metadati del catalogo INTF (datazione, collocazione) pubblicabili solo quando la loro licenza è verificata. */
export const intfMetaOk = () => sources().find((s) => s.id === "ntvmr")?.stato_licenza !== "da_verificare";
export const manuscripts = () => (_mss ??= (() => {
  const all = JSON.parse(fs.readFileSync(path.join(BUILD, "manoscritti.json"), "utf-8")) as Record<string, MsInfo>;
  if (intfMetaOk()) return all;
  // licenza da verificare: si tolgono datazione e collocazione presi dall'INTF (resta solo l'identificativo per il link)
  for (const m of Object.values(all)) { m.secolo = ""; m.anni = []; m.luoghi = []; }
  return all;
})());

const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(BUILD, p), "utf-8"));

let _books: Book[] | undefined;
let _sources: Source[] | undefined;
let _lock: Record<string, Record<string, string>> | undefined;

// Testi in inglese dei dati (nomi dei libri, titoli e descrizioni delle fonti): data/i18n/en.json.
// Dove manca una voce si usa lo spagnolo, poi l'italiano, così nessuna pagina resta vuota.
let _en: { books?: Record<string, string>; sources?: Record<string, Record<string, string>> } | undefined;
const EN = () => (_en ??= (() => { try { return JSON.parse(fs.readFileSync(path.resolve(BUILD, "../i18n/en.json"), "utf-8")); } catch { return {}; } })());
function withEn(o: any, en?: string) {
  if (o && typeof o === "object" && ("it" in o || "es" in o) && !o.en) o.en = en || o.es || o.it;
  return o;
}
export const books = (): Book[] => (_books ??= read<Book[]>("index.json").map((b) => { withEn(b.nome, EN().books?.[b.osis]); return b; }));
export const sources = (): Source[] => (_sources ??= read<{ sources: Source[] }>("sources.json").sources.map((s) => {
  const ov = EN().sources?.[s.id] ?? {};
  for (const f of ["titolo", "descrizione", "data_testo", "licenza_nota", "rischio"] as const) withEn((s as any)[f], ov[f]);
  return s;
}));
export const sourceById = (id: string) => sources().find((s) => s.id === id)!;
export const editions = (): Source[] => sources().filter((s) => s.tipo !== "dataset" && s.tipo !== "commento" && s.tipo !== "dizionario" && s.tipo !== "opera" && !s.biblioteca);
/** opere di consultazione (Flavio Giuseppe...): pipeline genbook.py */
export const works = (): Source[] => sources().filter((s) => s.tipo === "opera");
/** Commentari e dizionari storici (pubblico dominio), mostrati nei pannelli e nella pagina del dizionario. */
export const commentaries = (): Source[] => sources().filter((s) => s.tipo === "commento");
export const dictionaries = (): Source[] => sources().filter((s) => s.tipo === "dizionario");
/** edizioni della biblioteca: caricate nel lettore solo quando il lettore le attiva */
export const library = (): Source[] => sources().filter((s) => s.biblioteca);
/** licenza che vieta di modificare il testo (ND, «senza modifiche», «senza alterare»): niente traduzioni automatiche mostrate in Biblo */
export const noDerivs = (s: Source) => !!s.protetto || /ND|No Deriv|senza modific|senza alter/i.test(s.licenza) || /senza alterare/i.test(s.descrizione?.it ?? "");
export interface LibBook { c: Record<string, Verse[]>; nv: number[] }
export const libraryBook = (ed: string, osis: string): LibBook => read<LibBook>(`biblioteca/${ed}/${osis}.json`);
export const versification = () => read<VersReport>("versification.json");
export interface VersReport {
  fonte: string;
  eccezioni: Record<string, Record<string, { colonna: string; motivo: string }>>;
  edizioni: Record<string, { versetti_ricollocati: number; tradizioni: Record<string, number>; non_risolte: string[]; righe_saltate: string[] }>;
}
export const lock = () =>
  (_lock ??= JSON.parse(fs.readFileSync(path.resolve(BUILD, "../sources.lock.json"), "utf-8")));
export const chapter = (osis: string, c: number): Chapter => read<Chapter>(`chapters/${osis}/${c}.json`);

export const bookSlug = (b: Book) => b.osis.toLowerCase();
export const bookBySlug = (slug: string) => books().find((b) => bookSlug(b) === slug)!;

// ---- lessico greco (pipeline: lessico.py)
export interface Reviewed { g: string; rev: string; data: string; nota?: string }
export interface LexShort { id: string; n: number; en?: string[]; strong?: string[]; tr?: string; forma_en?: string; he?: string; it?: Reviewed; es?: Reviewed }
/** [libro OSIS, capitolo proprio, versetto proprio, forma, codice, posizione della parola nel versetto, [cap, versetto] standard se diversi] */
export type Occ = [string, number, string, string, string, number, [number, string]?];
export interface LexEntry extends Omit<LexShort, "id"> { lemma: string; def: [string, string][]; occ: Occ[]; corpus: "grc" | "heb" }

let _lex: Record<string, LexShort> | undefined;
let _lexHe: Record<string, LexShort> | undefined;
let _lemmi: Record<string, LexEntry> | undefined;
/** greco: chiave = lemma MorphGNT */
export const lexicon = () => (_lex ??= read<Record<string, LexShort>>("lessico_grc.json"));
/** ebraico: chiave = numero Strong esteso (H0776, H5921a) */
export const lexiconHe = () => (_lexHe ??= read<Record<string, LexShort>>("lessico_heb.json"));
/** tutte le voci, greche ed ebraiche, per identificativo (G3056, H0776...) */
export const lemmi = () => {
  if (_lemmi) return _lemmi;
  const g = read<Record<string, LexEntry>>("lemmi_grc.json");
  const h = read<Record<string, LexEntry>>("lemmi_heb.json");
  for (const e of Object.values(g)) e.corpus = "grc";
  for (const e of Object.values(h)) e.corpus = "heb";
  return (_lemmi = { ...g, ...h });
};
export const glossReport = () => read<{ morfologia: { versetti_collegati: number; versetti_diversi: string[]; versetti_senza_dati: string[] };
  lessico: { lemmi: number; con_glossa_en: number; con_grafia_diversa: number; senza_glossa_en: string[];
    lingue: Record<Lang, { approvate: number; in_lavorazione: number; problemi: string[] }> };
  ebraico: { lemmi: number; con_glossa_en: number; parole_senza_numero: number; senza_glossa_en: string[];
    lingue: Record<Lang, { approvate: number; in_lavorazione: number; problemi: string[] }> } }>("glosse.json");

// ---- commentari e dizionari storici (pipeline: commenti.py)
/** Capitoli con commenti o rimandi ai dizionari: [osis, capitolo]. */
export const commentChapters = (): [string, number][] => {
  const dir = path.join(BUILD, "commenti");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).flatMap((o) => fs.readdirSync(path.join(dir, o)).map((f) => [o, Number(f.replace(".json", ""))] as [string, number]));
};
export const commentChapter = (osis: string, c: number) => fs.readFileSync(path.join(BUILD, "commenti", osis, `${c}.json`), "utf-8");
const _dicts = new Map<string, Record<string, string>>();
export const dictionary = (id: string): Record<string, string> => {
  if (!_dicts.has(id)) {
    const f = path.join(BUILD, "dizionario", `${id}.json`);
    _dicts.set(id, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : {});
  }
  return _dicts.get(id)!;
};

// ---- dizionari di Strong e rese della KJV (pipeline: strong.py)
/** w parola, x traslitterazione, p pronuncia, o origine, d significato, e nota, k rese KJV secondo Strong;
 *  n/v/r/rn: occorrenze, versetti e rese (frase, volte) nella KJV di eBible. Rimandi nel testo: {H0024}. */
export interface StrongEntry { w?: string; x?: string; p?: string; lang?: string; o?: string; d?: string; e?: string; k?: string; n?: number; v?: number; r?: [string, number][]; rn?: number }
let _strong: Record<string, StrongEntry> | undefined;
export const strongData = () => (_strong ??= fs.existsSync(path.join(BUILD, "strong.json")) ? read<Record<string, StrongEntry>>("strong.json") : {});
/** file di /strong-dati/: lettera + centinaia (H74 = H7400–H7499) */
/** piani di lettura con letture fissate dalla fonte (pipeline: piani.py) */
export const plans = (): Record<string, [string, number, number, number, number][][]> => (fs.existsSync(path.join(BUILD, "piani.json")) ? read("piani.json") : {});
/** luoghi del capitolo (pipeline: geo.py): [nome, tipo, lon, lat, fiducia 0–1000, versetti, slug OpenBible] */
export type GeoPlace = [string, string, number, number, number, number[], string];
let _geo: Record<string, GeoPlace[]> | undefined;
export const geoChapter = (osis: string, c: number): GeoPlace[] => ((_geo ??= fs.existsSync(path.join(BUILD, "geo.json")) ? read("geo.json") : {})[`${osis}.${c}`] ?? []);
export const basemap = () => (fs.existsSync(path.join(BUILD, "mappa.json")) ? fs.readFileSync(path.join(BUILD, "mappa.json"), "utf-8") : "{}");
/** file delle opere di consultazione (pipeline: genbook.py): data/build/opere/<id>/<file>.json */
export const workFiles = (): [string, string][] => {
  const dir = path.join(BUILD, "opere");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).flatMap((id) => fs.readdirSync(path.join(dir, id)).map((f) => [id, f.replace(/\.json$/, "")] as [string, string]));
};
export const workFile = (id: string, f: string) => fs.readFileSync(path.join(BUILD, "opere", id, `${f}.json`), "utf-8");
export const strongShard = (id: string) => id[0] + Math.floor(Number(id.slice(1)) / 100);
/** LSJ di STEPBible per numero Strong greco (pipeline: lsj.py): [greco, glossa, html] */
let _lsj: Record<string, [string, string, string][]> | undefined;
export const lsjData = () => (_lsj ??= fs.existsSync(path.join(BUILD, "lsj.json")) ? read<Record<string, [string, string, string][]>>("lsj.json") : {});
