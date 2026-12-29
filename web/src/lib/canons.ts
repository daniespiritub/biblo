// Confronto tra i canoni: che cosa dice ciascun documento storico, libro per libro.
// Preparato il 28/12/2026 leggendo i testi integrali alle fonti indicate (tutti di pubblico dominio).
// Ogni casella riporta solo ciò che il documento afferma: dove un libro non è nominato lo si dice, senza dedurre.
// Non ancora rivisto da specialisti.
import type { Lang } from "./data";

type L = Record<Lang, string>;
/** c = elencato · p = compreso come «parte» di un libro, senza nome · r = letto «per esempio di vita», non per la dottrina ·
 *  L = tra i libri di Laodicea richiamati, non elencati nel testo · m = «i Maccabei», senza dire quali · n = non nominato ·
 *  t = Torah (la baraita dà solo l'ordine di Profeti e Scritti) · P1…/K1… = posto nell'ordine dei Profeti/Scritti */
export type Cell = { v: string; note?: L };

export interface CanonDoc {
  id: string;
  name: L;
  tradition: L;
  date: string | L;
  source: { label: string | L; url: string };
  quote: string; // breve citazione dal testo originale (pubblico dominio)
  note: L;
  cells: Record<string, Cell>;
}

/** righe della tabella: libri di Biblo (osis) e alcune righe speciali per le aggiunte */
export const ROWS_DC = ["Tob", "Jdt", "EsthGr", "Wis", "Sir", "Bar", "PrAzar", "Sus", "Bel", "1Macc", "2Macc", "1Esd", "2Esd", "PrMan", "3Macc", "4Macc", "Ps151"];
export const SPECIAL: Record<string, L> = {
  EsthGr: { it: "Aggiunte greche a Ester", es: "Adiciones griegas a Ester", en: "Greek Additions to Esther" },
  PrAzar: { it: "Cantico dei tre giovani (Daniele 3)", es: "Cántico de los tres jóvenes (Daniel 3)", en: "Song of the Three Young Men (Daniel 3)" },
  Sus: { it: "Susanna (Daniele 13)", es: "Susana (Daniel 13)", en: "Susanna (Daniel 13)" },
  Bel: { it: "Bel e il drago (Daniele 14)", es: "Bel y el dragón (Daniel 14)", en: "Bel and the Dragon (Daniel 14)" },
  Ps151: { it: "Salmo 151", es: "Salmo 151", en: "Psalm 151" },
  NT: { it: "Nuovo Testamento (27 libri)", es: "Nuevo Testamento (27 libros)", en: "New Testament (27 books)" },
};

const PROTO = ["Gen", "Exod", "Lev", "Num", "Deut", "Josh", "Judg", "Ruth", "1Sam", "2Sam", "1Kgs", "2Kgs", "1Chr", "2Chr", "Ezra", "Neh", "Esth", "Job", "Ps", "Prov", "Eccl", "Song", "Isa", "Jer", "Lam", "Ezek", "Dan", "Hos", "Joel", "Amos", "Obad", "Jonah", "Mic", "Nah", "Hab", "Zeph", "Hag", "Zech", "Mal"];
const MINOR = ["Hos", "Joel", "Amos", "Obad", "Jonah", "Mic", "Nah", "Hab", "Zeph", "Hag", "Zech", "Mal"];
const fill = (ids: string[], v: string, note?: L) => Object.fromEntries(ids.map((id) => [id, { v, note }]));

const q = (it: string, es: string, en: string): L => ({ it, es, en });

