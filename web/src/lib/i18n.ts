import type { Lang } from "./data";

export const LANGS: Lang[] = ["it", "es", "en"];
/** nome di ogni lingua dell'interfaccia, nella lingua stessa */
export const LANG_NAMES: Record<Lang, string> = { it: "Italiano", es: "Español", en: "English" };

export const SLUG = {
  it: { bible: "bibbia", sources: "fonti", method: "metodo", lexicon: "lessico", search: "cerca", manuscripts: "manoscritti", study: "studio", harmony: "armonia", dictionary: "dizionario", canons: "canoni", works: "opere" },
  es: { bible: "biblia", sources: "fuentes", method: "metodo", lexicon: "lexico", search: "buscar", manuscripts: "manuscritos", study: "estudio", harmony: "armonia", dictionary: "diccionario", canons: "canones", works: "obras" },
  en: { bible: "bible", sources: "sources", method: "method", lexicon: "lexicon", search: "search", manuscripts: "manuscripts", study: "study", harmony: "harmony", dictionary: "dictionary", canons: "canons", works: "works" },
} as const;

/** lo stesso indirizzo in un'altra lingua: cambia il prefisso e la parola della sezione; libri, capitoli e codici restano uguali */
export function altPath(pathname: string, to: Lang): string {
  const parts = pathname.split("/");   // ["", lang, sezione, ...]
  const from = parts[1] as Lang;
  if (!(from in SLUG)) return `/${to}/`;
  parts[1] = to;
  const key = (Object.keys(SLUG[from]) as (keyof typeof SLUG.it)[]).find((k) => SLUG[from][k] === parts[2]);
  if (key) parts[2] = SLUG[to][key];
  return parts.join("/");
}

export const url = {
  home: (l: Lang) => `/${l}/`,
  bible: (l: Lang) => `/${l}/${SLUG[l].bible}/`,
  book: (l: Lang, b: string) => `/${l}/${SLUG[l].bible}/${b}/`,
  chapter: (l: Lang, b: string, c: number) => `/${l}/${SLUG[l].bible}/${b}/${c}/`,
  sources: (l: Lang) => `/${l}/${SLUG[l].sources}/`,
  method: (l: Lang) => `/${l}/${SLUG[l].method}/`,
  lexicon: (l: Lang) => `/${l}/${SLUG[l].lexicon}/`,
  search: (l: Lang) => `/${l}/${SLUG[l].search}/`,
  study: (l: Lang) => `/${l}/${SLUG[l].study}/`,
  harmony: (l: Lang) => `/${l}/${SLUG[l].harmony}/`,
  canons: (l: Lang) => `/${l}/${SLUG[l].canons}/`,
  dictionary: (l: Lang) => `/${l}/${SLUG[l].dictionary}/`,
  works: (l: Lang) => `/${l}/${SLUG[l].works}/`,
  manuscripts: (l: Lang) => `/${l}/${SLUG[l].manuscripts}/`,
  manuscript: (l: Lang, id: string) => `/${l}/${SLUG[l].manuscripts}/${id.toLowerCase()}/`,
  lemma: (l: Lang, id: string) => `/${l}/${SLUG[l].lexicon}/${id}/`,
};

