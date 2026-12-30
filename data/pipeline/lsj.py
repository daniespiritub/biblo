"""LSJ (Liddell–Scott–Jones) per le parole del Nuovo Testamento, dal file TFLSJ di STEPBible (CC BY 4.0).

Ingresso: data/raw/lsj/path/lsj.txt (righe: eStrong, dStrong, uStrong, greco, traslitterazione, morfologia, glossa, voce LSJ).
Uscita: data/build/lsj.json = { "G0026": [[greco, glossa, html], ...] } (voci diverse per lo stesso numero, senza doppioni).

L'HTML viene ridotto a pochi marcatori sicuri: <b>, <i>, <br>, <a data-ref> per i versetti biblici e
<span class="lsr" data-t="…"> per i rimandi agli autori antichi (nel file originale sono collegamenti finti con il
riferimento nel title). Il testo resta in inglese, com'è.
"""
import html as H, json, re
from pathlib import Path

from lessico import STEP_BOOK

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"

# libri come li scrive il LSJ di Tyndale ("NT.Matt.5.41", "LXX.Gen.2.3")
LSJ_BOOK = {"Matt": "Matt", "Mark": "Mark", "Luke": "Luke", "John": "John", "Act": "Acts", "Acts": "Acts", "Rom": "Rom",
            "1Cor": "1Cor", "2Cor": "2Cor", "Gal": "Gal", "Eph": "Eph", "Phil": "Phil", "Col": "Col", "1Thes": "1Thess",
            "2Thes": "2Thess", "1Thess": "1Thess", "2Thess": "2Thess", "1Tim": "1Tim", "2Tim": "2Tim", "Tit": "Titus",
            "Titus": "Titus", "Phlm": "Phlm", "Heb": "Heb", "Jas": "Jas", "1Pet": "1Pet", "2Pet": "2Pet", "1John": "1John",
            "2John": "2John", "3John": "3John", "Jude": "Jude", "Rev": "Rev", "Gen": "Gen", "Exod": "Exod", "Lev": "Lev",
            "Num": "Num", "Deut": "Deut", "Josh": "Josh", "Judg": "Judg", "Ruth": "Ruth", "1Sam": "1Sam", "2Sam": "2Sam",
            "1Kgs": "1Kgs", "2Kgs": "2Kgs", "1Chr": "1Chr", "2Chr": "2Chr", "Ezra": "Ezra", "Neh": "Neh", "Esth": "Esth",
            "Job": "Job", "Ps": "Ps", "Psa": "Ps", "Prov": "Prov", "Eccl": "Eccl", "Song": "Song", "Cant": "Song",
            "Isa": "Isa", "Jer": "Jer", "Lam": "Lam", "Ezek": "Ezek", "Dan": "Dan", "Hos": "Hos", "Joel": "Joel",
            "Amos": "Amos", "Obad": "Obad", "Jonah": "Jonah", "Mic": "Mic", "Nah": "Nah", "Hab": "Hab", "Zeph": "Zeph",
            "Hag": "Hag", "Zech": "Zech", "Mal": "Mal"}
FAKE_LINK = re.compile(r'\[?<a href="javascript:void\(0\)" title="([^"]*)">(.*?)</a>\]?', re.S)
STEP_REF = re.compile(r"<ref='([^']*)'>(.*?)</ref>", re.S)
TEXT_REF = re.compile(r"\b(NT|LXX)\.([1-3]?[A-Z][a-z]+)\.(\d+)\.(\d+)")


def plain(t: str) -> str:
    """Testo di un title: senza marcatori, {rimandi} e _corsivi_ ridotti a testo semplice."""
    t = H.unescape(re.sub(r"<[^>]+>", "", t))
    t = re.sub(r"\{([^{}]{1,60})\}", r"\1", t)
    t = re.sub(r"_([a-z][a-z ]{1,30})_", r"\1", t)
    return re.sub(r"\s+", " ", t).strip()


