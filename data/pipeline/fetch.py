"""Scarica le fonti registrate in data/sources.json in data/raw/<id>/.

- Solo libreria standard.
- Le fonti GitHub sono fissate a un commit: il risultato è riproducibile.
- Le fonti eBible non hanno versioni fisse: si registra lo SHA-256 dello zip
  in data/sources.lock.json, così ogni cambiamento a monte diventa visibile.
"""
import hashlib, io, json, re, sys, urllib.parse, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
LOCK = ROOT / "sources.lock.json"
UA = {"User-Agent": "storia-del-testo-pipeline/0.1"}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def gh_list(repo: str, commit: str, path: str) -> list[str]:
    data = json.loads(get(f"https://api.github.com/repos/{repo}/contents/{urllib.parse.quote(path)}?ref={commit}"))
    return [x["name"] for x in data if x["type"] == "file"]


def fetch_github(src: dict, lock: dict) -> None:
    o = src["origine"]
    for key in ("path", "apparato"):
        if key not in o:
            continue
        dest = RAW / src["id"] / key
        dest.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256()
        for name in sorted(gh_list(o["repo"], o["commit"], o[key])):
            if o.get("filtro") and o["filtro"] not in name:
                continue
            if o.get("files") and name not in o["files"]:
                continue
            folder = f"{urllib.parse.quote(o[key])}/" if o[key] else ""
            url = f"https://raw.githubusercontent.com/{o['repo']}/{o['commit']}/{folder}{urllib.parse.quote(name)}"
            body = get(url)
            digest.update(name.encode() + body)
            # i file STEPBible hanno nomi lunghi con spazi: si salvano con il nome dell'id
            local = f"{src['id']}.txt" if src["id"] in ("tvtms", "tbesg", "tbesh", "lsj") else name
            (dest / local).write_bytes(body)
            print(f"  {src['id']}/{key}/{name}")
        lock[f"{src['id']}:{key}"] = {"commit": o["commit"], "sha256": digest.hexdigest()}


def fetch_ebible(src: dict, lock: dict) -> None:
    eid = src["origine"]["id"]
    body = get(f"https://ebible.org/Scriptures/{eid}_usfm.zip")
    sha = hashlib.sha256(body).hexdigest()
    prev = lock.get(src["id"], {}).get("sha256")
    if prev and prev != sha:
        print(f"  ATTENZIONE: {eid} è cambiato a monte ({prev[:12]} → {sha[:12]}). Rivedere le differenze.")
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(body)) as z:
        for n in z.namelist():
            if n.lower().endswith((".usfm", ".sfm", ".htm", ".txt")):
                (dest / Path(n).name).write_bytes(z.read(n))
    lock[src["id"]] = {"url": f"https://ebible.org/Scriptures/{eid}_usfm.zip", "sha256": sha}
    print(f"  {src['id']}: {eid} sha256 {sha[:12]}")


def fetch_zip(src: dict, lock: dict) -> None:
    """Archivio senza versioni fisse: si registra lo SHA-256 e si avvisa se cambia a monte."""
    o = src["origine"]
    body = get(o["url"])
    sha = hashlib.sha256(body).hexdigest()
    prev = lock.get(src["id"], {}).get("sha256")
    if prev and prev != sha:
        print(f"  ATTENZIONE: {src['id']} è cambiato a monte ({prev[:12]} → {sha[:12]}). Rivedere le differenze.")
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(body)) as z:
        (dest / o["file"]).write_bytes(z.read(o["file"]))
    lock[src["id"]] = {"url": o["url"], "sha256": sha}
    print(f"  {src['id']}: sha256 {sha[:12]}")


def fetch_file(src: dict, lock: dict) -> None:
    o = src["origine"]
    body = get(o["url"])
    sha = hashlib.sha256(body).hexdigest()
    prev = lock.get(src["id"], {}).get("sha256")
    if prev and prev != sha:
        print(f"  ATTENZIONE: {src['id']} è cambiato a monte ({prev[:12]} → {sha[:12]}). Rivedere le differenze.")
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    (dest / o["file"]).write_bytes(body)
    lock[src["id"]] = {"url": o["url"], "sha256": sha}
    print(f"  {src['id']}: sha256 {sha[:12]}")


def fetch_mccheyne(src: dict, lock: dict) -> None:
    """Calendario di M'Cheyne (1842) dal server XML di edginet.org: un file per giorno (0–364), si tengono solo i riferimenti."""
    o = src["origine"]
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    for d in range(365):
        body = get(o["url"].replace("{day}", str(d)))
        (dest / f"day{d:03d}.xml").write_bytes(body)
        refs = re.findall(rb'<reading class="(family|secret)">.*?<reference>(.*?)</reference>', body, re.S)
        digest.update(repr(refs).encode())
    lock[src["id"]] = {"url": o["url"], "sha256": digest.hexdigest(), "nota": "hash dei soli riferimenti"}
    print(f"  mccheyne: 365 giorni")


def fetch_crosswire(src: dict, lock: dict) -> None:
    """Modulo SWORD di CrossWire (pacchetto rawzip): si conserva lo zip intero, conf compreso."""
    name = src["origine"]["modulo"]
    url = f"https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/{name}.zip"
    body = get(url)
    sha = hashlib.sha256(body).hexdigest()
    prev = lock.get(src["id"], {}).get("sha256")
    if prev and prev != sha:
        print(f"  ATTENZIONE: {name} è cambiato a monte ({prev[:12]} → {sha[:12]}). Rivedere le differenze.")
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    (dest / f"{name}.zip").write_bytes(body)
    lock[src["id"]] = {"url": url, "sha256": sha}
    print(f"  {src['id']}: {name} sha256 {sha[:12]}")


