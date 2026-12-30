"""Padri della Chiesa (ANF/NPNF, 1885–1900) dalle pagine di tertullian.org/fathers2 (Roger Pearse, pubblico dominio).

Ingresso: data/raw/padri/index.htm, <VOL>/TOC.htm, <VOL>/<pagina>.htm e <VOL>/footnote/fnN.htm (fetch.py, tipo «tertullian»).
Uscita (stesso formato delle altre opere, vedi genbook.py): data/build/opere/padri/indice.json e un file per pagina,
<pagina>.json = { sezioni: [[percorso, titolo, html]] }.

- Il greco, scritto con il vecchio carattere SPIonic (lettere latine: «a0rxai=a»), diventa greco Unicode («ἀρχαῖα»);
  l'ebraico SPTiberian diventa ebraico; le parole in «Semitica Dict» sono traslitterazioni e restano in corsivo.
- Le note dei curatori (file a parte) entrano nel testo come <span class="nota"> al posto del numero.
- I rimandi biblici nello stile dell'epoca («Prov. i. 23», «1 Cor. xv. 3») diventano <a data-ref="1Cor.15.3">.
- HTML ridotto a p, i, b, h4, br, span.nota, a[data-ref].
"""
import html as H, json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# ---------------------------------------------------------------- greco SPIonic
GR = dict(zip("abgdezhqiklmncoprstufxywvABGDEZHQIKLMNCOPRSTUFXYWV",
              "αβγδεζηθικλμνξοπρστυφχψωϝΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩϜ"))
GR["j"] = "ς"
MARK = {"/": "́", "\\": "̀", "=": "͂", "0": "̓", ")": "̓", "9": "̔", "(": "̔",
        "|": "ͅ", "+": "̈", "!": "̓́", "#": "̔́", "'": "̓"}


def spionic(s: str) -> str:
    s = re.sub(r"&[a-z]+;?\\", "", s)          # resti di entità rotte nella fonte («&otilde\»)
    s = H.unescape(s)
    # spazi spuri della trascrizione: «ui9o\ j» = υἱὸς, «th\ n» = τὴν, «e !nnoia» = ἔννοια
    s = re.sub(r"([/\\=|])\s+([jnrs])(?=[\s.,;:·]|$)", r"\1\2", s)
    s = re.sub(r"(?<![A-Za-z])([a-z])\s+([!#/\\=])", r"\1\2", s)
    s = re.sub(r"[35$\[&]", "", s)               # segni rari di significato incerto: si tralasciano
    s = re.sub(r"([|/\\=])\1+", r"\1", s)        # segni ripetuti per errore
    out: list = []
    pending = ""                               # segni scritti prima di una maiuscola («#Ellhnaj», «'Ihsou=j»)
    for i, ch in enumerate(s):
        if ch in MARK:
            nxt = s[i + 1] if i + 1 < len(s) else ""
            if ch == "'" and (not nxt or not nxt.isalpha()):
                out.append("’")                # apostrofo di elisione
            elif nxt.isupper():
                pending += MARK[ch]
            elif out and out[-1][-1:].isalpha() or (out and unicodedata.combining(out[-1][-1:] or " ")):
                out[-1] += MARK[ch]
            continue
        if ch in GR:
            out.append(GR[ch] + pending)
            pending = ""
        elif ch.isalpha():
            out.append(ch)
        else:
            out.append(ch)
    t = "".join(out)
    t = re.sub(r"σ(?=[^\ẁ-ͯ]|$)", "ς", t)   # sigma finale
    return unicodedata.normalize("NFC", t)


# ---------------------------------------------------------------- ebraico SPTiberian (scritto al contrario)
HE = {")": "א", "b": "ב", "g": "ג", "d": "ד", "h": "ה", "w": "ו", "z": "ז", "x": "ח", "+": "ט", "y": "י", "k": "כ",
      "l": "ל", "m": "מ", "n": "נ", "s": "ס", "(": "ע", "p": "פ", "c": "צ", "q": "ק", "r": "ר", "#": "ש", "t": "ת"}
