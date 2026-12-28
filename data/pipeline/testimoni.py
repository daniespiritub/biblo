"""Testimoni manoscritti del Nuovo Testamento: trascrizioni CNTR (classe 1) + metadati NTVMR.

Fonti:
  - CNTR, Electronic Transcriptions (Alan Bunning, CC BY-SA 4.0): un file per manoscritto,
    una riga per versetto: "BBCCCVVV testo-in-MES" (BB 40 = Matteo ... 66 = Apocalisse).
    Il testo usa il Manuscript Encoding Specification (CNTR Technical Reference, §1.2):
      \\ | /  salto di pagina/colonna/riga (seguiti da un numero = unità saltate)
      &  lacuna nella riga (numero = caratteri mancanti)   *  lacuna di testo ignoto
      %  dopo una lettera: danneggiata   ^  dopo una lettera: mancante, integrata dal contesto
      ~  parola integrata   +  parola integrata "vid" (molto probabile)   = nomina sacra   $ numerale
      x{..} lezione originale non corretta, {..} correzione del primo scriba, a{..} b{..} scribi successivi
      riga "-" / "+" = versetto assente / presente ("~" aggiunto = per vid)
  - Metadati (Zenodo 10.5281/zenodo.15789063, CC BY 4.0, da NTVMR): docID e secolo.

Regola: si riporta ciò che le fonti dicono; il versetto è collegato alla griglia standard
solo se esiste; le eccezioni finiscono nel rapporto.
"""
import csv, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
NT_ORDER = ["Matt", "Mark", "Luke", "John", "Acts", "Rom", "1Cor", "2Cor", "Gal", "Eph", "Phil", "Col",
            "1Thess", "2Thess", "1Tim", "2Tim", "Titus", "Phlm", "Heb", "Jas", "1Pet", "2Pet", "1John",
            "2John", "3John", "Jude", "Rev"]
LINE = re.compile(r"^(\d{2})(\d{3})(\d{3})\s?(.*)$")
LETTER = re.compile(r"[Ͱ-Ͽἀ-῿⳨�¯]")

# Nomi tradizionali dei grandi codici (denominazioni d'uso comune, non dati di una fonte)
NAMES = {"01": "Codex Sinaiticus", "02": "Codex Alexandrinus", "03": "Codex Vaticanus", "04": "Codex Ephraemi rescriptus",
         "05": "Codex Bezae", "029": "Codex Borgianus", "032": "Codex Washingtonianus"}

ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}


def century_key(c: str) -> float:
    """'III (A)' -> 3.0; 'II/III' -> 2.5; 'um 200' -> 2.0; sconosciuto -> 99. (Ordinamento: si preferiscono gli anni.)"""
    if not c:
        return 99
    m = re.match(r"um (\d+)", c)
    if m:
        return int(m.group(1)) / 100
    parts = re.findall(r"\b([IVX]+)\b", c)
    nums = [ROMAN[p] for p in parts if p in ROMAN]
    return sum(nums) / len(nums) if nums else 99


def load_meta() -> dict:
    """Schede del catalogo INTF (data/raw/ntvmr/<sigla>.xml): docID, datazione, istituzioni."""
    import xml.etree.ElementTree as ET
    out: dict = {}
    for f in sorted((RAW / "ntvmr").glob("*.xml")):
        try:
            root = ET.fromstring(f.read_text("utf-8"))
        except ET.ParseError:
            continue
        m = root.find("manuscript")
        if m is None:
            continue
        oy = m.find("originYear")
        e = {"docID": m.get("docID", ""), "secolo": (oy.text or "").strip() if oy is not None else m.get("orig", ""),
             "anni": [oy.get("early"), oy.get("late")] if oy is not None else [], "luoghi": []}
        for si in m.iter("shelfInstance"):
            inst = si.find("institution")
            if inst is None:
                continue
            e["luoghi"].append({"ist": (inst.get("name") or "").strip(), "citta": (inst.get("place") or "").strip(),
                                "segn": (si.get("shelfNumber") or "").strip(), "url": inst.get("url") or ""})
        out[f.stem] = e
    return out


