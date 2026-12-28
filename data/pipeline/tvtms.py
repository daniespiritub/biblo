"""Allineamento della versificazione con TVTMS (STEPBible / Tyndale House, CC BY 4.0).

Per ogni sezione della versione "Condensed" di TVTMS:
  1. si valutano i TEST di ogni colonna (tradizione) sui dati reali dell'edizione;
  2. la colonna i cui test risultano tutti veri indica la numerazione seguita;
  3. le righe della sezione danno la corrispondenza tra il riferimento proprio
     dell'edizione e il riferimento standard (prima colonna: tradizione inglese/KJV).

Nessun dato TVTMS viene modificato. Le righe che non si lasciano interpretare in
modo univoco vengono saltate e registrate in un rapporto (vedi `report`).
La griglia standard serve solo ad allineare le righe: ogni edizione continua a
mostrare la propria numerazione.
"""
from __future__ import annotations
import re
from dataclasses import dataclass, field

TITLE = "tit"
# Rapporto minimo tra lunghezze perché un test "<" / ">" decida. I test TVTMS sono
# tarati sulle lingue originali e sull'inglese: per le altre lingue si usa un margine.
LENGTH_MARGIN = {"he": 1.0, "grc": 1.0, "en": 1.0}
LENGTH_MARGIN_OTHER = 1.5
WORD = re.compile(r"\w+", re.U)


def code_of(usfm: str) -> str:
    """USFM 'PSA' -> TVTMS 'psa' (confronto senza maiuscole)."""
    return usfm.lower()


# ------------------------------------------------------------------ parsing
@dataclass
class Section:
    name: str
    columns: list[str]
    tests: list[list[str]]                 # per colonna
    rows: list[tuple[str, list[str]]] = field(default_factory=list)


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", s)).strip().lower()


def parse(text: str) -> list[Section]:
    lines = text.split("#DataStart(Condensed)", 1)[1].split("#DataEnd(Condensed)", 1)[0].splitlines()
    sections: list[Section] = []
    cur: Section | None = None
    named_tests: list[tuple[str, list[str]]] = []
    for raw in lines:
        cells = [c.strip() for c in raw.split("\t")]
        while cells and cells[-1] == "":
            cells.pop()
        if not cells or not cells[0] or cells[0].startswith("#") or cells[0].startswith("'"):
            continue
        head = cells[0]
        if head.startswith("$"):
            name = head[1:]
            cols = cells[1:]
            cur = Section(name, cols, [[] for _ in cols])
            named_tests = []
            sections.append(cur)
        elif cur is None:
            continue
        elif head.startswith("TEST"):
            for i, t in enumerate(cells[1:]):
                if i < len(cur.tests) and t:
                    cur.tests[i] += [x.strip() for x in t.split("&") if x.strip()]
        elif head == "BIBLES":
            cur.columns = cells[1:]
            cur.tests = [[] for _ in cur.columns]
            for label, tests in named_tests:
                parts = [_norm(p) for p in label.split("+")]
                for i, col in enumerate(cur.columns):
                    nc = _norm(col)
                    if _norm(label) == nc or nc in parts:
                        cur.tests[i] += tests
        elif not cur.columns and len(cells) >= 2 and cells[1].lstrip().startswith("&"):
            named_tests.append((head, [x.strip() for x in cells[1].split("&") if x.strip()]))
        elif cur.columns and len(cells) >= 2:
            cur.rows.append((head, cells[1:]))
    return [s for s in sections if s.columns and s.rows]


# ------------------------------------------------------------------ riferimenti
REF = re.compile(r"^(?P<b>[1-4]?[A-Za-z]+)\.(?P<c>\d+):(?P<v>Title|\d+)(?P<sub>[a-z]|\.\d+|!\w+)?\*?$", re.I)
RANGE = re.compile(
    r"^(?P<b>[1-4]?[A-Za-z]+)\.(?P<c1>\d+):(?P<v1>Title|\d+)(?P<s1>[a-z]|\.\d+)?\*?"
    r"(?:-(?:(?P<c2>\d+):)?(?P<v2>\d+)(?P<s2>[a-z]|\.\d+)?)?$", re.I)