FINAL = {"כ": "ך", "מ": "ם", "נ": "ן", "פ": "ף", "צ": "ץ"}


def sptiberian(s: str) -> str:
    words = []
    for w in H.unescape(s).split()[::-1]:
        he = "".join(HE.get(ch, "") for ch in w[::-1])
        if he and he[-1] in FINAL:
            he = he[:-1] + FINAL[he[-1]]
        if he:
            words.append(he)
    return " ".join(words)


# ---------------------------------------------------------------- rimandi biblici
BOOK = {"gen": "Gen", "ex": "Exod", "exod": "Exod", "lev": "Lev", "num": "Num", "numb": "Num", "deut": "Deut", "josh": "Josh",
        "judg": "Judg", "ruth": "Ruth", "1 sam": "1Sam", "2 sam": "2Sam", "1 kings": "1Kgs", "2 kings": "2Kgs",
        "1 kgs": "1Kgs", "2 kgs": "2Kgs", "1 chron": "1Chr", "2 chron": "2Chr", "1 chr": "1Chr", "2 chr": "2Chr", "ezra": "Ezra",
        "neh": "Neh", "esth": "Esth", "job": "Job", "ps": "Ps", "psa": "Ps", "prov": "Prov", "eccles": "Eccl", "eccl": "Eccl",
        "cant": "Song", "song": "Song", "isa": "Isa", "jer": "Jer", "lam": "Lam", "ezek": "Ezek", "dan": "Dan", "hos": "Hos",
        "joel": "Joel", "amos": "Amos", "obad": "Obad", "jonah": "Jonah", "jon": "Jonah", "mic": "Mic", "nah": "Nah",
        "hab": "Hab", "zeph": "Zeph", "hag": "Hag", "zech": "Zech", "mal": "Mal", "matt": "Matt", "mat": "Matt", "mark": "Mark",
        "luke": "Luke", "john": "John", "acts": "Acts", "rom": "Rom", "1 cor": "1Cor", "2 cor": "2Cor", "gal": "Gal",
        "eph": "Eph", "phil": "Phil", "col": "Col", "1 thess": "1Thess", "2 thess": "2Thess", "1 tim": "1Tim", "2 tim": "2Tim",
        "tit": "Titus", "titus": "Titus", "philem": "Phlm", "heb": "Heb", "jas": "Jas", "jam": "Jas", "1 pet": "1Pet",
        "2 pet": "2Pet", "1 john": "1John", "2 john": "2John", "3 john": "3John", "jude": "Jude", "rev": "Rev", "apoc": "Rev",
        "wisd": "Wis", "ecclus": "Sir", "tob": "Tob", "judith": "Jdt", "bar": "Bar", "1 macc": "1Macc", "2 macc": "2Macc"}
_bk = sorted(BOOK, key=len, reverse=True)
REF = re.compile(r"\b(" + "|".join(re.escape(b).replace(r"\ ", r"\s") for b in _bk) + r")\.?\s+([ivxlc]+)\.\s*(\d+)", re.I)
ROMAN = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100}


def roman(s: str) -> int:
    s = s.lower()
    n = 0
    for i, ch in enumerate(s):
        v = ROMAN[ch]
        n += -v if i + 1 < len(s) and ROMAN[s[i + 1]] > v else v
    return n


def link_refs(h: str) -> tuple[str, int]:
    """Collega i rimandi biblici nel solo testo (non dentro i marcatori né dentro altri collegamenti)."""
    count = 0
    parts = re.split(r"(<[^>]+>)", h)
    in_a = False
    for i, p in enumerate(parts):
        if p.startswith("<a"):
            in_a = True
        elif p.startswith("</a"):
            in_a = False
        elif not p.startswith("<") and not in_a:
            def rep(m: re.Match) -> str:
                nonlocal count
                b = BOOK[re.sub(r"\s+", " ", m.group(1).lower())]
                c = roman(m.group(2))
                if not 0 < c <= 150:
                    return m.group(0)
                count += 1
                return f'<a data-ref="{b}.{c}.{int(m.group(3))}">{m.group(0)}</a>'
            parts[i] = REF.sub(rep, p)
    return "".join(parts), count


