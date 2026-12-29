"""Catalogo delle frasi dell'interfaccia inglese, da tradurre per le altre lingue (public/i18n/<codice>.json).

Raccoglie:
  1. i testi delle pagine inglesi già compilate (dist/en), escludendo i contenitori di testi biblici, delle fonti
     e dell'utente (src/lib/xlang-skip.json, attributo translate="no");
  2. le frasi inglesi dei dizionari usati dagli script nel browser (blocchi `en: {...}` / `const en = {...}`,
     terne [it, es, en], `lang === "en" ? "..."`), dove `${...}` diventa {0}, {1}...
Le cifre diventano {n}: "John 3" e "John 4" sono la stessa frase "John {n}".

Uso (dalla cartella web, dopo `npm run build`):
  python i18n/catalog.py            scrive i18n/catalog.json
  python i18n/catalog.py --check    mostra quante frasi mancano in ogni lingua
"""
import json, os, re, sys
from html.parser import HTMLParser

WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(WEB, "dist", "en")
SRC = os.path.join(WEB, "src")
OUT = os.path.join(WEB, "i18n", "catalog.json")
PACKS = os.path.join(WEB, "public", "i18n")
SKIP = json.load(open(os.path.join(SRC, "lib", "xlang-skip.json"), encoding="utf-8"))
ATTRS = ("title", "placeholder", "aria-label", "alt")
NEVER = {"script", "style", "textarea", "code", "pre", "noscript", "svg"}   # <template> sì: si clona nei pannelli
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

norm = lambda s: re.sub(r"\s+", " ", s).strip()


# --- selettori: tag.classe#id[attr][attr="v"]:not(...), combinatori " " e ">" ---------------------------
def parse_simple(sel):
    nots = [parse_simple(x) for x in re.findall(r":not\(([^)]*)\)", sel)]
    sel = re.sub(r":not\([^)]*\)", "", sel)
    m = re.fullmatch(r"([a-zA-Z][\w-]*)?((?:[.#][\w-]+|\[[^\]]+\])*)", sel)
    if not m:
        raise SystemExit(f"selettore non supportato da catalog.py: {sel!r}")
    rest = m.group(2)
    attrs = [(a, v if eq else None) for a, eq, v in re.findall(r"""\[([\w-]+)(=["']?([^"'\]]*)["']?)?\]""", rest)]
    return m.group(1), re.findall(r"\.([\w-]+)", rest), re.findall(r"#([\w-]+)", rest), attrs, nots


def match_one(simple, el):
    tag, classes, ids, attrs, nots = simple
    t, a = el
    if tag and tag.lower() != t:
        return False
    cl = (a.get("class") or "").split()
    if any(c not in cl for c in classes) or any(a.get("id") != i for i in ids):
        return False
    if any(k not in a or (v is not None and a.get(k) != v) for k, v in attrs):
        return False
    return not any(match_one(n, el) for n in nots)


def parse_chain(sel):
    toks = re.findall(r">|[^\s>]+", sel)
    chain, comb = [], " "
    for t in toks:
        if t == ">":
            comb = ">"
        else:
            chain.append((comb, parse_simple(t))); comb = " "
    return chain


SELS = [parse_chain(s) for s in SKIP]


def chain_at(chain, stack, i):
    if not match_one(chain[-1][1], stack[i]):
        return False
    if len(chain) == 1:
        return True
    comb = chain[-1][0]
    if comb == ">":
        return i > 0 and chain_at(chain[:-1], stack, i - 1)
    return any(chain_at(chain[:-1], stack, j) for j in range(i - 1, -1, -1))


def skip_at(stack, i):
    """True se l'elemento stack[i] corrisponde a un selettore di SKIP (considerando gli antenati)"""
    return any(chain_at(c, stack, i) for c in SELS)


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.off, self.out = [], [], []

    def blocked(self):
        return bool(self.off) and self.off[-1]

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        el = (tag, a)
        self.stack.append(el)
        parent = self.off[-1] if self.off else False
        tr = a.get("translate")
        if tr == "yes":
            state = False
        elif tr == "no" or tag in NEVER or "contenteditable" in a or skip_at(self.stack, len(self.stack) - 1):
            state = True
        else:
            state = parent
        for k in ATTRS:
            if a.get(k) and (not state or k in ("title", "aria-label")) and tag not in NEVER:
                self.out.append(a[k])
        if tag in VOID:
            self.stack.pop()
        else:
            self.off.append(state)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                del self.off[i:]
                break

    def handle_data(self, d):
        if not self.blocked():
            self.out.append(d)


