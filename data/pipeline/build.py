"""Converte le fonti scaricate in data/raw/ in un formato unico per il sito.

Uscita (data/build/):
  sources.json                      registro fonti (copiato, è la verità sulle licenze)
  index.json                        libri, capitoli, edizioni disponibili per libro
  chapters/<osis>/<cap>.json        un file per capitolo con tutte le edizioni

Principi:
  - nessun testo viene "corretto" o completato: si riporta ciò che la fonte contiene;
  - ogni edizione conserva la PROPRIA numerazione dei versetti (l'allineamento
    tra sistemi di versificazione è un passo successivo, con dati TVTMS);
  - ciò che la fonte marca (parole aggiunte dal traduttore, ketiv/qere,
    segni dell'apparato) viene conservato come dato strutturato, non perso.
"""
import json, re, shutil, sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from books import BOOKS, BY_OSIS, BY_USFM  # noqa: E402
import tvtms  # noqa: E402
import lessico  # noqa: E402
import xref  # noqa: E402
import testimoni  # noqa: E402
import tsk  # noqa: E402
import eusebio  # noqa: E402
import titoli  # noqa: E402
import audio  # noqa: E402
import sword  # noqa: E402
import parole_lib  # noqa: E402
import strong as strongdict  # noqa: E402
import piani  # noqa: E402
import geo  # noqa: E402
import genbook  # noqa: E402
import lsj  # noqa: E402
import padri  # noqa: E402
import robinson  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
RAW, OUT = ROOT / "raw", ROOT / "build"
NS = "{http://www.bibletechnologies.net/2003/OSIS/namespace}"

# chapters[osis][cap][edition] = list of verse dicts
chapters: dict = {}
# edizioni con parole etichettate (lemma/Strong/analisi) da collegare al lessico
LEMMI: set = set()
STRONG: set = set()   # edizioni con numeri Strong su parole o frasi (KJV di eBible): campo k nel versetto
# unverified[osis][cap] = edizioni il cui allineamento TVTMS non è stato verificato
unverified: dict = {}


def put(osis: str, cap: int, ed: str, verse: dict) -> None:
    chapters.setdefault(osis, {}).setdefault(cap, {}).setdefault(ed, []).append(verse)


# ---------------------------------------------------------------- WLC / OSHB
SEG_GLUE = {"x-maqqef", "x-sof-pasuq"}          # si attaccano alla parola precedente
SEG_MARK = {"x-pe": "פ", "x-samekh": "ס"}         # paragrafi aperti/chiusi del manoscritto


def build_wlc() -> None:
    for path in sorted((RAW / "wlc" / "path").glob("*.xml")):
        osis = path.stem
        if osis not in BY_OSIS:
            continue
        root = ET.parse(path).getroot()
        for v in root.iter(f"{NS}verse"):
            _, c, n = v.get("osisID").split(".")
            toks = []
            for el in v:
                tag = el.tag.replace(NS, "")
                if tag == "w":
                    toks.append({
                        "t": (el.text or "").replace("/", ""),
                        "l": el.get("lemma", ""),
                        "m": el.get("morph", ""),
                        **({"k": 1} if el.get("type") == "x-ketiv" else {}),
                    })
                elif tag == "seg":
                    st = el.get("type")
                    if st in SEG_GLUE:
                        toks.append({"g": el.text or ""})
                    elif st in SEG_MARK:
                        toks.append({"p": SEG_MARK[st]})
                elif tag == "note" and el.get("type") == "variant":
                    rdg = el.find(f"{NS}rdg")
                    qere = " ".join((w.text or "").replace("/", "") for w in rdg.iter(f"{NS}w")) if rdg is not None else ""
                    # il qere si aggancia all'ultima parola ketiv
                    for t in reversed(toks):
                        if t.get("k"):
                            t["q"] = qere
                            break
            put(osis, int(c), "wlc", {"n": n, "tokens": toks})


# ---------------------------------------------------------------- SBLGNT
SIGLA = {"WH", "WHmarg", "Treg", "Tregmarg", "NIV", "RP", "NA28", "NA27", "TR", "Holmes", "Greeven", "SBL"}


def parse_app_line(line: str) -> dict:
    """'μονογενὴς θεὸς WH Treg NA28 ] ὁ μονογενὴς υἱός RP' -> struttura.

    Il ';' greco è anche punto interrogativo: una lettura finisce solo quando
    un siglum di edizione è seguito da ';'. Se la riga non si lascia analizzare
    con certezza, si conserva solo il testo grezzo ('raw').
    """
    line = line.replace(" ", " ")
    if line.count("]") != 1:
        return {"raw": line}
    left, right = line.split("]", 1)

    def segments(seg: str):
        out, words, eds = [], [], []
        for w in seg.split():
            bare = w.rstrip(";,")
            if bare in SIGLA:
                eds.append(bare)
                if w.endswith(";"):
                    out.append((" ".join(words), eds)); words, eds = [], []
            else:
                if eds:            # parola dopo i sigla senza ';' -> struttura inattesa
                    return None
                words.append(w)
        out.append((" ".join(words), eds))
        return out

    lft, rgt = segments(left), segments(right)
    if not lft or len(lft) != 1 or not rgt or any(not e for _, e in lft + rgt):
        return {"raw": line}
    return {"lemma": lft[0][0], "ed": lft[0][1],
            "alts": [{"r": r, "ed": e} for r, e in rgt], "raw": line}