const it = {
  siteName: "Biblo",
  tagline: "Dalla fonte a oggi",
  devBadge: "Versione di sviluppo",
  skip: "Vai al contenuto",
  nav: { home: "Inizio", bible: "Bibbia", search: "Cerca", manuscripts: "Manoscritti", harmony: "Armonia", study: "Il mio studio", lexicon: "Lessico", dictionary: "Dizionario", works: "Opere antiche", sources: "Fonti e licenze", method: "Metodo", canons: "I canoni a confronto" },
  otherLang: "Lingua",
  theme: "Tema: chiaro, seppia, scuro",
  ro: { open: "Opzioni di lettura", title: "Opzioni di lettura", wj: "Parole di Gesù in rosso", wjNote: "Solo nelle edizioni che le segnano nella fonte (per esempio la King James e la World English Bible).", he: "Ebraico", grc: "Greco", la: "Latino", font: "Carattere", size: "Dimensione", device: "se installato", system: "carattere del sistema", reset: "Ripristina le impostazioni" },
  textSize: "Dimensione del testo",
  smaller: "Riduci il testo",
  larger: "Ingrandisci il testo",
  testament: { AT: "Antico Testamento / Bibbia ebraica", NT: "Nuovo Testamento", DC: "Libri deuterocanonici e altri libri della Settanta e della Vulgata" },
  chapters: "capitoli",
  chapter: "Capitolo",
  prev: "Capitolo precedente",
  next: "Capitolo successivo",
  editions: "Edizioni da mostrare",
  type: {
    trascrizione_manoscritto: "Trascrizione di un manoscritto",
    edizione_critica: "Edizione critica (ricostruzione accademica)",
    edizione_storica: "Edizione a stampa storica",
    traduzione: "Traduzione",
    dataset: "Dati di supporto",
    commento: "Commentario storico (in inglese)",
    dizionario: "Dizionario biblico storico (in inglese)",
    opera: "Opera di consultazione (in inglese)",
  },
  licenseState: {
    verificata: "Licenza verificata sulla fonte",
    fonte_secondaria: "Licenza dichiarata dal distributore",
    da_verificare: "Licenza da verificare",
  },
  notInEdition: "Questo libro non è contenuto in questa edizione.",
  numberingWarning:
    "In questo capitolo le edizioni non numerano i versetti allo stesso modo. Le righe sono allineate per numero, non per contenuto: righe con lo stesso numero possono contenere testi diversi. L'allineamento per contenuto richiede le tavole di versificazione, non ancora integrate.",
  absentChapter: (eds: string, _c: number) =>
    `${eds}: nessun testo di questa edizione corrisponde a questo capitolo.`,
  alignedNote:
    "Le righe sono allineate per contenuto con le tavole di versificazione TVTMS (STEPBible). Dove un'edizione numera diversamente, il suo numero è evidenziato: passa il cursore o tocca il numero per vedere la corrispondenza.",
  unverifiedNote: (eds: string) =>
    `${eds}: in questo capitolo non è stato possibile verificare automaticamente quale numerazione segue l'edizione. Le righe seguono il numero del versetto e potrebbero non corrispondere nel contenuto.`,
  ownNumber: (own: string, std: string) => `Numerazione di questa edizione: ${own}. Allineato a ${std} della griglia standard.`,
  partial: "Questo versetto corrisponde solo a una parte della riga, oppure la riga comprende più versetti di questa edizione.",
  title: "titolo",
  added: "Parola aggiunta dal traduttore per rendere il senso (in corsivo nell'edizione)",
  ketiv: "Ketiv: forma scritta nel manoscritto",
  qere: "Qere: lettura indicata dai masoreti",
  petuchah: "פ — paragrafo aperto (petuchah) nel manoscritto",
  setumah: "ס — paragrafo chiuso (setumah) nel manoscritto",
  appSummary: (n: number) => `Edizioni a stampa a confronto (${n})`,
  appNote:
    "Differenze tra edizioni critiche a stampa registrate dall'apparato della SBLGNT. Non sono un elenco di manoscritti: mostrano dove gli editori moderni hanno scelto letture diverse.",
  sigla: "Segno che rimanda all'apparato dell'edizione",
  doubleBrackets: "Testo racchiuso tra doppie parentesi quadre ⟦ ⟧ dall'editore della SBLGNT",
  legend: "Legenda",
  attribution: "Attribuzione",
  license: "Licenza",
  source: "Fonte",
};