# --- frasi dei dizionari negli script ---------------------------------------------------------------------
def js_strings(code, start, end):
    """stringhe letterali in code[start:end] (i template `${x}` diventano {0}, {1}…)"""
    out, i = [], start
    while i < end:
        c = code[i]
        if code.startswith("//", i):
            i = code.find("\n", i)
            i = end if i < 0 else i
            continue
        if code.startswith("/*", i):
            i = code.find("*/", i) + 2
            continue
        if c in "\"'":
            j, buf = i + 1, []
            while j < len(code) and code[j] != c:
                if code[j] == "\\":
                    buf.append(code[j + 1]); j += 2; continue
                buf.append(code[j]); j += 1
            out.append("".join(buf)); i = j + 1
            continue
        if c == "`":
            j, buf, n = i + 1, [], 0
            while j < len(code) and code[j] != "`":
                if code[j] == "\\":
                    buf.append(code[j + 1]); j += 2; continue
                if code.startswith("${", j):
                    depth, k = 1, j + 2
                    while k < len(code) and depth:
                        depth += {"{": 1, "}": -1}.get(code[k], 0)
                        k += 1
                    inner = code[j + 2:k - 1]
                    out.extend(js_strings(inner, 0, len(inner)))   # stringhe dentro l'espressione
                    buf.append("{%d}" % n); n += 1; j = k
                    continue
                buf.append(code[j]); j += 1
            out.append("".join(buf)); i = j + 1
            continue
        i += 1
    return out


def skip_str(code, i):
    q = code[i]
    j = i + 1
    while j < len(code):
        if code[j] == "\\":
            j += 2; continue
        if q == "`" and code.startswith("${", j):
            depth, j = 1, j + 2
            while j < len(code) and depth:
                if code[j] in "\"'`":
                    j = skip_str(code, j); continue
                depth += {"{": 1, "}": -1}.get(code[j], 0); j += 1
            continue
        if code[j] == q:
            return j + 1
        j += 1
    return j


def value_end(code, i):
    """fine dell'espressione che inizia in i (fino a , ; o parentesi chiusa al livello 0)"""
    depth = 0
    while i < len(code):
        c = code[i]
        if c in "\"'`":
            i = skip_str(code, i); continue
        if code.startswith("//", i):
            i = code.find("\n", i); i = len(code) if i < 0 else i; continue
        if code.startswith("/*", i):
            i = code.find("*/", i) + 2; continue
        if c in "([{":
            depth += 1
        elif c in ")]}":
            if depth == 0:
                return i
            depth -= 1
        elif c in ",;" and depth == 0:
            return i
        i += 1
    return i


def code_parts(path, text):
    if not path.endswith(".astro"):
        return [text]
    parts = []
    m = re.match(r"\s*---\n(.*?)\n---", text, re.S)
    if m:
        parts.append(m.group(1))
    parts += re.findall(r"<script(?![^>]*application/json)[^>]*>(.*?)</script>", text, re.S)
    return parts


def source_phrases():
    found = []
    for dp, _, fs in os.walk(SRC):
        for f in fs:
            if not f.endswith((".ts", ".astro")):
                continue
            p = os.path.join(dp, f)
            rel = os.path.relpath(p, SRC).replace("\\", "/")
            for code in code_parts(p, open(p, encoding="utf-8").read()):
                for m in re.finditer(r"(?<![\w.$])(?:(?:const|let|var)\s+en\s*=|en\s*:)\s*", code):
                    s = m.end()
                    for x in js_strings(code, s, value_end(code, s)):
                        found.append((x, rel))
                for m in re.finditer(r'\[\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")\s*\]', code):
                    found.append((json.loads(m.group(3)), rel))
                for m in re.finditer(r'===\s*"en"\s*\?\s*("(?:[^"\\]|\\.)*")', code):
                    found.append((json.loads(m.group(1)), rel))
    out = []
    for x, rel in found:
        for piece in re.split(r"<[^>]+>", x):          # frasi con markup: si traduce ogni pezzo di testo
            out.append((piece, rel))
    return out


def keep(k):
    if len(k) < 2 or not re.search(r"[A-Za-z]", k):
        return False
    if re.match(r"^(https?:|/|#|\.|data:|mailto:)", k):
        return False
    if re.fullmatch(r"[\w:.\-/{}]+", k) and (re.search(r"[_/]|\d|\{n\}", k) or (re.search(r"[-.:]", k) and not re.search(r"[A-Z]", k))):   # identificatori, percorsi
        return False
    if "©" in k or "Copyright" in k:                                # attribuzioni legali: restano come le scrive la fonte
        return False
    if re.fullmatch(r"[A-Z0-9{}\-]+", k) and len(k) <= 6:          # sigle delle edizioni (KJV, RV1909…)
        return False
    return True