export const DOCS: CanonDoc[] = [
  {
    id: "bb",
    name: q("Talmud babilonese, Bava Batra 14b", "Talmud de Babilonia, Bava Batra 14b", "Babylonian Talmud, Bava Batra 14b"),
    tradition: q("Ebraica", "Judía", "Jewish"),
    date: { it: "baraita (II–III sec.); Talmud redatto c. VI sec.", es: "baraita (siglos II–III); Talmud redactado hacia el siglo VI", en: "baraita (2nd–3rd century); Talmud redacted c. 6th century" },
    source: { label: "he.wikisource.org", url: "https://he.wikisource.org/wiki/%D7%91%D7%91%D7%90_%D7%91%D7%AA%D7%A8%D7%90_%D7%99%D7%93_%D7%91" },
    quote: "סדרן של נביאים יהושע ושופטים, שמואל ומלכים, ירמיה ויחזקאל, ישעיה ושנים עשר",
    note: q("Una baraita sull'ordine dei libri dei Profeti e degli Scritti; la Torah non vi è elencata. Il numero indica il posto nell'ordine (P = Profeti, S = Scritti). La Gemara che segue discute questo ordine.",
            "Una baraita sobre el orden de los libros de los Profetas y de los Escritos; la Torá no aparece en ella. El número indica el lugar en el orden (P = Profetas, E = Escritos). La Guemará que sigue discute este orden.", "A baraita on the order of the books of the Prophets and the Writings; the Torah is not listed in it. The number shows the place in the order (P = Prophets, W = Writings). The Gemara that follows discusses this order."),
    cells: {
      ...fill(["Gen", "Exod", "Lev", "Num", "Deut"], "t"),
      Josh: { v: "P1" }, Judg: { v: "P2" }, "1Sam": { v: "P3" }, "2Sam": { v: "P3" }, "1Kgs": { v: "P4" }, "2Kgs": { v: "P4" },
      Jer: { v: "P5" }, Ezek: { v: "P6" }, Isa: { v: "P7" }, ...fill(MINOR, "P8", q("«I Dodici», un solo libro", "«Los Doce», un solo libro", "“The Twelve,” a single book")),
      Ruth: { v: "K1" }, Ps: { v: "K2" }, Job: { v: "K3" }, Prov: { v: "K4" }, Eccl: { v: "K5" }, Song: { v: "K6" }, Lam: { v: "K7" },
      Dan: { v: "K8" }, Esth: { v: "K9" }, Ezra: { v: "K10" }, Neh: { v: "n", note: q("la baraita nomina solo «Esdra»", "la baraita nombra solo «Esdras»", "the baraita names only “Ezra”") },
      "1Chr": { v: "K11" }, "2Chr": { v: "K11" },
    },
  },
  {
    id: "trento",
    name: q("Concilio di Trento, sessione IV", "Concilio de Trento, sesión IV", "Council of Trent, Session IV"),
    tradition: q("Cattolica", "Católica", "Catholic"),
    date: { it: "8 aprile 1546", es: "8 de abril de 1546", en: "8 April 1546" },
    source: { label: { it: "la.wikisource.org (ed. Padova 1738)", es: "la.wikisource.org (ed. Padua 1738)", en: "la.wikisource.org (Padua ed., 1738)" }, url: "https://la.wikisource.org/wiki/Concilium_Tridentinum" },
    quote: "Sacrorum vero librorum indicem huic decreto adscribendum censuit … Sunt vero infrascripti.",
    note: q("Decreto sulle Scritture canoniche. Il decreto riceve i libri «interi, con tutte le loro parti, come si leggono nella Chiesa cattolica e si trovano nell'antica edizione latina Vulgata».",
            "Decreto sobre las Escrituras canónicas. El decreto recibe los libros «enteros, con todas sus partes, como se leen en la Iglesia católica y están en la antigua edición latina Vulgata».", "Decree on the canonical Scriptures. The decree receives the books “entire, with all their parts, as they are read in the Catholic Church and are found in the old Latin Vulgate edition.”"),
    cells: {
      ...fill(PROTO, "c"),
      "1Sam": { v: "c", note: q("«quatuor Regum»", "«quatuor Regum»", "“quatuor Regum”") }, "2Sam": { v: "c", note: q("«quatuor Regum»", "«quatuor Regum»", "“quatuor Regum”") },
      "1Chr": { v: "c", note: q("«duo Paralipomenon»", "«duo Paralipomenon»", "“duo Paralipomenon”") }, "2Chr": { v: "c", note: q("«duo Paralipomenon»", "«duo Paralipomenon»", "“duo Paralipomenon”") },
      Neh: { v: "c", note: q("«Esdrae … secundus qui dicitur Nehemias»", "«Esdrae … secundus qui dicitur Nehemias»", "“Esdrae … secundus qui dicitur Nehemias”") },
      Ps: { v: "c", note: q("«centum quinquaginta psalmorum»", "«centum quinquaginta psalmorum»", "“centum quinquaginta psalmorum”") },
      Lam: { v: "n", note: q("non nominate a parte (il decreto dice «Ieremias cum Baruch»)", "no se nombran aparte (el decreto dice «Ieremias cum Baruch»)", "not named separately (the decree says “Ieremias cum Baruch”)") },
      ...fill(["Tob", "Jdt", "Wis", "Sir", "1Macc", "2Macc"], "c"),
      Bar: { v: "c", note: q("«Ieremias cum Baruch»", "«Ieremias cum Baruch»", "“Ieremias cum Baruch”") },
      ...fill(["EsthGr", "PrAzar", "Sus", "Bel"], "p", q("non nominato: «cum omnibus suis partibus … in veteri vulgata latina editione»", "no se nombra: «cum omnibus suis partibus … in veteri vulgata latina editione»", "not named: “cum omnibus suis partibus … in veteri vulgata latina editione”")),
      ...fill(["1Esd", "2Esd", "PrMan", "3Macc", "4Macc"], "n"),
      Ps151: { v: "n", note: q("il decreto conta 150 salmi", "el decreto cuenta 150 salmos", "the decree counts 150 psalms") },
      NT: { v: "c", note: q("27 libri; la lettera agli Ebrei tra le 14 di Paolo", "27 libros; la carta a los Hebreos entre las 14 de Pablo", "27 books; the Letter to the Hebrews among the 14 letters of Paul") },
    },
  },
  {
    id: "art6",
    name: q("Trentanove articoli, articolo VI", "Treinta y nueve artículos, artículo VI", "Thirty-Nine Articles, Article VI"),
    tradition: q("Anglicana", "Anglicana", "Anglican"),
    date: "1571",
    source: { label: "en.wikisource.org (Book of Common Prayer, 1863)", url: "https://en.wikisource.org/wiki/Book_of_Common_Prayer_(1863)/Articles_of_Religion" },
    quote: "And the other Books (as Hierome saith) the Church doth read for example of life and instruction of manners; but yet doth it not apply them to establish any doctrine",
    note: q("Due elenchi: i libri canonici e gli «altri libri» che la Chiesa legge per l'esempio di vita, ma non usa per stabilire la dottrina. Del Nuovo Testamento: «tutti i libri, come sono comunemente ricevuti».",
            "Dos listas: los libros canónicos y los «otros libros» que la Iglesia lee como ejemplo de vida, pero no usa para establecer doctrina. Del Nuevo Testamento: «todos los libros, como se reciben comúnmente».", "Two lists: the canonical books and the “other Books” that the Church reads for example of life but does not apply to establish any doctrine. For the New Testament: “All the Books … as they are commonly received.”"),
    cells: {
      ...fill(PROTO, "c"),
      Ezra: { v: "c", note: q("«The First Book of Esdras»", "«The First Book of Esdras»", "“The First Book of Esdras”") }, Neh: { v: "c", note: q("«The Second Book of Esdras»", "«The Second Book of Esdras»", "“The Second Book of Esdras”") },
      ...fill(["Isa", "Jer", "Ezek", "Dan"], "c", q("«Four Prophets the greater»", "«Four Prophets the greater»", "“Four Prophets the greater”")),
      Lam: { v: "n", note: q("non nominate (l'articolo dice «Four Prophets the greater»)", "no se nombran (el artículo dice «Four Prophets the greater»)", "not named (the article says “Four Prophets the greater”)") },
      ...fill(MINOR, "c", q("«Twelve Prophets the less»", "«Twelve Prophets the less»", "“Twelve Prophets the less”")),
      "1Esd": { v: "r", note: q("«The Third Book of Esdras»", "«The Third Book of Esdras»", "“The Third Book of Esdras”") },
      "2Esd": { v: "r", note: q("«The Fourth Book of Esdras»", "«The Fourth Book of Esdras»", "“The Fourth Book of Esdras”") },
      ...fill(["Tob", "Jdt", "Wis", "Sir", "PrMan", "1Macc", "2Macc", "Sus", "Bel"], "r"),
      EsthGr: { v: "r", note: q("«The rest of the Book of Esther»", "«The rest of the Book of Esther»", "“The rest of the Book of Esther”") },
      Bar: { v: "r", note: q("«Baruch the Prophet»", "«Baruch the Prophet»", "“Baruch the Prophet”") },
      PrAzar: { v: "r", note: q("«The Song of the Three Children»", "«The Song of the Three Children»", "“The Song of the Three Children”") },
      ...fill(["3Macc", "4Macc", "Ps151"], "n"),
      NT: { v: "c", note: q("«as they are commonly received»", "«as they are commonly received»", "“as they are commonly received”") },
    },
  },
  {
    id: "westminster",
    name: q("Confessione di fede di Westminster, cap. I", "Confesión de fe de Westminster, cap. I", "Westminster Confession of Faith, ch. I"),
    tradition: q("Riformata (presbiteriana)", "Reformada (presbiteriana)", "Reformed (Presbyterian)"),
    date: "1646",
    source: { label: { it: "en.wikisource.org (ed. Carruthers del manoscritto del 1646)", es: "en.wikisource.org (ed. Carruthers del manuscrito de 1646)", en: "en.wikisource.org (Carruthers ed. of the 1646 manuscript)" }, url: "https://en.wikisource.org/wiki/The_Confession_of_Faith_of_the_Assembly_of_Divines_at_Westminster" },
    quote: "The books commonly called Apocrypha, not being of divine inspiration, are no part of the canon of the Scripture",
    note: q("Il paragrafo II elenca 39 libri dell'Antico e 27 del Nuovo Testamento come «tutti i libri» della Scrittura; il paragrafo III esclude «i libri comunemente chiamati Apocrifi», senza nominarli.",
            "El párrafo II enumera 39 libros del Antiguo y 27 del Nuevo Testamento como «todos los libros» de la Escritura; el párrafo III excluye «los libros comúnmente llamados Apócrifos», sin nombrarlos.", "Paragraph II lists 39 books of the Old Testament and 27 of the New as “all the Books” of Scripture; paragraph III excludes “the books commonly called Apocrypha,” without naming them."),
    cells: { ...fill(PROTO, "c"), ...fill(ROWS_DC, "n"), NT: { v: "c" } },
  },
  {
    id: "gerusalemme",
    name: q("Sinodo di Gerusalemme (Confessione di Dositeo), domanda III", "Sínodo de Jerusalén (Confesión de Dositeo), pregunta III", "Synod of Jerusalem (Confession of Dositheus), Question III"),
    tradition: q("Ortodossa", "Ortodoxa", "Orthodox"),
    date: "1672",
    source: { label: { it: "trad. J. N. W. B. Robertson, 1899, p. 155 (archive.org)", es: "trad. J. N. W. B. Robertson, 1899, p. 155 (archive.org)", en: "tr. J. N. W. B. Robertson, 1899, p. 155 (archive.org)" }, url: "https://archive.org/details/actsanddecreess00lucagoog" },
    quote: "'The Wisdom of Solomon,' 'Judith,' 'Tobit,' 'The History of the Dragon,' 'The History of Susanna,' 'The Maccabees,' and 'The Wisdom of Sirach.'",
    note: q("Il Sinodo chiama Scrittura i libri raccolti dal Sinodo di Laodicea (che il testo non elenca uno per uno) e vi aggiunge sette titoli, contro la Confessione di Cirillo Lukaris che li chiamava apocrifi.",
            "El Sínodo llama Escritura a los libros reunidos por el Sínodo de Laodicea (que el texto no enumera uno por uno) y añade siete títulos, contra la Confesión de Cirilo Lucaris que los llamaba apócrifos.", "The Synod calls Scripture the books gathered by the Synod of Laodicea (which the text does not list one by one) and adds seven titles to them, against the Confession of Cyril Lucaris, which called them apocryphal."),
    cells: {
      ...fill(PROTO, "L"),
      ...fill(["Wis", "Jdt", "Tob", "Bel", "Sus", "Sir"], "c"),
      Bel: { v: "c", note: q("«The History of the Dragon»", "«The History of the Dragon»", "“The History of the Dragon”") },
      ...fill(["1Macc", "2Macc", "3Macc", "4Macc"], "m"),
      ...fill(["Bar", "EsthGr", "PrAzar", "1Esd", "2Esd", "PrMan", "Ps151"], "n"),
      NT: { v: "c", note: q("Vangeli, Atti, lettere di Paolo e cattoliche, Apocalisse", "Evangelios, Hechos, cartas de Pablo y católicas, Apocalipsis", "Gospels, Acts, the letters of Paul and the Catholic Epistles, Revelation") },
    },
  },
];

