"""Aggiunge a sources.json le Bibbie libere dell'inventario non ancora integrate (esito A o B).

Ogni voce si costruisce dai dati della fonte: catalogo eBible (translations.csv: lingua, direzione,
titolo, copyright, licenza) o file .conf di CrossWire (Lang, Direction, Description, DistributionLicense).
Esclusi i duplicati (stesso testo già presente) e i testi scartati dopo la verifica (vedi ESCLUSI).
Uso: python -X utf8 data/biblioteca/aggiungi.py   (poi fetch.py per i nuovi id)
"""
import csv, json, os, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CW = Path(os.environ.get("TEMP", "/tmp")) / "cw" / "mods.d"

ESCLUSI = {
    "E:eng-kjv2006": "duplicato: la KJV è inclusa nella KJV con apocrifi (eng-kjv)",
    "C:kjv": "duplicato della KJV (con numeri Strong GPL di CrossWire)",
    "C:tisch": "duplicato: Tischendorf già presente da eBible (con lemmi)",
    "C:vulgclementine": "duplicato: Vulgata Clementina già presente da eBible",
    "C:vulghetzenauer": "altra edizione della Clementina (1914), quasi identica a quella presente",
    "E:grctcgnt": "stesso testo di Robinson-Pierpont 2018 (già presente); cambiano solo le note",
    "C:aleppo": "testo di Mechon Mamre, che rivendica diritti sulle sue edizioni: usiamo MapM",
    "C:armeastern": "armeno moderno e parziale (Genesi, Esodo, Vangeli)",
    "C:vulgate_hebps": "numerazione dichiarata KJV ma in realtà greca: i salmi sarebbero spostati",
    "C:itadio": "identica al 97% alla Diodati già presente (differenze solo ortografiche)",
}
# Biblia Platense (Straubinger, †1956): pubblico dominio dal 1° gennaio 2027. Fino a quella data resta esclusa;
# dal 1° gennaio basta eseguire questo script, poi fetch.py e build.py (la pubblicazione resta su richiesta).
import datetime as _dt
if _dt.date.today() < _dt.date(2027, 1, 1):
    ESCLUSI["C:spaplatense"] = "pubblico dominio solo dal 1° gennaio 2027"
# ISO 639-3 (eBible) -> codice usato dal sito (ISO 639-1 dove esiste)
ISO = {"eng": "en", "fra": "fr", "deu": "de", "nld": "nl", "rus": "ru", "arb": "ar", "pes": "fa", "hin": "hi", "ben": "bn",
       "urd": "ur", "tam": "ta", "tel": "te", "kan": "kn", "mal": "ml", "mar": "mr", "guj": "gu", "pan": "pa", "ory": "or",
       "asm": "as", "ces": "cs", "hrv": "hr", "hun": "hu", "fin": "fi", "nob": "nb", "pol": "pl", "por": "pt", "swh": "sw",
       "yor": "yo", "ibo": "ig", "hau": "ha", "sna": "sn", "ewe": "ee", "kik": "ki", "nya": "ny", "twi": "tw", "vie": "vi",
       "heb": "he", "ukr": "uk", "som": "so", "ton": "to", "luo": "luo", "nag": "nag", "srp": "sr", "swe": "sv", "tgl": "tl",
       "ceb": "ceb", "jpn": "ja", "lav": "lv", "sqi": "sq", "ell": "el", "cmn": "zh", "nor": "no"}
