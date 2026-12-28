"""Commentari e dizionari biblici storici (moduli SWORD di CrossWire, pubblico dominio).

Si leggono i moduli scaricati da fetch.py (data/raw/<id>/<Modulo>.zip) e si scrivono:
  build/commenti/<OSIS>/<capitolo>.json  {"<id>": [[v_da, v_a, html], ...], "_diz": {"<v>": [[id, voce], ...]}}
      v_da = 0: introduzione al capitolo; v_da = -1: introduzione al libro (nel capitolo 1)
  build/dizionario/<id>.json            {"<voce>": html}
I commentari usano la versificazione KJV, cioè la griglia standard del sito: le righe coincidono.

L'HTML prodotto contiene solo p, br, b, i, h4 e <a class="vr" data-r="OSIS.c.v"> per i rimandi biblici;
tutto il resto diventa testo. Nessuna traduzione: i testi restano in inglese (o nella lingua del modulo).

Formati letti: zCom / zCom4 (blocchi compressi per libro, capitolo o versetto), RawCom (GBF), zLD e RawLD.
Le voci "collegate" (più versetti con lo stesso commento) diventano un intervallo v_da–v_a.
"""
import html, json, re, struct, sys, zipfile, zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sword import canon, conf_of, lzss

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
OUT = ROOT / "build" / "commenti"
DOUT = ROOT / "build" / "dizionario"

# ---------------------------------------------------------------- rimandi biblici in inglese (ThML, GBF)
EN_BOOKS = [
    ("Gen", "gen ge gn genesis"), ("Exod", "exo ex exod exodus"), ("Lev", "lev le lv leviticus"), ("Num", "num nu nm numbers"),
    ("Deut", "deu de dt deut deuteronomy"), ("Josh", "jos josh joshua"), ("Judg", "jdg judg jud judges"), ("Ruth", "rut ru ruth"),
    ("1Sam", "1sa 1sam 1samuel"), ("2Sam", "2sa 2sam 2samuel"), ("1Kgs", "1ki 1kgs 1kin 1kings"), ("2Kgs", "2ki 2kgs 2kin 2kings"),
    ("1Chr", "1ch 1chr 1chron 1chronicles"), ("2Chr", "2ch 2chr 2chron 2chronicles"), ("Ezra", "ezr ezra"), ("Neh", "neh ne nehemiah"),
    ("Esth", "est esth esther"), ("Job", "job jb"), ("Ps", "psa ps pss psalm psalms"), ("Prov", "pro prov pr proverbs"),
    ("Eccl", "ecc eccl ec ecclesiastes"), ("Song", "son sos song songofsolomon songofsongs can canticles"), ("Isa", "isa is isaiah"),
    ("Jer", "jer je jeremiah"), ("Lam", "lam la lamentations"), ("Ezek", "eze ezek ezekiel"), ("Dan", "dan da dn daniel"),
    ("Hos", "hos ho hosea"), ("Joel", "joe joel jl"), ("Amos", "amo am amos"), ("Obad", "oba ob obad obadiah"), ("Jonah", "jon jonah"),
    ("Mic", "mic mi micah"), ("Nah", "nah na nahum"), ("Hab", "hab habakkuk"), ("Zeph", "zep zeph zephaniah"), ("Hag", "hag haggai"),
    ("Zech", "zec zech zechariah"), ("Mal", "mal malachi"), ("Matt", "mat mt matt matthew"), ("Mark", "mar mk mr mark"),
    ("Luke", "luk lk lu luke"), ("John", "joh jn jhn john"), ("Acts", "act ac acts"), ("Rom", "rom ro romans"),
    ("1Cor", "1co 1cor 1corinthians"), ("2Cor", "2co 2cor 2corinthians"), ("Gal", "gal ga galatians"), ("Eph", "eph ephesians"),
    ("Phil", "php phil philippians"), ("Col", "col colossians"), ("1Thess", "1th 1thess 1thessalonians"), ("2Thess", "2th 2thess 2thessalonians"),
    ("1Tim", "1ti 1tim 1timothy"), ("2Tim", "2ti 2tim 2timothy"), ("Titus", "tit titus"), ("Phlm", "phm phlm philem philemon"),
    ("Heb", "heb hebrews"), ("Jas", "jas jam james"), ("1Pet", "1pe 1pet 1peter"), ("2Pet", "2pe 2pet 2peter"),
    ("1John", "1jo 1jn 1john"), ("2John", "2jo 2jn 2john"), ("3John", "3jo 3jn 3john"), ("Jude", "jud jude"), ("Rev", "rev re revelation"),
]
EN = {a: o for o, al in EN_BOOKS for a in al.split()}
OSIS_SET = {o for o, _a in EN_BOOKS}


