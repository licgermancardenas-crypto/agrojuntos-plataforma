"""Cambia el contorno departamental del atlas y de las vistas previas a
geoBoundaries (CC BY 3.0 IGO).

Antes:
  - el atlas (`mapa.html`, DATA.deps) dibujaba el contorno del WFS del IGN;
  - las vistas previas y el localizador de empresas (`data/geo_min.json`)
    usaban `peru_departamental_simple.geojson` (juaneladio/peru-geojson).
La licencia del IGN no se pudo verificar; el geojson declara MPL-2.0 pero no
dice de dónde salen sus polígonos. El proyecto pasó a una sola fuente de
límites (docs/mapa-fuentes.md).

Ahora los dos salen de las provincias de geoBoundaries PER ADM2 que el atlas
ya usa (`data/mapa_capas.json` → provs, con su departamento), unidas por
departamento: la misma fuente que el mapa multicapa (`build_teselas.py`).

El pipeline completo ya produce esto mismo (build_mapa_geo.py y
build_perfiles.py usan limites.py); este script sirve para rehacerlo desde lo
ya publicado, sin la carpeta de trabajo del pipeline.

Se conserva el formato de cada archivo —nombre, clave, una lista de anillos
que se rellenan por separado, y la caja `bb` del atlas— para que ningún
consumidor cambie. Se guardan solo anillos exteriores (el atlas rellena cada
anillo por separado; un hueco se pintaría como tierra) y se descartan las
astillas que deja unir provincias vecinas.

    python scripts/contorno_geoboundaries.py
"""
import io
import json
import re
import sys
import unicodedata
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
D = Path(__file__).resolve().parent.parent / "dashboard"

TOL_ATLAS = 0.002   # ~222 m, la misma tolerancia que usaba el contorno del IGN
TOL_MIN = 0.02      # vistas previas de 300 px: un vértice cada ~2 km
CIERRE = 0.0008     # ~90 m: cierra las rendijas entre provincias vecinas
AREA_MIN = 0.0001   # ~1.2 km²: lo menor es astilla, no territorio


def slug(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def poligono(anillos):
    p = Polygon(anillos[0], anillos[1:])
    return p if p.is_valid else p.buffer(0)


def multi(r):
    if r and isinstance(r[0][0][0], (int, float)):
        return poligono(r)
    return unary_union([poligono(x) for x in r])


def exteriores(g, tol, dec):
    g = g.simplify(tol, preserve_topology=True)
    partes = g.geoms if g.geom_type == "MultiPolygon" else [g]
    out = []
    for p in sorted(partes, key=lambda p: -p.area):
        if p.is_empty or p.area < AREA_MIN:
            continue
        c = [[round(x, dec), round(y, dec)] for x, y in p.exterior.coords]
        if len(c) >= 4:
            out.append(c)
    return out


CAPAS = json.loads((D / "data" / "mapa_capas.json").read_text(encoding="utf-8"))
por_dep = {}
for p in CAPAS["provs"]:
    por_dep.setdefault(slug(p["d"]), []).append(multi(p["r"]))
union = {k: unary_union(v).buffer(CIERRE).buffer(-CIERRE) for k, v in por_dep.items()}
print("departamentos unidos:", len(union))

# ---------------------------------------------------------------- atlas --
ruta = D / "mapa.html"
html = ruta.read_text(encoding="utf-8")
i = html.index('id="DATA"')
a = html.index(">", i) + 1
b = html.index("</script>", i)
DATA = json.loads(html[a:b])
vert_antes = sum(len(r) for d in DATA["deps"] for r in d["r"])
for d in DATA["deps"]:
    g = union[slug(d["n"])]
    d["r"] = exteriores(g, TOL_ATLAS, 4)
    x0, y0, x1, y1 = g.bounds
    d["bb"] = [round(x0, 4), round(y0, 4), round(x1, 4), round(y1, 4)]
vert = sum(len(r) for d in DATA["deps"] for r in d["r"])
nuevo = json.dumps(DATA, separators=(",", ":"), ensure_ascii=False)
ruta.write_text(html[:a] + nuevo + html[b:], encoding="utf-8")
print("atlas: %d -> %d vértices; anillos por departamento: %s" % (
    vert_antes, vert, {d["n"]: len(d["r"]) for d in DATA["deps"] if len(d["r"]) > 1}))

# ---------------------------------------------------------- geo_min.json --
rmin = D / "data" / "geo_min.json"
GEO = json.loads(rmin.read_text(encoding="utf-8"))
for d in GEO:
    d["r"] = exteriores(union[slug(d["n"])], TOL_MIN, 2)
rmin.write_text(json.dumps(GEO, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
print("geo_min.json: %d departamentos, %.1f KB" % (len(GEO), rmin.stat().st_size / 1024))
