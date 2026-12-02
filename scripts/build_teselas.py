"""Arma dashboard/tiles/peru.pmtiles: el mapa multicapa del Perú (oleada M).

Un solo archivo PMTiles con teselas vectoriales (MVT, gzip), zoom 2 a 10,
que MapLibre lee por pedidos de rango: no hay servidor de teselas ni
servicio externo. Solo entran capas con licencia verificada (ver
docs/mapa-fuentes.md):

  provincias     geoBoundaries PER ADM2 (fuente IGN / OCHA ROLAC),
                 CC BY 3.0 IGO. La geometría es la que ya usa el atlas
                 (data/mapa_capas.json → provs), con su departamento.
  departamentos  la disolución de esas mismas provincias por departamento:
                 hereda su licencia. NO se usa el contorno del WFS del IGN,
                 cuya licencia no se pudo verificar.
  sam            un punto por departamento (punto representativo de su
                 forma) con el SAM y los clientes del modelo v3
                 (data/resumen.json → regiones): dato propio.
  hex            la grilla H3 del atlas (DATA.hex en mapa.html): celdas y
                 cálculos propios.
  vial           la red vial del atlas (DATA.vial en mapa.html), tres
                 niveles: OpenStreetMap, ODbL.

    python scripts/build_teselas.py
"""
import gzip
import io
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

import mapbox_vector_tile as mvt
import mercantile
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from shapely.geometry import LineString, Point, Polygon, box, mapping, shape
from shapely.ops import transform, unary_union

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
D = Path(__file__).resolve().parent.parent / "dashboard"
ZMIN, ZMAX = 2, 10
EXT = 4096
BUF = 64 / EXT          # margen de la tesela, en fracción de su lado