def en_ref(passage: str) -> str | None:
    """'Joh 3:16', 'Ge 1:1-3', 'I Cor. 13:4' → 'John.3.16' (il primo riferimento)."""
    p = passage.strip()
    p = re.sub(r"^(III|II|I)\s+", lambda m: str(len(m.group(1))), p)
    m = re.match(r"([1-3]?\s*[A-Za-z][A-Za-z.\s]*?)\.?\s*(\d+)(?:\s*[:.]\s*(\d+))?", p)
    if not m:
        return None
    key = re.sub(r"[\s.]", "", m.group(1)).lower()
    osis = EN.get(key) or EN.get(key[:3]) if key else None
    if not osis:
        return None
    return f"{osis}.{m.group(2)}" + (f".{m.group(3)}" if m.group(3) else "")


def osis_ref(r: str) -> str | None:
    r = r.split(" ")[0].split("-")[0]
    r = re.sub(r"^[A-Za-z0-9]+:", "", r)          # prefisso del modulo ("Bible:", "KJV:")
    parts = r.split(".")
    if parts and parts[0] in OSIS_SET and len(parts) >= 2 and parts[1].isdigit():
        return ".".join(parts[:3])
    return None


# ---------------------------------------------------------------- marcatura → HTML essenziale e sicuro
T = {"p": "\x01p\x02", "/p": "\x01/p\x02", "br": "\x01br\x02", "b": "\x01b\x02", "/b": "\x01/b\x02",
     "i": "\x01i\x02", "/i": "\x01/i\x02", "h": "\x01h4\x02", "/h": "\x01/h4\x02", "/a": "\x01/a\x02"}


