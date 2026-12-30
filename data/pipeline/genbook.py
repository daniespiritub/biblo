"""Libri generici SWORD (RawGenBook) di CrossWire: opere di consultazione come Flavio Giuseppe.

Formato (TreeKeyIdx): .idx = posizione in .dat di ogni nodo (4 byte); nodo in .dat = genitore, fratello successivo,
primo figlio (posizioni nel file .idx, int32, -1 = nessuno), nome (fino a \\0), lunghezza dei dati (uint16), dati = posizione e
lunghezza del testo in .bdt (2 × uint32). Testo in ThML.

Uscita per opera (data/build/opere/<id>/): indice.json = { titolo, parti: [[percorso, titolo, livello, file|null]] }
e un file per ogni parte di primo livello: <n>.json = { sezioni: [[percorso, titolo, html]] }. L'HTML conserva
paragrafi, corsivi, titoli e note (come <aside class="nota">); i rimandi biblici diventano <a data-ref="Gen.1.1">.
"""
import html, json, re, struct, zipfile
from pathlib import Path

from audio import EN as EN_BOOKS          # nomi inglesi dei libri -> OSIS

_ABBR = {"gen": "Gen", "ex": "Exod", "exod": "Exod", "lev": "Lev", "num": "Num", "deut": "Deut", "josh": "Josh", "judg": "Judg",
         "ruth": "Ruth", "1sam": "1Sam", "2sam": "2Sam", "1kgs": "1Kgs", "2kgs": "2Kgs", "1kings": "1Kgs", "2kings": "2Kgs",
         "1chr": "1Chr", "2chr": "2Chr", "ezra": "Ezra", "neh": "Neh", "esth": "Esth", "job": "Job", "ps": "Ps", "psa": "Ps",
         "prov": "Prov", "eccl": "Eccl", "song": "Song", "isa": "Isa", "jer": "Jer", "lam": "Lam", "ezek": "Ezek", "dan": "Dan",
         "hos": "Hos", "joel": "Joel", "amos": "Amos", "obad": "Obad", "jonah": "Jonah", "mic": "Mic", "nah": "Nah", "hab": "Hab",
         "zeph": "Zeph", "hag": "Hag", "zech": "Zech", "mal": "Mal", "matt": "Matt", "mark": "Mark", "luke": "Luke", "john": "John",
         "acts": "Acts", "rom": "Rom", "1cor": "1Cor", "2cor": "2Cor", "gal": "Gal", "eph": "Eph", "phil": "Phil", "col": "Col",
         "1thess": "1Thess", "2thess": "2Thess", "1tim": "1Tim", "2tim": "2Tim", "titus": "Titus", "phlm": "Phlm", "heb": "Heb",
         "jas": "Jas", "1pet": "1Pet", "2pet": "2Pet", "1john": "1John", "2john": "2John", "3john": "3John", "jude": "Jude", "rev": "Rev",
         "1macc": "1Macc", "2macc": "2Macc", "tob": "Tob", "jdt": "Jdt", "sir": "Sir", "wis": "Wis", "bar": "Bar"}
_ABBR.update({k.replace(" ", "").lower(): v for k, v in EN_BOOKS.items()})


def osis_ref(passage: str) -> str:
    """'Gen 1:1', 'Ge 1:1-3', '1 Kings 3:5' -> 'Gen.1.1' (solo il primo punto); '' se non riconosciuto."""
    m = re.match(r"^\s*([1-3]?\s?[A-Za-z]+)\.?\s*(\d+)(?::(\d+))?", passage)
    if not m:
        return ""
    b = _ABBR.get(m.group(1).replace(" ", "").lower())
    return f"{b}.{m.group(2)}" + (f".{m.group(3)}" if m.group(3) else "") if b else ""