const es: typeof it = {
  siteName: "Biblo",
  tagline: "De la fuente hasta hoy",
  devBadge: "Versión de desarrollo",
  skip: "Ir al contenido",
  nav: { home: "Inicio", bible: "Biblia", search: "Buscar", manuscripts: "Manuscritos", harmony: "Armonía", study: "Mi estudio", lexicon: "Léxico", dictionary: "Diccionario", works: "Obras antiguas", sources: "Fuentes y licencias", method: "Método", canons: "Los cánones comparados" },
  otherLang: "Idioma",
  theme: "Tema: claro, sepia, oscuro",
  ro: { open: "Opciones de lectura", title: "Opciones de lectura", wj: "Palabras de Jesús en rojo", wjNote: "Solo en las ediciones que las marcan en la fuente (por ejemplo, la King James y la World English Bible).", he: "Hebreo", grc: "Griego", la: "Latín", font: "Letra", size: "Tamaño", device: "si está instalada", system: "letra del sistema", reset: "Restablecer" },
  textSize: "Tamaño del texto",
  smaller: "Reducir el texto",
  larger: "Ampliar el texto",
  testament: { AT: "Antiguo Testamento / Biblia hebrea", NT: "Nuevo Testamento", DC: "Libros deuterocanónicos y otros libros de la Septuaginta y la Vulgata" },
  chapters: "capítulos",
  chapter: "Capítulo",
  prev: "Capítulo anterior",
  next: "Capítulo siguiente",
  editions: "Ediciones visibles",
  type: {
    trascrizione_manoscritto: "Transcripción de un manuscrito",
    edizione_critica: "Edición crítica (reconstrucción académica)",
    edizione_storica: "Edición impresa histórica",
    traduzione: "Traducción",
    dataset: "Datos de apoyo",
    commento: "Comentario histórico (en inglés)",
    dizionario: "Diccionario bíblico histórico (en inglés)",
    opera: "Obra de consulta (en inglés)",
  },
  licenseState: {
    verificata: "Licencia verificada en la fuente",
    fonte_secondaria: "Licencia declarada por el distribuidor",
    da_verificare: "Licencia por verificar",
  },
  notInEdition: "Este libro no está contenido en esta edición.",
  numberingWarning:
    "En este capítulo las ediciones no numeran los versículos de la misma manera. Las filas se alinean por número, no por contenido: filas con el mismo número pueden contener textos distintos. La alineación por contenido requiere las tablas de versificación, todavía no integradas.",
  absentChapter: (eds: string, _c: number) =>
    `${eds}: ningún texto de esta edición corresponde a este capítulo.`,
  alignedNote:
    "Las filas están alineadas por contenido con las tablas de versificación TVTMS (STEPBible). Donde una edición numera de otra manera, su número aparece resaltado: pasa el cursor o toca el número para ver la correspondencia.",
  unverifiedNote: (eds: string) =>
    `${eds}: en este capítulo no fue posible verificar automáticamente qué numeración sigue la edición. Las filas siguen el número del versículo y podrían no corresponder en el contenido.`,
  ownNumber: (own: string, std: string) => `Numeración de esta edición: ${own}. Alineado con ${std} de la cuadrícula estándar.`,
  partial: "Este versículo corresponde solo a una parte de la fila, o la fila incluye varios versículos de esta edición.",
  title: "título",
  added: "Palabra añadida por el traductor para aclarar el sentido (en cursiva en la edición)",
  ketiv: "Ketiv: forma escrita en el manuscrito",
  qere: "Qere: lectura indicada por los masoretas",
  petuchah: "פ — párrafo abierto (petujá) en el manuscrito",
  setumah: "ס — párrafo cerrado (setumá) en el manuscrito",
  appSummary: (n: number) => `Ediciones impresas comparadas (${n})`,
  appNote:
    "Diferencias entre ediciones críticas impresas registradas en el aparato de la SBLGNT. No es una lista de manuscritos: muestra dónde los editores modernos eligieron lecturas distintas.",
  sigla: "Signo que remite al aparato de la edición",
  doubleBrackets: "Texto encerrado entre dobles corchetes ⟦ ⟧ por el editor de la SBLGNT",
  legend: "Leyenda",
  attribution: "Atribución",
  license: "Licencia",
  source: "Fuente",
};