def to_html(s: str, kind: str) -> str:
    kind = kind.upper()
    if kind == "GBF":
        s = re.sub(r"<RF>.*?<Rf>", "", s, flags=re.S)
        s = s.replace("<CM>", T["/p"] + T["p"]).replace("<CL>", T["br"])
        s = re.sub(r"<FI>", T["i"], s); s = re.sub(r"<Fi>", T["/i"], s)
        s = re.sub(r"<FB>", T["b"], s); s = re.sub(r"<Fb>", T["/b"], s)
        s = re.sub(r"<TS>(.*?)<Ts>", T["h"] + r"\1" + T["/h"], s, flags=re.S)
        s = re.sub(r"<RX([^>]*)>(.*?)<Rx>", lambda m: link(en_ref(m.group(1)) or en_ref(m.group(2)), m.group(2)), s, flags=re.S)
        # rimandi scritti come "#Joh 3:1-21|" (The Fourfold Gospel)
        s = re.sub(r"#((?:[1-3]\s?)?[A-Za-z]+\.?\s*\d+:\d+(?:[-,]\d+)*)\|", lambda m: link(en_ref(m.group(1)), m.group(1)) + " ", s)
    # note a piè di pagina: fuori (il testo principale resta leggibile)
    s = re.sub(r"<note\b[^>]*/>", "", s)
    s = re.sub(r"<note\b.*?</note>", "", s, flags=re.S)
    # riferimenti
    s = re.sub(r"<reference\b([^>]*)>(.*?)</reference>",
               lambda m: link(osis_ref(attr(m.group(1), "osisRef") or ""), m.group(2)), s, flags=re.S)
    s = re.sub(r"<ref\b([^>]*)>(.*?)</ref>",
               lambda m: link(osis_ref(attr(m.group(1), "osisRef") or "") or en_ref(attr(m.group(1), "target") or ""), m.group(2)), s, flags=re.S)
    s = re.sub(r"<scripRef\b([^>]*)>(.*?)</scripRef>",
               lambda m: link(osis_ref(attr(m.group(1), "osisRef") or "") or en_ref(attr(m.group(1), "passage") or "") or en_ref(strip(m.group(2))), m.group(2)), s, flags=re.S)
    s = re.sub(r"<scripRef\b([^>]*)/>", lambda m: link(en_ref(attr(m.group(1), "passage") or ""), attr(m.group(1), "passage") or ""), s)
    # formattazione
    s = re.sub(r"<hi\b[^>]*(?:type|rend)=\"(?:bold|b)\"[^>]*>(.*?)</hi>", T["b"] + r"\1" + T["/b"], s, flags=re.S)
    s = re.sub(r"<hi\b[^>]*(?:type|rend)=\"(?:italic|i|emphasis)\"[^>]*>(.*?)</hi>", T["i"] + r"\1" + T["/i"], s, flags=re.S)
    s = re.sub(r"<(b|strong)\b[^>]*>", T["b"], s); s = re.sub(r"</(b|strong)>", T["/b"], s)
    s = re.sub(r"<(i|em|cite|foreign)\b[^>]*>", T["i"], s); s = re.sub(r"</(i|em|cite|foreign)>", T["/i"], s)
    s = re.sub(r"<title\b[^>]*>(.*?)</title>", T["h"] + r"\1" + T["/h"], s, flags=re.S)
    s = re.sub(r"<h[1-6]\b[^>]*>(.*?)</h[1-6]>", T["h"] + r"\1" + T["/h"], s, flags=re.S)
    s = re.sub(r"<orth\b[^>]*>(.*?)</orth>", T["b"] + r"\1" + T["/b"], s, flags=re.S)
    s = re.sub(r"<(p|div|sense|lg|entryFree|def)\b[^>]*>", T["/p"] + T["p"], s)
    s = re.sub(r"</(p|div|sense|lg)>", T["/p"] + T["p"], s)
    s = re.sub(r"<(lb|br)\b[^>]*/?>|</l>", T["br"], s)
    s = re.sub(r"<milestone\b[^>]*type=\"x-p\"[^>]*/?>", T["/p"] + T["p"], s)
    s = re.sub(r"<[^>]+>", "", s)                   # ogni altro tag
    s = html.unescape(s)
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    s = re.sub(r"\x01(/?)(p|br|b|i|h4|a)\x02", lambda m: f"<{m.group(1)}{m.group(2)}>", s)
    s = re.sub(r"\x01a ([A-Za-z0-9.]+)\x02", r'<a class="vr" data-r="\1">', s)
    s = re.sub(r"[ \t\r\n]+", " ", s)
    # pulizia dei paragrafi
    s = re.sub(r"(<p>\s*</p>|</p>\s*<p>\s*(?=</p>))", "", s)
    s = re.sub(r"^\s*</p>", "", s)
    s = re.sub(r"<p>\s*$", "", s)
    s = re.sub(r"(<br>\s*){3,}", "<br><br>", s)
    s = s.strip()
    if s and not s.startswith(("<p>", "<h4>")):
        s = "<p>" + s
    opens, closes = s.count("<p>"), s.count("</p>")
    s += "</p>" * max(0, opens - closes)
    for t in ("b", "i", "h4"):
        diff = s.count(f"<{t}>") - s.count(f"</{t}>")
        if diff > 0:
            s += f"</{t}>" * diff
    s = re.sub(r"<p>\s*(<h4>.*?</h4>)\s*</p>", r"\1", s)
    s = re.sub(r"<p>\s*(<h4>)", r"\1", s)
    s = re.sub(r"(</h4>)\s*</p>", r"\1", s)
    s = re.sub(r"<p>\s*</p>", "", s)
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", s)   # resti di segnaposto o caratteri di controllo