# testi antichi tra gli «extra»: descrizione precisa invece di quella generica
OVERRIDE = {
    "sp": {"tipo": "edizione_critica", "sigla": "Sam", "dir": "rtl", "lingua": "he",
           "titolo": {"it": "Pentateuco samaritano", "es": "Pentateuco samaritano"},
           "descrizione": {"it": "Il Pentateuco della tradizione samaritana, trasmesso indipendentemente dal testo masoretico, in scrittura ebraica quadrata. Digitalizzato da Aleksandr Sigalov sulla base della «Vetus Testamentum Hebraicum cum variis lectionibus» (edizione parallela del Pentateuco samaritano). Solo i cinque libri di Mosè. Distribuzione gratuita non commerciale.",
                           "es": "El Pentateuco de la tradición samaritana, transmitido de forma independiente del texto masorético, en escritura hebrea cuadrada. Digitalizado por Aleksandr Sigalov a partir de la «Vetus Testamentum Hebraicum cum variis lectionibus» (edición paralela del Pentateuco samaritano). Solo los cinco libros de Moisés. Distribución gratuita no comercial."},
           "data_testo": {"it": "tradizione antica; edizione digitale moderna", "es": "tradición antigua; edición digital moderna"}, "testamento": ["AT"]},
    "geez": {"sigla": "Gez", "titolo": {"it": "Bibbia ge'ez (etiopica antica)", "es": "Biblia ge'ez (etíope antigua)"},
             "descrizione": {"it": "Antica traduzione etiopica (ge'ez) dell'Antico Testamento: l'Ottateuco nell'edizione di August Dillmann e il Salterio di Hiob Ludolf, digitalizzati da Ran HaCohen. Distribuzione gratuita per usi non commerciali.",
                             "es": "Antigua traducción etíope (ge'ez) del Antiguo Testamento: el Octateuco en la edición de August Dillmann y el Salterio de Hiob Ludolf, digitalizados por Ran HaCohen. Distribución gratuita para usos no comerciales."},
             "data_testo": {"it": "traduzione c. IV–VI sec.; edizioni XVII–XIX sec.", "es": "traducción c. siglos IV–VI; ediciones siglos XVII–XIX"}, "testamento": ["AT"]},
    "ronbl": {"sigla": "BL·ro", "data_testo": {"it": "XXI sec. (bozza)", "es": "siglo XXI (borrador)"},
              "titolo": {"it": "Biblia Liberă (Nuovo Testamento rumeno, bozza)", "es": "Biblia Liberă (Nuevo Testamento rumano, borrador)"}},
    "spav1602p": {"sigla": "V1602P",
                  "descrizione": {"it": "«Santa Biblia Valera 1602 Purificada» (© 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia), come pubblicata da eBible.org. Condizioni del titolare: si può riprodurre senza alterare il contenuto (nemmeno lettere, parole o punteggiatura) e senza fini di lucro. Biblo la mostra senza modifiche e gratuitamente; la numerazione è allineata alla griglia del sito, conservando quella propria.",
                                  "es": "«Santa Biblia Valera 1602 Purificada» (© 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia), tal como la publica eBible.org. Condiciones del titular: se puede reproducir sin alterar su contenido (ni letras, ni palabras, ni signos de puntuación) y sin fines de lucro. Biblo la muestra sin cambios y gratis; la numeración se alinea con la cuadrícula del sitio, conservando la propia."},
                  "data_testo": {"it": "1602 (Valera); revisione 2007–2024", "es": "1602 (Valera); revisión 2007–2024"}},
    "grclxx": {"sigla": "LXX·ort", "stato_licenza": "fonte_secondaria",
               "titolo": {"it": "Septuaginta (testo greco ecclesiastico, Orthodox Media Network)", "es": "Septuaginta (texto griego eclesiástico, Orthodox Media Network)"},
               "descrizione": {"it": "L'Antico Testamento greco dei Settanta nel testo diffuso dalla Chiesa ortodossa greca, digitalizzato da Orthodox Media Network (Monte Athos). L'edizione a stampa di base non è dichiarata. Nota del distributore, da riportare come condizione d'uso: «We welcome anyone that would like to publicly share our work with the only condition to publish the present text as a minimum respect to our mission.» — Orthodox Media Network, «A Voice from the Heart of Mount Athos to the World».",
                               "es": "El Antiguo Testamento griego de los Setenta en el texto difundido por la Iglesia ortodoxa griega, digitalizado por Orthodox Media Network (Monte Athos). No se declara la edición impresa de base. Nota del distribuidor, que se debe reproducir como condición de uso: «We welcome anyone that would like to publicly share our work with the only condition to publish the present text as a minimum respect to our mission.» — Orthodox Media Network, «A Voice from the Heart of Mount Athos to the World»."},
               "data_testo": {"it": "traduzione III–I sec. a.C.; testo digitale 2026", "es": "traducción siglos III–I a. C.; texto digital 2026"}, "testamento": ["AT"],
               "rischio": {"it": "Dominio pubblico dichiarato dal distributore (Orthodox Media Network), con l'obbligo di riportare la sua nota (vedi descrizione). L'edizione a stampa di base non è dichiarata.",
                           "es": "Dominio público declarado por el distribuidor (Orthodox Media Network), con la obligación de reproducir su nota (véase la descripción). No se declara la edición impresa de base."}},
    "thakjv": {"sigla": "KJV·th", "titolo": {"it": "Bibbia thailandese KJV (พระคัมภีร์ภาษาไทยฉบับ KJV)", "es": "Biblia tailandesa KJV (พระคัมภีร์ภาษาไทยฉบับ KJV)"}, "descrizione": {"it": "«พระคัมภีร์ภาษาไทยฉบับ KJV»: la Bibbia in thailandese tradotta dalla King James Version inglese da Philip Pope (© 2003), come pubblicata da eBible.org con licenza CC BY-NC-ND 4.0: si può condividere citando autore e fonte, senza venderla e senza cambiare parole o punteggiatura. Biblo la mostra senza modifiche e gratuitamente; la numerazione è allineata alla griglia del sito, conservando quella propria.", "es": "«พระคัมภีร์ภาษาไทยฉบับ KJV»: la Biblia en tailandés traducida de la King James Version inglesa por Philip Pope (© 2003), tal como la publica eBible.org con licencia CC BY-NC-ND 4.0: se puede compartir citando autor y fuente, sin venderla y sin cambiar palabras ni puntuación. Biblo la muestra sin cambios y gratis; la numeración se alinea con la cuadrícula del sitio, conservando la propia."}, "data_testo": {"it": "2003 (dalla KJV del 1611/1769)", "es": "2003 (de la KJV de 1611/1769)"}, "licenza_url": "https://ebible.org/thaKJV/copr.htm"},
    "tnt": {"tipo": "edizione_critica", "sigla": "Treg",
            "titolo": {"it": "Nuovo Testamento greco di Tregelles", "es": "Nuevo Testamento griego de Tregelles"},
            "descrizione": {"it": "Edizione critica di Samuel Prideaux Tregelles (1857–1879), «curata da autorità antiche», tra le prime basate sui manoscritti più antichi invece che sul Textus Receptus. Licenza CC BY-NC-SA 4.0.",
                            "es": "Edición crítica de Samuel Prideaux Tregelles (1857–1879), «editada a partir de autoridades antiguas», de las primeras basadas en los manuscritos más antiguos en lugar del Textus Receptus. Licencia CC BY-NC-SA 4.0."},
            "data_testo": {"it": "1857–1879", "es": "1857–1879"}, "testamento": ["NT"]},
}
RTL = {"ar", "fa", "ur", "he", "syr", "hbo"}


