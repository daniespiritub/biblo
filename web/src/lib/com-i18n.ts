// Testi dei pannelli «Commenti storici» e «Dizionario» e della pagina del dizionario.
export const CT = {
  it: {
    coms: "Commenti storici", dict: "Dizionario", menuComs: "Commenti storici", menuDict: "Dizionario",
    notice: "Testi storici in inglese, come li hanno scritti i loro autori: nessuna traduzione, nessun riassunto. Riflettono le idee dell'autore e della sua epoca; Biblo non li approva né li corregge.",
    filter: "Commentari", noneVerse: "Nessun commento a questo versetto nei commentari scelti.", noneChapter: "Nessun commento per questo capitolo.",
    introChapter: "Introduzione al capitolo", introBook: "Introduzione al libro", range: (a: number, z: number) => `vv. ${a}–${z}`,
    more: "Leggi tutto", less: "Riduci", loading: "Carico…", error: "Non è stato possibile caricare i dati.",
    terms: "Nomi e termini del versetto", termsHint: "Parole del versetto (nel testo inglese KJV) che hanno una voce nei dizionari.",
    citing: "Voci che citano questo versetto", openDict: "Apri nel dizionario", noneDict: "Nessuna voce collegata a questo versetto.",
    // pagina
    title: "Dizionario biblico storico", lede: "Voci di sei dizionari e repertori biblici dell'Ottocento, in pubblico dominio, nella lingua originale (inglese). Le voci sono per nome inglese: Moses, Bethlehem, Covenant…",
    search: "Cerca una voce (in inglese)", results: (n: number) => (n === 1 ? "1 voce" : `${n} voci`), letters: "Sfoglia per lettera",
    empty: "Nessuna voce trovata. Prova con il nome inglese (Jerusalem, non Gerusalemme).", back: "Tutte le voci", sourcesLink: "Fonti e licenze",
  },
  es: {
    coms: "Comentarios históricos", dict: "Diccionario", menuComs: "Comentarios históricos", menuDict: "Diccionario",
    notice: "Textos históricos en inglés, tal como los escribieron sus autores: sin traducción ni resumen. Reflejan las ideas del autor y de su época; Biblo no los respalda ni los corrige.",
    filter: "Comentarios", noneVerse: "Ningún comentario a este versículo en los comentarios elegidos.", noneChapter: "Ningún comentario para este capítulo.",
    introChapter: "Introducción al capítulo", introBook: "Introducción al libro", range: (a: number, z: number) => `vv. ${a}–${z}`,
    more: "Leer todo", less: "Reducir", loading: "Cargando…", error: "No se pudieron cargar los datos.",
    terms: "Nombres y términos del versículo", termsHint: "Palabras del versículo (en el texto inglés KJV) que tienen un artículo en los diccionarios.",
    citing: "Artículos que citan este versículo", openDict: "Abrir en el diccionario", noneDict: "Ningún artículo enlazado a este versículo.",
    title: "Diccionario bíblico histórico", lede: "Artículos de seis diccionarios y repertorios bíblicos del siglo XIX, de dominio público, en su idioma original (inglés). Las entradas están por su nombre en inglés: Moses, Bethlehem, Covenant…",
    search: "Buscar una entrada (en inglés)", results: (n: number) => (n === 1 ? "1 entrada" : `${n} entradas`), letters: "Ver por letra",
    empty: "No se encontró ninguna entrada. Prueba con el nombre en inglés (Jerusalem, no Jerusalén).", back: "Todas las entradas", sourcesLink: "Fuentes y licencias",
  },  en: {
    coms: "Historical commentaries", dict: "Dictionary", menuComs: "Historical commentaries", menuDict: "Dictionary",
    notice: "Historical texts as their authors wrote them, without summaries. They reflect the ideas of the author and of their time; Biblo neither endorses nor corrects them.",
    filter: "Commentaries", noneVerse: "No comments on this verse in the selected commentaries.", noneChapter: "No comments for this chapter.",
    introChapter: "Introduction to the chapter", introBook: "Introduction to the book", range: (a: number, z: number) => `vv. ${a}–${z}`,
    more: "Read more", less: "Show less", loading: "Loading…", error: "The data could not be loaded.",
    terms: "Names and terms in the verse", termsHint: "Words in the verse (in the English KJV text) that have an entry in the dictionaries.",
    citing: "Entries that cite this verse", openDict: "Open in the dictionary", noneDict: "No entries linked to this verse.",
    title: "Historical Bible dictionary", lede: "Entries from six nineteenth-century Bible dictionaries and reference works, in the public domain, in their original English. Entries are listed by their English name: Moses, Bethlehem, Covenant…",
    search: "Search for an entry", results: (n: number) => (n === 1 ? "1 entry" : `${n} entries`), letters: "Browse by letter",
    empty: "No entries found. Try a different spelling or a related name.", back: "All entries", sourcesLink: "Sources and licenses",
  },
};
