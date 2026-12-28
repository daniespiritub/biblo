"""Lemmi, analisi grammaticale e glosse per il Nuovo Testamento greco.

Fonti:
  - MorphGNT (SBLGNT 2010, CC BY-SA 3.0): lemma e analisi di ogni parola;
  - TBESG di STEPBible (CC BY 4.0): glossa breve inglese, solo come riferimento;
  - data/glosse/<lingua>.tsv: glosse italiane e spagnole scritte da persone,
    pubblicate solo se approvate da un revisore registrato in data/glosse/revisori.json.

Regola: la MorphGNT segue la SBLGNT del 2010, noi mostriamo la v1.2 (2023).
Le parole vengono collegate solo se la sequenza delle parole del versetto è
identica; altrimenti il versetto resta senza analisi e finisce nel rapporto.
Nessuna glossa italiana o spagnola viene generata automaticamente.
"""
import csv, hashlib, json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
GLOSSE = ROOT / "glosse"
LINGUE = ("it", "es")
STATI = ("bozza", "da_rivedere", "approvata")
CAMPI = ["lemma", "occorrenze", "glossa", "note", "revisore", "data", "stato"]

# Abbreviazioni dei libri nei nomi dei file MorphGNT -> OSIS
MG_BOOK = {"Mt": "Matt", "Mk": "Mark", "Lk": "Luke", "Jn": "John", "Ac": "Acts", "Ro": "Rom",
           "1Co": "1Cor", "2Co": "2Cor", "Ga": "Gal", "Eph": "Eph", "Php": "Phil", "Col": "Col",
           "1Th": "1Thess", "2Th": "2Thess", "1Ti": "1Tim", "2Ti": "2Tim", "Tit": "Titus",
           "Phm": "Phlm", "Heb": "Heb", "Jas": "Jas", "1Pe": "1Pet", "2Pe": "2Pet", "1Jn": "1John",
           "2Jn": "2John", "3Jn": "3John", "Jud": "Jude", "Re": "Rev"}

APOS = str.maketrans({"’": "’", "ʼ": "’", "'": "’", "᾽": "’"})


def norm(w: str) -> str:
    return unicodedata.normalize("NFC", w).translate(APOS)


def is_word_char(ch: str) -> bool:
    return unicodedata.category(ch)[0] in "LM" or ch == "’"


def split_words(text: str) -> list[tuple[int, int]]:
    """Posizioni (inizio, fine) delle parole greche nel testo, segni esclusi."""
    spans, i, n = [], 0, len(text)
    t = text.translate(APOS)
    while i < n:
        if is_word_char(t[i]) and t[i] != "’":
            j = i
            while j < n and is_word_char(t[j]):
                j += 1
            spans.append((i, j))
            i = j
        else:
            i += 1
    return spans


def load_morphgnt() -> dict:
    """{(osis, cap, versetto): [(parola, lemma, codice)]}"""
    out: dict = {}
    for path in sorted((RAW / "morphgnt" / "path").glob("*-morphgnt.txt")):
        osis = MG_BOOK[path.name.split("-")[1]]
        for line in path.read_text("utf-8").splitlines():
            parts = line.split(" ")
            if len(parts) != 7:
                continue
            bcv, pos, parse, _text, word, _normed, lemma = parts
            key = (osis, int(bcv[2:4]), str(int(bcv[4:6])))
            code = pos.replace("-", "") + ("." + parse if parse.strip("-") else "")
            out.setdefault(key, []).append((norm(word), norm(lemma), code))
    return out


