"""Dizionari di Strong (1890, pubblico dominio) per spiegare i numeri Strong della KJV.

Fonti (registro sources.json):
  - strong-heb: HebrewStrong.xml della Open Scriptures Hebrew Bible (CC BY 4.0): solo i campi di Strong
    (source = origine, meaning = significato, usage = rese nella KJV);
  - strong-grc: strongsgreek.xml di Ulrik Petersen dal testo elettronico di Michael Grier (pubblico dominio).

Uscita: data/build/strong.json = { "H0001": { w, x, p, o, d, k, n, v, r, rn } }
  w = parola originale, x = traslitterazione, p = pronuncia (di Strong), o = origine, d = significato, k = rese KJV (Strong);
  n/v/r/rn = quante volte e come la KJV di eBible rende il numero (da strong_kjv.json, calcolato nel build).
Nei testi i rimandi ad altre voci sono scritti {H0024} / {G0427}; il resto è testo semplice con <i> per le definizioni.
"""
import html
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

NS = "{http://openscriptures.github.com/morphhb/namespace}"


def key(prefix: str, num: str) -> str:
    n = int(re.sub(r"\D", "", num) or 0)
    return f"{prefix}{n:04d}"


def _heb_text(el) -> str:
    """testo di un elemento con <def> in corsivo e i rimandi <w src="H24"> come {H0024}"""
    out = [html.escape(el.text or "", quote=False)]
    for ch in el:
        tag = ch.tag.replace(NS, "")
        inner = "".join(ch.itertext())
        if tag == "def":
            out.append(f"<i>{html.escape(inner, quote=False)}</i>")
        elif tag == "w" and ch.get("src"):
            out.append("{" + key(ch.get("src")[0], ch.get("src")) + "}")
        else:
            out.append(html.escape(inner, quote=False))
        out.append(html.escape(ch.tail or "", quote=False))
    return re.sub(r"\s+", " ", "".join(out)).strip()


def hebrew(path: Path) -> dict:
    out = {}
    root = ET.parse(path).getroot()
    for e in root.iter(NS + "entry"):
        k = key("H", e.get("id", ""))
        w = e.find(NS + "w")
        d = {"w": (w.text or "").strip() if w is not None else "",
             "x": w.get("xlit", "") if w is not None else "",
             "p": w.get("pron", "") if w is not None else "",
             "lang": w.get("{http://www.w3.org/XML/1998/namespace}lang", "") if w is not None else ""}
        for tag, f in (("source", "o"), ("meaning", "d"), ("usage", "k")):
            x = e.find(NS + tag)
            if x is not None:
                d[f] = _heb_text(x)
        out[k] = d
    return out


def _grc_text(el) -> str:
    out = [html.escape(el.text or "", quote=False)]
    for ch in el:
        if ch.tag == "strongsref":
            out.append("{" + key("H" if ch.get("language") == "HEBREW" else "G", ch.get("strongs", "")) + "}")
        elif ch.tag == "greek":
            out.append(ch.get("unicode", ""))
        else:
            out.append(html.escape("".join(ch.itertext()), quote=False))
        out.append(html.escape(ch.tail or "", quote=False))
    return re.sub(r"\s+", " ", "".join(out)).strip()


def greek(path: Path) -> dict:
    out = {}
    root = ET.parse(path).getroot()
    for e in root.iter("entry"):
        k = key("G", e.get("strongs", ""))
        g = e.find("greek")
        pr = e.find("pronunciation")
        d = {"w": g.get("unicode", "") if g is not None else "", "x": g.get("translit", "") if g is not None else "",
             "p": pr.get("strongs", "") if pr is not None else "", "lang": "grc"}
        for tag, f in (("strongs_derivation", "o"), ("strongs_def", "d"), ("kjv_def", "k")):
            x = e.find(tag)
            if x is not None:
                t = _grc_text(x)
                if f == "k":
                    t = re.sub(r"^:?--", "", t).strip()
                d[f] = t
        # testo di Strong dopo le rese KJV (note sull'uso, es. G0001): fino ai rimandi finali <see>
        kids = list(e)
        kd = e.find("kjv_def")
        if kd is not None:
            extra = [html.escape(kd.tail or "", quote=False)]
            for ch in kids[kids.index(kd) + 1:]:
                if ch.tag == "see":
                    break
                if ch.tag == "strongsref":
                    extra.append("{" + key("H" if ch.get("language") == "HEBREW" else "G", ch.get("strongs", "")) + "}")
                elif ch.tag == "greek":
                    extra.append(ch.get("unicode", ""))
                else:
                    extra.append(html.escape("".join(ch.itertext()), quote=False))
                extra.append(html.escape(ch.tail or "", quote=False))
            ex = re.sub(r"\s+", " ", "".join(extra)).strip()
            if ex:
                d["e"] = ex
        out[k] = d
    return out


def build(raw: Path, out: Path) -> dict:
    data = {}
    h, g = raw / "strong-heb" / "path" / "HebrewStrong.xml", raw / "strong-grc" / "path" / "strongsgreek.xml"
    if h.exists():
        data.update(hebrew(h))
    if g.exists():
        data.update(greek(g))
    kjv_path = out / "strong_kjv.json"
    kjv = json.loads(kjv_path.read_text("utf-8")) if kjv_path.exists() else {}
    for k, st in kjv.items():
        data.setdefault(k, {}).update(st)
    (out / "strong.json").write_text(json.dumps(dict(sorted(data.items())), ensure_ascii=False, separators=(",", ":")), "utf-8")
    rep = {"voci": len(data), "ebraico": sum(1 for k in data if k[0] == "H" and "d" in data[k] or "k" in data[k] and k[0] == "H"),
           "greco": sum(1 for k in data if k[0] == "G" and ("d" in data[k] or "k" in data[k])),
           "numeri_kjv": len(kjv), "numeri_kjv_senza_voce": sorted(k for k in kjv if "w" not in data[k])[:40]}
    return rep


if __name__ == "__main__":
    import sys
    root = Path(__file__).resolve().parents[1]
    print(build(root / "raw", root / "build"))
