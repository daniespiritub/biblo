"""Parole etichettate delle edizioni greche della biblioteca (Tischendorf, Textus Receptus, Robinson-Pierpont).

Le fonti USFM di eBible marcano le parole con  \\w forma|lemma="…" strong="G0976" x-morph="N-NSF"\\w* .
  - Tischendorf: lemma, Strong e analisi (codici di Robinson);
  - Robinson-Pierpont 2018: Strong e analisi;
  - Textus Receptus: solo Strong, e non su tutte le parole.

Qui:
  1. si estraggono le parole nell'ordine del testo (le parole non marcate restano senza dati);
  2. si collega ogni parola a una voce del nostro lessico (chiave = lemma MorphGNT): prima per lemma
     (Tischendorf), poi per numero Strong se quel numero corrisponde a un solo lemma;
  3. si converte l'analisi di Robinson nel formato MorphGNT usato dal sito ("V.3AAI-S--").
Nessuna parola viene «indovinata»: se il collegamento non è univoco resta vuoto e si conta nel rapporto.
"""
import re, unicodedata

BS = chr(92)
WTAG = re.compile(re.escape(BS) + r"\+?w (.*?)\|([^" + re.escape(BS) + r"]*)" + re.escape(BS) + r"\+?w\*")
ATTR = re.compile(r'([\w-]+)="([^"]*)"')
# stessa definizione di parola del lettore (lettere e segni, con l'apostrofo dell'elisione)
WORD = re.compile(r"[^\W\d_](?:[^\W\d_]|[̀-ͯ᷀-᷿’ʼ'᾽])*")


def strip_notes(raw: str) -> str:
    raw = re.sub(re.escape(BS) + r"x .*?" + re.escape(BS) + r"x\*", "", raw)
    raw = re.sub(re.escape(BS) + r"f .*?" + re.escape(BS) + r"f\*", "", raw)
    return re.sub(re.escape(BS) + r"(vp|va|ca) .*?" + re.escape(BS) + r"\1\*", "", raw)


def words(raw: str) -> list[tuple[str, str, str, str]]:
    """[(parola, lemma, strong, morph)] nell'ordine del testo."""
    raw = strip_notes(raw)
    out, last = [], 0
    for m in WTAG.finditer(raw):
        plain = re.sub(re.escape(BS) + r"\+?[a-z]+\d*\*?", " ", raw[last:m.start()])
        out += [(w, "", "", "") for w in WORD.findall(plain)]
        a = dict(ATTR.findall(m.group(2)))
        for w in WORD.findall(m.group(1)):
            out.append((w, a.get("lemma", ""), a.get("strong", ""), a.get("x-morph", "")))
        last = m.end()
    plain = re.sub(re.escape(BS) + r"\+?[a-z]+\d*\*?", " ", raw[last:])
    out += [(w, "", "", "") for w in WORD.findall(plain)]
    return out


# ---------------------------------------------------------------- Robinson -> MorphGNT
POS = {"N": "N", "A": "A", "T": "RA", "CONJ": "C", "COND": "C", "PREP": "P", "ADV": "D", "PRT": "X", "INJ": "I",
       "HEB": "N", "ARAM": "N", "P": "RP", "F": "RP", "C": "RP", "R": "RR", "D": "RD", "K": "RD", "Q": "RI", "I": "RI", "X": "RI",
       "S": "A", "V": "V"}
TENSE = {"P": "P", "I": "I", "F": "F", "A": "A", "R": "X", "L": "Y"}
VOICE = {"A": "A", "M": "M", "P": "P", "D": "M", "O": "P", "N": "M", "E": "M", "Q": "A"}
MOOD = {"I": "I", "S": "S", "O": "O", "M": "D", "N": "N", "P": "P", "R": "P"}
NOM = re.compile(r"^([NGDAV])([SP])([MFN])?$")


def robinson(code: str) -> str:
    """'V-AAI-3S' -> 'V.3AAI-S--'; '' se il codice non è riconosciuto."""
    if not code:
        return ""
    parts = code.split("-")
    head = parts[0]
    pos = POS.get(head)
    if not pos:
        return ""
    slot = ["-"] * 8          # persona, tempo, diatesi, modo, caso, numero, genere, grado
    rest = parts[1:]
    if head == "V":
        if not rest:
            return pos
        tvm = rest[0].lstrip("2")                       # 2A = aoristo secondo: stesso tempo
        if len(tvm) < 3:
            return pos
        slot[1], slot[2], slot[3] = TENSE.get(tvm[0], "-"), VOICE.get(tvm[1], "-"), MOOD.get(tvm[2], "-")
        if len(rest) > 1:
            x = rest[1]
            if re.match(r"^[123][SP]$", x):
                slot[0], slot[5] = x[0], x[1]
            elif NOM.match(x):
                c, n, g = NOM.match(x).groups()
                slot[4], slot[5], slot[6] = c, n, g or "-"
    elif head in ("CONJ", "COND", "PREP", "ADV", "PRT", "INJ", "HEB", "ARAM"):
        return pos
    else:
        if not rest:
            return pos
        x = rest[0]
        if head in ("P", "F") and x[:1] in "123":       # persona esplicita
            slot[0], x = x[0], x[1:]
        if head == "S" and len(x) >= 5:                 # possessivo: persona + numero del possessore, poi caso/numero/genere
            x = x[2:]
        m = NOM.match(x)
        if not m:
            return pos                                   # indeclinabili (N-PRI, A-NUI, ...)
        c, n, g = m.groups()
        slot[4], slot[5], slot[6] = c, n, g or "-"
        if len(rest) > 1 and rest[1] in ("C", "S"):
            slot[7] = rest[1]
    return pos + "." + "".join(slot)