def load_tbesg() -> dict:
    """{lemma: {"en": [glosse], "strong": [numeri]}} dalla tabella principale del TBESG."""
    files = list((RAW / "tbesg" / "path").glob("*.txt"))
    if not files:
        return {}
    row = re.compile(r"^(G\d{4,5}[A-Za-z]?)\t")
    out: dict = {}
    for line in files[0].read_text("utf-8-sig").splitlines():
        if not row.match(line):
            continue
        f = line.split("\t")
        if len(f) < 7:
            continue
        strong, gloss = f[0], f[6].strip()
        if not gloss:
            continue
        meaning = clean_def(f[7]) if len(f) > 7 else ""
        # il campo greco può elencare grafie alternative: "Μωϋσῆς, Μωσῆς"
        for greek in (norm(x.strip()) for x in f[3].split(",")):
            if not greek:
                continue
            e = out.setdefault(greek, {"en": [], "strong": [], "forma": greek, "def": [],
                                       "translit": f[4].strip()})
            if gloss not in e["en"]:
                e["en"].append(gloss)
            if strong not in e["strong"]:
                e["strong"].append(strong)
                if meaning:
                    e["def"].append([strong, meaning])
    return out


# Abbreviazioni dei libri nei riferimenti STEPBible -> OSIS
STEP_BOOK = dict(zip(
    "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam "
    "Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php "
    "Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev".split(),
    "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song "
    "Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts "
    "Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John "
    "Jude Rev".split()))
REF = re.compile(r"<ref='([^']*)'>(.*?)</ref>", re.S)


def clean_def(html: str) -> str:
    """Definizione del lessico in HTML minimo: solo <b>, <i>, <br> e riferimenti biblici.
    I riferimenti diventano <a data-ref="OSIS.cap.v">; il sito li trasforma in collegamenti."""
    def ref(m: re.Match) -> str:
        target, label = m.group(1), re.sub(r"<[^>]+>", "", m.group(2))
        p = re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)", target.strip())
        if p and p.group(1) in STEP_BOOK:
            return f'<a data-ref="{STEP_BOOK[p.group(1)]}.{p.group(2)}.{p.group(3)}">{label}</a>'
        return label
    s = REF.sub(ref, html.strip())
    s = re.sub(r"<BR\s*/?>", "<br>", s, flags=re.I)
    s = re.sub(r"<(?!/?(b|i|br|a)\b)[^>]*>", "", s)      # elimina ogni altro tag
    s = re.sub(r"<a(?! data-ref=\"[^\"]+\")[^>]*>", "", s)  # solo i collegamenti creati sopra
    s = re.sub(r"(<br>\s*)?__", r"\1", s)                  # segni di rientro del file originale
    return re.sub(r"\s+", " ", s).strip()


def bare(w: str) -> str:
    """Forma senza accenti, spiriti e iota sottoscritto, per confronti di ripiego."""
    d = unicodedata.normalize("NFD", w)
    return unicodedata.normalize("NFC", "".join(ch for ch in d if unicodedata.category(ch) != "Mn")).lower()


def match_tbesg(lemma: str, tb: dict, tb_bare: dict) -> dict | None:
    """Trova la voce TBESG di un lemma MorphGNT. Ordine: forma identica; con/senza lettere
    tra parentesi ("οὕτω(ς)"); forma attiva dei verbi deponenti ("ἀποκρίνομαι" -> "ἀποκρίνω");
    infine confronto senza accenti, solo se porta a UNA sola voce. Ogni ripiego è dichiarato."""
    cands = [lemma]
    if "(" in lemma:
        cands += [lemma.replace("(", "").replace(")", ""), lemma.split("(")[0]]
    for c in list(cands):
        for dep, act in (("έομαι", "έω"), ("άομαι", "άω"), ("όομαι", "όω"), ("ομαι", "ω"), ("υμαι", "υμι")):
            if c.endswith(dep):
                cands.append(c[: -len(dep)] + act)
                break
    for c in cands:
        if c in tb:
            return tb[c]
    for c in cands:
        hits = tb_bare.get(bare(c), [])
        if len(hits) == 1:
            return hits[0]
    return None