def lic_label(lic: str, src: str) -> tuple[str, str, str]:
    """(licenza leggibile, url, stato)"""
    m = {"PD": ("Pubblico dominio (dichiarato da {s})", "", "fonte_secondaria"),
         "CC0": ("CC0 (pubblico dominio)", "https://creativecommons.org/publicdomain/zero/1.0/", "verificata"),
         "CC BY": ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/", "verificata"),
         "CC BY-SA": ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", "verificata"),
         "CC BY-ND": ("CC BY-ND 4.0 (testo senza modifiche)", "https://creativecommons.org/licenses/by-nd/4.0/", "verificata"),
         "CC BY-NC-ND": ("CC BY-NC-ND 4.0 (uso non commerciale, testo senza modifiche)", "https://creativecommons.org/licenses/by-nc-nd/4.0/", "verificata"),
         "CC BY-NC-SA": ("CC BY-NC-SA 4.0 (uso non commerciale)", "https://creativecommons.org/licenses/by-nc-sa/4.0/", "verificata"),
         "GPL": ("GPL (dichiarata da {s})", "https://www.gnu.org/licenses/gpl-3.0.html", "fonte_secondaria"),
         "solo non commerciale": ("Distribuzione gratuita non commerciale (condizioni del titolare, riportate da {s})", "", "verificata")}
    a, u, st = m.get(lic, ("{s}: " + lic, "", "da_verificare"))
    return a.format(s=src), u, st


def short(sigla: str, lingua_en: str) -> str:
    s = sigla
    for w in lingua_en.split():
        s = re.sub(r"^" + re.escape(w) + r"\s*", "", s)
    s = s.strip() or lingua_en[:3]
    return s