/** etichette degli stati */
export const STATES: Record<string, L> = {
  c: q("elencato", "enumerado", "listed"),
  p: q("compreso come «parte» di un libro, senza nome", "incluido como «parte» de un libro, sin nombre", "included as a “part” of a book, without a name"),
  r: q("letto «per esempio di vita», non per la dottrina", "leído «como ejemplo de vida», no para la doctrina", "read “for example of life,” not for doctrine"),
  L: q("tra i libri di Laodicea richiamati, non elencati nel testo", "entre los libros de Laodicea mencionados, no enumerados en el texto", "among the books of Laodicea referred to, not listed in the text"),
  m: q("«i Maccabei», senza dire quali", "«los Macabeos», sin decir cuáles", "“the Maccabees,” without saying which"),
  n: q("non nominato", "no se nombra", "not named"),
  t: q("Torah: fuori dall'elenco della baraita", "Torá: fuera de la lista de la baraita", "Torah: outside the baraita's list"),
};

/** ordine della baraita (Bava Batra 14b): Profeti e Scritti */
export const BB_ORDER = {
  prophets: [["Josh"], ["Judg"], ["1Sam", "2Sam"], ["1Kgs", "2Kgs"], ["Jer"], ["Ezek"], ["Isa"], MINOR],
  writings: [["Ruth"], ["Ps"], ["Job"], ["Prov"], ["Eccl"], ["Song"], ["Lam"], ["Dan"], ["Esth"], ["Ezra"], ["1Chr", "2Chr"]],
  quoteWritings: "סידרן של כתובים: רות וספר תהלים, ואיוב ומשלי, קהלת, שיר השירים וקינות, דניאל ומגילת אסתר, עזרא ודברי הימים",
};

/** edizioni di Biblo messe a confronto nella seconda tabella */
export const EDITION_COLS = ["wlc", "lxxbrenton", "grclxx", "vulgclem", "russynodal", "eng-kjv", "diodati", "riveduta", "rv1909"];