def attach(chapters: dict) -> dict:
    """Aggiunge a ogni versetto SBLGNT il campo w = [[lemma, codice], ...] parallelo alle parole.
    Restituisce il rapporto e le occorrenze dei lemmi."""
    mg = load_morphgnt()
    report = {"versetti_collegati": 0, "versetti_diversi": [], "versetti_senza_dati": []}
    freq: dict = {}
    occ: dict = {}
    for osis, caps in chapters.items():
        for c, eds in caps.items():
            for v in eds.get("sblgnt", []):
                key = (osis, c, v["n"])
                ref = f"{osis} {c}:{v['n']}"
                words = mg.get(key)
                if not words:
                    report["versetti_senza_dati"].append(ref)
                    continue
                spans = split_words(v["text"])
                ours = [norm(v["text"][a:b]) for a, b in spans]
                if ours != [w for w, _, _ in words]:
                    report["versetti_diversi"].append(ref)
                    continue
                v["w"] = [[l, m] for _, l, m in words]
                report["versetti_collegati"] += 1
                for k, ((a, b), (_, l, m)) in enumerate(zip(spans, words)):
                    freq[l] = freq.get(l, 0) + 1
                    occ.setdefault(l, []).append([osis, c, v["n"], v["text"][a:b], m, k])
    return {"rapporto": report, "occorrenze": freq, "concordanza": occ}


def read_reviewers() -> dict:
    p = GLOSSE / "revisori.json"
    return {r["id"]: r for r in json.loads(p.read_text("utf-8"))["revisori"]} if p.exists() else {}



# ---------------------------------------------------------------- fogli delle glosse
# data/glosse/<corpus>/<lingua>.tsv, corpus = "greco" (chiave: lemma MorphGNT)
# oppure "ebraico" (chiave: numero Strong esteso OSHB, con la forma accanto per leggibilità).

def sheet_path(corpus: str, lang: str) -> Path:
    return GLOSSE / corpus / f"{lang}.tsv"


def read_sheet(corpus: str, lang: str) -> dict:
    p = sheet_path(corpus, lang)
    if not p.exists():
        return {}
    with p.open(encoding="utf-8", newline="") as f:
        return {norm(r["lemma"]): r for r in csv.DictReader(f, delimiter="\t")}


def update_sheets(corpus: str, lex: dict) -> None:
    """Aggiunge ai fogli i lemmi nuovi (vuoti) senza toccare ciò che le persone hanno scritto."""
    fields = CAMPI if corpus == "greco" else ["lemma", "forma"] + CAMPI[1:]
    (GLOSSE / corpus).mkdir(parents=True, exist_ok=True)
    for lang in LINGUE:
        rows = read_sheet(corpus, lang)
        for key, e in lex.items():
            r = rows.setdefault(key, {k: "" for k in fields} | {"lemma": key, "stato": "bozza"})
            r["occorrenze"] = str(e["n"])
            if corpus == "ebraico":
                r["forma"] = e.get("he", "")
        ordered = sorted(rows.values(), key=lambda r: (-int(r["occorrenze"] or 0), r["lemma"]))
        with sheet_path(corpus, lang).open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=fields, delimiter="\t", lineterminator="\n", extrasaction="ignore")
            w.writeheader()
            w.writerows(ordered)


def publishable(r: dict, reviewers: dict) -> tuple[bool, str]:
    if not r.get("glossa", "").strip():
        return False, ""
    if r.get("stato") != "approvata":
        return False, ""
    if r.get("revisore") not in reviewers:
        return False, f"revisore non registrato: {r.get('revisore')!r}"
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r.get("data", "")):
        return False, f"data mancante o non nel formato AAAA-MM-GG: {r.get('data')!r}"
    return True, ""


