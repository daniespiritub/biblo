"""Luoghi biblici per capitolo e base cartografica delle mappe.

Fonti (sources.json):
  - openbible-geo: ancient.jsonl di OpenBible.info (CC BY 4.0): luoghi, versetti, identificazioni e loro punteggio
    (time_total: fiducia degli studi recenti, 0–1000). Si prende l'identificazione col punteggio più alto e il suo
    primo punto (lonlat); le identificazioni «special» (luogo sconosciuto, ecc.) restano senza punto.
  - naturalearth: terre, laghi e fiumi 1:10m (pubblico dominio), ritagliati sulla regione e semplificati.

Uscite:
  data/build/geo.json   { "Gen.35": [[nome, tipo, lon, lat, fiducia, [versetti], slug], ...] }
  data/build/mappa.json { "box": [lon0, lat0, lon1, lat1], "k": scala, "land": d, "lakes": d, "rivers": d }
Proiezione delle mappe: x = (lon - LON0) * COS * K, y = (LAT1 - lat) * K (equirettangolare centrata a 32° N).
"""
import json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOX = (-10.0, 8.0, 62.0, 50.0)          # lon0, lat0, lon1, lat1: dalla Spagna alla Persia, dall'Etiopia al Mar Nero
K = 1000                                 # unità per grado (0,001° ≈ 100 m)
COS = math.cos(math.radians(32))
TOL = 0.015                              # semplificazione (gradi, ~1,5 km)


def proj(lon: float, lat: float) -> tuple[float, float]:
    return ((lon - BOX[0]) * COS * K, (BOX[3] - lat) * K)


# ---------------------------------------------------------------- luoghi
def places(path: Path) -> tuple[dict, dict]:
    by_ch: dict = {}
    rep = {"luoghi": 0, "con_punto": 0, "senza_punto": 0}
    for line in path.read_text("utf-8").splitlines():
        x = json.loads(line)
        rep["luoghi"] += 1
        ids = [i for i in x.get("identifications", []) if i.get("resolutions")]
        best = None
        for i in sorted(ids, key=lambda i: -(i.get("score", {}).get("time_total") or 0)):
            r = next((r for r in i["resolutions"] if r.get("lonlat")), None)
            if r:
                best = (i, r)
                break
        if not best:
            rep["senza_punto"] += 1
            continue
        rep["con_punto"] += 1
        i, r = best
        lon, lat = (float(v) for v in r["lonlat"].split(","))
        conf = int(i.get("score", {}).get("time_total") or 0)
        name = re.sub(r"\s+\d+$", "", x["friendly_id"])
        typ = (x.get("types") or [""])[0]
        verses: dict = {}
        for v in x.get("verses", []):
            m = re.match(r"^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$", v.get("osis", ""))
            if m:
                verses.setdefault(f"{m.group(1)}.{m.group(2)}", []).append(int(m.group(3)))
        for ch, vs in verses.items():
            by_ch.setdefault(ch, []).append([name, typ, round(lon, 4), round(lat, 4), conf, sorted(set(vs)), x.get("url_slug") and f"{x['id']}/{x['url_slug']}" or x["id"]])
    for lst in by_ch.values():
        lst.sort(key=lambda p: (p[5][0], p[0]))
    return by_ch, rep


# ---------------------------------------------------------------- base cartografica
def _clip_poly(pts: list, box: tuple) -> list:
    """Sutherland–Hodgman su un rettangolo (lon/lat)."""
    x0, y0, x1, y1 = box
    def clip(points, inside, inter):
        out = []
        for i, p in enumerate(points):
            q = points[i - 1]
            if inside(p):
                if not inside(q):
                    out.append(inter(q, p))
                out.append(p)
            elif inside(q):
                out.append(inter(q, p))
        return out
    def ix(a, b, x):  # intersezione con la verticale x
        t = (x - a[0]) / (b[0] - a[0]); return (x, a[1] + t * (b[1] - a[1]))
    def iy(a, b, y):
        t = (y - a[1]) / (b[1] - a[1]); return (a[0] + t * (b[0] - a[0]), y)
    p = pts
    for inside, inter in ((lambda p: p[0] >= x0, lambda a, b: ix(a, b, x0)), (lambda p: p[0] <= x1, lambda a, b: ix(a, b, x1)),
                          (lambda p: p[1] >= y0, lambda a, b: iy(a, b, y0)), (lambda p: p[1] <= y1, lambda a, b: iy(a, b, y1))):
        if not p:
            break
        p = clip(p, inside, inter)
    return p


def _dp(pts: list, tol: float) -> list:
    """Douglas–Peucker iterativo (un anello chiuso si divide nel punto più lontano dall'inizio)."""
    if len(pts) < 3:
        return pts
    if pts[0] == pts[-1] and len(pts) > 3:
        far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
        return _dp(pts[:far + 1], tol) + _dp(pts[far:], tol)[1:]
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy) or 1e-12
        best, bi = 0.0, -1
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / n
            if d > best:
                best, bi = d, i
        if best > tol and bi > 0:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def _path(rings: list, close: bool) -> str:
    out = []
    for r in rings:
        if len(r) < (3 if close else 2):
            continue
        xy = [proj(*p) for p in r]
        s = "M" + " ".join(f"{x:.0f},{y:.0f}" if K >= 100 else f"{x:.1f},{y:.1f}" for x, y in xy)
        out.append(s + ("Z" if close else ""))
    return "".join(out)


def _rings(geom: dict) -> list:
    t, c = geom["type"], geom["coordinates"]
    if t == "Polygon":
        return c
    if t == "MultiPolygon":
        return [r for poly in c for r in poly]
    if t == "LineString":
        return [c]
    if t == "MultiLineString":
        return c
    return []


def _in_box(r: list, box: tuple) -> bool:
    xs = [p[0] for p in r]; ys = [p[1] for p in r]
    return not (max(xs) < box[0] or min(xs) > box[2] or max(ys) < box[1] or min(ys) > box[3])


def basemap(ne: Path) -> dict:
    out = {"box": list(BOX), "k": K, "cos": round(COS, 6)}
    for name, file, close in (("land", "ne_10m_land.geojson", True), ("lakes", "ne_10m_lakes.geojson", True),
                              ("rivers", "ne_10m_rivers_lake_centerlines.geojson", False)):
        f = ne / file
        if not f.exists():
            continue
        rings = []
        for feat in json.loads(f.read_text("utf-8"))["features"]:
            for r in _rings(feat["geometry"]):
                r = [tuple(p[:2]) for p in r]
                if not _in_box(r, BOX):
                    continue
                if close:
                    r = _clip_poly(r, BOX)
                else:
                    r = [p for p in r if BOX[0] - 1 <= p[0] <= BOX[2] + 1 and BOX[1] - 1 <= p[1] <= BOX[3] + 1]
                r = _dp(r, TOL)
                rings.append(r)
        out[name] = _path(rings, close)
    return out


def build(raw: Path, out: Path) -> dict:
    rep = {}
    a = raw / "openbible-geo" / "path" / "ancient.jsonl"
    if a.exists():
        by_ch, rep = places(a)
        (out / "geo.json").write_text(json.dumps(by_ch, ensure_ascii=False, separators=(",", ":")), "utf-8")
        rep["capitoli"] = len(by_ch)
    ne = raw / "naturalearth" / "path"
    if ne.exists():
        m = basemap(ne)
        (out / "mappa.json").write_text(json.dumps(m, separators=(",", ":")), "utf-8")
        rep["mappa_kb"] = round(len(json.dumps(m)) / 1024)
    return rep


if __name__ == "__main__":
    print(build(ROOT / "raw", ROOT / "build"))
