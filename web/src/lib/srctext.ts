// Licenza e attribuzione delle fonti sono registrate in italiano (data/sources.json). Qui le formule ricorrenti
// si rendono in spagnolo e in inglese per l'interfaccia; nomi, sigle, indirizzi e licenze (CC BY 4.0…) restano uguali.
import type { Lang } from "./data";

// dalle più lunghe alle più corte, perché una formula non ne spezzi un'altra
const PHRASES: [string, string, string][] = [
  // licenze lunghe, una per fonte
  ["Pubblico dominio: Giovanni Luzzi, che diresse la revisione, morì nel 1948 (diritti scaduti in Italia il 1° gennaio 2019); come opera collettiva i diritti duravano 70 anni dalla prima pubblicazione (1924). Testo digitale fornito a eBible.org dalla Società Biblica in Italia come pubblico dominio.",
   "Dominio público: Giovanni Luzzi, que dirigió la revisión, murió en 1948 (derechos vencidos en Italia el 1 de enero de 2019); como obra colectiva los derechos duraban 70 años desde la primera publicación (1924). Texto digital proporcionado a eBible.org por la Sociedad Bíblica en Italia como dominio público.",
   "Public domain: Giovanni Luzzi, who directed the revision, died in 1948 (rights expired in Italy on 1 January 2019); as a collective work the rights lasted 70 years from first publication (1924). Digital text supplied to eBible.org by the Bible Society in Italy as public domain."],
  ["Diritti patrimoniali estinti il 31/12/2011 (dichiarazione della Società Biblica Coreana)", "Derechos patrimoniales extinguidos el 31/12/2011 (declaración de la Sociedad Bíblica de Corea)", "Economic rights expired on 31/12/2011 (statement of the Korean Bible Society)"],
  ["trascrizione CC0", "transcripción CC0", "transcription CC0"],
  ["Distribuzione gratuita non commerciale (condizioni del titolare, riportate da ", "Distribución gratuita no comercial (condiciones del titular, recogidas por ", "Free non-commercial distribution (rights holder's conditions, as reported by "],
  ["uso non commerciale, testo senza modifiche", "uso no comercial, texto sin cambios", "non-commercial use, text unchanged"],
  ["dichiarazione degli editori, riportata da ", "declaración de los editores, recogida por ", "publishers' statement, as reported by "],
  ["dichiarato dall'autore della trascrizione", "declarado por el autor de la transcripción", "declared by the author of the transcription"],
  ["in gran parte dal Treasury of Scripture Knowledge", "en gran parte del Treasury of Scripture Knowledge", "largely from the Treasury of Scripture Knowledge"],
  ["Riferimenti incrociati: ", "Referencias cruzadas: ", "Cross-references: "],
  ["Metadati dei manoscritti: ", "Metadatos de los manuscritos: ", "Manuscript metadata: "],
  ["Sezioni e canoni di Eusebio, tabella digitale del progetto", "Secciones y cánones de Eusebio, tabla digital del proyecto", "Eusebian sections and canons, digital table of the project"],
  ["trascrizione e indice: ", "transcripción e índice: ", "transcription and index: "],
  ["Audio: volontari di LibriVox", "Audio: voluntarios de LibriVox", "Audio: LibriVox volunteers"],
  ["file su Internet Archive", "archivos en Internet Archive", "files on Internet Archive"],
  ["registrazioni LibriVox", "grabaciones de LibriVox", "LibriVox recordings"],
  ["tabella digitale", "tabla digital", "digital table"],
  ["sistema antico di pubblico dominio", "sistema antiguo de dominio público", "ancient system in the public domain"],
  ["Testo digitale: ", "Texto digital: ", "Digital text: "],
  ["Testo WLC: ", "Texto WLC: ", "WLC text: "],
  ["Morfologia OSHB: ", "Morfología OSHB: ", "OSHB morphology: "],
  ["testo Westminster Leningrad Codex", "texto Westminster Leningrad Codex", "Westminster Leningrad Codex text"],
  ["testo BDB: ", "texto BDB: ", "BDB text: "],
  ["testo di Strong: ", "texto de Strong: ", "Strong's text: "],
  ["calendario del ", "calendario de ", "calendar of "],
  ["Ordine di George Townsend", "Orden de George Townsend", "Order of George Townsend"],
  ["LSJ formattato da ", "LSJ formateado por ", "LSJ formatted by "],
  ["scansioni di archive.org", "escaneos de archive.org", "archive.org scans"],
  ["dati edginet.org", "datos de edginet.org", "edginet.org data"],
  ["edizione digitale: ", "edición digital: ", "digital edition: "],
  ["testo elettronico: ", "texto electrónico: ", "electronic text: "],
  ["Testo BFBS 1905", "Texto BFBS 1905", "BFBS 1905 text"],
  ["testo senza modifiche", "texto sin cambios", "text unchanged"],
  ["modulo SWORD della CrossWire Bible Society", "módulo SWORD de la CrossWire Bible Society", "SWORD module of the CrossWire Bible Society"],
  ["modulo SWORD", "módulo SWORD", "SWORD module"],
  ["Modulo CrossWire", "Módulo CrossWire", "CrossWire module"],
  ["modulo CrossWire", "módulo CrossWire", "CrossWire module"],
  ["vedi licenza dell'autore", "véase la licencia del autor", "see the author's license"],
  ["per cortesia di", "por cortesía de", "courtesy of"],
  ["trascrizione di", "transcripción de", "transcription by"],
  ["Trascrizione", "Transcripción", "Transcription"],
  ["edizione ridotta", "edición abreviada", "abridged edition"],
  ["significato dei nomi", "significado de los nombres", "meaning of names"],
  ["(temi)", "(temas)", "(topics)"],
  ["(Salmi)", "(Salmos)", "(Psalms)"],
  ["(trad. inglese)", "(trad. inglesa)", "(English trans.)"],
  ["Catena aurea di Tommaso d'Aquino", "Catena aurea de Tomás de Aquino", "Catena aurea of Thomas Aquinas"],
  ["Commentari di Giovanni Calvino", "Comentarios de Juan Calvino", "Commentaries of John Calvin"],
  ["Commentario all'Antico Testamento", "Comentario al Antiguo Testamento", "Commentary on the Old Testament"],
  ["e commento agli Atti", "y comentario a los Hechos", "and commentary on Acts"],
  ["Università di Anversa", "Universidad de Amberes", "University of Antwerp"],
  ["Società Biblica in Italia", "Sociedad Bíblica en Italia", "Bible Society in Italy"],
  ["licenza MIT", "licencia MIT", "MIT license"],
  ["dichiarato da ", "declarado por ", "declared by "],
  ["riportate da ", "recogidas por ", "as reported by "],
  ["pubblico dominio", "dominio público", "public domain"],
  ["Pubblico dominio", "Dominio público", "Public domain"],
  ["tramite ", "a través de ", "via "],
  [" e ", " y ", " and "],
];

/** Testo di licenza o attribuzione nella lingua dell'interfaccia (formule note; il resto resta com'è). */
export function srcText(s: string | undefined, lang: Lang): string {
  if (!s || lang === "it") return s ?? "";
  const k = lang === "es" ? 1 : 2;
  let out = s;
  for (const p of PHRASES) out = out.split(p[0]).join(p[k]);
  return out;
}