def build_sblgnt() -> None:
    ref = re.compile(r"^(\S+) (\d+):(\d+)\t(.*)$")
    for path in sorted((RAW / "sblgnt" / "path").glob("*.txt")):
        for line in path.read_text("utf-8-sig").splitlines():
            m = ref.match(line)
            if m and m.group(1) in BY_OSIS:
                put(m.group(1), int(m.group(2)), "sblgnt", {"n": m.group(3), "text": m.group(4).strip()})
    # apparato: differenze tra edizioni a stampa
    app: dict = {}
    # Le intestazioni usano il nome inglese completo ("Romans 14:23", "1 Corinthians 1:1"):
    # il libro si ricava dal nome del file, che è già il codice OSIS.
    head = re.compile(r"^([1-3]?\s?[A-Za-z]+) (\d+):(\d+)$")
    for path in sorted((RAW / "sblgnt" / "apparato").glob("*.txt")):
        osis = path.stem
        if osis not in BY_OSIS:
            continue
        cur = None
        for line in path.read_text("utf-8-sig").splitlines():
            line = line.strip()
            if not line:
                continue
            m = head.match(line)
            if m:
                cur = (osis, int(m.group(2)), m.group(3))
                continue
            if cur:
                body = re.sub(r"^(•\s*|(\d+:)?\d+\s+)", "", line)
                app.setdefault(cur, []).append(parse_app_line(body))
    for (osis, c, n), entries in app.items():
        for v in chapters.get(osis, {}).get(c, {}).get("sblgnt", []):
            if v["n"] == n:
                v["app"] = entries


# ---------------------------------------------------------------- USFM (eBible)
def clean_usfm(s: str, wj: bool = False) -> str:
    """wj=True: conserva le parole di Gesù (\\wj … \\wj*) come \u0003…\u0004 (to_html le rende <span class="wj">)."""
    s = re.sub(r"\\x .*?\\x\*", "", s)                      # rimandi
    s = re.sub(r"\\f .*?\\f\*", "", s)                      # note
    s = re.sub(r"\\(vp|va|ca) .*?\\\1\*", "", s)             # numeri «pubblicati» (es. lettere ebraiche): il numero è già nel dato
    s = re.sub(r"\\\+?w ([^|\\]*)(\|[^\\]*)?\\\+?w\*", r"\1", s)   # parole con Strong
    s = s.replace("\\add ", "\u0001").replace("\\add*", "\u0002")   # parole aggiunte
    if wj:
        s = re.sub(r"\\\+?wj\*", "\u0004", s)                  # parole di Gesù (marcate dall'edizione)
        s = re.sub(r"\\\+?wj\s", "\u0003", s)
    s = re.sub(r"\\\+?[a-z]+[0-9]*\*?", "", s)                # altri marcatori di carattere
    s = re.sub(r"\s+", " ", s).strip()
    return s


def to_html(s: str) -> str:
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    s = s.replace("\u0001", '<i class="add">').replace("\u0002", "</i>")
    if "\u0003" in s or "\u0004" in s:
        # parole di Gesù: ogni pezzo di testo resta bilanciato (una chiusura senza apertura = iniziava prima)
        out, depth = [], 0
        for ch in s:
            if ch == "\u0003":
                if depth == 0:
                    out.append('<span class="wj">')
                depth += 1
            elif ch == "\u0004":
                if depth == 0:
                    out.insert(0, '<span class="wj">')
                    out.append("</span>")
                else:
                    depth -= 1
                    if depth == 0:
                        out.append("</span>")
            else:
                out.append(ch)
        if depth:
            out.append("</span>")
        s = "".join(out).replace('<span class="wj"></span>', "")
        # gli spazi ai bordi restano fuori dal segno
        s = re.sub(r'<span class="wj">(\s+)', r'\1<span class="wj">', s)
        s = re.sub(r'(\s+)</span>', r'</span>\1', s)
        s = re.sub(r"\s+", " ", s).strip()
    return s


