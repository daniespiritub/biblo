"""Lettura dei moduli biblici SWORD (CrossWire, formato zText) con la loro versificazione.

Formato zText: per testamento tre file: .bzs = indice dei blocchi (offset, dimensione, dimensione espansa;
3 x uint32), .bzz = blocchi compressi (zlib o LZSS di SWORD), .bzv = indice dei versetti (blocco uint32,
offset uint32, lunghezza uint16). Ordine dell'indice: 0 vuoto, 1 intestazione del testamento, poi per ogni
libro un'intestazione e per ogni capitolo un'intestazione seguita dai versetti.

La struttura (libri, capitoli, versetti per capitolo) dipende dalla versificazione del modulo (KJV, MT,
Vulg, Synodal, NRSV, ...): si legge dalle tabelle ufficiali di SWORD (include/canon_*.h), scaricate e
conservate in raw/sword_canon/. Si usano solo come dati (numero di capitoli e versetti).

Controllo: il numero di voci dell'indice deve coincidere con quello previsto dalla versificazione;
altrimenti il modulo viene rifiutato (meglio nessun testo che un testo spostato).
"""
import html, re, struct, urllib.request, zipfile, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CANON = ROOT / "raw" / "sword_canon"
SVN = "https://www.crosswire.org/svn/sword/trunk/include/"


# ---------------------------------------------------------------- versificazioni
def canon(name: str) -> tuple[list, list]:
    """[(osis, [versetti per capitolo])] per AT e NT della versificazione `name` (KJV se vuota)."""
    name = (name or "KJV").strip()
    fn = "canon.h" if name.upper() == "KJV" else f"canon_{name.lower()}.h"
    CANON.mkdir(parents=True, exist_ok=True)
    f = CANON / fn
    if not f.exists():
        req = urllib.request.Request(SVN + fn, headers={"User-Agent": "storia-del-testo/1.0"})
        f.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    src = f.read_text("utf-8", "replace")
    src = re.sub(r"//[^\n]*", "", src)
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)

    def books(kind: str) -> list[tuple[str, int]]:
        m = re.search(kind + r"books(?:_\w+)?\[\]\s*=\s*\{(.*?)\};", src, re.S)
        if not m:
            return []
        return [(o, int(n)) for o, n in re.findall(r'\{\s*"[^"]*"\s*,\s*"([^"]*)"\s*,\s*"[^"]*"\s*,\s*(\d+)\s*\}', m.group(1))]

    ot, nt = books("ot"), books("nt")
    if not ot and not nt:          # alcune versificazioni (es. NRSV) usano i libri della KJV con altri versetti
        kot, knt = canon("KJV")
        ot, nt = [(o, len(v)) for o, v in kot], [(o, len(v)) for o, v in knt]
    m = re.search(r"\bvm(?:_\w+)?\[\]\s*=\s*\{(.*?)\};", src, re.S)
    nums = [int(x) for x in re.findall(r"\d+", m.group(1))]
    if not nt and len(nums) > sum(n for _o, n in ot):
        # alcune versificazioni (es. NRSVA: "for ntbooks_nrsva, use ntbooks") riusano i libri del NT della KJV
        nt = [(o, len(v)) for o, v in canon("KJV")[1]]
    out, k = [], 0
    for lst in (ot, nt):
        res = []
        for osis, nch in lst:
            res.append((osis, nums[k:k + nch]))
            k += nch
        out.append(res)
    if k != len(nums):
        raise ValueError(f"versificazione {name}: {len(nums)} numeri, attesi {k}")
    return out[0], out[1]


# ---------------------------------------------------------------- decompressione
def lzss(data: bytes) -> bytes:
    """LZSS di SWORD (lzsscomprs.cpp): N=4096, F=18, soglia 3, buffer iniziale di spazi."""
    N, F, TH = 4096, 18, 3
    ring = bytearray(b" " * N)
    r, out, i, n = N - F, bytearray(), 0, len(data)
    while i < n:
        flags = data[i]; i += 1
        for bit in range(8):
            if i >= n:
                break
            if flags & (1 << bit):
                c = data[i]; i += 1
                out.append(c); ring[r] = c; r = (r + 1) & (N - 1)
            else:
                if i + 1 >= n:
                    i = n
                    break
                pos = data[i] | ((data[i + 1] & 0xF0) << 4)
                ln = (data[i + 1] & 0x0F) + TH
                i += 2
                for k in range(ln):
                    c = ring[(pos + k) & (N - 1)]
                    out.append(c); ring[r] = c; r = (r + 1) & (N - 1)
    return bytes(out)