# ---------------------------------------------------------------- HTML
def fonts(s: str, notes: bool = False) -> str:
    s = re.sub(r"<FONT\s+FACE=['\"]SPIonic['\"]>(.*?)</FONT>", lambda m: spionic(re.sub(r"<[^>]+>", "", m.group(1))), s, flags=re.S | re.I)
    s = re.sub(r"<FONT\s+FACE=['\"]SPTiberian['\"]>(.*?)</FONT>", lambda m: sptiberian(re.sub(r"<[^>]+>", "", m.group(1))), s, flags=re.S | re.I)
    s = re.sub(r"<FONT\s+FACE=['\"]Semitica Dict['\"]>(.*?)</FONT>", r"<i>\1</i>", s, flags=re.S | re.I)
    return s


def tidy(s: str, keep_h4: bool = True) -> str:
    s = re.sub(r"<(/?)(?:em|i)\b[^>]*>", r"<\1i>", s, flags=re.I)
    s = re.sub(r"<(/?)(?:strong|b)\b[^>]*>", r"<\1b>", s, flags=re.I)
    s = re.sub(r"<br\s*/?>", "<br>", s, flags=re.I)
    s = re.sub(r"<(/?)p\b[^>]*>", r"<\1p>", s, flags=re.I)
    s = re.sub(r"<(/?)blockquote\b[^>]*>", r"<\1p>", s, flags=re.I)
    s = re.sub(r"<(/?)h4\b[^>]*>", r"<\1h4>", s, flags=re.I)
    allowed = r"p|i|b|br|span|a" + (r"|h4" if keep_h4 else "")
    s = re.sub(r"<(?!/?(?:" + allowed + r")\b)[^>]*>", "", s, flags=re.I)
    s = re.sub(r"</?a\b[^>]*>", "", s, flags=re.I)      # ancore e collegamenti della fonte (i rimandi biblici si aggiungono dopo)
    s = re.sub(r"<span(?! class=\"nota\")[^>]*>", "", s)
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"<p>\s*[-_=*. ]{4,}\s*</p>", "", s)       # righe di separazione
    s = re.sub(r"<p>\s*(<br>\s*)*</p>", "", s)
    return s.strip()


def load_notes(vol_dir: Path) -> dict:
    """{ "fn6.htm#P601_104766": html } da tutti i file di note del volume."""
    out: dict = {}
    for f in sorted((vol_dir / "footnote").glob("fn*.htm")):
        t = f.read_text("utf-8", errors="replace")
        t = re.split(r"</BODY>", t, flags=re.I)[0]
        # ogni nota comincia con la sua ancora e finisce dove comincia la successiva
        bits = re.split(r'<A NAME="(P[\d_]+)">\s*</A>', t, flags=re.I)
        for anchor, chunk in zip(bits[1::2], bits[2::2]):
            body = re.sub(r"<SUP>\s*\d+\s*</SUP>", "", chunk, count=1, flags=re.I)
            body = re.sub(r"<P[^>]*>\s*$", "", body.strip(), flags=re.I)      # apertura del paragrafo della nota successiva
            body = tidy(fonts(body), keep_h4=False)
            body = re.sub(r"</?p>", " ", body).strip()
            out[f"{f.name}#{anchor}"] = re.sub(r"\s+", " ", body)
    return out