def named(s, names=None):
    """segnaposto con nome sostituiti dal codice ({size}, {book}…) -> {0}, {1}…; {tot} è un numero -> {n}"""
    s = s.replace("{tot}", "{n}")
    names = names if names is not None else list(dict.fromkeys(re.findall(r"\{([a-mo-z]|[a-z]{2,})\}", s)))
    for i, w in enumerate(names):
        s = s.replace("{%s}" % w, "{%d}" % i)
    return s, names


def key(s):
    s = named(norm(s))[0]
    return re.sub(r"\d+", "{n}", s) if not re.search(r"\{\d\}", s) else s


# etichette dell'interfaccia passate agli script nelle configurazioni JSON delle pagine
CFG_KEYS = {"t", "study", "hide", "open", "loading", "groups", "enGloss"}


def cfg_strings(html):
    out = []
    def walk(x, on):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(v, on or k in CFG_KEYS)
        elif isinstance(x, list):
            for v in x:
                walk(v, on)
        elif isinstance(x, str) and on and not re.fullmatch(r"[a-z0-9{}\-]+", x):   # codici delle edizioni
            out.extend(re.split(r"<[^>]+>", x))
    for m in re.finditer(r'<script type="application/json" id="(\w+)"[^>]*>(.*?)</script>', html, re.S):
        try:
            walk(json.loads(m.group(2)), False)
        except ValueError:
            pass
    return out


def build():
    if not os.path.isdir(DIST):
        raise SystemExit("manca dist/en: esegui prima `npm run build`")
    cat = {}
    def add(k, where):
        k = key(k)
        if not keep(k):
            return
        e = cat.setdefault(k, {"n": 0, "where": []})
        e["n"] += 1
        if where not in e["where"] and len(e["where"]) < 3:
            e["where"].append(where)
    for dp, _, fs in os.walk(DIST):
        for f in fs:
            if f.endswith(".html"):
                p = Page()
                html = open(os.path.join(dp, f), encoding="utf-8").read()
                p.feed(html)
                p.out += cfg_strings(html)
                where = "/en/" + os.path.relpath(dp, DIST).replace("\\", "/").split("/")[0] + "/"
                for s in p.out:
                    add(s, where.replace("/./", "/"))
    for s, rel in source_phrases():
        add(s, rel)
    for s in json.load(open(os.path.join(WEB, "i18n", "extra.json"), encoding="utf-8"))["strings"]:
        add(s, "i18n/extra.json")
    # frasi che il browser compone da parti già nel catalogo: riferimenti «Luke {n}:{n}–{n}» (nome del libro + numeri)
    # e titoli «A · B» le cui parti sono note
    def known(x):
        r = re.fullmatch(r"(.+?) \{n\}[{n},:.;–\- ]*", x)
        core = re.sub(r"^[^\w«“(]+|[\s:.,;…→↗←»”]+$", "", x)
        return x in cat or x == "{n}" or (core != x and core in cat) or bool(r and r.group(1) in cat and x.count("{n}") >= 2)
    cat_src = set()
    def known_core(x):
        core = re.sub(r"^[^\w«“(]+|[\s:.,;…→↗←»”]+$", "", x)
        return core != x and core in cat
    drop = set()
    for k in cat:
        if (" · " in k and all(known(x) for x in k.split(" · "))) or (k not in cat_src and known_core(k)):
            drop.add(k)
        else:
            r = re.fullmatch(r"(.+?) \{n\}[{n},:.;–\- ]*", k)
            if r and r.group(1) in cat and k.count("{n}") >= 2:
                drop.add(k)
    for k in drop:
        del cat[k]
    cat = dict(sorted(cat.items(), key=lambda kv: kv[0].lower()))
    json.dump({"about": "Frasi dell'interfaccia inglese di Biblo da tradurre: vedi i18n/README.md", "strings": cat},
              open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(cat)} frasi, {sum(len(k) for k in cat)} caratteri -> {os.path.relpath(OUT, WEB)}")


def check():
    cat = json.load(open(OUT, encoding="utf-8"))["strings"]
    for f in sorted(os.listdir(PACKS)) if os.path.isdir(PACKS) else []:
        if not f.endswith(".json"):
            continue
        t = json.load(open(os.path.join(PACKS, f), encoding="utf-8"))["t"]
        miss = [k for k in cat if not t.get(k)]
        stale = [k for k in t if k not in cat]
        ph = lambda x: sorted(re.sub(r"\{n\d\}", "{n}", p) for p in re.findall(r"\{\w+\}", x))
        bad = [k for k, v in t.items() if v and ph(k) != ph(v)]
        print(f"{f}: {len(cat) - len(miss)}/{len(cat)} tradotte, {len(miss)} mancanti, {len(stale)} in più (non nel catalogo: frasi composte o codici, restano utili), {len(bad)} con segnaposto diversi")
        for k in bad[:10]:
            print("   segnaposto:", k[:80], "->", t[k][:80])


if __name__ == "__main__":
    check() if "--check" in sys.argv else build()
