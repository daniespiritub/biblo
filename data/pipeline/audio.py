"""Audio della Reina-Valera da LibriVox: ogni file audio collegato al capitolo (o ai capitoli) che contiene.

Il titolo dell'audiolibro indica i libri ("Bible (Reina Valera) 19: Salmos", "NT 13-14: 1, 2 Tesalonicenses",
"28-39: Los 12 Profetas Menores"); il titolo di ogni sezione indica i capitoli ("Capítulo 01", "Salmo 001",
"Caps. 1 y 2", "Genesis 1 - 8", "1 Timoteo 2", "Oseas" = libro intero).
Se per un capitolo esistono più registrazioni si sceglie quella più precisa (un file per capitolo).
"""
import json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "librivox" / "catalogo.json"

OT = ["Gen", "Exod", "Lev", "Num", "Deut", "Josh", "Judg", "Ruth", "1Sam", "2Sam", "1Kgs", "2Kgs", "1Chr", "2Chr", "Ezra", "Neh",
      "Esth", "Job", "Ps", "Prov", "Eccl", "Song", "Isa", "Jer", "Lam", "Ezek", "Dan", "Hos", "Joel", "Amos", "Obad", "Jonah",
      "Mic", "Nah", "Hab", "Zeph", "Hag", "Zech", "Mal"]
NT = ["Matt", "Mark", "Luke", "John", "Acts", "Rom", "1Cor", "2Cor", "Gal", "Eph", "Phil", "Col", "1Thess", "2Thess", "1Tim",
      "2Tim", "Titus", "Phlm", "Heb", "Jas", "1Pet", "2Pet", "1John", "2John", "3John", "Jude", "Rev"]
# nomi spagnoli usati nei titoli delle sezioni dei volumi con più libri
ES = {"oseas": "Hos", "joel": "Joel", "amos": "Amos", "abdias": "Obad", "jonas": "Jonah", "miqueas": "Mic", "nahum": "Nah",
      "habacuc": "Hab", "sofonias": "Zeph", "hageo": "Hag", "zacarias": "Zech", "malaquias": "Mal",
      "1 tesalonicenses": "1Thess", "2 tesalonicenses": "2Thess", "1 timoteo": "1Tim", "2 timoteo": "2Tim",
      "1 pedro": "1Pet", "2 pedro": "2Pet", "1 juan": "1John", "2 juan": "2John", "3 juan": "3John"}


def _fold(s: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(ch) != "Mn").strip()


def books_of(title: str) -> list[str]:
    if title.startswith("Primer Libro de los Reyes"):
        return ["1Kgs"]
    m = re.search(r"\)\s*(NT\s+)?(\d+)(?:-(\d+))?:", title)
    if not m:
        return []
    lst = NT if m.group(1) else OT
    a, z = int(m.group(2)), int(m.group(3) or m.group(2))
    return lst[a - 1:z]


def chapters_of(sec_title: str, books: list[str], caps: dict) -> list[tuple[str, int, int]]:
    """[(libro, primo capitolo, ultimo capitolo)] coperti dalla sezione."""
    t = _fold(sec_title).replace("chapters", "capitulos")
    book = books[0] if len(books) == 1 else None
    for name, osis in sorted(ES.items(), key=lambda x: -len(x[0])):
        if t.startswith(name) and osis in books:
            book, t = osis, t[len(name):].strip()
            break
    if book is None:
        return []
    nums = [int(x) for x in re.findall(r"\d+", t)]
    if not nums:                                   # "Oseas", "Filemón": libro intero
        return [(book, 1, caps.get(book, 1))]
    return [(book, nums[0], nums[-1])]             # "Capítulo 3", "Caps. 1 y 2", "Genesis 1 - 8"