def heading(inner: str) -> str:
    """Titolo interno: testo semplice; le note che conteneva vanno subito dopo il titolo."""
    found = re.findall(r'<span class="nota">.*?</span>', inner, re.S)
    title = re.sub(r"<[^>]+>", "", re.sub(r'<span class="nota">.*?</span>', "", inner, flags=re.S)).strip()
    return f"<h4>{title}</h4>" + (f"<p>{' '.join(found)}</p>" if found else "")


def convert_page(raw: str, notes: dict) -> tuple[str, int, int]:
    """HTML della pagina -> HTML pulito; (html, note inserite, note mancanti)."""
    b = re.search(r"<BODY[^>]*>(.*)</BODY>", raw, re.S | re.I)
    s = b.group(1) if b else raw
    # barre di navigazione (immagini precedente/indice/successiva) e fregi
    s = re.sub(r"<P ALIGN=CENTER>(?:(?!</P>).)*?<IMG(?:(?!</P>).)*</P>", "", s, flags=re.S | re.I)
    s = re.sub(r"<HR[^>]*>", "", s, flags=re.I)
    # indice interno della pagina (collegamenti alle ancore della stessa pagina)
    s = re.sub(r'<P>\s*<A HREF="#P[\d_]+"[^>]*>.*?</A>\s*</P>', "", s, flags=re.S | re.I)
    s = fonts(s)
    used = missing = 0

    def note(m: re.Match) -> str:
        nonlocal used, missing
        key = f"{m.group(1)}#{m.group(2)}"
        if key in notes:
            used += 1
            return f'<span class="nota">[{m.group(3)}] {notes[key]}</span>'
        missing += 1
        return ""
    s = re.sub(r'<SUP>\s*<A HREF="footnote/(fn\d+\.htm)#(P[\d_]+)">\s*(\d+)\s*</A>\s*</SUP>', note, s, flags=re.I)
    # titoli interni (capitoli): paragrafo con solo un'ancora e un testo in FONT SIZE
    s = re.sub(r'<P[^>]*>\s*(?:<A NAME="[^"]*">\s*</A>\s*)?<FONT\s+(?:COLOR="[^"]*"\s+)?SIZE=\+?\d[^>]*>(.*?)</FONT>\s*</P>',
               lambda m: heading(m.group(1)), s, flags=re.S | re.I)
    s = re.sub(r"<H[1-6][^>]*>(.*?)</H[1-6]>", lambda m: heading(m.group(1)), s, flags=re.S | re.I)
    s = tidy(s)
    s = re.sub(r"<h4>\s*</h4>", "", s)
    return s, used, missing


def split_sections(base: str, title: str, h: str) -> list:
    """Una sezione-titolo per la pagina, poi una sezione per ogni capitolo (<h4>)."""
    secs = [[base, title, ""]]
    pieces = re.split(r"(?=<h4>)", h)
    for p in pieces:
        if not re.sub(r"<[^>]+>", "", p).strip():
            continue
        m = re.match(r"<h4>(.*?)</h4>", p)
        name = H.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip() if m else ""
        path = f"{base}/{name.replace('/', '∕')[:120]}" if name else base
        secs.append([path, name or title, p])
    return secs


def volumes(raw: Path) -> list:
    idx = (raw / "index.htm").read_text("utf-8", errors="replace")
    out = []
    for m in re.finditer(r'href="([A-Z0-9-]+)/TOC\.htm">\s*Volume\s+([IVXL]+)\.\s*</a>\s*(?:&nbsp;)?\s*(?:</b>)?\s*([^<]+)', idx, re.I):
        vid, num, title = m.group(1), m.group(2), re.sub(r"\s+", " ", H.unescape(m.group(3))).strip()
        series = vid.split("-")[0]
        out.append((vid, f"{series} {roman(num)} — {title}"))
    return out


