# Biblo — Dalla fonte a oggi · De la fuente hasta hoy

Piattaforma gratuita per lo studio storico della Bibbia: testi antichi, edizioni critiche e traduzioni a confronto, con fonte e licenza di ogni testo sempre visibili.

> Non chiediamo alle persone di credere a quello che diciamo. Forniamo loro gli strumenti per verificarlo.

## Stato

Pubblicato su https://biblo.pages.dev. Contiene:

| Edizione | Tipo | Licenza | Stato verifica |
|---|---|---|---|
| WLC 4.20 + morfologia OSHB | trascrizione del Codice di Leningrado | PD + CC BY 4.0 | verificata |
| SBLGNT v1.2 + apparato | edizione critica | CC BY 4.0 | verificata |
| Diodati (revisione 1821, eBible) | traduzione IT | pubblico dominio | dichiarata dal distributore |
| Riveduta 1927 | traduzione IT | pubblico dominio | verificata (Luzzi morto nel 1948; testo fornito dalla Società Biblica in Italia) |
| Reina-Valera 1909 | traduzione ES | pubblico dominio | dichiarata dal distributore |
| TVTMS (STEPBible) | dati di versificazione | CC BY 4.0 | verificata (scaricato dalla fonte, non ridistribuito) |
| MorphGNT 6.12 | lemmi e analisi della SBLGNT | CC BY-SA 3.0 | verificata |
| TBESG (STEPBible) | lessico greco: glossa inglese, definizione Abbott-Smith (74 voci Middle Liddell/Perseus, CC BY-SA 4.0) | CC BY 4.0 | verificata (scaricato dalla fonte, non ridistribuito) |
| OpenBible.info | riferimenti incrociati (in gran parte dal Treasury of Scripture Knowledge, PD) con voti | CC BY 4.0 | verificata (SHA-256 registrato) |
| CNTR (A. Bunning) | trascrizioni di 130 manoscritti greci fino al IV secolo circa | CC BY-SA 4.0 | verificata |
| Catalogo INTF (NTVMR) | datazione, collocazione e docID dei manoscritti | non dichiarata | **da verificare** (chiedere all'INTF) |
| TSK (CrossWire) | Treasury of Scripture Knowledge, rimandi per parola chiave, note e sommari | pubblico dominio | verificata |
| BDB (Open Scriptures) | Brown–Driver–Briggs 1906, con stato della trascrizione per voce | CC BY 4.0 (testo PD) | verificata |
| Canoni di Eusebio (hypomnema) | sezioni ammoniane e dieci tavole dei canoni | MIT (sistema antico PD) | fonte secondaria, verificata a campione |
| PDT (Asociación Bíblica Latinoamericana) | solo i titoli di sezione in spagnolo | CC BY 4.0 | verificata |
| TBESH (STEPBible) | lessico ebraico: solo forma, traslitterazione, glossa inglese (le definizioni BDB abbreviate richiedono un permesso di Online Bible e non sono usate) | CC BY 4.0 | verificata (scaricato dalla fonte, non ridistribuito) |

Allineamento della versificazione: le righe del confronto seguono la griglia standard TVTMS; ogni edizione mantiene il proprio numero (evidenziato se diverso). Rapporto in `data/build/versification.json` e nella pagina Metodo; eccezioni motivate in `data/versification_overrides.json`.

Lessico: ogni parola del WLC (lemmi OSHB) e della SBLGNT (lemmi MorphGNT) è collegata a lemma, analisi e numero Strong (scheda nel lettore), con una pagina per lemma (forme, distribuzione, concordanza; per il greco anche la definizione). Le glosse italiane e spagnole si pubblicano solo dopo revisione: vedi `docs/REVISIONE_GLOSSE.md`.

Ricerca (`/it/cerca/`, `/es/buscar/`): nelle traduzioni per parole, frasi, prefissi ed esclusioni; nel WLC e nella SBLGNT anche per lemma, forma e analisi grammaticale, con più condizioni nello stesso versetto. Avviene nel browser sui file `/cerca/<edizione>.json` generati in fase di build; risultati con distribuzione per libro, link condivisibile ed esportazione CSV.

Riferimenti incrociati: 343.628 rimandi sulla griglia standard, ordinati per voti, con anteprima del testo nell'edizione scelta (pannello dal pulsante ↗ di ogni riga).

Manoscritti (`/it/manoscritti/`): per ogni versetto del NT i testimoni greci fino al IV secolo circa con la trascrizione (lettere danneggiate, mancanti, integrate, correzioni dei copisti), datazione e collocazione dal catalogo INTF e collegamento alle immagini nel NTVMR; una scheda per manoscritto con contenuto e versetti assenti. Esclusi per licenza: dati sui rotoli del Mar Morto (ETCBC/Abegg, CC BY-NC 4.0).

Armonia (`/it/armonia/`): i dieci canoni di Eusebio completi, lettura in parallelo di ogni riga; nel lettore dei Vangeli ogni inizio di sezione porta numero e canone, come nei margini dei manoscritti.

Titoli di sezione: italiano dalla Diodati (1.674, con i rimandi ai paralleli), spagnolo da «Palabra de Dios para ti» (2.095); sempre con la fonte, disattivabili, con indice delle sezioni del capitolo. Sono scelte editoriali, non testo.

Non c'è ancora: glosse IT/ES revisionate, manoscritti successivi al IV secolo, testimoni manoscritti e IIIF, dossier curati, deuterocanonici, offline completo. Nessun contenuto è generato automaticamente.

## Struttura

```
data/
  sources.json        registro fonti: tipo, licenza, attribuzione, stato della verifica
  sources.lock.json   commit e SHA-256 di ciò che è stato scaricato
  pipeline/
    books.py          i 66 libri (OSIS, USFM, nomi IT/ES)
    fetch.py          scarica le fonti in data/raw/ (solo libreria standard)
    tvtms.py          lettura dei test TVTMS e mappa numerazione propria -> griglia standard
    lessico.py        lemmi (MorphGNT, OSHB), voci TBESG/TBESH, glosse revisionate, concordanza
    xref.py           riferimenti incrociati OpenBible.info
    testimoni.py      trascrizioni CNTR e metadati INTF dei manoscritti
    build.py          produce data/build/ (un JSON per capitolo standard, tutte le edizioni)
  versification_overrides.json  eccezioni ai test TVTMS, ognuna con motivazione
  glosse/             glosse IT/ES scritte dai revisori (greco/, ebraico/) e revisori.json
docs/REVISIONE_GLOSSE.md  regole e flusso di revisione delle glosse
web/                  sito statico Astro (pagine it/es/en), legge data/build/ in fase di build
  public/i18n/        altre lingue dell'interfaccia: le pagine inglesi si traducono sul dispositivo
  i18n/               catalogo delle frasi da tradurre (catalog.py) e guida per chi traduce (README.md, in inglese)
```

## Comandi

```bash
python data/pipeline/fetch.py        # scarica (o un id: fetch.py sblgnt)
python -X utf8 data/pipeline/build.py
cd web && npm install && npm run dev  # http://localhost:4321
cd web && npm run build               # sito statico in web/dist
```

## Regole

- Nessun testo entra senza una voce in `data/sources.json` e un'attribuzione visibile.
- Ogni edizione mantiene la propria numerazione: nessuna conversione silenziosa.
- Ciò che la fonte marca (parole aggiunte, ketiv/qere, segni dell'apparato) resta visibile.
- Testi e dati con `stato_licenza: da_verificare` non vanno pubblicati in produzione (oggi: metadati del catalogo INTF).
- Font self-hosted con licenza OFL; nessuna risorsa da terze parti caricata automaticamente, nessun tracciamento. I servizi esterni (Google Translate per l'aiuto di traduzione, Wikimedia Commons per le immagini) si usano solo quando l'utente lo chiede, con avviso.
- Le lingue dell'interfaccia oltre a it/es/en traducono solo l'interfaccia (menù, pulsanti, spiegazioni): testi biblici, testi delle fonti, attribuzioni e contenuti dell'utente non si toccano (`web/src/lib/xlang-skip.json`, `translate="no"`). Una traduzione resta segnata come provvisoria finché un madrelingua non l'ha rivista.
- La traduzione automatica è solo un aiuto di lettura, dichiarato come tale: mai per i testi con licenza «senza modifiche», mai salvata né pubblicata come testo biblico.

## Licenze

**Codice** (pipeline in `data/pipeline`, sito in `web/`, script): GNU Affero General Public License v3.0 o successiva
(`AGPL-3.0-or-later`), testo completo in [`LICENSE`](LICENSE). Copyright (C) 2026 gli autori di Storia del testo.

Chi modifica il codice e lo mette a disposizione di altri, anche solo come sito web, deve offrire agli utenti il codice
sorgente modificato con la stessa licenza (sezione 13 dell'AGPL). Il sito mostra il link al sorgente se la variabile
d'ambiente `PUBLIC_SOURCE_URL` è impostata al momento della compilazione.

**Testi e dati**: ogni testo e ogni dataset mantiene la licenza della sua fonte (vedi `data/sources.json`, la pagina
«Fonti e licenze» e `data/biblioteca/inventario.tsv` con le evidenze). La licenza del codice non si applica ai testi.
I file prodotti dalla pipeline contengono materiale di fonti diverse e vanno usati rispettando le loro licenze
(per esempio lemmi e analisi derivati da MorphGNT: CC BY-SA 3.0; trascrizioni del CNTR: CC BY-SA 4.0; alcune edizioni
della biblioteca: solo uso non commerciale).

Font self-hosted con licenza SIL OFL.
