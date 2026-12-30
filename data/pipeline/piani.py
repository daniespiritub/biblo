"""Piani di lettura con letture fissate da una fonte (non calcolate dall'elenco dei capitoli).

  - mccheyne: calendario di R. M. M'Cheyne (1842), riferimenti da edginet.org (raw/mccheyne/day000..364.xml).
Uscita: data/build/piani.json = { "mccheyne": [ giorno: [ [osis, cap, vers, cap fine, vers fine], ... ] ] }
(vers = 0: capitolo intero). Il 29 febbraio non ha letture: 365 giorni.
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EN = {"Genesis": "Gen", "Exodus": "Exod", "Leviticus": "Lev", "Numbers": "Num", "Deuteronomy": "Deut", "Joshua": "Josh",
      "Judges": "Judg", "Ruth": "Ruth", "1 Samuel": "1Sam", "2 Samuel": "2Sam", "1 Kings": "1Kgs", "2 Kings": "2Kgs",
      "1 Chronicles": "1Chr", "2 Chronicles": "2Chr", "Ezra": "Ezra", "Nehemiah": "Neh", "Esther": "Esth", "Job": "Job",
      "Psalms": "Ps", "Proverbs": "Prov", "Ecclesiastes": "Eccl", "Song of Songs": "Song", "Isaiah": "Isa", "Jeremiah": "Jer",
      "Lamentations": "Lam", "Ezekiel": "Ezek", "Daniel": "Dan", "Hosea": "Hos", "Joel": "Joel", "Amos": "Amos",
      "Obadiah": "Obad", "Jonah": "Jonah", "Micah": "Mic", "Nahum": "Nah", "Habakkuk": "Hab", "Zephaniah": "Zeph",
      "Haggai": "Hag", "Zechariah": "Zech", "Malachi": "Mal", "Matthew": "Matt", "Mark": "Mark", "Luke": "Luke", "John": "John",
      "Acts": "Acts", "Romans": "Rom", "1 Corinthians": "1Cor", "2 Corinthians": "2Cor", "Galatians": "Gal", "Ephesians": "Eph",
      "Philippians": "Phil", "Colossians": "Col", "1 Thessalonians": "1Thess", "2 Thessalonians": "2Thess", "1 Timothy": "1Tim",
      "2 Timothy": "2Tim", "Titus": "Titus", "Philemon": "Phlm", "Hebrews": "Heb", "James": "Jas", "1 Peter": "1Pet",
      "2 Peter": "2Pet", "1 John": "1John", "2 John": "2John", "3 John": "3John", "Jude": "Jude", "Revelation": "Rev"}


def parse(ref: str) -> list:
    """'Psalms 119:1-24' -> [['Ps',119,1,119,24]]; 'Deuteronomy 27:1-28:19'; 'Genesis 1-2'; 'Jeremiah 36,45'."""
    m = re.match(r"^(.+?) (\d[\d:,\- ]*)$", ref.strip())
    if not m or m.group(1) not in EN:
        raise ValueError(ref)
    b, rest = EN[m.group(1)], m.group(2).replace(" ", "")
    out = []
    for part in rest.split(","):
        a, _, z = part.partition("-")
        c1, _, v1 = a.partition(":")
        c1, v1 = int(c1), int(v1 or 0)
        if not z:
            c2, v2 = c1, v1
        elif ":" in z:
            c2, v2 = (int(x) for x in z.split(":"))
        elif v1:
            c2, v2 = c1, int(z)
        else:
            c2, v2 = int(z), 0
        out.append([b, c1, v1, c2, v2])
    return out


def mccheyne() -> list:
    days = []
    for d in range(365):
        body = (ROOT / "raw" / "mccheyne" / f"day{d:03d}.xml").read_text("utf-8")
        refs = re.findall(r'<reading class="(?:family|secret)">.*?<reference>(.*?)</reference>', body, re.S)
        if len(refs) != 4:
            raise ValueError(f"giorno {d}: {refs}")
        days.append([r for x in refs for r in parse(x)])
    return days


# ---------------------------------------------------------------- piani da una sequenza di passi (es. Townsend)
def verse_counts(out: Path) -> dict:
    """versetti per capitolo (KJV di eBible, numerazione propria): {(osis, cap): n}"""
    vc = {}
    for f in (out / "biblioteca" / "eng-kjv").glob("*.json"):
        for c, vs in json.loads(f.read_text("utf-8"))["c"].items():
            n = [int(v["n"]) for v in vs if str(v.get("n", "")).isdigit() and "c" not in v]
            if n:
                vc[(f.stem, int(c))] = max(n)
    return vc


def from_sequence(rows: list, vc: dict, days: int = 365) -> list:
    """rows = [(osis, c1, v1, c2, v2)] nell'ordine voluto (v = 0: capitolo intero). Si spezzano solo ai confini di
    capitolo e si distribuiscono sui giorni in modo che ogni giorno abbia circa lo stesso numero di versetti."""
    pieces = []                                    # (osis, c, v1, v2, versetti)
    for b, c1, v1, c2, v2 in rows:
        for c in range(c1, c2 + 1):
            last = vc.get((b, c), 0)
            a = v1 if (c == c1 and v1) else 1
            z = v2 if (c == c2 and v2) else last
            if last and z >= a:
                pieces.append((b, c, a, z, z - a + 1, last))
    total = sum(p[4] for p in pieces)
    out, cur, acc = [[] for _ in range(days)], 0, 0
    for p in pieces:
        d = min(days - 1, int((acc + p[4] / 2) * days / total))
        out[d].append(p)
        acc += p[4]
    # pezzi consecutivi dello stesso libro nello stesso giorno: un solo riferimento.
    # Versetti (v) solo se il riferimento non copre capitoli interi: «Gen 2,1-3», «Gen 4,26–7,4», «Gen 1–3».
    res = []
    for day in out:
        refs = []   # [libro, cap1, vers1, cap2, vers2, ultimo versetto di cap2]
        for b, c, a, z, _n, last in day:
            r = refs[-1] if refs else None
            # contiguo: continua nello stesso capitolo (vers. successivo) o nel capitolo seguente dal vers. 1
            if r and r[0] == b and ((r[3] == c and r[4] + 1 == a) or (r[4] == r[5] and r[3] == c - 1 and a == 1)):
                r[3], r[4], r[5] = c, z, last
            else:
                refs.append([b, c, a, c, z, last])
        res.append([[b, c1, 0, c2, 0] if (a1 == 1 and z2 == last) else [b, c1, a1, c2, z2] for b, c1, a1, c2, z2, last in refs])
    return res


def read_tsv(path: Path) -> list:
    rows = []
    for line in path.read_text("utf-8").splitlines():
        if not line.strip() or line.startswith("#") or line.startswith("seq	"):
            continue
        f = line.split("	")
        b, fr, to = f[5], f[6], f[7]
        c1, _, v1 = fr.partition(":"); c2, _, v2 = to.partition(":")
        rows.append((b, int(c1), int(v1 or 0), int(c2), int(v2 or 0)))
    return rows


def build(out: Path) -> dict:
    data, rep = {}, {}
    if (ROOT / "raw" / "mccheyne").exists():
        data["mccheyne"] = mccheyne()
        rep["mccheyne"] = len(data["mccheyne"])
    tw = ROOT / "piani" / "townsend.tsv"
    if tw.exists():
        data["townsend"] = from_sequence(read_tsv(tw), verse_counts(out))
        rep["townsend"] = len(data["townsend"])
    (out / "piani.json").write_text(json.dumps(data, separators=(",", ":")), "utf-8")
    return rep


if __name__ == "__main__":
    print(build(ROOT / "build"))