def load(caps: dict) -> tuple[dict, dict]:
    """caps[osis] = numero di capitoli. Restituisce audio[osis][cap] = {...} e il rapporto."""
    rep = {"audiolibri": 0, "file": 0, "capitoli_con_audio": 0, "capitoli_totali": sum(caps.values()),
           "sezioni_non_riconosciute": [], "assente": False}
    if not SRC.exists():
        rep["assente"] = True
        return {}, rep
    cands: dict = {}
    for b in json.loads(SRC.read_text("utf-8")):
        bks = books_of(b["title"])
        if not bks:
            rep["sezioni_non_riconosciute"].append(b["title"])
            continue
        rep["audiolibri"] += 1
        for s in b.get("sections", []):
            spans = chapters_of(s["title"], bks, caps)
            if not spans:
                rep["sezioni_non_riconosciute"].append(f"{b['title']}: {s['title']}")
                continue
            rep["file"] += 1
            readers = ", ".join(r["display_name"] for r in s.get("readers", []))
            for osis, c1, c2 in spans:
                for c in range(c1, min(c2, caps.get(osis, c2)) + 1):
                    cands.setdefault(osis, {}).setdefault(c, []).append({
                        "url": s["listen_url"], "da": c1, "a": c2, "lettore": readers,
                        "secondi": int(s.get("playtime") or 0), "pagina": b["url_librivox"], "titolo": b["title"]})
    out: dict = {}
    for osis, cs in cands.items():
        for c, lst in cs.items():
            lst.sort(key=lambda x: (x["a"] - x["da"], x["titolo"]))   # prima il file più preciso
            out.setdefault(osis, {})[c] = lst[0]
            rep["capitoli_con_audio"] += 1
    return out, rep


# ---------------------------------------------------------------- King James Version (LibriVox, inglese)
# Titoli: "Bible (KJV) 04: Numbers", "Bible (KJV) NT 23-25: 1, 2, & 3 John", "Bible (KJV), Complete",
# "Bible (KJV) Apocrypha/Deuterocanon: Book of Tobit". Sezioni: "Chapter 01", "01 - Chapters 1-2", "1 - 1 John 1",
# "Chapter 01 - Psalms 1 - 5", "Genesis Ch. 1 - 14", "04 - Joel" (libro intero). "Part One" e simili: non riconosciute.
EN = {"genesis": "Gen", "exodus": "Exod", "leviticus": "Lev", "numbers": "Num", "deuteronomy": "Deut", "joshua": "Josh",
      "judges": "Judg", "ruth": "Ruth", "1 samuel": "1Sam", "2 samuel": "2Sam", "1 kings": "1Kgs", "2 kings": "2Kgs",
      "1 chronicles": "1Chr", "2 chronicles": "2Chr", "ezra": "Ezra", "nehemiah": "Neh", "esther": "Esth", "job": "Job",
      "psalms": "Ps", "psalm": "Ps", "proverbs": "Prov", "ecclesiastes": "Eccl", "song of solomon": "Song", "song of songs": "Song",
      "isaiah": "Isa", "jeremiah": "Jer", "lamentations": "Lam", "ezekiel": "Ezek", "daniel": "Dan", "hosea": "Hos", "joel": "Joel",
      "amos": "Amos", "obadiah": "Obad", "jonah": "Jonah", "micah": "Mic", "nahum": "Nah", "habakkuk": "Hab", "zephaniah": "Zeph",
      "haggai": "Hag", "zechariah": "Zech", "malachi": "Mal", "matthew": "Matt", "mark": "Mark", "luke": "Luke", "john": "John",
      "acts": "Acts", "romans": "Rom", "1 corinthians": "1Cor", "2 corinthians": "2Cor", "galatians": "Gal", "ephesians": "Eph",
      "philippians": "Phil", "phillippians": "Phil", "phillipians": "Phil", "colossians": "Col", "1 thessalonians": "1Thess", "2 thessalonians": "2Thess",
      "1 timothy": "1Tim", "2 timothy": "2Tim", "titus": "Titus", "philemon": "Phlm", "hebrews": "Heb", "james": "Jas",
      "1 peter": "1Pet", "2 peter": "2Pet", "1 john": "1John", "2 john": "2John", "3 john": "3John", "jude": "Jude",
      "revelation": "Rev", "tobit": "Tob", "judith": "Jdt", "wisdom of solomon": "Wis", "1 maccabees": "1Macc",
      "2 maccabees": "2Macc", "prayer of manasseh": "PrMan", "prayer of manasses": "PrMan"}