def fetch_ntvmr(src: dict, lock: dict) -> None:
    """Una richiesta per manoscritto trascritto dal CNTR (servono già i file in data/raw/cntr)."""
    import time
    ids = sorted(p.stem for p in (RAW / "cntr" / "path").glob("*.txt"))
    if not ids:
        print("  prima va scaricata la fonte 'cntr'")
        return
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    for ms in ids:
        body = get(src["origine"]["api"] + "?" + urllib.parse.urlencode({"gaNum": ms, "detail": "page"}))
        (dest / f"{ms}.xml").write_bytes(body)
        digest.update(ms.encode() + body)
        time.sleep(0.4)   # richieste distanziate: è un servizio pubblico di un istituto di ricerca
    lock[src["id"]] = {"api": src["origine"]["api"], "manoscritti": len(ids), "sha256": digest.hexdigest()}
    print(f"  ntvmr: {len(ids)} schede")


def fetch_librivox(src: dict, lock: dict) -> None:
    """Catalogo LibriVox (API pubblica): solo i metadati e gli indirizzi dei file audio, non l'audio."""
    o = src["origine"]
    books = {}
    for q in o["query"]:
        k, v = q.split("=", 1)
        url = "https://librivox.org/api/feed/audiobooks/?" + urllib.parse.urlencode({k: v, "format": "json", "extended": 1, "limit": 300})
        for b in json.loads(get(url)).get("books", []):
            if b.get("language") == o["lingua"]:
                books[b["id"]] = b
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)
    body = json.dumps(sorted(books.values(), key=lambda b: b["id"]), ensure_ascii=False, indent=1).encode("utf-8")
    (dest / "catalogo.json").write_bytes(body)
    lock[src["id"]] = {"query": o["query"], "audiolibri": len(books), "sha256": hashlib.sha256(body).hexdigest()}
    print(f"  librivox: {len(books)} audiolibri")


def fetch_tertullian(src: dict, lock: dict) -> None:
    """Padri della Chiesa (ANF/NPNF) dal sito di Roger Pearse (tertullian.org/fathers2, «All of the files here are in the
    public domain. Copy freely»): l'indice, l'indice di ogni volume e le sue pagine. Richieste distanziate di 1 s; i file
    già scaricati non si richiedono di nuovo, così si può riprendere."""
    import time
    o = src["origine"]
    base = o["url"].rstrip("/") + "/"
    dest = RAW / src["id"]
    dest.mkdir(parents=True, exist_ok=True)

    import urllib.error
    missing: list = []

    def page(rel: str) -> bytes:
        f = dest / rel
        if f.exists() and f.stat().st_size > 0:
            return f.read_bytes()
        f.parent.mkdir(parents=True, exist_ok=True)
        for tent in range(3):
            try:
                body = get(base + rel)
                break
            except urllib.error.HTTPError as e:
                if e.code == 404:        # file citato ma assente sul sito: si annota e si va avanti
                    missing.append(rel)
                    time.sleep(1.0)
                    return b""
                if tent == 2:
                    raise
                time.sleep(5)
            except Exception:            # rete instabile: si riprova
                if tent == 2:
                    raise
                time.sleep(5)
        f.write_bytes(body)
        time.sleep(1.0)
        return body

    index = page("index.htm").decode("latin-1")
    vols = list(dict.fromkeys(re.findall(r'href="([A-Z0-9-]+)/TOC\.htm"', index, re.I)))
    digest = hashlib.sha256()
    n = 0
    for v in vols:
        toc = page(f"{v}/TOC.htm").decode("latin-1")
        files = list(dict.fromkeys(h for h in re.findall(r'href="([^"#:/]+\.htm)', toc, re.I) if h.lower() != "toc.htm"))
        notes: list = []
        for f in files:
            body = page(f"{v}/{f}")
            digest.update(f"{v}/{f}".encode() + body)
            n += 1
            # le note dei curatori stanno in file a parte: footnote/fnN.htm
            for fn in re.findall(r'href="(footnote/fn\d+\.htm)', body.decode("latin-1"), re.I):
                if fn not in notes:
                    notes.append(fn)
        for fn in notes:
            body = page(f"{v}/{fn}")
            digest.update(f"{v}/{fn}".encode() + body)
            n += 1
        print(f"  {v}: {len(files)} pagine, {len(notes)} file di note")
    lock[src["id"]] = {"url": base, "volumi": len(vols), "pagine": n, "assenti_sul_sito": missing, "sha256": digest.hexdigest()}
    print(f"  padri: {len(vols)} volumi, {n} pagine, {len(missing)} assenti sul sito: {missing}")


def main(only: list[str]) -> None:
    sources = json.loads((ROOT / "sources.json").read_text("utf-8"))["sources"]
    lock = json.loads(LOCK.read_text("utf-8")) if LOCK.exists() else {}
    for src in sources:
        if only and src["id"] not in only:
            continue
        if src["origine"]["tipo"] == "manuale":      # dati ricavati a mano dalla fonte (data/piani/...): niente da scaricare
            continue
        print(f"[{src['id']}] {src['titolo']['it']}")
        {"github": fetch_github, "ebible": fetch_ebible, "zip": fetch_zip, "file": fetch_file, "ntvmr": fetch_ntvmr, "librivox": fetch_librivox, "crosswire": fetch_crosswire, "mccheyne": fetch_mccheyne, "tertullian": fetch_tertullian}[src["origine"]["tipo"]](src, lock)
    LOCK.write_text(json.dumps(lock, indent=2, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