def apply_reviews(corpus: str, lex: dict, out_dir: Path) -> dict:
    """Copia nel lessico le glosse approvate; scrive i fogli di lavoro locali; restituisce il rapporto."""
    reviewers = read_reviewers()
    stats = {}
    for lang in LINGUE:
        sheet = read_sheet(corpus, lang)
        problems, ok, drafts = [], 0, 0
        for key, r in sheet.items():
            good, why = publishable(r, reviewers)
            if why:
                problems.append(f"{key}: {why}")
            if good and key in lex:
                rev = reviewers[r["revisore"]]
                lex[key][lang] = {"g": r["glossa"].strip(), "rev": rev["nome"], "data": r["data"]}
                if r.get("note", "").strip():
                    lex[key][lang]["nota"] = r["note"].strip()
                ok += 1
            elif r.get("glossa", "").strip():
                drafts += 1
        stats[lang] = {"approvate": ok, "in_lavorazione": drafts, "problemi": problems}
        # foglio di lavoro locale con la glossa inglese accanto (non va nel repository:
        # STEPBible chiede di non ripubblicare copie dei suoi file)
        with (out_dir / f"glosse_lavoro_{corpus}_{lang}.tsv").open("w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, delimiter="\t", lineterminator="\n")
            w.writerow(["lemma", "forma", "traslitterazione", "occorrenze", "riferimento_en_stepbible", "strong", "glossa", "stato"])
            for key, e in sorted(lex.items(), key=lambda x: -x[1]["n"]):
                r = sheet.get(key, {})
                w.writerow([key, e.get("he", ""), e.get("tr", ""), e["n"], "; ".join(e.get("en", [])),
                            " ".join(e.get("strong", [])), r.get("glossa", ""), r.get("stato", "bozza")])
    return stats


def lemma_id(lemma: str, strong: str | None, taken: set) -> str:
    """Identificativo stabile per l'indirizzo della voce: il numero Strong quando
    appartiene a un solo lemma, altrimenti Strong (o "g") + 6 cifre di hash del lemma."""
    if strong and strong not in taken:
        return strong
    return f"{strong or 'g'}-{hashlib.sha1(lemma.encode()).hexdigest()[:6]}"


def _vkey():
    from books import BOOKS
    order = {b[0]: i for i, b in enumerate(BOOKS)}
    return lambda o: (order[o[0]], o[1], int(o[2]) if str(o[2]).isdigit() else (-1 if o[2] == "tit" else 999))


def write_lexicon(name: str, lex: dict, occ: dict, out_dir: Path, key_of=lambda k, e: k) -> None:
    """lessico_<name>.json: dati brevi per i lettori; lemmi_<name>.json: voci complete con concordanza."""
    vkey = _vkey()
    full = {}
    for key, e in lex.items():
        full[e["id"]] = {k: v for k, v in e.items() if k not in ("_def", "id")} | {
            "lemma": key_of(key, e), "def": e.get("_def", []), "occ": sorted(occ.get(key, []), key=vkey)}
    short = {key: {k: v for k, v in e.items() if k != "_def"} for key, e in lex.items()}
    (out_dir / f"lessico_{name}.json").write_text(json.dumps(short, ensure_ascii=False, separators=(",", ":")), "utf-8")
    (out_dir / f"lemmi_{name}.json").write_text(json.dumps(full, ensure_ascii=False, separators=(",", ":")), "utf-8")


# ---------------------------------------------------------------- greco
def build_lexicon(freq: dict, occ: dict, out_dir: Path) -> dict:
    tb = load_tbesg()
    tb_bare: dict = {}
    for e in tb.values():
        lst = tb_bare.setdefault(bare(e["forma"]), [])
        if e not in lst:
            lst.append(e)
    lex: dict = {}
    for lemma, n in freq.items():
        e = {"n": n}
        hit = match_tbesg(lemma, tb, tb_bare)
        if hit:
            e["en"] = hit["en"][:3]
            e["strong"] = hit["strong"][:3]
            if hit["forma"] != lemma:
                e["forma_en"] = hit["forma"]   # voce STEPBible trovata con una grafia diversa
            if hit["translit"]:
                e["tr"] = hit["translit"]
            e["_def"] = hit["def"][:3]
        lex[lemma] = e
    # identificativi: prima i lemmi più frequenti, così il numero Strong "pulito" va a loro
    seen: set = set()
    for lemma in sorted(lex, key=lambda l: (-lex[l]["n"], l)):
        st = (lex[lemma].get("strong") or [None])[0]
        lex[lemma]["id"] = lemma_id(lemma, st, seen)
        if st:
            seen.add(st)
    update_sheets("greco", lex)
    stats = {"lemmi": len(lex), "con_glossa_en": sum("en" in e for e in lex.values()),
             "con_grafia_diversa": sum("forma_en" in e for e in lex.values()),
             "senza_glossa_en": sorted((l for l, e in lex.items() if "en" not in e), key=lambda l: -lex[l]["n"]),
             "lingue": apply_reviews("greco", lex, out_dir)}
    write_lexicon("grc", lex, occ, out_dir)
    return stats


# ---------------------------------------------------------------- ebraico (WLC + OSHB)
# Del TBESH usiamo SOLO forma, traslitterazione e glossa (create da Tyndale House, CC BY 4.0).
# Le definizioni ("Meaning") derivano dall'Abridged BDB di Online Bible e il file avverte che
# serve un permesso di Online Bible per usarle: non vengono lette.
HEB_KEY = re.compile(r"^(\d+)\s*([a-z])?\+?$")


def heb_key(lemma: str) -> str | None:
    """'c/d/776' -> 'H0776'; '5921 a' -> 'H5921a'; prefissi senza numero ('b', 'l') -> None."""
    m = HEB_KEY.match(lemma.split("/")[-1].strip())
    return f"H{int(m.group(1)):04d}{m.group(2) or ''}" if m else None


def load_tbesh() -> dict:
    files = list((RAW / "tbesh" / "path").glob("*.txt"))
    if not files:
        return {}
    row = re.compile(r"^H\d{4}[a-z]?\t")
    out: dict = {}
    for line in files[0].read_text("utf-8-sig").splitlines():
        if not row.match(line):
            continue
        f = line.split("\t")
        if len(f) < 7:
            continue
        key, he, tr, gloss = f[0].strip(), f[3].strip(), f[4].strip(), f[6].strip()
        e = out.setdefault(key, {"he": he, "tr": tr, "en": [], "strong": [key]})
        if gloss and gloss not in e["en"]:
            e["en"].append(gloss)
    return out


def build_hebrew(chapters: dict, out_dir: Path) -> dict:
    tb = load_tbesh()
    occ: dict = {}
    freq: dict = {}
    no_key = 0
    for osis, caps in chapters.items():
        for c, eds in caps.items():
            for v in eds.get("wlc", []):
                for k, tk in enumerate(v.get("tokens", [])):
                    if "l" not in tk or "t" not in tk:
                        continue
                    key = heb_key(tk["l"])
                    if not key:
                        no_key += 1
                        continue
                    freq[key] = freq.get(key, 0) + 1
                    std = [c, v["s"]] if (v.get("c", c), v["n"]) != (c, v["s"]) else None
                    o = [osis, v.get("c", c), v["n"], tk["t"], tk.get("m", ""), k]
                    if std:
                        o.append(std)
                    occ.setdefault(key, []).append(o)
    lex: dict = {}
    for key, n in freq.items():
        e = {"n": n, "id": key}
        hit = tb.get(key) or tb.get(key[:5])   # 'H5921a' assente -> voce base 'H5921'
        if hit:
            e |= {"he": hit["he"], "tr": hit["tr"], "en": hit["en"][:3], "strong": hit["strong"]}
            if key not in tb:
                e["forma_en"] = key[:5]
        lex[key] = e
    # definizioni del Brown–Driver–Briggs (1906), stato della trascrizione dichiarato dalla fonte
    import bdb
    B, brep = bdb.load()
    for key, e in lex.items():
        hit = B.get(key) or (B.get(key[:5]) if len(key) > 5 else None)
        if hit:
            e["_def"] = [[f"BDB|{hit['stato']}", hit["html"]]]
    update_sheets("ebraico", lex)
    stats = {"lemmi": len(lex), "con_glossa_en": sum("en" in e for e in lex.values()),
             "con_bdb": sum("_def" in e for e in lex.values()), "bdb": brep,
             "parole_senza_numero": no_key,
             "senza_glossa_en": sorted((k for k, e in lex.items() if "en" not in e), key=lambda k: -lex[k]["n"]),
             "lingue": apply_reviews("ebraico", lex, out_dir)}
    write_lexicon("heb", lex, occ, out_dir, key_of=lambda k, e: e.get("he", k))
    return stats