def attr(s: str, name: str) -> str | None:
    m = re.search(name + r'="([^"]*)"', s)
    return m.group(1) if m else None


def strip(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s)


def link(ref: str | None, inner: str) -> str:
    if not ref:
        return inner
    return f"\x01a {ref}\x02{inner}{T['/a']}"


# ---------------------------------------------------------------- commentari
def open_module(zp: Path):
    z = zipfile.ZipFile(zp)
    names = {n.lower(): n for n in z.namelist()}
    confn = next(n for n in z.namelist() if n.lower().startswith("mods.d/") and n.lower().endswith(".conf"))
    conf = conf_of(z.read(confn).decode("utf-8", "replace"))
    dp = conf["DataPath"].lstrip("./")
    return z, names, conf, dp


def com_entries(z, names, conf, dp, t: str) -> list[tuple]:
    """Voci dell'indice: (chiave di identità, byte del testo)."""
    drv = conf.get("ModDrv", "").lower()
    base = dp.rstrip("/") + "/"
    get = lambda f: z.read(names[(base + f).lower()])
    if drv == "rawcom" or drv == "rawcom4":
        try:
            vss, dat = get(f"{t}.vss"), get(t)
        except KeyError:
            return []
        size_fmt, step = ("<II", 8) if drv == "rawcom4" else ("<IH", 6)
        out = []
        for i in range(0, len(vss), step):
            o, s = struct.unpack(size_fmt, vss[i:i + step])
            out.append(((o, s), dat[o:o + s] if s else b""))
        return out
    pre = {"BOOK": "b", "CHAPTER": "c", "VERSE": "v"}.get(conf.get("BlockType", "CHAPTER").upper(), "c")
    try:
        bzs, bzv, bzz = get(f"{t}.{pre}zs"), get(f"{t}.{pre}zv"), get(f"{t}.{pre}zz")
    except KeyError:
        return []
    dec = lzss if conf.get("CompressType", "ZIP").upper() == "LZSS" else zlib.decompress
    blocks: dict[int, bytes] = {}
    idx = [struct.unpack("<III", bzs[i:i + 12]) for i in range(0, len(bzs), 12)]
    fmt, step = ("<III", 12) if drv == "zcom4" else ("<IIH", 10)
    out = []
    for i in range(0, len(bzv), step):
        b, o, s = struct.unpack(fmt, bzv[i:i + step])
        if not s:
            out.append(((b, o, 0), b""))
            continue
        if b not in blocks:
            bo, bs, _u = idx[b]
            blocks[b] = dec(bzz[bo:bo + bs])
        out.append(((b, o, s), blocks[b][o:o + s]))
    return out