def _entries(get, t: str, compress: str) -> list[bytes]:
    try:
        bzs, bzv, bzz = get(f"{t}.bzs"), get(f"{t}.bzv"), get(f"{t}.bzz")
    except KeyError:
        return []
    dec = lzss if compress.upper() == "LZSS" else zlib.decompress
    blocks = [dec(bzz[o:o + s]) for o, s, _u in (struct.unpack("<III", bzs[i:i + 12]) for i in range(0, len(bzs), 12))]
    return [blocks[b][o:o + s] if s else b""
            for b, o, s in (struct.unpack("<IIH", bzv[i:i + 10]) for i in range(0, len(bzv), 10))]


# ---------------------------------------------------------------- marcatura
def clean(s: str, source_type: str) -> str:
    """Testo puro; le parole aggiunte dal traduttore (transChange) diventano \\u0001...\\u0002 come in build.py."""
    s = re.sub(r"<note\b[^>]*/>", "", s)
    s = re.sub(r"<note\b.*?</note>", "", s, flags=re.S)
    s = re.sub(r"<(rf|RF)>.*?<(Rf|RF)>", "", s, flags=re.S)                    # note GBF
    s = re.sub(r"<title\b(?![^>]*canonical=\"true\")[^>]*>.*?</title>", "", s, flags=re.S)   # titoli editoriali
    s = re.sub(r"<title\b[^>]*/>", "", s)
    s = re.sub(r"<transChange\b[^>]*type=\"added\"[^>]*>(.*?)</transChange>", "\u0001\\1\u0002", s, flags=re.S)
    s = re.sub(r"<(lb|milestone|br)\b[^>]*/?>", " ", s)
    s = re.sub(r"<W[A-Z][^>]*>|<F[A-Za-z]>|<C[MLlI]>|<P[pP]>", " ", s)     # codici GBF
    if source_type.upper() == "THML":
        s = re.sub(r"<scripRef\b.*?</scripRef>", "", s, flags=re.S)
        s = re.sub(r"<sync\b[^>]*/?>", "", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def conf_of(text: str) -> dict:
    d = {}
    for line in text.splitlines():
        if "=" in line and not line.startswith("["):
            k, v = line.split("=", 1)
            d.setdefault(k.strip(), v.strip())
    return d


def read(zip_path: Path, conf: dict) -> tuple[dict, dict]:
    """Restituisce testo[osis][capitolo][versetto] = stringa e un rapporto."""
    vname = conf.get("Versification", "KJV") or "KJV"
    ot, nt = canon(vname)
    data_path = conf["DataPath"].lstrip("./").rstrip("/") + "/"
    rep = {"versificazione": vname, "voci": {}, "errori": []}
    out: dict = {}
    with zipfile.ZipFile(zip_path) as z:
        names = {n.lower(): n for n in z.namelist()}
        get = lambda f: z.read(names[(data_path + f).lower()])
        for t, books in (("ot", ot), ("nt", nt)):
            ent = _entries(get, t, conf.get("CompressType", "ZIP"))
            if not ent:
                continue
            expected = 2 + sum(1 + len(vs) + sum(vs) for _o, vs in books)
            rep["voci"][t] = [len(ent), expected]
            if expected - 2 <= len(ent) < expected:
                # l'indice può finire prima: i versetti vuoti in coda non vengono scritti
                rep.setdefault("coda_vuota", {})[t] = expected - len(ent)
                ent = ent + [b""] * (expected - len(ent))
            if len(ent) != expected:
                rep["errori"].append(f"{t}: {len(ent)} voci, attese {expected} (versificazione {vname})")
                continue
            k = 2
            for osis, vs in books:
                k += 1                                   # intestazione del libro
                for c, nv in enumerate(vs, 1):
                    k += 1                               # intestazione del capitolo
                    for v in range(1, nv + 1):
                        raw = ent[k].decode(conf.get("Encoding", "UTF-8") if conf.get("Encoding", "").upper() == "UTF-8" else "latin-1", "replace")
                        k += 1
                        txt = clean(raw, conf.get("SourceType", "Plain"))
                        if txt:
                            out.setdefault(osis, {}).setdefault(c, {})[v] = txt
    return out, rep
