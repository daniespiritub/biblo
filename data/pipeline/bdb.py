"""Brown–Driver–Briggs (1906, pubblico dominio) nella trascrizione Open Scriptures (CC BY 4.0).

Collegamento: numero Strong esteso OSHB ("1254a") -> AugIndex.xml -> voce dell'indice lessicale
(LexicalIndex.xml) -> id della voce BDB (BrownDriverBriggs.xml).

La trascrizione è in corso: ogni voce ha uno stato (<status>: new, base, made, ref, done) che
riportiamo così com'è, perché chi legge sappia se la voce è completa.
"""
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "bdb" / "path"
NS = "{http://openscriptures.github.com/morphhb/namespace}"


def _esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _html(el: ET.Element) -> str:
    """Voce BDB -> HTML minimo e sicuro: <span lang=he>, <b> per le definizioni, <i> per le parti del
    discorso, <a data-ref> per i riferimenti biblici, <span class=sense> per i sensi numerati."""
    out = [_esc(el.text or "")]
    for ch in el:
        tag = ch.tag.replace(NS, "")
        inner = _html(ch)
        if tag == "status":
            pass
        elif tag == "w":
            out.append(f'<span lang="he">{inner}</span>')
        elif tag == "def":
            out.append(f"<b>{inner}</b>")
        elif tag == "pos":
            out.append(f"<i>{inner}</i>")
        elif tag == "ref":
            r = ch.get("r", "")
            out.append(f'<a data-ref="{_esc(r)}">{inner}</a>' if re.match(r"^[1-3]?[A-Za-z]+\.\d+\.\d+$", r) else inner)
        elif tag == "sense":
            n = ch.get("n", "")
            out.append(f'<span class="sense">{("<b>" + _esc(n) + ".</b> ") if n else ""}{inner}</span>')
        elif tag in ("em", "foreign", "stem", "asp", "lang", "page"):
            out.append(f"<i>{inner}</i>" if tag in ("em", "stem") else inner)
        else:
            out.append(inner)
        out.append(_esc(ch.tail or ""))
    return "".join(out)


def load() -> tuple[dict, dict]:
    """Restituisce {chiave OSHB 'H1254a': {'html', 'stato', 'id'}} e il rapporto."""
    rep = {"voci_bdb": 0, "collegate": 0, "per_stato": {}, "assente": False}
    if not (SRC / "BrownDriverBriggs.xml").exists():
        rep["assente"] = True
        return {}, rep
    bdb = {}
    for e in ET.parse(SRC / "BrownDriverBriggs.xml").getroot().iter(NS + "entry"):
        st = e.find(NS + "status")
        bdb[e.get("id")] = (e, (st.text or "").strip() if st is not None else "")
    rep["voci_bdb"] = len(bdb)
    li = {}
    for e in ET.parse(SRC / "LexicalIndex.xml").getroot().iter(NS + "entry"):
        x = e.find(NS + "xref")
        if x is not None and x.get("bdb"):
            li[e.get("id")] = x.get("bdb")
    out = {}
    for w in ET.parse(SRC / "AugIndex.xml").getroot().iter(NS + "w"):
        aug, lid = w.get("aug", ""), (w.text or "").strip()
        m = re.match(r"^(\d+)([a-z]?)$", aug)
        bid = li.get(lid)
        if not m or not bid or bid not in bdb:
            continue
        el, st = bdb[bid]
        key = f"H{int(m.group(1)):04d}{m.group(2)}"
        html = re.sub(r"\s+", " ", _html(el)).strip()
        if html:
            out[key] = {"html": html, "stato": st, "id": bid}
            rep["per_stato"][st] = rep["per_stato"].get(st, 0) + 1
    rep["collegate"] = len(out)
    return out, rep