def letters_stats(mes: str) -> tuple[int, int]:
    """(lettere leggibili, lettere integrate) nel testo principale.
    Le lezioni alternative x{..}, a{..}, b{..} non si contano; il blocco {..} del primo scriba sì."""
    s = re.sub(r"[xab]\{[^}]*\}", " ", mes)
    s = s.replace("{", " ").replace("}", " ")
    s = re.sub(r"[\\|/&*]\d*", " ", s)
    seen = sup = 0
    for word in s.split():
        whole = word[0] in "~+" and "^" not in word
        chars = list(word)
        for i, ch in enumerate(chars):
            if not LETTER.match(ch):
                continue
            missing = whole or (i + 1 < len(chars) and chars[i + 1] == "^")
            if missing:
                sup += 1
            else:
                seen += 1
    return seen, sup


def load(valid: dict, greek_map: dict) -> tuple[dict, dict, dict]:
    """valid[osis][cap] = set dei versetti della griglia standard.
    greek_map[(osis, cap, versetto)] = (cap, versetto) standard: la numerazione greca della SBLGNT
    allineata con TVTMS. Il CNTR numera come le edizioni greche (NA/SBLGNT), quindi si usa la stessa
    corrispondenza (es. Ap 12,18 -> 13,1; 3 Gv 15 -> 14); altrimenti il numero resta invariato.
    Restituisce wit[osis][cap][versetto] = [[ms, mes]], il riepilogo per manoscritto e il rapporto."""
    meta = load_meta()
    files = sorted((RAW / "cntr" / "path").glob("*.txt"))
    wit: dict = {}
    mss: dict = {}
    rep = {"manoscritti": len(files), "versetti": 0, "fuori_griglia": [], "senza_metadati": []}
    for f in files:
        ms = f.stem
        m = meta.get(ms, {})
        info = {"id": ms, "secolo": m.get("secolo", ""), "anni": m.get("anni", []), "luoghi": m.get("luoghi", []),
                "docID": m.get("docID", ""), "nome": NAMES.get(ms, ""),
                "versetti": 0, "assenti": [], "libri": {}, "lettere": [0, 0]}
        if not m:
            rep["senza_metadati"].append(ms)
        for line in f.read_text("utf-8-sig").splitlines():
            mm = LINE.match(line.strip())
            if not mm:
                continue
            bi, c, v, text = int(mm.group(1)), int(mm.group(2)), int(mm.group(3)), mm.group(4).strip()
            if not 40 <= bi <= 66:
                continue
            osis = NT_ORDER[bi - 40]
            sc, sv = greek_map.get((osis, c, str(v)), (c, str(v)))
            if sv not in valid.get(osis, {}).get(sc, set()):
                rep["fuori_griglia"].append(f"{ms} {osis} {c}:{v}")
                continue
            entry = [ms, text] if (sc, sv) == (c, str(v)) else [ms, text, f"{c},{v}"]
            if (sc, sv) != (c, str(v)):
                rep.setdefault("ricollocati", 0)
                rep["ricollocati"] += 1
            wit.setdefault(osis, {}).setdefault(sc, {}).setdefault(sv, []).append(entry)
            rep["versetti"] += 1
            info["versetti"] += 1
            info["libri"].setdefault(osis, []).append([c, v, 0 if text.startswith("-") else 1])
            if text in ("-", "-~"):
                info["assenti"].append([osis, c, v, text == "-~"])
            else:
                a, b = letters_stats(text)
                info["lettere"][0] += a
                info["lettere"][1] += b
        mss[ms] = info
    # ordine nei pannelli: per secolo, poi per sigla
    def age(i):
        a = i.get("anni") or []
        if len(a) == 2 and a[0] and a[1]:
            return (int(a[0]) + int(a[1])) / 2
        return century_key(i["secolo"]) * 100
    order = {ms: (age(i), ms) for ms, i in mss.items()}
    for caps in wit.values():
        for vs in caps.values():
            for lst in vs.values():
                lst.sort(key=lambda x: order[x[0]])
    return wit, mss, rep