# libri della Settanta che le edizioni greche (e chi le segue) codificano diversamente
LXX_ALIAS = {"ESG": "EST", "DAG": "DAN"}   # Ester greca (con le aggiunte), Daniele greco
# libri di un solo capitolo che altre edizioni (Vulgata, Bibbie cattoliche) contano come capitolo di un altro libro:
# Lettera di Geremia = Baruc 6, Susanna = Daniele 13, Bel e il drago = Daniele 14, Salmo 151 = Salmi 151.
# Si collocano lì solo se l'edizione non ha già quel capitolo. Chiavi: codici USFM e nomi OSIS di SWORD.
ADDITIONS = {"LJE": ("Bar", 6), "EpJer": ("Bar", 6), "SUS": ("Dan", 13), "Sus": ("Dan", 13),
             "BEL": ("Dan", 14), "Bel": ("Dan", 14), "PS2": ("Ps", 151), "AddPs": ("Ps", 151)}
add_report: list = []


def merge_additions(ed: str) -> None:
    for key, (osis, chap) in ADDITIONS.items():
        tmp = chapters.pop("~" + key, None)
        if not tmp:
            continue
        verses = [v for c in sorted(tmp) for v in tmp[c].get(ed, [])]
        if not verses:
            continue
        if ed in chapters.get(osis, {}).get(chap, {}):
            add_report.append(f"{ed}: {key} non collocato, {osis} {chap} già presente")
            continue
        chapters.setdefault(osis, {}).setdefault(chap, {})[ed] = verses
        add_report.append(f"{ed}: {key} → {osis} {chap} ({len(verses)} versetti)")


def build_usfm(ed: str) -> None:
    present = set()
    for path in sorted((RAW / ed).glob("*.usfm")):
        m = re.match(r"\\id (\w+)", path.read_text("utf-8-sig")[:200])
        if m:
            present.add(m.group(1))
    for path in sorted((RAW / ed).glob("*.usfm")):
        text = path.read_text("utf-8-sig")
        m = re.match(r"\\id (\w+)", text)
        code = m.group(1) if m else ""
        if code in LXX_ALIAS and LXX_ALIAS[code] not in present:
            code = LXX_ALIAS[code]
        if code in ADDITIONS:
            osis = "~" + code               # libro-aggiunta: collocato dopo (merge_additions)
        elif code not in BY_USFM:
            continue
        else:
            osis = BY_USFM[code][0]
        cap = 0
        # unisce le righe, poi spezza sui marcatori di paragrafo e versetto
        flat = re.sub(r"\n(?!\\)", " ", text)
        # un versetto o un capitolo può iniziare a metà riga: lo porta a capo
        flat = re.sub(r"(?<!\n)\\(v|c) ", r"\n\\\1 ", flat)
        cur = None
        head = None   # titolo di sezione in attesa del versetto che apre la sezione: [titolo, rimandi]
        in_prol = False   # Siracide: dentro il prologo

        def new_verse(n: str, body: str):
            nonlocal cur, head
            cur = {"n": n, "html": to_html(clean_usfm(body, wj=True))}
            if ed in LEMMI or ed in STRONG:
                cur["_raw"] = body
            if head:
                cur["h"] = head
                head = None
            put(osis, cap, ed, cur)

        for line in flat.splitlines():
            line = line.strip()
            if line.startswith("\\c "):
                cap = int(line.split()[1]); cur = None
            elif osis == "Sir" and cap == 0 and line.startswith("\\is"):
                # solo i paragrafi dopo l'intestazione «Prologo» sono il prologo antico; prima può esserci
                # un'introduzione moderna dell'editore, che non fa parte del testo
                in_prol = bool(re.search(r"prolog|prólog|πρόλογ", line, re.I))
            elif osis == "Sir" and cap == 0 and line.startswith("\\ip ") and in_prol:
                # prologo del traduttore greco del Siracide (non numerato): riga iniziale di Siracide 1
                body = clean_usfm(line[4:])
                prol = chapters.get("Sir", {}).get(1, {}).get(ed)
                if body and prol and prol[0].get("lab") == "prol":
                    prol[0]["html"] += " " + to_html(body)
                elif body:
                    put("Sir", 1, ed, {"n": "tit", "lab": "prol", "html": to_html(body)})
            elif line.startswith("\\d"):   # titolo del salmo, non numerato in questa edizione
                body = clean_usfm(line[2:])
                if body:
                    cur = {"n": "tit", "html": to_html(body)}
                    if head:
                        cur["h"], head = head, None
                    put(osis, cap, ed, cur)
            elif line.startswith("\\v "):
                mm = re.match(r"\\v (\S+)\s*(.*)", line)
                new_verse(mm.group(1), mm.group(2))
            elif re.match(r"\\s1? ", line):
                # titolo di sezione dell'edizione: conservato come dato a parte, non nel testo
                t = clean_usfm(re.sub(r"^\\s1?\s*", "", line))
                if t:
                    head = [t, ""]
            elif re.match(r"\\r ", line) and head:
                head[1] = clean_usfm(line[3:]).strip("() ")
            elif re.match(r"\\(s\d?|ms\d?|mt\d?|h|toc\d|r|ide|id|rem|cl|sp)\b", line):
                continue                       # titoli editoriali: non fanno parte del testo
            elif re.match(r"\\(p|q\d?|m|pi\d?|nb|b|li\d?|pc|qc|qr|mi)\b", line):
                rest = re.sub(r"^\\\S+\s*", "", line)
                if rest.startswith("\\v "):
                    mm = re.match(r"\\v (\S+)\s*(.*)", rest)
                    new_verse(mm.group(1), mm.group(2))
                elif rest and cur:
                    cur["html"] = (cur["html"] + " " + to_html(clean_usfm(rest, wj=True))).strip()
                    if "_raw" in cur:
                        cur["_raw"] += " " + rest


