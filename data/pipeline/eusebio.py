"""Sezioni ammoniane e canoni di Eusebio (IV secolo), tabella digitale del progetto hypomnema (MIT).

File: <VANGELO>-sections.txt  = "sezione<TAB>canone<TAB>c.v[-[c.]v]"  (canone vuoto = nessun canone)
      canon-N.txt            = intestazione con i Vangeli della tavola, poi righe di numeri di sezione.
Il canone X elenca i passi propri di un solo Vangelo: si ricava dai file delle sezioni.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "eusebio" / "path"
GOSPELS = {"MAT": "Matt", "MRK": "Mark", "LUK": "Luke", "JHN": "John"}
COL = {"Mt": "Matt", "Mk": "Mark", "Lk": "Luke", "Jn": "John"}
ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
# "1.1-16", "7.45-8.19A", "26.39AB", "3.16B-E" (lettere = parti di versetto), note tra parentesi a parte
RANGE = re.compile(r"^(\d+)\.(\d+)(?:[A-Z]+(?:-[A-Z]+)?)?(?:-(?:(\d+)\.)?(\d+)[A-Z]*)?$")


def load(valid: dict) -> tuple[dict, dict, dict]:
    """Restituisce (sezioni per Vangelo, tavole dei canoni, rapporto).
    sezioni[osis][n] = {"canone": "I".."X" o "", "da": [c, v], "a": [c, v]}
    tavole[i] = {"vangeli": [osis...], "righe": [[n|None, ...], ...]}"""
    rep = {"sezioni": {}, "fuori_griglia": [], "righe_canoni": {}, "assente": False}
    secs: dict = {}
    tables: dict = {}
    if not SRC.exists():
        rep["assente"] = True
        return secs, tables, rep
    for code, osis in GOSPELS.items():
        out = {}
        for line in (SRC / f"{code}-sections.txt").read_text("utf-8").splitlines():
            p = line.split("\t")
            if len(p) != 3 or not p[0].strip().isdigit():
                continue
            raw = p[2].strip()
            note = ""
            notes = re.findall(r"\(([^)]*)\)", raw)
            if notes:
                note = "; ".join(n.strip() for n in notes)
                raw = re.sub(r"\([^)]*\)", "", raw)
            raw = raw.replace(" ", "")
            m = RANGE.match(raw)
            if not m:
                rep["fuori_griglia"].append(f"{osis} §{p[0]}: {p[2]}")
                continue
            c1, v1 = int(m.group(1)), int(m.group(2))
            c2 = int(m.group(3) or c1)
            v2 = int(m.group(4) or v1)
            if str(v1) not in valid.get(osis, {}).get(c1, set()):
                rep["fuori_griglia"].append(f"{osis} §{p[0]}: {p[2]}")
                continue
            can = p[1].strip()
            out[int(p[0])] = {"canone": ROMAN[int(can)] if can.isdigit() and 0 < int(can) <= 10 else "", "da": [c1, v1], "a": [c2, v2]}
            if note:
                out[int(p[0])]["nota"] = note
        secs[osis] = out
        rep["sezioni"][osis] = len(out)
    for i in range(1, 10):
        lines = [l.rstrip("\n").split("\t") for l in (SRC / f"canon-{i}.txt").read_text("utf-8").splitlines() if l.strip()]
        cols = [COL[h.strip()] for h in lines[0]]
        rows = [[int(x) if x.strip().isdigit() else None for x in r] + [None] * (len(cols) - len(r)) for r in lines[1:]]
        tables[i] = {"vangeli": cols, "righe": rows}
        rep["righe_canoni"][ROMAN[i]] = len(rows)
    # canone X: per ogni Vangelo, le sezioni con canone X
    tables[10] = {"vangeli": list(GOSPELS.values()),
                  "propri": {o: [n for n, s in secs[o].items() if s["canone"] == "X"] for o in GOSPELS.values()}}
    rep["righe_canoni"]["X"] = {o: len(v) for o, v in tables[10]["propri"].items()}
    return secs, tables, rep