def toc_entries(vol_dir: Path) -> list:
    """[(file, titolo)] nell'ordine dell'indice del volume, un titolo per file (il primo che lo nomina)."""
    t = (vol_dir / "TOC.htm").read_text("utf-8", errors="replace")
    out, seen, header = [], set(), ""
    for m in re.finditer(r'<A HREF="([^"#]+\.htm)(?:#[^"]*)?"[^>]*>\s*<FONT\s+SIZE=(\d)>(.*?)</FONT>', t, re.S | re.I):
        inner = re.sub(r"<SUP>.*?</SUP>", "", m.group(3), flags=re.S | re.I)     # numeri di nota nei titoli
        f, size, title = m.group(1), int(m.group(2)), re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", "", inner))).strip()
        if size == 4:
            header = title
        if f in seen or f.lower() == "toc.htm":
            continue
        seen.add(f)
        label = f"{header} — {title}" if size == 3 and header and header.lower() not in title.lower() else title
        out.append((f, label.replace("/", "∕")))
    return out


PACK = 800_000


def build(raw_root: Path, out_root: Path, sources: list) -> dict:
    src = next((s for s in sources if s["id"] == "padri"), None)
    raw = raw_root / "padri"
    if not src or not (raw / "index.htm").exists():
        return {}
    out = out_root / "opere" / "padri"
    if out.exists():
        for f in out.glob("*.json"):
            f.unlink()
    out.mkdir(parents=True, exist_ok=True)
    # pagine raggruppate in pacchi di circa PACK byte per volume (meno file sul sito: Cloudflare ne accetta 20.000)
    packs: dict = {}
    buf: dict = {"vid": "", "n": 0, "pages": {}, "size": 0}

    def flush():
        if buf["pages"]:
            name = f"{buf['vid'].lower()}-p{buf['n']}"
            (out / f"{name}.json").write_text(json.dumps({"pagine": buf["pages"]}, ensure_ascii=False, separators=(",", ":")), "utf-8")
            for k in buf["pages"]:
                packs[k] = name
            buf["n"] += 1
        buf["pages"], buf["size"] = {}, 0

    def add(vid, fid, page):
        if buf["vid"] != vid:
            flush()
            buf["vid"], buf["n"] = vid, 0
        buf["pages"][fid] = page
        buf["size"] += len(json.dumps(page, ensure_ascii=False).encode("utf-8"))
        if buf["size"] >= PACK:
            flush()

    parts, rep = [], {"volumi": 0, "pagine": 0, "note": 0, "note_mancanti": 0, "rimandi_biblici": 0, "pagine_assenti": 0}
    for vid, vlabel in volumes(raw):
        vdir = raw / vid
        if not (vdir / "TOC.htm").exists():
            continue
        rep["volumi"] += 1
        flush()
        notes = load_notes(vdir)
        first = True
        for f, title in toc_entries(vdir):
            p = vdir / f
            if not p.exists():
                rep["pagine_assenti"] += 1
                continue
            h, used, missing = convert_page(p.read_text("utf-8", errors="replace"), notes)
            h, nrefs = link_refs(h)
            rep["note"] += used
            rep["note_mancanti"] += missing
            rep["rimandi_biblici"] += nrefs
            if not re.sub(r"<[^>]+>", "", h).strip():
                continue
            fid = p.stem.lower()
            secs = split_sections(f"{vlabel}/{title}", title, h)
            add(vid, fid, {"sezioni": secs})
            if first:
                parts.append([vlabel, vlabel, 1, fid])
                first = False
            parts.append([f"{vlabel}/{title}", title, 2, fid])
            rep["pagine"] += 1
    flush()
    rep["file"] = len(set(packs.values())) + 1
    (out / "indice.json").write_text(json.dumps({"titolo": src["titolo"]["it"], "parti": parts, "pacchi": packs}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    rep["mb"] = round(sum(f.stat().st_size for f in out.glob("*.json")) / 1e6, 1)
    return rep


if __name__ == "__main__":
    print(build(ROOT / "raw", ROOT / "build", json.loads((ROOT / "sources.json").read_text("utf-8"))["sources"]))