def build_sword(src: dict) -> None:
    """Modulo SWORD (CrossWire): numerazione della sua versificazione; solo i libri della nostra griglia."""
    z = RAW / src["id"] / f"{src['origine']['modulo']}.zip"
    if not z.exists():
        print(f"  ATTENZIONE: {src['id']} non scaricato")
        return
    import zipfile as _zf
    with _zf.ZipFile(z) as zz:
        conf = sword.conf_of(zz.read([n for n in zz.namelist() if n.endswith(".conf")][0]).decode("utf-8", "replace"))
    text, rep = sword.read(z, conf)
    if rep["errori"]:
        print(f"  ATTENZIONE {src['id']}: {rep['errori']}")
    n = 0
    for osis, caps in text.items():
        if osis in ADDITIONS:
            key = "~" + osis               # libro-aggiunta (es. Lettera di Geremia): collocato da merge_additions
        elif osis in BY_OSIS:
            key = osis
        else:
            continue                       # altri libri (Odi, Lettera ai Laodicesi, ...): non nella griglia
        for c, vs in caps.items():
            for v, t in vs.items():
                put(key, c, src["id"], {"n": str(v), "html": to_html(t)})
                n += 1
    print(f"  {src['id']}: {n} versetti dal modulo {src['origine']['modulo']} ({rep['versificazione']})")


def split_esdras(ed: str) -> None:
    """Nella Settanta Esdra e Neemia sono un solo libro («2 Esdra», 23 capitoli): 11–23 = Neemia 1–13."""
    ezra = chapters.get("Ezra", {})
    if any(c > 10 and ed in eds for c, eds in ezra.items()) and not any(ed in eds for eds in chapters.get("Neh", {}).values()):
        for c in sorted(c for c in ezra if c > 10):
            vs = ezra[c].pop(ed, None)
            if vs:
                chapters.setdefault("Neh", {}).setdefault(c - 10, {})[ed] = vs
        for c in [c for c, eds in ezra.items() if not eds]:
            del ezra[c]


# ---------------------------------------------------------------- allineamento
def align(sources: list[dict]):
    """Ricolloca ogni versetto nella griglia standard TVTMS, senza cambiarne il numero.

    Ogni versetto riceve:
      n  numero proprio (invariato)      c  capitolo proprio (solo se diverso dallo standard)
      s  versetto standard (riga)        p  1 se occupa solo una parte della riga standard
    Restituisce (capitoli allineati, rapporto pubblico sulla versificazione).
    """
    files = sorted((RAW / "tvtms" / "path").glob("*.txt"))
    report: dict = {"fonte": "TVTMS (STEPBible)", "edizioni": {}}
    if not files:
        print("  ATTENZIONE: TVTMS assente, nessun allineamento")
        return chapters, report
    sections = tvtms.parse(files[0].read_text("utf-8-sig"))
    ov_path = ROOT / "versification_overrides.json"
    overrides = json.loads(ov_path.read_text("utf-8")) if ov_path.exists() else {}
    report["eccezioni"] = {k: v for k, v in overrides.items() if not k.startswith("_")}
    by_code = {tvtms.code_of(u): o for o, u, *_ in BOOKS}
    global unverified
    out: dict = {}
    for s in sources:
        ed = s["id"]
        if s["tipo"] == "dataset":
            continue
        view_data = {}
        for osis, caps in chapters.items():
            code = tvtms.code_of(BY_OSIS[osis][1])
            for c, eds in caps.items():
                if ed in eds:
                    view_data.setdefault(code, {})[c] = eds[ed]
        if not view_data:
            continue
        ov = {sec: o["colonna"] for sec, o in overrides.get(ed, {}).items()}
        mp = tvtms.build_mapping(sections, tvtms.EditionView(view_data, tvtms.word_count,
                                                   tvtms.LENGTH_MARGIN.get(s["lingua"], tvtms.LENGTH_MARGIN_OTHER)), ed, ov,
                                 s.get("versificazione_preferita"))
        moved = 0
        for code, c in mp.unverified:
            unverified.setdefault(by_code[code], {}).setdefault(c, set()).add(ed)
        for code, caps in view_data.items():
            osis = by_code[code]
            for c, verses in caps.items():
                for v in verses:
                    c2, s2, part = mp.to_std.get((code, c, v["n"]), (c, v["n"], False))
                    rec = dict(v, s=s2)
                    if c2 != c:
                        rec["c"] = c
                    if part:
                        rec["p"] = 1
                    if (c2, s2) != (c, v["n"]):
                        moved += 1
                    out.setdefault(osis, {}).setdefault(c2, {}).setdefault(ed, []).append(rec)
        report["edizioni"][ed] = {
            "versetti_ricollocati": moved,
            "tradizioni": dict(sorted({col: sum(1 for x in mp.chosen.values() if x == col)
                                       for col in set(mp.chosen.values())}.items(), key=lambda kv: -kv[1])),
            "non_risolte": [r for r in mp.report if "nessuna colonna" in r],
            "righe_saltate": [r for r in mp.report if "nessuna colonna" not in r and "imposta manualmente" not in r],
        }
        print(f"  allineamento {ed}: {moved} versetti ricollocati, "
              f"{len(report['edizioni'][ed]['non_risolte'])} sezioni non risolte")
    # ordine delle righe dentro ogni capitolo
    key = lambda v: (-1 if v["s"] == tvtms.TITLE else int(v["s"]) if v["s"].isdigit() else 10**6,
                     int(v.get("c", 0)), int(v["n"]) if v["n"].isdigit() else -1)
    for caps in out.values():
        for eds in caps.values():
            for vs in eds.values():
                vs.sort(key=key)
    return out, report