def main():
    srcs = json.loads((ROOT / "sources.json").read_text("utf-8"))
    have = {("E:" + s["origine"]["id"]) if s["origine"]["tipo"] == "ebible" else ("C:" + s["origine"].get("modulo", "").lower())
            for s in srcs["sources"]}
    ids = {s["id"] for s in srcs["sources"]}
    eb = {r["translationId"]: r for r in csv.DictReader(open(Path(os.environ.get("TEMP", "/tmp")) / "trans.csv", encoding="utf-8-sig"))}
    added, skipped = [], []
    for r in csv.DictReader(open(HERE / "inventario.tsv", encoding="utf-8"), delimiter="\t"):
        if r["esito"] not in ("A", "B"):
            continue
        f, lic = r["fonte"].split(" · ")[0], r["fonte"].split(" · ")[-1]
        key = f if f.startswith("E:") else "C:" + f[2:].lower()
        if key in have:
            continue
        if f in ESCLUSI or key in ESCLUSI:
            skipped.append((f, ESCLUSI.get(f) or ESCLUSI.get(key)))
            continue
        lingua_en = r["lingua"] if r["lingua"] != "(extra)" else ""
        if f.startswith("E:"):
            e = eb[f[2:]]
            lang = ISO.get(e["languageCode"], e["languageCode"])
            d = "rtl" if e["textDirection"].lower() == "rtl" else "ltr"   # come dichiarato dalla fonte (l'urdu di eBible è in devanagari)
            title = e["title"] or e["shortTitle"]
            cop = e["Copyright"].strip()
            test = [t for t, n in (("AT", e["OTbooks"]), ("NT", e["NTbooks"])) if int(n or 0)]
            orig = {"tipo": "ebible", "id": f[2:]}
            home, src = f"https://ebible.org/{f[2:]}/", "eBible.org"
            licurl0 = f"https://ebible.org/{f[2:]}/copr.htm"
            attr = (cop + " — " if cop and cop.lower() != "public domain" else "") + f"eBible.org ({f[2:]})"
            if "Biblica" in cop:
                attr += " — Original work available for free at www.biblica.com and open.bible"
            nid = f[2:].lower()
        else:
            mod = f[2:]
            conf = (CW / f"{mod.lower()}.conf").read_text("utf-8", "replace")
            g = lambda k: (re.search(r"^" + k + r"=(.*)$", conf, re.M) or [None, ""])[1].strip()
            name = re.search(r"^\[(.*)\]", conf, re.M).group(1)
            lang = g("Lang").split("-")[0] or "x"
            d = "rtl" if g("Direction").upper() == "RTOL" or lang in RTL else "ltr"
            title = g("Description") or r["titolo"]
            cop = g("ShortCopyright") or g("Copyright") or g("DistributionLicense")
            test = ["AT", "NT"]
            orig = {"tipo": "crosswire", "modulo": name}
            home = f"https://www.crosswire.org/sword/modules/ModInfo.jsp?modName={name}"
            src, licurl0 = "CrossWire", home
            attr = (cop + " — " if cop and not cop.lower().startswith("public domain") else "") + f"modulo CrossWire {name}"
            nid = name.lower()
        if nid in ids:
            nid = "b-" + nid
        if f == "E:luo":
            lic = "CC BY-SA"   # Biblica Open: «All rights reserved» è la formula di Biblica; open.bible = CC BY-SA 4.0
        lab, licurl, stato = lic_label(lic, src)
        sig = short(r["sigla"], lingua_en) if not r["sigla"].startswith(("E:", "C:")) else (title.split()[0][:6])
        # anno solo dal titolo della fonte
        anno = (re.search(r"\b(1[5-9]\d\d|20[0-2]\d)\b", title) or [None, ""])[1] if r["lingua"] != "(extra)" else ""
        entry = {
            "id": nid, "sigla": sig, "lingua": lang, "dir": d, "testamento": test, "tipo": "traduzione", "biblioteca": True,
            "titolo": {"it": title, "es": title},
            "descrizione": {
                "it": f"«{title}». Testo come pubblicato da {src}" + (f" ({cop})" if cop and cop.lower() not in ("public domain",) else "") + ". Mostrato senza modifiche; la numerazione è allineata alla griglia del sito, conservando quella propria.",
                "es": f"«{title}». Texto tal como lo publica {src}" + (f" ({cop})" if cop and cop.lower() not in ("public domain",) else "") + ". Se muestra sin cambios; la numeración se alinea con la cuadrícula del sitio, conservando la propia.",
            },
            "data_testo": {"it": anno, "es": anno},
            "licenza": lab, "licenza_url": licurl or licurl0, "attribuzione": attr, "stato_licenza": stato,
            "origine": orig, "home": home,
        }
        entry.update(OVERRIDE.get(nid, {}))
        srcs["sources"].append(entry)
        ids.add(nid)
        added.append(nid)
    # sigle uniche in tutto il sito (stessa sigla in lingue diverse: si aggiunge la lingua)
    from collections import Counter
    cnt = Counter(x["sigla"] for x in srcs["sources"])
    for x in srcs["sources"]:
        if x["id"] in added and cnt[x["sigla"]] > 1:
            x["sigla"] = f"{x['sigla']}·{x['lingua']}"
    (ROOT / "sources.json").write_text(json.dumps(srcs, ensure_ascii=False, indent=1), "utf-8")
    print(len(added), "aggiunte"); print(" ".join(added))
    print("escluse:", skipped)


if __name__ == "__main__":
    main()