def slug(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def merc(lon, lat):
    r = 6378137.0
    lat = max(min(lat, 85.0511), -85.0511)
    return (math.radians(lon) * r,
            math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * r)


def a_merc(g):
    return transform(lambda x, y, z=None: merc(x, y), g)


# ------------------------------------------------------------------ fuentes --
html = (D / "mapa.html").read_text(encoding="utf-8")
i = html.index('id="DATA"')
DATA = json.loads(html[html.index(">", i) + 1:html.index("</script>", i)])
CAPAS = json.loads((D / "data" / "mapa_capas.json").read_text(encoding="utf-8"))
RES = json.loads((D / "data" / "resumen.json").read_text(encoding="utf-8"))


def poligono(anillos):
    p = Polygon(anillos[0], anillos[1:])
    return p if p.is_valid else p.buffer(0)


def multi(r):
    """`r` es un polígono (lista de anillos) o una lista de polígonos."""
    if r and isinstance(r[0][0][0], (int, float)):
        return poligono(r)
    return unary_union([poligono(x) for x in r])


provs = []
for p in CAPAS["provs"]:
    g = multi(p["r"])
    provs.append({"g": g, "n": p["n"], "d": p["d"], "sam": round(p.get("sam") or 0),
                  "cli": round(p.get("cli") or 0)})
print("provincias:", len(provs))

reg = {slug(r["n"]): r for r in RES["regiones"]}
deps = []
for d in sorted({p["d"] for p in provs}):
    g = unary_union([p["g"] for p in provs if p["d"] == d]).buffer(0)
    r = reg.get(slug(d))
    deps.append({"g": g, "n": d, "sam": round(r["sam"]) if r else 0,
                 "cli": round(r["cli"]) if r else 0, "rank": r["rank"] if r else 0})
sin = [d["n"] for d in deps if not d["sam"]]
print("departamentos:", len(deps), "· sin SAM en resumen.json:", sin or "ninguno")

sam = [{"g": d["g"].representative_point(), "n": d["n"], "sam": d["sam"],
        "cli": d["cli"], "rank": d["rank"]} for d in deps if d["sam"]]

hexes = []
for h in DATA["hex"]:
    hexes.append({"g": Polygon(h[0]), "sam": h[1], "cli": h[2]})
print("hexágonos:", len(hexes))

vial = []
for nivel, trazos in DATA["vial"]["niveles"].items():
    for t in trazos:
        if len(t) >= 2:
            vial.append({"g": LineString(t), "nivel": int(nivel)})
print("tramos viales:", len(vial))

# Desde qué zoom entra cada capa, y cuánto se simplifica por zoom (en píxeles
# de tesela: medio píxel no se ve).
CAPA_DESDE = {"departamentos": 2, "sam": 2, "provincias": 3, "hex": 3, "vial": 3}
VIAL_DESDE = {1: 3, 2: 6, 3: 8}

FUENTES = {
    "departamentos": [(a_merc(d["g"]), {k: d[k] for k in ("n", "sam", "cli", "rank")}) for d in deps],
    "provincias": [(a_merc(p["g"]), {k: p[k] for k in ("n", "d", "sam", "cli")}) for p in provs],
    "sam": [(a_merc(s["g"]), {k: s[k] for k in ("n", "sam", "cli", "rank")}) for s in sam],
    "hex": [(a_merc(h["g"]), {"sam": h["sam"], "cli": h["cli"]}) for h in hexes],
    "vial": [(a_merc(v["g"]), {"nivel": v["nivel"]}) for v in vial],
}
for capa in FUENTES:
    FUENTES[capa] = [(g, a, g.bounds) for g, a in FUENTES[capa]]

todo = unary_union([d["g"] for d in deps])
W, S_, E, N = todo.bounds
print("caja:", [round(x, 3) for x in (W, S_, E, N)])

# ------------------------------------------------------------------ teselas --
salida = D / "tiles" / "peru.pmtiles"
salida.parent.mkdir(exist_ok=True)
teselas = {}
for z in range(ZMIN, ZMAX + 1):
    n_z = 0
    for t in mercantile.tiles(W, S_, E, N, [z]):
        b = mercantile.xy_bounds(t)
        lado = b.right - b.left
        m = lado * BUF
        caja = box(b.left - m, b.bottom - m, b.right + m, b.top + m)
        tol = lado / EXT * 0.5
        capas = []
        for nombre, feats in FUENTES.items():
            if z < CAPA_DESDE[nombre]:
                continue
            fs = []
            for g, a, bb in feats:
                if bb[2] < caja.bounds[0] or bb[0] > caja.bounds[2] or \
                   bb[3] < caja.bounds[1] or bb[1] > caja.bounds[3]:
                    continue
                if nombre == "vial" and z < VIAL_DESDE[a["nivel"]]:
                    continue
                gg = g if nombre == "sam" else g.intersection(caja)
                if gg.is_empty:
                    continue
                if nombre != "sam":
                    gg = gg.simplify(tol, preserve_topology=True)
                    if gg.is_empty:
                        continue
                fs.append({"geometry": gg, "properties": a})
            if fs:
                capas.append({"name": nombre, "features": fs})
        if not capas:
            continue
        datos = mvt.encode(capas, default_options={
            "quantize_bounds": (b.left, b.bottom, b.right, b.top), "extents": EXT})
        teselas[zxy_to_tileid(z, t.x, t.y)] = gzip.compress(datos, 9)
        n_z += 1
    print("  z%d: %d teselas" % (z, n_z))

with open(salida, "wb") as f:
    w = Writer(f)
    for tid in sorted(teselas):
        w.write_tile(tid, teselas[tid])
    cx, cy = (W + E) / 2, (S_ + N) / 2
    w.finalize(
        {"tile_type": TileType.MVT, "tile_compression": Compression.GZIP,
         "min_zoom": ZMIN, "max_zoom": ZMAX,
         "min_lon_e7": int(W * 1e7), "min_lat_e7": int(S_ * 1e7),
         "max_lon_e7": int(E * 1e7), "max_lat_e7": int(N * 1e7),
         "center_zoom": 5, "center_lon_e7": int(cx * 1e7), "center_lat_e7": int(cy * 1e7)},
        {"name": "AgroJuntos · Perú multicapa",
         "attribution": "Límites: geoBoundaries (IGN, OCHA ROLAC), CC BY 3.0 IGO · "
                        "Red vial: © colaboradores de OpenStreetMap, ODbL · "
                        "Mercado: modelo v3 de AgroJuntos",
         "vector_layers": [{"id": k, "minzoom": CAPA_DESDE[k], "maxzoom": ZMAX, "fields": {}}
                           for k in FUENTES]})
print("%s: %d teselas, %.2f MB" % (salida.name, len(teselas), salida.stat().st_size / 1e6))