const en: typeof it = {
  siteName: "Biblo",
  tagline: "From the source to today",
  devBadge: "Development version",
  skip: "Skip to content",
  nav: { home: "Home", bible: "Bible", search: "Search", manuscripts: "Manuscripts", harmony: "Harmony", study: "My study", lexicon: "Lexicon", dictionary: "Dictionary", works: "Ancient works", sources: "Sources and licenses", method: "Method", canons: "The canons compared" },
  otherLang: "Language",
  theme: "Theme: light, sepia, dark",
  ro: { open: "Reading options", title: "Reading options", wj: "Words of Jesus in red", wjNote: "Only in the editions that mark them in the source (for example the King James and the World English Bible).", he: "Hebrew", grc: "Greek", la: "Latin", font: "Font", size: "Size", device: "if installed", system: "system font", reset: "Reset" },
  textSize: "Text size",
  smaller: "Make text smaller",
  larger: "Make text larger",
  testament: { AT: "Old Testament / Hebrew Bible", NT: "New Testament", DC: "Deuterocanonical books and other books of the Septuagint and the Vulgate" },
  chapters: "chapters",
  chapter: "Chapter",
  prev: "Previous chapter",
  next: "Next chapter",
  editions: "Editions to show",
  type: {
    trascrizione_manoscritto: "Transcription of a manuscript",
    edizione_critica: "Critical edition (scholarly reconstruction)",
    edizione_storica: "Historical printed edition",
    traduzione: "Translation",
    dataset: "Supporting data",
    commento: "Historical commentary",
    dizionario: "Historical Bible dictionary",
    opera: "Reference work",
  },
  licenseState: {
    verificata: "License verified at the source",
    fonte_secondaria: "License stated by the distributor",
    da_verificare: "License to be verified",
  },
  notInEdition: "This book is not included in this edition.",
  numberingWarning:
    "In this chapter the editions do not number the verses the same way. Rows are aligned by number, not by content: rows with the same number may contain different texts. Aligning by content requires the versification tables, which are not yet integrated.",
  absentChapter: (eds: string, _c: number) =>
    `${eds}: no text in this edition corresponds to this chapter.`,
  alignedNote:
    "Rows are aligned by content using the TVTMS versification tables (STEPBible). Where an edition numbers differently, its number is highlighted: hover over or tap the number to see the correspondence.",
  unverifiedNote: (eds: string) =>
    `${eds}: in this chapter it was not possible to verify automatically which numbering the edition follows. Rows follow the verse number and may not match in content.`,
  ownNumber: (own: string, std: string) => `Numbering in this edition: ${own}. Aligned with ${std} in the standard grid.`,
  partial: "This verse corresponds to only part of the row, or the row includes several verses of this edition.",
  title: "title",
  added: "Word added by the translator to convey the sense (in italics in the edition)",
  ketiv: "Ketiv: the form written in the manuscript",
  qere: "Qere: the reading indicated by the Masoretes",
  petuchah: "פ — open paragraph (petuchah) in the manuscript",
  setumah: "ס — closed paragraph (setumah) in the manuscript",
  appSummary: (n: number) => `Printed editions compared (${n})`,
  appNote:
    "Differences between printed critical editions recorded in the SBLGNT apparatus. This is not a list of manuscripts: it shows where modern editors chose different readings.",
  sigla: "Mark that refers to the edition's apparatus",
  doubleBrackets: "Text enclosed in double square brackets ⟦ ⟧ by the SBLGNT editor",
  legend: "Legend",
  attribution: "Attribution",
  license: "License",
  source: "Source",
};

export const T = { it, es, en };

// Edizioni citate nell'apparato SBLGNT
export const EDITIONS_GNT: Record<string, Record<Lang, string>> = {
  WH: { it: "Westcott–Hort (1881)", es: "Westcott–Hort (1881)", en: "Westcott–Hort (1881)" },
  Treg: { it: "Tregelles (1857–1879)", es: "Tregelles (1857–1879)", en: "Tregelles (1857–1879)" },
  NA28: { it: "Nestle–Aland, 28ª ed. (2012)", es: "Nestle–Aland, 28.ª ed. (2012)", en: "Nestle–Aland, 28th ed. (2012)" },
  RP: { it: "Robinson–Pierpont (2005), testo bizantino", es: "Robinson–Pierpont (2005), texto bizantino", en: "Robinson–Pierpont (2005), Byzantine text" },
  NIV: { it: "Testo greco alla base della NIV (2003)", es: "Texto griego subyacente a la NIV (2003)", en: "Greek text underlying the NIV (2003)" },
};
