"""Treasury of Scripture Knowledge (c. 1880, pubblico dominio), modulo SWORD di CrossWire.

Il modulo (formato zCom) contiene per ogni versetto della KJV:
  - parole chiave del versetto ("God.", "Let.") seguite dai loro rimandi;
  - note marginali ("Heb. ...", "or, ...");
  - al versetto 1 di ogni capitolo, un sommario del capitolo con i versetti di inizio.

Formato zCom (SWORD): .bzs = indice dei blocchi (offset, dimensione, dimensione espansa; 3 x uint32),
.bzz = blocchi compressi zlib, .bzv = indice dei versetti (blocco uint32, offset uint32, lunghezza uint16).
Ordine dell'indice per testamento: 0 vuoto, 1 intestazione del testamento, poi per ogni libro
un'intestazione e per ogni capitolo un'intestazione seguita dai versetti (versificazione KJV).

Controlli: il numero di voci deve coincidere con la struttura KJV ricavata dalla nostra griglia;
ogni sommario di capitolo deve riferirsi al capitolo in cui si trova; ogni rimando deve esistere.
"""
import re, struct, zipfile, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "tsk" / "TSK.zip"
BASE = "modules/comments/zcom/tsk/"

ABBR = dict(zip(
    "Ge Ex Le Nu De Jos Jud Ru 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Ne Es Job Ps Pr Ec So Isa Jer La Eze Da Ho Joe Am Ob "
    "Jon Mic Na Hab Zep Hag Zec Mal Mt Mr Lu Joh Ac Ro 1Co 2Co Ga Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas "
    "1Pe 2Pe 1Jo 2Jo 3Jo Jude Re".split(),
    "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa "
    "Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor "
    "Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()))

REF_TAG = re.compile(r"<scripRef(?: passage=\"([^\"]*)\")?>(.*?)</scripRef>", re.S)
OT = 39


def _entries(z: zipfile.ZipFile, t: str) -> list[str]:
    bzs, bzv, bzz = (z.read(f"{BASE}{t}.{e}") for e in ("bzs", "bzv", "bzz"))
    blocks = [zlib.decompress(bzz[o:o + s]) for o, s, _u in (struct.unpack("<III", bzs[i:i + 12]) for i in range(0, len(bzs), 12))]
    return [blocks[b][o:o + s].decode("utf-8", "replace") if s else ""
            for b, o, s in (struct.unpack("<IIH", bzv[i:i + 10]) for i in range(0, len(bzv), 10))]


def parse_refs(txt: str, book: str, chap: int) -> list[str]:
    """'Ps 33:6,9; 148:5; Mt 8:3' -> ['Ps.33.6','Ps.33.9','Ps.148.5','Matt.8.3']; i numeri senza libro
    ereditano libro e capitolo del rimando precedente (o del versetto stesso)."""
    out: list[str] = []
    for part in txt.split(";"):
        part = part.strip().rstrip(".")
        if not part:
            continue
        m = re.match(r"^([1-3]?[A-Za-z]+)\s+(.*)$", part)
        if m and m.group(1) in ABBR:
            book, part = ABBR[m.group(1)], m.group(2)
        for item in part.split(","):
            item = item.strip()
            m = re.match(r"^(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?$", item)
            if not m:
                continue
            if m.group(1):
                chap = int(m.group(1))
            v1 = int(m.group(2))
            ref = f"{book}.{chap}.{v1}"
            if m.group(4):
                c2 = int(m.group(3)) if m.group(3) else chap
                ref += f"-{book}.{c2}.{int(m.group(4))}"
                chap = c2
            out.append(ref)
    return out


def clean(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s)).strip()


def load(books: list[tuple[str, list[int]]], valid: dict) -> tuple[dict, dict, dict]:
    """books = [(osis, [versetti per capitolo]), ...] nella versificazione KJV (griglia standard).
    Restituisce tsk[osis][cap][versetto] = [[parola chiave, [rimandi], nota?], ...],
    sommari[osis][cap] = [[versetto, testo], ...] e il rapporto."""
    rep = {"voci": 0, "versetti_con_dati": 0, "rimandi": 0, "rimandi_non_validi": 0, "sommari": 0,
           "sommari_fuori_posto": 0, "esempi_non_validi": [], "assente": False}
    out: dict = {}
    outlines: dict = {}
    if not SRC.exists():
        rep["assente"] = True
        return out, outlines, rep
    z = zipfile.ZipFile(SRC)
    for t, bks in (("ot", books[:OT]), ("nt", books[OT:])):
        ents = _entries(z, t)
        expected = 2 + sum(1 + sum(1 + n for n in vs) for _, vs in bks)
        if len(ents) != expected:
            # la struttura non coincide: non si collega nulla piuttosto che collegare versetti sbagliati
            rep.setdefault("errori", []).append(f"{t}: {len(ents)} voci nel modulo, {expected} attese dalla griglia")
            continue
        i = 2
        for osis, vs in bks:
            i += 1                                   # intestazione del libro
            for c, n in enumerate(vs, start=1):
                i += 1                               # intestazione del capitolo
                for v in range(1, n + 1):
                    raw = ents[i]
                    i += 1
                    rep["voci"] += 1
                    if not raw.strip():
                        continue
                    groups, outline = parse_entry(raw, osis, c, rep, valid)
                    if outline:
                        outlines.setdefault(osis, {})[c] = outline
                    if groups:
                        out.setdefault(osis, {}).setdefault(c, {})[str(v)] = groups
                        rep["versetti_con_dati"] += 1
    return out, outlines, rep


def parse_entry(raw: str, osis: str, c: int, rep: dict, valid: dict):
    segs = [s for s in re.split(r"<br\s*/?>", raw)]
    groups: list = []
    outline: list = []
    cur = None
    for seg in segs:
        if not seg.strip():
            continue
        refs = REF_TAG.findall(seg)
        if refs and all(p for p, _ in refs):
            # sommario del capitolo: <scripRef passage="Ge 1:3">3</scripRef> the light;
            for m in re.finditer(r"<scripRef passage=\"([^\"]*)\">.*?</scripRef>([^<]*)", seg):
                pm = re.match(r"([1-3]?[A-Za-z]+)\s+(\d+):(\d+)", m.group(1))
                if pm and ABBR.get(pm.group(1)) == osis and int(pm.group(2)) == c:
                    outline.append([int(pm.group(3)), clean(m.group(2)).rstrip(";").strip()])
                    rep["sommari"] += 1
                else:
                    rep["sommari_fuori_posto"] += 1
            continue
        if refs:
            text_before = clean(REF_TAG.split(seg)[0]) if not seg.lstrip().startswith("<scripRef") else ""
            if text_before:
                cur = [text_before.rstrip("."), []]
                groups.append(cur)
            if cur is None:
                cur = ["", []]
                groups.append(cur)
            for _p, body in refs:
                for r in parse_refs(clean(body), osis, c):
                    ok = all(_exists(x, valid) for x in r.split("-"))
                    if ok:
                        cur[1].append(r)
                        rep["rimandi"] += 1
                    else:
                        rep["rimandi_non_validi"] += 1
                        if len(rep["esempi_non_validi"]) < 20:
                            rep["esempi_non_validi"].append(f"{osis} {c}: {r}")
            continue
        text = clean(seg)
        # parola chiave, eventualmente seguita da una nota marginale dopo due spazi
        parts = re.split(r"\s{2,}", re.sub(r"<[^>]+>", "", seg).strip(), maxsplit=1)
        key = clean(parts[0])
        note = clean(parts[1]) if len(parts) > 1 else ""
        if re.match(r"^(Heb|Gr|Chal|or|i\.e|that is|Syr|lit)\b", key):
            note, key = text, ""
        if key:
            cur = [key.rstrip("."), []]
            groups.append(cur)
        if note:
            if cur is None:
                cur = ["", []]
                groups.append(cur)
            cur.append(note)
    groups = [g for g in groups if g[1] or len(g) > 2]
    return groups, outline


def _exists(ref: str, valid: dict) -> bool:
    b, c, v = ref.split(".")
    return v in valid.get(b, {}).get(int(c), set())
