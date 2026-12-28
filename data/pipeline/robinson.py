"""Testi greci di Maurice A. Robinson (github.com/byztxt) nel suo formato «parsed» (.UWH ecc.).

Formato: «1:1 en 1722 {PREP} arch 746 {N-DSF} …»: parola in traslitterazione ASCII, numero Strong (più un
eventuale numero di tempo verbale 5xxx), analisi di Robinson tra graffe. Nel Westcott-Hort:
  | A | B |   = lettura del testo | lettura al margine: si mostra A (le letture marginali non sono ancora mostrate);
  [ … ]      = parole considerate dubbie dagli editori: le parentesi restano nel testo, come nell'edizione.
Traslitterazione: q=θ, c=χ, y=ψ, x=ξ, w=ω, v=ς finale.
"""
import re
from pathlib import Path

TR = dict(zip("abgdezhqiklmnxoprstufcywv", "αβγδεζηθικλμνξοπρστυφχψως"))
BOOK = {"MT": "Matt", "MR": "Mark", "LU": "Luke", "JOH": "John", "AC": "Acts", "RO": "Rom", "1CO": "1Cor", "2CO": "2Cor",
        "GA": "Gal", "EPH": "Eph", "PHP": "Phil", "COL": "Col", "1TH": "1Thess", "2TH": "2Thess", "1TI": "1Tim", "2TI": "2Tim",
        "TIT": "Titus", "PHM": "Phlm", "HEB": "Heb", "JAS": "Jas", "1PE": "1Pet", "2PE": "2Pet", "1JO": "1John", "2JO": "2John",
        "3JO": "3John", "JUDE": "Jude", "RE": "Rev"}


def greek(w: str) -> str:
    g = "".join(TR.get(ch, ch) for ch in w.lower())
    return re.sub(r"σ(?=$|[^α-ω])", "ς", g)


def text_only(body: str) -> str:
    """Tiene la lettura del testo in «| A | B |»."""
    return re.sub(r"\|([^|]*)\|([^|]*)\|", r"\1", body)


def parse_book(text: str) -> dict:
    """{cap: {versetto: [(parola greca con eventuali parentesi, strong, morph)]}}"""
    out: dict = {}
    text = re.sub(r"[<>]", " ", text)
    parts = re.split(r"(?:(?<=\s)|^)(\d+):(\d+)(?=\s)", text)
    for i in range(1, len(parts) - 2, 3):
        c, v, body = int(parts[i]), int(parts[i + 1]), text_only(parts[i + 2])
        toks = re.findall(r"\[?[A-Za-z]+\]?|\d+|\{[^}]*\}", body)
        words: list = []
        for t in toks:
            if t.startswith("{"):
                if words:
                    words[-1][2] = t.strip("{} ")
            elif t.isdigit():
                # il primo numero dopo la parola è lo Strong; il secondo (5xxx) è il codice del tempo verbale
                if words and not words[-1][1]:
                    words[-1][1] = "G" + t
            else:
                core = re.sub(r"[\[\]]", "", t)
                words.append([t.replace(core, greek(core)), "", ""])
        out.setdefault(c, {})[v] = [tuple(w) for w in words]
    return out


def load(folder: Path) -> dict:
    """{osis: {cap: {versetto: [...]}}} da tutti i file .UWH della cartella."""
    res: dict = {}
    for f in sorted(folder.glob("*.UWH")):
        osis = BOOK.get(f.stem.upper())
        if osis:
            res[osis] = parse_book(f.read_text("latin-1"))
    return res