# ---------------------------------------------------------------- output
def main() -> None:
    sources = json.loads((ROOT / "sources.json").read_text("utf-8"))["sources"]
    build_wlc()
    build_sblgnt()
    words = lessico.attach(chapters)   # prima dell'allineamento: usa la numerazione propria
    LEMMI.update(s["id"] for s in sources if s.get("lemmi"))
    STRONG.update(s["id"] for s in sources if s.get("strong"))
    for s in sources:
        if s["origine"]["tipo"] == "ebible" and s["tipo"] != "dataset":
            build_usfm(s["id"])
            split_esdras(s["id"])
            merge_additions(s["id"])
        elif s["origine"]["tipo"] == "crosswire" and s["tipo"] not in ("commento", "dizionario", "opera"):
            build_sword(s)
            merge_additions(s["id"])
        elif s["origine"].get("formato") == "robinson":
            # testi greci di M. A. Robinson (Westcott-Hort): parole già con Strong e analisi
            for osis, caps in robinson.load(RAW / s["id"] / "path").items():
                for c, vs in caps.items():
                    for v, ws in vs.items():
                        put(osis, c, s["id"], {"n": str(v), "html": to_html(" ".join(w for w, _s, _m in ws)),
                                                "_w": [(w, "", st, mo) for w, st, mo in ws]})
    print("aggiunte collocate:", add_report)

    # parole etichettate: estratte prima dell'allineamento (il campo segue il versetto)
    for caps in chapters.values():
        for eds in caps.values():
            for e in (LEMMI | STRONG) & set(eds):
                for v in eds[e]:
                    if "_raw" in v:
                        if e in STRONG:
                            v["_s"] = parole_lib.strong_tokens(v.pop("_raw"))
                        else:
                            v["_w"] = parole_lib.words(v.pop("_raw"))
    aligned, vreport = align(sources)

    # Biblioteca: edizioni caricate su richiesta nel lettore. Escono dai capitoli (e dal calcolo della
    # griglia standard) e vengono scritte a parte, un file per edizione e libro.
    LIB = [s["id"] for s in sources if s.get("biblioteca")]
    lib: dict = {}
    for osis, caps in aligned.items():
        for c, eds in caps.items():
            for e in LIB:
                vs = eds.pop(e, None)
                if vs:
                    for v in vs:
                        v.pop("h", None)
                    lib.setdefault(e, {}).setdefault(osis, {})[c] = vs
    # capitoli che solo le edizioni della biblioteca hanno (es. Ester 11–16 della Vulgata): fuori dalla griglia
    # capitoli che solo le edizioni della biblioteca hanno (deuterocanonici, Ester 11–16 della Vulgata, Daniele 13–14,
    # Salmo 151): restano, con una pagina che mostra solo la biblioteca
    lib_only = [f"{osis} {c}" for osis, caps in aligned.items() for c, eds in caps.items() if c and not eds]
    vreport["capitoli_solo_biblioteca"] = lib_only
    print(f"  capitoli presenti solo nella biblioteca: {len(lib_only)}")

    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "chapters").mkdir(parents=True)
    shutil.copy(ROOT / "sources.json", OUT / "sources.json")

    # riferimenti incrociati sulla griglia standard
    valid = {osis: {c: {v["s"] for vs in eds.values() for v in vs} for c, eds in caps.items()} for osis, caps in aligned.items()}
    xrefs, xrep = xref.load(valid)
    (OUT / "xref.json").write_text(json.dumps(xrep, ensure_ascii=False, indent=1), "utf-8")
    print(f"riferimenti incrociati: tenuti {xrep['tenuti']} su {xrep['righe']}, voto negativo {xrep['voto_negativo']}, "
          f"non validi {xrep['riferimento_non_valido']}")

    # Numero di versetti della griglia standard per capitolo: il più alto attestato da almeno due edizioni.
    # Un versetto oltre quel numero presente in una sola edizione indica una divisione dei versetti che i
    # test TVTMS non hanno riconosciuto: quell'edizione viene segnata "non verificata" in quel capitolo,
    # così il lettore avvisa che le righe possono non corrispondere (es. Diodati Gn 35, Es 35, Qo 12).
    std_count: dict = {}
    extra_rows: list = []
    for osis, caps in aligned.items():
        for c, eds in caps.items():
            if c == 0:
                continue
            seen: dict = {}
            for e, vs in eds.items():
                for v in vs:
                    if v["s"].isdigit():
                        seen.setdefault(int(v["s"]), set()).add(e)
            multi = [n for n, es in seen.items() if len(es) >= 2] or list(seen)
            n = max(multi) if multi else 0
            std_count.setdefault(osis, {})[c] = n
            for e, vs in eds.items():
                if any(v["s"].isdigit() and int(v["s"]) > n for v in vs) and len(eds) > 1:
                    unverified.setdefault(osis, {}).setdefault(c, set()).add(e)
                    extra_rows.append(f"{e} {osis} {c}")
    vreport["righe_oltre_la_griglia"] = extra_rows
    print(f"righe oltre la griglia standard (edizioni segnate non verificate): {extra_rows}")

    # TSK: parole chiave e rimandi (versificazione KJV = griglia standard)
    kjv = []
    for osis, _u, test, *_ in BOOKS:
        if test == "DC":
            continue                       # il TSK copre i 66 libri della KJV
        caps = std_count.get(osis, {})
        # solo i capitoli con testo delle edizioni principali (non Ester 11–16, Daniele 13–14, Salmo 151 della biblioteca)
        n = max((c for c, k in caps.items() if k), default=0)
        kjv.append((osis, [caps.get(c, 0) for c in range(1, n + 1)]))
    (OUT / "versification.json").write_text(json.dumps(vreport, ensure_ascii=False, indent=1), "utf-8")
    tsks, tsko, trep = tsk.load(kjv, valid)
    (OUT / "tsk.json").write_text(json.dumps(trep, ensure_ascii=False, indent=1), "utf-8")
    print(f"TSK: {trep['versetti_con_dati']} versetti, {trep['rimandi']} rimandi, non validi {trep['rimandi_non_validi']}, "
          f"sommari {trep['sommari']} (fuori posto {trep['sommari_fuori_posto']})")

    # titoli di sezione (scelte editoriali, con la fonte): italiano dalla Diodati, spagnolo dalla PDT
    tit_it, n_it = titoli.from_aligned(aligned, "diodati")
    tit_es, rep_es = titoli.from_usfm(RAW / "pdt", BY_USFM, valid, clean_usfm)
    (OUT / "titoli.json").write_text(json.dumps({"it_diodati": n_it, "es_pdt": rep_es}, ensure_ascii=False, indent=1), "utf-8")
    print(f"titoli di sezione: it (Diodati) {n_it}, es (PDT) {rep_es['titoli']}, fuori griglia {len(rep_es['fuori_griglia'])}")

    # audio della Reina-Valera (LibriVox)
    ncap = {osis: (max(c for c in caps if c) if caps else 0) for osis, caps in aligned.items()}
    auds, arep = audio.load(ncap)
    # audio della King James Version (LibriVox, inglese)
    auds_en, arep_en = audio.load_kjv(ncap, RAW / "librivox-kjv" / "catalogo.json")
    (OUT / "audio.json").write_text(json.dumps(arep | {"en": arep_en}, ensure_ascii=False, indent=1), "utf-8")
    print(f"audio LibriVox: {arep['capitoli_con_audio']}/{arep['capitoli_totali']} capitoli, {arep['file']} file")
    print(f"audio LibriVox KJV: {arep_en['capitoli_con_audio']}/{arep_en['capitoli_totali']} capitoli, {arep_en['file']} file")

    # sezioni e canoni di Eusebio
    esecs, etables, erep = eusebio.load(valid)
    (OUT / "eusebio.json").write_text(json.dumps({"sezioni": esecs, "tavole": etables, "rapporto": erep}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"Eusebio: sezioni {erep['sezioni']}, righe dei canoni {erep['righe_canoni']}, fuori griglia {len(erep['fuori_griglia'])}")
    eus_by_ch: dict = {}
    for osis, ss in esecs.items():
        for n, sec in ss.items():
            eus_by_ch.setdefault(osis, {}).setdefault(sec["da"][0], {})[str(sec["da"][1])] = [n, sec["canone"]]

    # testimoni manoscritti (NT)
    gmap = {(osis, v.get("c", c), v["n"]): (c, v["s"])
            for osis, caps in aligned.items() for c, eds in caps.items() for v in eds.get("sblgnt", [])}
    wits, mss, wrep = testimoni.load(valid, gmap)
    (OUT / "manoscritti.json").write_text(json.dumps(mss, ensure_ascii=False, separators=(",", ":")), "utf-8")
    (OUT / "testimoni.json").write_text(json.dumps(wrep, ensure_ascii=False, indent=1), "utf-8")
    print(f"testimoni: {wrep['manoscritti']} manoscritti, {wrep['versetti']} versetti collegati, "
          f"ricollocati {wrep.get('ricollocati', 0)}, fuori griglia {len(wrep['fuori_griglia'])}, senza metadati {len(wrep['senza_metadati'])}")

    index = []
    order = [s["id"] for s in sources]
    for osis, usfm, test, it, es in BOOKS:
        caps = aligned.get(osis, {})
        eds = sorted({e for c in caps.values() for e in c}, key=order.index)
        index.append({"osis": osis, "usfm": usfm, "testamento": test, "nome": {"it": it, "es": es},
                      "capitoli": max(caps) if caps else 0, "edizioni": eds,
                      # ultimo capitolo con testo delle edizioni principali (i capitoli oltre sono solo nella biblioteca)
                      "capitoli_base": max((c for c, e in caps.items() if e), default=0)})
        d = OUT / "chapters" / osis
        d.mkdir()
        # un file per ogni capitolo da 1 all'ultimo, anche vuoto (es. Ester 11 della Vulgata, ricollocato in Ester 1)
        for c in range(1, (max(caps) if caps else 0) + 1):
            eds_ = caps.get(c, {})
            payload = {"book": osis, "chapter": c,
                       "editions": {e: eds_[e] for e in sorted(eds_, key=order.index)}}
            ti = {k: v for k, v in (("it", tit_it.get(osis, {}).get(c)), ("es", tit_es.get(osis, {}).get(c))) if v}
            if ti:
                payload["tit"] = ti
            au = {k: v for k, v in (("es", auds.get(osis, {}).get(c)), ("en", auds_en.get(osis, {}).get(c))) if v}
            if au:
                payload["audio"] = au
            eu = eus_by_ch.get(osis, {}).get(c)
            if eu:
                payload["eus"] = eu
            tk = tsks.get(osis, {}).get(c)
            if tk:
                payload["tsk"] = tk
            to = tsko.get(osis, {}).get(c)
            if to:
                payload["tsko"] = to
            wt = wits.get(osis, {}).get(c)
            if wt:
                payload["wit"] = wt
            xr = xrefs.get(osis, {}).get(c)
            if xr:
                payload["xref"] = xr
            unv = sorted(unverified.get(osis, {}).get(c, set()) & set(eds_), key=order.index)
            if unv:
                payload["non_verificato"] = unv
            (d / f"{c}.json").write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), "utf-8")
    for entry in index:
        entry["biblioteca"] = [e for e in LIB if entry["osis"] in lib.get(e, {})]
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), "utf-8")

    # concordanza: dalla numerazione propria della SBLGNT alla riga della griglia standard
    std = {(osis, v.get("c", c), v["n"]): (c, v["s"])
           for osis, caps in aligned.items() for c, eds in caps.items() for v in eds.get("sblgnt", [])}
    for occs in words["concordanza"].values():
        for o in occs:
            sc, sv = std.get((o[0], o[1], o[2]), (o[1], o[2]))
            if (sc, sv) != (o[1], o[2]):
                o.append([sc, sv])
    lex_stats = lessico.build_lexicon(words["occorrenze"], words["concordanza"], OUT)
    heb_stats = lessico.build_hebrew(aligned, OUT)
    greport = {"morfologia": words["rapporto"], "lessico": lex_stats, "ebraico": heb_stats}
    (OUT / "glosse.json").write_text(json.dumps(greport, ensure_ascii=False, indent=1), "utf-8")

    # biblioteca: data/build/biblioteca/<ed>/<osis>.json = {"c": {cap: [versetti]}, "nv": [capitoli non verificati]}
    # (dopo il lessico: le parole etichettate vengono collegate alle sue voci)
    linker = parole_lib.Linker(json.loads((OUT / "lessico_grc.json").read_text("utf-8")))
    strong_kjv = parole_lib.StrongStats()
    lrep: dict = {}
    for e, bks in lib.items():
        d = OUT / "biblioteca" / e
        d.mkdir(parents=True)
        n = 0
        wst = {"parole": 0, "con_lemma": 0, "con_analisi": 0, "metodi": {}, "versetti_non_allineati": 0, "esempi_non_collegati": {}}
        for osis, caps in bks.items():
            for vs in caps.values():
                for v in vs:
                    st = v.pop("_s", None)
                    if st is not None:
                        strong_kjv.add(e, osis, v, st)
                        continue
                    ws = v.pop("_w", None)
                    if ws is None:
                        continue
                    toks = parole_lib.WORD.findall(re.sub(r"<[^>]+>", "", v.get("html", "")).replace("&amp;", "&"))
                    if len(toks) != len(ws):
                        wst["versetti_non_allineati"] += 1
                        continue
                    out = []
                    for _w, lem, strong, morph in ws:
                        k, how = linker.link(lem, strong)
                        code = parole_lib.robinson(morph)
                        wst["parole"] += 1
                        if k:
                            wst["con_lemma"] += 1
                            wst["metodi"][how] = wst["metodi"].get(how, 0) + 1
                        elif lem or strong:
                            key = lem or strong
                            wst["esempi_non_collegati"][key] = wst["esempi_non_collegati"].get(key, 0) + 1
                        if code:
                            wst["con_analisi"] += 1
                        out.append([k, code])
                    v["w"] = out
            nv = sorted(c for c in caps if e in unverified.get(osis, {}).get(c, set()))
            (d / f"{osis}.json").write_text(json.dumps({"c": {str(c): vs for c, vs in sorted(caps.items()) if c},
                                                        "nv": nv}, ensure_ascii=False, separators=(",", ":")), "utf-8")
            n += sum(len(vs) for vs in caps.values())
        lrep[e] = {"libri": len(bks), "versetti": n,
                   "capitoli_non_verificati": sum(1 for o, caps in bks.items() for c in caps if e in unverified.get(o, {}).get(c, set()))}
        if wst["parole"]:
            wst["esempi_non_collegati"] = dict(sorted(wst["esempi_non_collegati"].items(), key=lambda x: -x[1])[:40])
            lrep[e]["parole"] = wst
            print(f"  parole {e}: {wst['parole']}, collegate al lessico {wst['con_lemma']} ({100 * wst['con_lemma'] / wst['parole']:.1f}%), "
                  f"con analisi {wst['con_analisi']}, metodi {wst['metodi']}, versetti non allineati {wst['versetti_non_allineati']}")
        print(f"  biblioteca {e}: {len(bks)} libri, {n} versetti, non verificati {lrep[e]['capitoli_non_verificati']} capitoli")
    (OUT / "biblioteca.json").write_text(json.dumps(lrep, ensure_ascii=False, indent=1), "utf-8")
    if strong_kjv.n:
        (OUT / "strong_kjv.json").write_text(json.dumps(strong_kjv.result(), ensure_ascii=False, separators=(",", ":")), "utf-8")
        print(f"  numeri Strong: {strong_kjv.report()}")
    print(f"  dizionari di Strong: {strongdict.build(RAW, OUT)}")
    print(f"  LSJ (STEPBible): {lsj.build(OUT)}")
    print(f"  piani di lettura: {piani.build(OUT)}")
    print(f"  luoghi e mappa: {geo.build(RAW, OUT)}")
    print(f"  opere di consultazione: {genbook.build(RAW, OUT, sources)}")
    print(f"  Padri della Chiesa: {padri.build(RAW, OUT, sources)}")
    r = words["rapporto"]
    print(f"lemmi: versetti collegati {r['versetti_collegati']}, diversi dalla v1.2 {len(r['versetti_diversi'])}, "
          f"senza dati {len(r['versetti_senza_dati'])}; lemmi {lex_stats['lemmi']}, con glossa EN {lex_stats['con_glossa_en']}")
    print(f"ebraico: lemmi {heb_stats['lemmi']}, con glossa EN {heb_stats['con_glossa_en']}, "
          f"parole senza numero Strong {heb_stats['parole_senza_numero']}")
    for corpus, st in (("greco", lex_stats), ("ebraico", heb_stats)):
        for lang, x in st["lingue"].items():
            print(f"  glosse {corpus}/{lang}: approvate {x['approvate']}, in lavorazione {x['in_lavorazione']}, problemi {len(x['problemi'])}")

    # controlli
    missing = [b["osis"] for b in index if b["capitoli"] == 0]
    total = sum(len(v) for b in chapters.values() for c in b.values() for v in c.values())
    print(f"libri: {len(index)}  senza testo: {missing}  versetti totali (tutte le edizioni): {total}")
    for e in order:
        n = sum(len(c.get(e, [])) for b in chapters.values() for c in b.values())
        print(f"  {e:10s} {n} versetti")
    # commentari e dizionari storici (dopo la biblioteca: i termini dei versetti vengono dal testo KJV)
    import commenti
    commenti.main()


if __name__ == "__main__":
    main()
