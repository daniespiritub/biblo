# Translating the Biblo interface

Biblo has full pages in Italian, Spanish and English. Every other language uses the English pages, which the browser translates on the device with a translation file: `web/public/i18n/<code>.json`.

Only the **interface** is translated: menus, buttons, labels, help texts and the descriptions written for Biblo. These are never translated:

- Bible texts;
- texts quoted from sources (commentaries, dictionaries, lexicons, manuscripts);
- the reader's own notes and clippings.

The containers that hold them are listed in `web/src/lib/xlang-skip.json`. Elements marked `translate="no"` are skipped as well.

## Adding or improving a language

1. Build the site (`npm run build` in `web/`), then run `python i18n/catalog.py`. This writes `i18n/catalog.json`, every English phrase of the interface. `where` shows where each phrase appears.
2. Copy an existing file in `public/i18n/`, or create `public/i18n/<code>.json`:

   ```json
   {
     "lang": "pt",
     "name": "Português",
     "dir": "ltr",
     "status": "provisional",
     "note": "Interface translation not yet reviewed: corrections are welcome.",
     "guide": "https://github.com/daniespiritub/biblo/blob/main/web/i18n/README.md",
     "t": { "Search": "Pesquisar", "John {n}": "João {n}" }
   }
   ```

   - `lang`: the BCP 47 code (`pt`, `fr`, `zh`, …). Browsers whose language starts with it (`pt-BR`) use it.
   - `name`: the language's name in that language. It appears in the language menu.
   - `note`: written in the language itself. While `status` is `provisional`, it shows at the top of every page.
   - `status`: set it to `reviewed` once a fluent speaker has checked the whole file.
3. Translate the values of `t` and leave the keys exactly as they are in the catalogue.
   - Keep the placeholders: `{n}` stands for a number, and `{0}`, `{1}` for other variable parts. They may change position (`"{0} of {1}"` → `"{1} 中的 {0}"`). `{n}` takes the numbers in the English order; when your language needs a different order, use `{n1}`, `{n2}`… (`"{n} April {n}"` → `"{n2}年4月{n1}日"`).
   - Book names, edition names and manuscript names may be adapted to the usual form in the language (João, Jean, Johannes).
   - A phrase missing from the file is shown in English, so a partial file still works.
4. Run `python i18n/catalog.py --check`. It reports missing phrases, phrases no longer used, and placeholders that do not match.

The language menu and the automatic choice of language pick up a new file at the next build.

## Fine-tuning

- **Exact forms win.** A key without placeholders takes precedence over the general one. For example `"1 John": "约翰一书"` is used instead of `"{n} John": "约翰{n}书"`.
- **Corrections after numbers are filled in.** `"post"` lists replacements applied to the final text, for example `"post": { "约翰1书": "约翰一书" }`.
