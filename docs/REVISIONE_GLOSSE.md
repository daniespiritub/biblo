# Revisione delle glosse italiane e spagnole

Le glosse sono la traduzione breve di un lemma (forma di dizionario) ebraico, aramaico o greco. Sul sito compaiono **solo** se una persona competente le ha scritte o approvate. Nessuna glossa viene generata automaticamente.

## File

| File | Cosa contiene | Chi lo modifica |
|---|---|---|
| `data/glosse/greco/it.tsv`, `data/glosse/greco/es.tsv` | un lemma greco per riga (chiave: lemma MorphGNT), ordinati per frequenza | i revisori |
| `data/glosse/ebraico/it.tsv`, `data/glosse/ebraico/es.tsv` | un lemma ebraico/aramaico per riga (chiave: numero Strong esteso OSHB, es. `H0776`, `H5921a`; colonna `forma` per leggibilità) | i revisori |
| `data/glosse/revisori.json` | elenco dei revisori autorizzati | il responsabile del progetto |
| `data/build/glosse_lavoro_<corpus>_<lingua>.tsv` | foglio di lavoro locale con la glossa inglese STEPBible e il numero Strong accanto a ogni lemma | generato dalla pipeline, **non** va nel repository (STEPBible chiede di non ripubblicare copie dei suoi file) |
| `data/build/glosse.json` | rapporto: glosse approvate, in lavorazione, errori | generato dalla pipeline |

## Colonne dei fogli

| Colonna | Regola |
|---|---|
| `lemma` | non modificare: è la chiave che collega la glossa alle parole del testo |
| `forma` | (solo ebraico) forma di dizionario, aggiornata dalla pipeline |
| `occorrenze` | aggiornata dalla pipeline |
| `glossa` | una o poche parole; più significati separati da `;` (es. `parola; discorso; resoconto`) |
| `note` | facoltativa: ambiguità, usi particolari, riferimenti a lessici |
| `revisore` | l'`id` del revisore in `revisori.json` |
| `data` | data dell'approvazione, formato `AAAA-MM-GG` |
| `stato` | `bozza` → `da_rivedere` → `approvata` |

Una glossa viene pubblicata solo se: `stato` è `approvata`, il `revisore` è registrato e la `data` è valida. Altrimenti il sito mostra "glossa non ancora revisionata". Gli errori (revisore sconosciuto, data mancante) sono elencati in `data/build/glosse.json` e stampati dalla pipeline.

## Registrare un revisore

In `data/glosse/revisori.json`:

```json
{ "revisori": [
  { "id": "mrossi", "nome": "Maria Rossi", "competenza": "Dottorato in filologia neotestamentaria, Università di …", "dal": "2027-01-15" }
] }
```

Il nome appare sul sito accanto a ogni glossa approvata. La competenza deve essere verificabile.

## Criteri per scrivere una glossa

1. Glossa di dizionario, non traduzione del versetto: deve valere per il lemma in generale. Le glosse per contesto saranno un passo successivo.
2. Partire dai lessici, non dalla glossa inglese: la glossa STEPBible è un aiuto, non la fonte. Indicare in `note` il lessico consultato quando la scelta non è ovvia.
3. Non scegliere un significato per motivi confessionali. Se un termine è dibattuto, elencare i significati e spiegarlo in `note`.
4. Nomi propri: la forma italiana/spagnola corrente (es. `Giovanni` / `Juan`).

## Ordine di lavoro consigliato

I fogli sono ordinati per frequenza. Per il greco, misurato sulla SBLGNT (137.515 parole collegate): i primi 100 lemmi coprono il 66% delle parole, i primi 300 il 79%, i primi 1.000 il 91%. Conviene procedere in quest'ordine.

## Aggiornare

```bash
python -X utf8 data/pipeline/build.py
```

La pipeline aggiunge ai fogli i lemmi nuovi senza toccare le righe già compilate.
