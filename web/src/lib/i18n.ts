import type { Lang } from "./data";

export const LANGS: Lang[] = ["it", "es"];

export const SLUG = {
  it: { bible: "bibbia", sources: "fonti", method: "metodo", lexicon: "lessico", search: "cerca", manuscripts: "manoscritti", study: "studio", harmony: "armonia", dictionary: "dizionario", canons: "canoni" },
  es: { bible: "biblia", sources: "fuentes", method: "metodo", lexicon: "lexico", search: "buscar", manuscripts: "manuscritos", study: "estudio", harmony: "armonia", dictionary: "diccionario", canons: "canones" },
} as const;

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
  manuscripts: (l: Lang) => `/${l}/${SLUG[l].manuscripts}/`,
  manuscript: (l: Lang, id: string) => `/${l}/${SLUG[l].manuscripts}/${id.toLowerCase()}/`,
  lemma: (l: Lang, id: string) => `/${l}/${SLUG[l].lexicon}/${id}/`,
};

const it = {
  siteName: "Biblo",
  tagline: "Dalla fonte a oggi",
  devBadge: "Versione di sviluppo",
  skip: "Vai al contenuto",
  nav: { home: "Inizio", bible: "Bibbia", search: "Cerca", manuscripts: "Manoscritti", harmony: "Armonia", study: "Il mio studio", lexicon: "Lessico", dictionary: "Dizionario", sources: "Fonti e licenze", method: "Metodo", canons: "I canoni a confronto" },
  otherLang: "Español",
  theme: "Tema: chiaro, seppia, scuro",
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
  nav: { home: "Inicio", bible: "Biblia", search: "Buscar", manuscripts: "Manuscritos", harmony: "Armonía", study: "Mi estudio", lexicon: "Léxico", dictionary: "Diccionario", sources: "Fuentes y licencias", method: "Método", canons: "Los cánones comparados" },
  otherLang: "Italiano",
  theme: "Tema: claro, sepia, oscuro",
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

export const T = { it, es };

// Edizioni citate nell'apparato SBLGNT
export const EDITIONS_GNT: Record<string, Record<Lang, string>> = {
  WH: { it: "Westcott–Hort (1881)", es: "Westcott–Hort (1881)" },
  Treg: { it: "Tregelles (1857–1879)", es: "Tregelles (1857–1879)" },
  NA28: { it: "Nestle–Aland, 28ª ed. (2012)", es: "Nestle–Aland, 28.ª ed. (2012)" },
  RP: { it: "Robinson–Pierpont (2005), testo bizantino", es: "Robinson–Pierpont (2005), texto bizantino" },
  NIV: { it: "Testo greco alla base della NIV (2003)", es: "Texto griego subyacente a la NIV (2003)" },
};