# ---------------------------------------------------------------- collegamento al lessico
def _fold(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return unicodedata.normalize("NFC", "".join(ch for ch in s if unicodedata.category(ch) != "Mn")).replace("ς", "σ")


def _snum(s: str) -> str:
    m = re.match(r"^G0*(\d+)", s or "")
    return m.group(1) if m else ""


# convenzioni di lemmatizzazione diverse tra Tischendorf e MorphGNT (stesso vocabolo, voce diversa):
# MorphGNT mette i plurali dei pronomi personali sotto il singolare, il medio ἄρχομαι sotto ἄρχω
# e l'aoristo suppletivo ἔφαγον sotto ἐσθίω. Solo casi univoci.
ALIAS = {"ὑμεῖς": "σύ", "ἡμεῖς": "ἐγώ", "ἄρχομαι": "ἄρχω", "φάγω": "ἐσθίω"}


class Linker:
    """Collega (lemma, strong) a una chiave del lessico greco (lemma MorphGNT)."""

    def __init__(self, lex: dict):
        self.keys = set(lex)
        self.by_nfc = {unicodedata.normalize("NFC", k): k for k in lex}
        self.by_fold: dict = {}
        for k in lex:
            self.by_fold.setdefault(_fold(k), set()).add(k)
        self.by_strong: dict = {}
        for k, e in lex.items():
            for s in e.get("strong") or []:
                n = _snum(s)
                if n:
                    self.by_strong.setdefault(n, set()).add(k)

    def link(self, lemma: str, strong: str) -> tuple[str, str]:
        """(chiave, metodo) con metodo in lemma | lemma_senza_accenti | strong | '' (nessuno)."""
        if lemma:
            al = ALIAS.get(unicodedata.normalize("NFC", lemma))
            if al and al in self.keys:
                return al, "lemma_convenzione"
            k = self.by_nfc.get(unicodedata.normalize("NFC", lemma))
            if k:
                return k, "lemma"
            ks = self.by_fold.get(_fold(lemma), set())
            if len(ks) == 1:
                return next(iter(ks)), "lemma_senza_accenti"
        ks = self.by_strong.get(_snum(strong), set())
        if len(ks) == 1:
            return next(iter(ks)), "strong"
        if lemma and ks:                                  # più lemmi per lo stesso Strong: decide il lemma, se coincide
            m = [k for k in ks if _fold(k) == _fold(lemma)]
            if len(m) == 1:
                return m[0], "strong+lemma"
        return "", ""


# ---------------------------------------------------------------- numeri Strong della KJV (eBible eng-kjv)
# Nella KJV di eBible il numero Strong sta su una parola o su una frase:  \w in the beginning|strong="H7225"\w* .
# Nel versetto si salva  k = "- H7225 ^ ^ ..."  con un elemento per ogni parola del testo (stessa divisione del lettore):
#   H7225 / G0976 = prima parola della frase con quel numero;  ^ = parola successiva della stessa frase;  - = senza numero.
from collections import Counter


def strong_tokens(raw: str) -> list[tuple[str, str]]:
    """[(parola, elemento)] nell'ordine del testo."""
    raw = strip_notes(raw)
    out, last = [], 0
    for m in WTAG.finditer(raw):
        plain = re.sub(re.escape(BS) + r"\+?[a-z]+\d*\*?", " ", raw[last:m.start()])
        out += [(w, "-") for w in WORD.findall(plain)]
        sn = dict(ATTR.findall(m.group(2))).get("strong", "").split()[:1]
        sn = sn[0] if sn and re.fullmatch(r"[HG]\d{1,5}", sn[0]) else ""
        for i, w in enumerate(WORD.findall(m.group(1))):
            out.append((w, (sn if i == 0 else "^") if sn else "-"))
        last = m.end()
    plain = re.sub(re.escape(BS) + r"\+?[a-z]+\d*\*?", " ", raw[last:])
    out += [(w, "-") for w in WORD.findall(plain)]
    return out


class StrongStats:
    """Collega i numeri ai versetti (campo k) e conta come la KJV traduce ogni numero."""

    def __init__(self):
        self.n = 0
        self.renders: dict = {}
        self.verses: Counter = Counter()
        self.skipped = 0
        self.forms: dict = {}

    def add(self, ed: str, osis: str, v: dict, toks: list) -> None:
        if not any(t not in ("-", "^") for _w, t in toks):
            return
        text = re.sub(r"<[^>]+>", "", v.get("html", "")).replace("&amp;", "&")
        if len(WORD.findall(text)) != len(toks):
            self.skipped += 1
            return
        v["k"] = " ".join(t for _w, t in toks)
        seen = set()
        cur, words = "", []
        for w, t in toks + [("", "-")]:
            if t == "^" and cur:
                words.append(w)
                continue
            if cur:
                # si conta senza distinguere maiuscole (inizio di frase), si mostra la forma più frequente («God», non «god»)
                orig = " ".join(words)
                key = orig.lower()
                self.renders.setdefault(cur, Counter())[key] += 1
                self.forms.setdefault((cur, key), Counter())[orig] += 1
                self.n += 1
                if cur not in seen:
                    self.verses[cur] += 1
                    seen.add(cur)
            cur, words = (t, [w]) if t not in ("-", "^") else ("", [])

    def result(self) -> dict:
        return {k: {"n": sum(c.values()), "v": self.verses[k], "r": [[self.forms[(k, p)].most_common(1)[0][0], n] for p, n in c.most_common(12)], "rn": len(c)}
                for k, c in sorted(self.renders.items())}

    def report(self) -> str:
        return f"{self.n} frasi con numero, {len(self.renders)} numeri diversi, versetti non allineati {self.skipped}"
