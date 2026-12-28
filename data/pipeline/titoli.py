"""Titoli di sezione: scelte editoriali delle edizioni, mostrate come tali (con la fonte), mai come testo.

  - italiano: titoli (\\s1) e rimandi ai paralleli (\\r) della Diodati di eBible, già letti da build_usfm
    e agganciati al versetto che apre la sezione (campo "h"); qui si riportano sulla griglia standard;
  - spagnolo: titoli della traduzione «Palabra de Dios para ti» (CC BY 4.0), solo i titoli.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BS = chr(92)


def _plain(clean, s: str) -> str:
    return clean(s).replace("\u0001", "").replace("\u0002", "").strip()


def from_aligned(aligned: dict, ed: str) -> tuple[dict, int]:
    """Titoli agganciati ai versetti dell'edizione ed, riportati alla riga standard. Toglie il campo "h"."""
    out: dict = {}
    n = 0
    for osis, caps in aligned.items():
        for c, eds in caps.items():
            for v in eds.get(ed, []):
                h = v.pop("h", None)
                if h:
                    out.setdefault(osis, {}).setdefault(c, {})[v["s"]] = h if h[1] else [h[0]]
                    n += 1
    return out, n


def from_usfm(folder: Path, by_usfm: dict, valid: dict, clean) -> tuple[dict, dict]:
    """Titoli \\s1 di un'edizione USFM usata solo per i titoli; numerazione = griglia standard (verificata)."""
    out: dict = {}
    rep = {"titoli": 0, "fuori_griglia": []}
    for path in sorted(folder.glob("*.usfm")):
        text = path.read_text("utf-8-sig")
        m = re.match(re.escape(BS) + r"id (\w+)", text)
        if not m or m.group(1) not in by_usfm:
            continue
        osis = by_usfm[m.group(1)][0]
        cap, head = 0, None
        for line in text.splitlines():
            line = line.strip()
            if line.startswith(BS + "c "):
                cap = int(line.split()[1])
            elif re.match(re.escape(BS) + r"s1? ", line):
                t = _plain(clean, re.sub(r"^" + re.escape(BS) + r"s1?\s*", "", line))
                head = t or head
            elif head:
                mv = re.search(re.escape(BS) + r"v (\d+)", line)
                if mv:
                    v = mv.group(1)
                    if v in valid.get(osis, {}).get(cap, set()):
                        out.setdefault(osis, {}).setdefault(cap, {})[v] = [head]
                        rep["titoli"] += 1
                    else:
                        rep["fuori_griglia"].append(f"{osis} {cap}:{v} {head}")
                    head = None
    return out, rep