def expand(ref: str, last_verse) -> list[tuple[str, int, str, bool]] | None:
    """'Psa.3:2-8' -> [(book, c, v, partial), ...]; None se non interpretabile.

    `last_verse(book, chapter)` serve per gli intervalli che attraversano i capitoli.
    `partial` è vero per i sottoversetti (12:17a, 6:1.2): solo una parte del versetto.
    """
    ref = ref.strip()
    if not ref or ref.lower().startswith(("absent", "noverse", "empty")):
        return []
    ref = re.sub(r"\s*\[.*?\]", "", ref).strip()        # annotazioni "[=...]"
    if ";" in ref:                                        # "Num.25:19; 26:1"
        book = ref.split(".", 1)[0]
        out = []
        for part in [p.strip() for p in ref.split(";") if p.strip()]:
            sub = expand(part if "." in part.split(":")[0] else f"{book}.{part}", last_verse)
            if sub is None:
                return None
            out += sub
        return out
    m = RANGE.match(ref.replace(" ", ""))
    if not m:
        return None
    b = m["b"].lower()
    c1 = int(m["c1"])
    if m["v1"].lower() == "title":
        return [(b, c1, TITLE, False)]
    v1 = int(m["v1"])
    partial = bool(m["s1"]) or bool(m["s2"])
    if not m["v2"]:
        return [(b, c1, str(v1), partial)]
    c2 = int(m["c2"]) if m["c2"] else c1
    v2 = int(m["v2"])
    out = []
    for c in range(c1, c2 + 1):
        start = v1 if c == c1 else 1
        end = v2 if c == c2 else last_verse(b, c)
        if end is None or end < start:
            return None
        out += [(b, c, str(v), partial) for v in range(start, end + 1)]
    return out


# ------------------------------------------------------------------ test
class EditionView:
    """Vista di un'edizione per valutare i test: libro TVTMS -> capitoli -> versetti."""

    def __init__(self, chapters_by_code: dict[str, dict[int, list[dict]]], words, margin: float = 1.0):
        self.ch = chapters_by_code
        self.words = words  # funzione: verse dict -> numero di parole
        self.margin = margin  # rapporto minimo perché un confronto di lunghezza decida

    def verses(self, b: str, c: int) -> dict[str, dict]:
        return {v["n"]: v for v in self.ch.get(b, {}).get(c, [])}

    def has_book(self, b: str) -> bool:
        return b in self.ch

    def last(self, b: str, c: int):
        nums = [int(n) for n in self.verses(b, c) if n.isdigit()]
        return max(nums) if nums else None

    def wc(self, b: str, c: int, v: str):
        vv = self.verses(b, c).get(v)
        return self.words(vv) if vv else 0


TEST_REF = re.compile(r"([1-4]?[A-Za-z]+)\.(\d+):(\d+|TextBeforeV1)(\.\d+|[a-z])?", re.I)


def _term(expr: str, ed: EditionView):
    """Valore numerico di un termine come 'Mal.4:5*2' o 'A+B'."""
    total = 0
    for part in expr.split("+"):
        part = part.strip()
        mult = 1
        if "*" in part:
            part, k = part.split("*", 1)
            mult = int(k)
        m = TEST_REF.fullmatch(part)
        if not m:
            raise ValueError(part)
        b, c, v, sub = m[1].lower(), int(m[2]), m[3], m[4]
        if sub and sub not in (".0",):
            return None                      # lunghezza dei sottoversetti: non disponibile
        total += mult * ed.wc(b, c, v)
    return total


def evaluate(test: str, ed: EditionView):
    """True / False / None (non valutabile)."""
    t = test.strip().rstrip(".")
    try:
        if "=" in t:
            left, cond = [x.strip() for x in t.split("=", 1)]
            m = TEST_REF.fullmatch(left)
            if not m:
                return None
            b, c, v, sub = m[1].lower(), int(m[2]), m[3], m[4]
            if not ed.has_book(b):
                return None
            cond = cond.lower()
            if v.lower() == "textbeforev1":
                exists = TITLE in ed.verses(b, c)
                return exists if cond == "exist" else (not exists if cond == "notexist" else None)
            if sub and sub != ".0":
                # sottoversetti: le nostre edizioni non ne hanno
                return False if cond == "exist" else (True if cond == "notexist" else None)
            vs = ed.verses(b, c)
            if cond == "last":
                return ed.last(b, c) == int(v)
            if cond == "exist":
                return bool(vs.get(v)) and ed.wc(b, c, v) > 0
            if cond == "notexist":
                # Lettura pratica: il versetto non c'è o è vuoto. La clausola TVTMS sul
                # versetto precedente renderebbe falso "Psa.9:30=NotExist" proprio nelle
                # Bibbie in cui Sal 9 ha 20 versetti, cioè il caso che il test vuole riconoscere.
                return not (vs.get(v) and ed.wc(b, c, v) > 0)
            return None
        for op in ("<", ">"):
            if op in t:
                a, z = t.split(op, 1)
                x, y = _term(a, ed), _term(z, ed)
                if x is None or y is None:
                    return None
                # I confronti di lunghezza sono pensati con margine per lingue diverse,
                # ma tra italiano/spagnolo e inglese il rapporto può ingannare
                # (es. Fil 1,16-17 nella Diodati). Si decide solo con una differenza netta.
                lo, hi = min(x, y), max(x, y)
                if lo == 0 or hi / lo < ed.margin or hi == lo:
                    return None
                return x < y if op == "<" else x > y
    except (ValueError, IndexError):
        return None
    return None