def build_commentary(cid: str, zp: Path, chapters: dict) -> int:
    z, names, conf, dp = open_module(zp)
    ot, nt = canon(conf.get("Versification", "KJV") or "KJV")
    enc = "utf-8" if conf.get("Encoding", "").upper() == "UTF-8" else "latin-1"
    kind = conf.get("SourceType", "Plain")
    n = 0
    for t, books in (("ot", ot), ("nt", nt)):
        ent = com_entries(z, names, conf, dp, t)
        if not ent:
            continue
        expected = 2 + sum(1 + len(vs) + sum(vs) for _o, vs in books)
        if len(ent) < expected:
            ent += [((None,), b"")] * (expected - len(ent))
        if len(ent) != expected:
            print(f"  {cid} {t}: {len(ent)} voci, attese {expected}: modulo saltato")
            continue
        k = 2
        for osis, vs in books:
            book_intro = ent[k]; k += 1
            for c, nv in enumerate(vs, 1):
                chap = chapters.setdefault(osis, {}).setdefault(c, {})
                lst = chap.setdefault(cid, [])
                if c == 1 and book_intro[1].strip():
                    h = to_html(book_intro[1].decode(enc, "replace"), kind)
                    if h:
                        lst.append([-1, -1, h])
                intro = ent[k]; k += 1
                if intro[1].strip():
                    h = to_html(intro[1].decode(enc, "replace"), kind)
                    if h:
                        lst.append([0, 0, h])
                prev_key = None
                for v in range(1, nv + 1):
                    key, raw = ent[k]; k += 1
                    if not raw.strip():
                        prev_key = None
                        continue
                    if key == prev_key and lst and lst[-1][1] == v - 1:
                        lst[-1][1] = v                 # voce collegata: stesso commento, intervallo più ampio
                        continue
                    prev_key = key
                    h = to_html(raw.decode(enc, "replace"), kind)
                    if h:
                        lst.append([v, v, h]); n += 1
                if not lst:
                    del chap[cid]
    return n


# ---------------------------------------------------------------- dizionari
def ld_entries(zp: Path) -> dict[str, str]:
    z, names, conf, dp = open_module(zp)
    drv = conf.get("ModDrv", "").lower()
    enc = "utf-8" if conf.get("Encoding", "").upper() == "UTF-8" else "latin-1"
    kind = conf.get("SourceType", "Plain")
    base = dp.rstrip("/")
    get = lambda ext: z.read(names[(base + ext).lower()])
    out: dict[str, str] = {}
    idx, dat = get(".idx"), get(".dat")
    if drv in ("rawld", "rawld4"):
        fmt, step = ("<II", 8) if drv == "rawld4" else ("<IH", 6)
        for i in range(0, len(idx), step):
            o, s = struct.unpack(fmt, idx[i:i + step])
            rec = dat[o:o + s]
            key, _, body = rec.partition(b"\n")
            key = key.rstrip(b"\r").decode(enc, "replace").strip()
            body = body.decode(enc, "replace")
            if body.startswith("@LINK"):
                continue
            if key and body.strip():
                out[key] = to_html(body, kind)
        return out
    # zLD: .idx → .dat (chiave + blocco + voce), .zdx → .zdt (blocchi compressi)
    zdx, zdt = get(".zdx"), get(".zdt")
    dec = lzss if conf.get("CompressType", "ZIP").upper() == "LZSS" else zlib.decompress
    cache: dict[int, bytes] = {}
    for i in range(0, len(idx), 8):
        o, s = struct.unpack("<II", idx[i:i + 8])
        rec = dat[o:o + s]
        key, _, rest = rec.partition(b"\n")
        key = key.rstrip(b"\r").decode(enc, "replace").strip()
        if len(rest) < 8:
            continue
        blk, ent = struct.unpack("<II", rest[:8])
        if blk not in cache:
            bo, bs = struct.unpack("<II", zdx[blk * 8:blk * 8 + 8])
            cache[blk] = dec(zdt[bo:bo + bs])
        b = cache[blk]
        count = struct.unpack("<I", b[:4])[0]
        if ent >= count:
            continue
        eo, es = struct.unpack("<II", b[4 + ent * 8:12 + ent * 8])
        body = b[eo:eo + es].rstrip(b"\x00").decode(enc, "replace")
        if key and body.strip() and not body.startswith("@LINK"):
            out[key] = to_html(body, kind)
    return out


