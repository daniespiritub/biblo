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
