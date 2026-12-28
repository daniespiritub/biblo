"""Riferimenti incrociati OpenBible.info (CC BY 4.0, in gran parte dal Treasury of Scripture Knowledge).

Formato della fonte: "Da<TAB>A<TAB>Voti", riferimenti OSIS ("Gen.1.1", "Prov.8.22-Prov.8.30")
nella numerazione inglese, che è la stessa della nostra griglia standard (TVTMS, colonna English KJV).

Regole:
  - i rimandi con voto negativo (rifiutati dagli utenti) sono esclusi;
  - un rimando viene tenuto solo se origine e destinazione esistono nella griglia standard;
  - nessun rimando viene aggiunto, modificato o riordinato a mano: l'ordine è per voti.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "openbible" / "cross_references.txt"
REF = re.compile(r"^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$")


def parse_ref(r: str):
    m = REF.match(r)
    return (m.group(1), int(m.group(2)), int(m.group(3))) if m else None


def load(valid: dict) -> tuple[dict, dict]:
    """valid[osis][cap] = set dei versetti standard (stringhe) presenti nella griglia.
    Restituisce xref[osis][cap][versetto] = [[destinazione, voti], ...] e il rapporto."""
    rep = {"righe": 0, "tenuti": 0, "voto_negativo": 0, "riferimento_non_valido": 0, "esempi_non_validi": []}
    out: dict = {}
    if not SRC.exists():
        rep["assente"] = True
        return out, rep

    def ok(t) -> bool:
        return bool(t) and str(t[2]) in valid.get(t[0], {}).get(t[1], set())

    for line in SRC.read_text("utf-8").splitlines()[1:]:
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        rep["righe"] += 1
        a, b, votes = parts[0], parts[1], int(parts[2])
        if votes < 0:
            rep["voto_negativo"] += 1
            continue
        src = parse_ref(a)
        ends = [parse_ref(x) for x in b.split("-")]
        if not ok(src) or not all(ok(e) for e in ends):
            rep["riferimento_non_valido"] += 1
            if len(rep["esempi_non_validi"]) < 20:
                rep["esempi_non_validi"].append(line)
            continue
        out.setdefault(src[0], {}).setdefault(src[1], {}).setdefault(str(src[2]), []).append([b, votes])
        rep["tenuti"] += 1
    for caps in out.values():
        for vs in caps.values():
            for lst in vs.values():
                lst.sort(key=lambda x: -x[1])
    return out, rep
