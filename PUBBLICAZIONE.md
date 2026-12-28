# Pubblicazione di Biblo (Cloudflare Pages, piano gratuito)

## Perché Cloudflare Pages

- Traffico illimitato e gratuito; indirizzo `biblo.pages.dev` senza dominio proprio.
- Limiti del piano gratuito (verificati il 28/12/2026): **20.000 file** per sito, **25 MiB** per file.
- Il sito compilato ha circa **10.750 file e 2,0 GB**; il file più grande è di 12,5 MB.

Per stare sotto i 20.000 file, le schede del lessico (prima ~29.400 pagine statiche) sono **una sola pagina per lingua**
(`/<lingua>/scheda-lessico/`) che legge l'id dall'indirizzo e i dati da `/lessico-dati/<n>.json` (256 file).
Le regole in `web/public/_redirects` servono quella pagina per ogni `/it/lessico/<id>/` e `/es/lexico/<id>/`,
senza toccare gli indici del lessico. Verificato con l'emulatore ufficiale (`npm run pages:dev`).

## Prima pubblicazione

1. Crea un account gratuito su https://dash.cloudflare.com/sign-up (lo fai tu: dati e password sono tuoi).
2. Nella cartella `web/`:

   ```
   npm run build
   npx -y wrangler@4 login
   npm run pages:deploy
   ```

   `wrangler login` apre il browser per autorizzare il tuo account. Alla prima pubblicazione Wrangler chiede di creare
   il progetto `biblo`: rispondi sì e scegli `main` come ramo di produzione.
3. Il sito sarà su `https://biblo.pages.dev`.

La compilazione si fa sul tuo computer (la pipeline dei dati scarica e prepara qualche GB di fonti): a Cloudflare si carica
solo la cartella `web/dist` già pronta. La prima volta il caricamento è lungo (2 GB); le volte successive Wrangler
carica solo i file cambiati.

## Aggiornamenti

```
python -X utf8 data/pipeline/build.py     # se sono cambiati i dati
cd web && npm run build && npm run pages:deploy
```

## Stato (28/12/2026)

- Il sito è pubblicato su https://biblo.pages.dev (etichetta «versione di sviluppo» tolta il 28/12/2026).
- Codice sorgente pubblico: https://github.com/daniespiritub/biblo (istantanea senza le pagine web di terzi salvate come prova e
  senza i cataloghi di lavoro interni). Compilare con `PUBLIC_SOURCE_URL=https://github.com/daniespiritub/biblo` perché il piè di pagina
  mostri il link al codice sorgente.
- Metadati del catalogo INTF (datazione e collocazione dei manoscritti): licenza da verificare, lettera inviata all'INTF.
  Finché `ntvmr` ha `stato_licenza: da_verificare`, il sito non li mostra (`intfMetaOk()` in `web/src/lib/data.ts`).
- Traduzioni con diritti: lettere di permesso inviate il 28/12/2026; nessun testo entra senza permesso scritto.
  Per i testi concessi senza copia sul dispositivo si usa `nessuna_copia: true` in `data/sources.json`.

## Dominio proprio (facoltativo)

Si può collegare in seguito dal pannello di Cloudflare Pages (Custom domains). Costa solo la registrazione del dominio.