EN_SORTED = sorted(EN.items(), key=lambda x: -len(x[0]))


def _en_name(t: str) -> tuple[str | None, str]:
    t = re.sub(r"^(the\s+)?(book\s+of\s+)?", "", t)
    for name, osis in EN_SORTED:
        if t == name or t.startswith(name + " ") or t.startswith(name + ","):
            return osis, t[len(name):]
    return None, t


def books_of_en(title: str) -> list[str]:
    t = _fold(title)
    if "complete" in t:
        return OT + NT
    m = re.search(r"\)\s*(nt\s+)?(\d+)(?:-(\d+))?:", t)
    if m:
        lst = NT if m.group(1) else OT
        a, z = int(m.group(2)), int(m.group(3) or m.group(2))
        return lst[a - 1:z] if a >= 1 else []
    m = re.search(r"apocrypha/deuterocanon:\s*(.*)$", t)
    if m:
        osis, _ = _en_name(m.group(1).strip())
        return [osis] if osis else []
    return []


def chapters_of_en(sec_title: str, books: list[str], caps: dict) -> list[tuple[str, int, int]]:
    t = _fold(sec_title or "")
    t = re.sub(r"^(chapter\s+)?\d+\s*-\s*(?=.*[a-z])", "", t).strip()     # numerazione della sezione: "01 - ", "Chapter 01 - "
    osis, rest = _en_name(t)
    if osis and osis not in books:
        return []
    book = osis or (books[0] if len(books) == 1 else None)
    if book is None:
        return []
    if osis is None:
        rest = t
    if re.search(r"\b(part|introduction|preface|prologue)\b", rest):
        return []
    nums = [int(x) for x in re.findall(r"\d+", rest)]
    if not nums:
        if osis is None and rest and not re.fullmatch(r"(chapters?|ch\.?)?", rest.strip()):
            return []                                      # titolo senza numeri che non è il nome del libro
        return [(book, 1, caps.get(book, 1))]
    return [(book, nums[0], nums[-1])]


def load_kjv(caps: dict, src: Path) -> tuple[dict, dict]:
    """Come load(), per il catalogo LibriVox della KJV."""
    rep = {"audiolibri": 0, "file": 0, "capitoli_con_audio": 0, "capitoli_totali": sum(caps.values()),
           "sezioni_non_riconosciute": [], "assente": False}
    if not src.exists():
        rep["assente"] = True
        return {}, rep
    cands: dict = {}
    for b in json.loads(src.read_text("utf-8")):
        bks = books_of_en(b["title"])
        if not bks:
            rep["sezioni_non_riconosciute"].append(b["title"])
            continue
        rep["audiolibri"] += 1
        for s in b.get("sections", []):
            spans = chapters_of_en(s["title"], bks, caps)
            if not spans:
                rep["sezioni_non_riconosciute"].append(f"{b['title']}: {s['title']}")
                continue
            rep["file"] += 1
            readers = ", ".join(r["display_name"] for r in s.get("readers", []))
            for osis, c1, c2 in spans:
                for c in range(c1, min(c2, caps.get(osis, c2)) + 1):
                    cands.setdefault(osis, {}).setdefault(c, []).append({
                        "url": s["listen_url"], "da": c1, "a": c2, "lettore": readers,
                        "secondi": int(s.get("playtime") or 0), "pagina": b["url_librivox"], "titolo": b["title"]})
    out: dict = {}
    for osis, cs in cands.items():
        for c, lst in cs.items():
            # prima il file più preciso; a parità, non la lettura «drammatica» né il volume completo
            lst.sort(key=lambda x: (x["a"] - x["da"], "dramatic" in x["titolo"].lower(), "complete" in x["titolo"].lower(), x["titolo"]))
            out.setdefault(osis, {})[c] = lst[0]
            rep["capitoli_con_audio"] += 1
    return out, rep