# ------------------------------------------------------------------ mappa
@dataclass
class Mapping:
    # (book, c, v) proprio -> (c_std, v_std, partial)
    to_std: dict[tuple[str, int, str], tuple[int, str, bool]] = field(default_factory=dict)
    report: list[str] = field(default_factory=list)
    chosen: dict[str, str] = field(default_factory=dict)   # sezione -> colonna
    unverified: set[tuple[str, int]] = field(default_factory=set)   # (libro, capitolo) non verificati


def section_chapters(name: str) -> tuple[str, list[int]]:
    """'Psa.9:1-10:18' -> ('psa', [9, 10]); '2Co.13:12-13' -> ('2co', [13])."""
    book, rest = name.split(".", 1)
    nums = [int(x) for x in re.findall(r"(\d+)[:.]", rest)]
    if not nums:
        return book.lower(), []
    return book.lower(), list(range(min(nums), max(nums) + 1))


# Righe che descrivono testo assente in alcuni manoscritti senza cambiare la numerazione:
# non producono ricollocazioni (es. "PassageMissing Mrk.16:8 | Mrk.16:9 [=Mrk.16:9-20]").
INFO_ROWS = {"passagemissing", "textmaybemissing"}


def build_mapping(sections: list[Section], ed: EditionView, ed_id: str,
                  overrides: dict[str, str] | None = None,
                  prefer: list[str] | None = None) -> Mapping:
    mp = Mapping()
    overrides = overrides or {}
    prefer = prefer or ["English KJV"]
    for s in sections:
        book = s.name.split(".")[0].lower()
        if not ed.has_book(book):
            continue
        if all(kind.strip().lower() in INFO_ROWS for kind, _ in s.rows):
            continue          # la sezione descrive solo testo assente: nessun effetto sulla numerazione
        passing = []
        if s.name in overrides:
            want = overrides[s.name]
            passing = [i for i, c in enumerate(s.columns) if c == want]
            mp.report.append(f"{ed_id} {s.name}: colonna imposta manualmente ({want}), vedi versification_overrides.json")
        else:
            # una colonna è candidata se nessun test è falso e almeno uno è vero
            for i, tests in enumerate(s.tests):
                if not tests:
                    continue
                res = [evaluate(t, ed) for t in tests]
                if False not in res and True in res:
                    passing.append(i)
            # più candidate con numerazioni diverse: si usa la preferenza dichiarata
            # per l'edizione; se non basta, la sezione resta non verificata
            def same(i: int, j: int) -> bool:
                return all((r[1][i] if i < len(r[1]) else "") == (r[1][j] if j < len(r[1]) else "")
                           for r in s.rows)
            if len(passing) > 1 and not all(same(passing[0], j) for j in passing[1:]):
                pref = next(([i] for p in prefer for i in passing if _norm(s.columns[i]) == _norm(p)), [])
                if pref:
                    passing = pref
                else:
                    mp.report.append(f"{ed_id} {s.name}: più tradizioni possibili "
                                     f"({', '.join(s.columns[i] for i in passing)}), nessuna scelta")
                    passing = []
        if not passing:
            mp.report.append(f"{ed_id} {s.name}: nessuna colonna verificata, numerazione lasciata invariata")
            b, caps = section_chapters(s.name)
            for c in caps:
                if ed.verses(b, c):
                    mp.unverified.add((b, c))
            continue
        col = passing[0]
        mp.chosen[s.name] = s.columns[col]
        if col == 0:
            continue                          # già nella numerazione standard
        for kind, cells in s.rows:
            if col >= len(cells) or not cells[0] or kind.strip().lower() in INFO_ROWS:
                continue
            src = expand(cells[col], ed.last)
            std = expand(cells[0], lambda b, c: None)
            am0 = re.match(r"^(\w+)\.(\d+):(\d+)", s.name)
            std_book = cells[0].split(".", 1)[0].lower()
            if src and am0 and std_book != am0.group(1).lower() and std_book not in ("noverse", "absent"):
                # riferimento standard in un altro libro (es. "S3Y.1:1-28" = Cantico dei tre giovani):
                # i versetti propri del capitolo d'inserzione vanno subito dopo il versetto d'inserzione
                for b, c, v, p1 in src:
                    if b.lower() == am0.group(1).lower() and c == int(am0.group(2)) and (b, c, v) not in mp.to_std:
                        mp.to_std[(b, c, v)] = (c, f"{am0.group(3)}+{v}", p1)
                mp.report.append(f"{ed_id} {s.name}: {cells[col]} -> {cells[0]} (altro libro nella numerazione standard)")
                continue
            if src is None or std is None:
                mp.report.append(f"{ed_id} {s.name}: riga '{kind}' non interpretabile: {cells[0]} / {cells[col]}")
                continue
            if not src or not std:
                continue
            if len(src) == len(std):
                pairs = zip(src, std)
            elif len(std) == 1:
                pairs = ((x, std[0]) for x in src)            # più versetti -> uno standard
            elif len(src) == 1:
                pairs = [(src[0], (std[0][0], std[0][1], std[0][2], True))]   # versetto diviso
            else:
                mp.report.append(f"{ed_id} {s.name}: lunghezze diverse in '{kind}': {cells[0]} / {cells[col]}")
                continue
            # punto d'inserzione della sezione (es. "Dan.3:23--4:3" -> capitolo 3, versetto 23)
            am = re.match(r"^(\w+)\.(\d+):(\d+)", s.name)
            for (b, c, v, p1), (b2, c2, v2, p2) in pairs:
                key = (b, c, v)
                if b2.lower() != b.lower():
                    # la numerazione standard (KJV) ne fa un libro a parte (Susanna, Bel, Cantico dei tre giovani):
                    # se il capitolo proprio è nella griglia, righe subito dopo il punto d'inserzione della sezione;
                    # altrimenti (Daniele 13–14) il versetto conserva il proprio numero
                    if am and am.group(1).lower() == b.lower() and int(am.group(2)) == c:
                        mp.to_std[key] = (c, f"{am.group(3)}+{v}", p1)
                    mp.report.append(f"{ed_id} {s.name}: {b}.{c}:{v} -> {b2} (altro libro nella numerazione standard)")
                    continue
                if key in mp.to_std and mp.to_std[key][:2] != (c2, v2):
                    mp.report.append(f"{ed_id} {s.name}: {b}.{c}:{v} già assegnato, riga ignorata")
                    continue
                mp.to_std[key] = (c2, v2, p1 or p2)
        # blocco inserito (es. Daniele 3,24–51 dopo il 23): i versetti propri dello stesso capitolo tra la fine del
        # blocco e il primo versetto ricollocato più avanti (Cantico 3,52–90 prima di 3,91 = 3,24 standard) seguono il blocco
        am1 = re.match(r"^(\w+)\.(\d+):(\d+)", s.name)
        if am1:
            b0, c0, a0 = am1.group(1).lower(), int(am1.group(2)), am1.group(3)
            ins = [int(k[2]) for k, val in mp.to_std.items() if k[0].lower() == b0 and k[1] == c0 and str(val[1]).startswith(a0 + "+") and k[2].isdigit()]
            if ins:
                top = max(ins)
                after = [int(k[2]) for k, val in mp.to_std.items() if k[0].lower() == b0 and k[1] == c0 and k[2].isdigit() and int(k[2]) > top and "+" not in str(val[1])]
                if after:
                    bk = next(k[0] for k in mp.to_std if k[0].lower() == b0)
                    have = ed.verses(bk, c0)
                    for v in range(top + 1, min(after)):
                        if str(v) in have and (bk, c0, str(v)) not in mp.to_std:
                            mp.to_std[(bk, c0, str(v))] = (c0, f"{a0}+{v}", False)
    return mp


def word_count(v: dict) -> int:
    if v.get("tokens"):
        return sum(1 for t in v["tokens"] if t.get("t"))
    s = re.sub(r"<[^>]+>", " ", v.get("html") or v.get("text") or "")
    return len(WORD.findall(s))