def clean(src: str) -> str:
    s = src.strip()
    # rimandi agli autori: testo del title in data-t (sfuggito), etichetta visibile
    s = FAKE_LINK.sub(lambda m: f'<span class="lsr" data-t="{H.escape(plain(m.group(1)), quote=True)}">'
                      f'{re.sub(r"<[^>]+>", "", m.group(2)).strip()}</span>', s)

    def step(m: re.Match) -> str:
        label = re.sub(r"<[^>]+>", "", m.group(2))
        p = re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)", m.group(1).strip())
        if p and p.group(1) in STEP_BOOK:
            return f'<a data-ref="{STEP_BOOK[p.group(1)]}.{p.group(2)}.{p.group(3)}">{label}</a>'
        return label
    s = STEP_REF.sub(step, s)
    s = re.sub(r"<BR\s*/?>", "<br>", s, flags=re.I)
    s = re.sub(r"</?Level\d>", "", s, flags=re.I)
    s = re.sub(r"<(?!/?(b|i|br|a|span)\b)[^>]*>", "", s)
    s = re.sub(r"<a(?! data-ref=\"[^\"]+\")[^>]*>", "", s)
    s = re.sub(r"<span(?! class=\"lsr\" data-t=\"[^\"]*\")[^>]*>", "", s)
    s = re.sub(r"(<br>\s*)?__", r"\1", s)

    # NT.Matt.5.41 nel testo visibile (non dentro i marcatori) -> collegamento al versetto
    def vis(t: str) -> str:
        t = re.sub(r"\{([^{}<>]{1,60})\}", r"<i>\1</i>", t)      # {ἄγνυμι} = rimando a un'altra voce
        t = re.sub(r"_([a-z][a-z ]{1,30})_", r"<i>\1</i>", t)    # _deponent verb_
        return TEXT_REF.sub(lambda m: (f'<a data-ref="{LSJ_BOOK[m.group(2)]}.{m.group(3)}.{m.group(4)}">{m.group(0)}</a>'
                                       if m.group(2) in LSJ_BOOK else m.group(0)), t)
    parts = re.split(r"(<[^>]+>)", s)
    depth_a = 0
    for i, p in enumerate(parts):
        if p.startswith("<a"):
            depth_a += 1
        elif p.startswith("</a"):
            depth_a = max(0, depth_a - 1)
        elif not p.startswith("<") and depth_a == 0:
            parts[i] = vis(p)
    s = "".join(parts)
    s = re.sub(r"(<br>\s*){3,}", "<br><br>", s)
    return re.sub(r"\s+", " ", s).strip()


def build(out: Path) -> dict:
    f = RAW / "lsj" / "path" / "lsj.txt"
    if not f.exists():
        return {}
    data: dict = {}
    seen: dict = {}
    row = re.compile(r"^G\d{4}\t")
    for line in f.read_text("utf-8-sig").splitlines():
        if not row.match(line):
            continue
        c = line.split("\t")
        if len(c) < 8 or not c[7].strip():
            continue
        es, greek, gloss, meaning = c[0], c[3].strip(), c[6].strip(), c[7]
        if "LSJ has no entry" in meaning:      # voce presa dall'Abbott-Smith: è già nel lessico (TBESG)
            continue
        h = clean(meaning)
        k = (es, h)
        if k in seen:          # varianti G/H dello stesso numero con la stessa voce: una sola volta, glosse unite
            e = seen[k]
            if gloss and gloss not in e[1].split("; "):
                e[1] = f"{e[1]}; {gloss}" if e[1] else gloss
            continue
        e = [greek, gloss, h]
        seen[k] = e
        data.setdefault(es, []).append(e)
    (out / "lsj.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    return {"numeri": len(data), "voci": sum(len(v) for v in data.values()),
            "mb": round((out / "lsj.json").stat().st_size / 1e6, 1)}


if __name__ == "__main__":
    print(build(ROOT / "build"))