def read_tree(zpath: Path, base: str) -> list:
    z = zipfile.ZipFile(zpath)
    idx, dat, bdt = (z.read(f"{base}.{x}") for x in ("idx", "dat", "bdt"))
    nodes = []
    for i in range(len(idx) // 4):
        off = struct.unpack_from("<I", idx, i * 4)[0]
        # genitore, fratello e figlio sono posizioni nel file .idx (indice del nodo × 4)
        parent, nxt, child = (v // 4 if v >= 0 else -1 for v in struct.unpack_from("<iii", dat, off))
        end = dat.index(b"\0", off + 12)
        name = dat[off + 12:end].decode("utf-8", "replace")
        ln = struct.unpack_from("<H", dat, end + 1)[0]
        text = ""
        if ln >= 8:
            boff, bsz = struct.unpack_from("<II", dat, end + 3)
            text = bdt[boff:boff + bsz].decode("utf-8", "replace")
        nodes.append({"parent": parent, "next": nxt, "child": child, "name": name, "text": text})
    return nodes


def thml(s: str) -> str:
    """ThML -> HTML minimo e sicuro."""
    s = re.sub(r"<scripRef[^>]*passage=\"([^\"]*)\"[^>]*>(.*?)</scripRef>",
               lambda m: (f'<a data-ref="{osis_ref(m.group(1))}">{m.group(2)}</a>' if osis_ref(m.group(1)) else m.group(2)), s, flags=re.S | re.I)
    # note: <span> e non un blocco, che dentro <p> spezzerebbe il paragrafo
    s = re.sub(r"<note[^>]*>(.*?)</note>", r'<span class="nota">\1</span>', s, flags=re.S | re.I)
    s = re.sub(r"<font[^>]*>|</font>", "", s, flags=re.I)
    s = re.sub(r"<(/?)(?:b|strong)>", r"<\1b>", s, flags=re.I)
    s = re.sub(r"<(/?)(?:i|em)>", r"<\1i>", s, flags=re.I)
    s = re.sub(r"<h\d[^>]*>", "<h4>", s, flags=re.I); s = re.sub(r"</h\d>", "</h4>", s, flags=re.I)
    s = re.sub(r"<br\s*/?>", "<br>", s, flags=re.I)
    # tutto il resto dei marcatori: via (si tengono p, i, b, h4, br, span.nota, a[data-ref])
    s = re.sub(r"<(?!/?(?:p|i|b|h4|br|span|a)\b)[^>]+>", "", s)
    s = re.sub(r"<p[^>]*>", "<p>", s, flags=re.I)
    s = re.sub(r"<a(?=[\s>])(?! data-ref)[^>]*>", "", s); s = re.sub(r"<span(?! class=\"nota\")[^>]*>", "<span class=\"nota\">", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def build_work(zpath: Path, base: str, out: Path, title: str) -> dict:
    nodes = read_tree(zpath, base)
    out.mkdir(parents=True, exist_ok=True)
    parts, files, refs, rep_notes = [], 0, 0, []

    def walk(i, path, depth, collect):
        while i != -1 and i < len(nodes):
            n = nodes[i]
            p = path + [n["name"]]
            if collect is not None:
                h = thml(n["text"]) if n["text"].strip() else ""
                collect.append(["/".join(p), n["name"], h])
            yield i, p, depth
            if n["child"] != -1:
                yield from walk(n["child"], p, depth + 1, collect)
            i = n["next"]

    root = nodes[0]
    for k, (i, p, depth) in enumerate(walk(root["child"], [], 1, None)):
        pass
    # parti di primo livello: un file ciascuna
    i = root["child"]
    n_part = 0
    while i != -1:
        n = nodes[i]
        secs: list = []
        if n["text"].strip():
            secs.append([n["name"], n["name"], thml(n["text"])])
        if n["child"] != -1:
            for _ in walk(n["child"], [n["name"]], 2, secs):
                pass
        # parti grandi (Antichità, Guerra): un file per libro, perché il lettore scarichi solo quello che legge
        groups: dict = {}
        if len(json.dumps(secs, ensure_ascii=False)) > 600_000:
            for sec in secs:
                seg = sec[0].split("/")[1] if "/" in sec[0] else ""
                groups.setdefault(seg, []).append(sec)
        else:
            groups[""] = secs
        fname = {}
        for gi, (seg, lst) in enumerate(groups.items()):
            f = f"{n_part}" if len(groups) == 1 else f"{n_part}-{gi}"
            (out / f"{f}.json").write_text(json.dumps({"sezioni": lst}, ensure_ascii=False, separators=(",", ":")), "utf-8")
            for sec in lst:
                fname[sec[0]] = f
            files += 1
        refs += sum(x[2].count("data-ref") for x in secs)
        notes_n = sum(x[2].count('class="nota"') for x in secs)
        rep_notes.append(notes_n)
        parts.append([n["name"], n["name"], 1, fname.get(n["name"], next(iter(fname.values()), f"{n_part}"))])
        for sec in secs:
            if sec[0] != n["name"]:
                parts.append([sec[0], sec[1], sec[0].count("/") + 1, fname[sec[0]]])
        n_part += 1
        i = n["next"]
    (out / "indice.json").write_text(json.dumps({"titolo": title, "parti": parts}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    return {"nodi": len(nodes), "parti": n_part, "file": files, "sezioni": len(parts), "note": sum(rep_notes), "rimandi_biblici": refs}


def build(raw: Path, out: Path, sources: list) -> dict:
    rep = {}
    for s in sources:
        if s.get("tipo") != "opera" or s["origine"].get("tipo") != "crosswire":
            continue
        z = raw / s["id"] / f"{s['origine']['modulo']}.zip"
        if not z.exists():
            continue
        conf = zipfile.ZipFile(z).read(f"mods.d/{s['origine']['modulo'].lower()}.conf").decode("utf-8", "replace")
        dp = re.search(r"^DataPath=\./(.+)$", conf, re.M).group(1).strip()
        rep[s["id"]] = build_work(z, dp, out / "opere" / s["id"], s["titolo"]["it"])
    return rep


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    print(build(root / "raw", root / "build", json.loads((root / "sources.json").read_text("utf-8"))["sources"]))