# ---------------------------------------------------------------- uscita
def main() -> None:
    sources = json.loads((ROOT / "sources.json").read_text("utf-8"))["sources"]
    coms = [s for s in sources if s["tipo"] == "commento"]
    dicts = [s for s in sources if s["tipo"] == "dizionario"]
    zp = lambda s: RAW / s["id"] / f"{s['origine']['modulo']}.zip"
    chapters: dict = {}
    for s in coms:
        if not zp(s).exists():
            print(f"  {s['id']}: manca {zp(s)} (python fetch.py {s['id']})")
            continue
        print(f"  commento {s['id']}: {build_commentary(s['id'], zp(s), chapters)} voci")
    DOUT.mkdir(parents=True, exist_ok=True)
    words: dict[str, list] = {}
    for s in dicts:
        if not zp(s).exists():
            print(f"  {s['id']}: manca {zp(s)}")
            continue
        d = ld_entries(zp(s))
        (DOUT / f"{s['id']}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), "utf-8")
        print(f"  dizionario {s['id']}: {len(d)} voci")
        # rimandi dalle voci ai versetti: "voci che citano questo versetto"
        for key, h in d.items():
            for r in set(re.findall(r'data-r="([^"]+)"', h)):
                p = r.split(".")
                if len(p) == 3:
                    chapters.setdefault(p[0], {}).setdefault(int(p[1]), {}).setdefault("_diz", {}).setdefault(p[2], []).append([s["id"], key])
    # nomi e termini del versetto con una voce nei dizionari (dal testo KJV: le voci sono in inglese)
    heads: set[str] = set()
    for s in dicts:
        f = DOUT / f"{s['id']}.json"
        if f.exists() and s["id"] in ("easton", "smith", "amtract", "hitchcock"):
            heads |= {k.upper() for k in json.loads(f.read_text("utf-8"))}
    STOP = {"A", "I", "O", "AND", "THE", "FOR", "BUT", "THEN", "NOW", "SO", "THOU", "THEE", "HE", "HIS", "HIM", "WE", "YE", "IN", "OF", "TO",
            "BEHOLD", "LET", "IF", "AS", "WHEN", "THEREFORE", "THAT", "THIS", "WHO", "WHAT", "BY", "WITH", "AT", "ON", "IT", "MY", "BE", "IS",
            "ALL", "NOT", "NO", "YEA", "AN", "WHICH", "THERE", "THEY", "SHE", "HER", "MOREOVER", "ALSO", "AFTER", "AGAIN", "VERILY", "AMEN", "OR", "NEITHER", "NOR",
            "AM", "ART", "ARE", "WAS", "WERE", "HATH", "UNTO", "UPON", "FROM", "THY", "THINE", "OUR", "YOUR", "THEIR", "ME", "US", "THEM"}
    kjv = ROOT / "build" / "biblioteca" / "eng-kjv"
    for f in kjv.glob("*.json") if kjv.exists() else []:
        osis = f.stem
        data = json.loads(f.read_text("utf-8"))
        for c, vs in data.get("c", {}).items():
            for x in vs:
                txt = re.sub(r"<[^>]+>", " ", x.get("html", ""))
                found = []
                for w in re.findall(r"\b[A-Z][a-z]+(?:-[A-Z][a-z]+)?\b", txt):
                    k = w.upper()
                    if k not in STOP and k in heads and k not in found:
                        found.append(k)
                if found:
                    chapters.setdefault(osis, {}).setdefault(int(c), {}).setdefault("_ter", {})[x["s"]] = found
    ot, nt = canon("KJV")
    valid = {o: len(vs) for o, vs in ot + nt}
    import shutil
    if OUT.exists():
        shutil.rmtree(OUT)
    for osis, caps in chapters.items():
        for c, data in caps.items():
            if not data or osis not in valid or not 1 <= c <= valid[osis]:
                continue                     # rimandi a capitoli inesistenti (refusi nelle voci)
            d = OUT / osis
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{c}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"commenti: {sum(len(c) for c in chapters.values())} capitoli")


if __name__ == "__main__":
    main()
