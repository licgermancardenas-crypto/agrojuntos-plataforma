"""Límites provinciales y departamentales del Perú, con licencia verificada.

Una sola fuente para todo el pipeline: las provincias de geoBoundaries PER
ADM2 (fuente declarada Instituto Geográfico Nacional y OCHA ROLAC, licencia
CC BY 3.0 IGO, verificada en la API de geoBoundaries el 01/12/2026). Los
departamentos son la unión de sus provincias. Hasta esa fecha el contorno
departamental salía del WFS del IGN (licencia no verificada) y las vistas
previas de `juaneladio/peru-geojson` (MPL-2.0 declarada, sin procedencia de
los polígonos); se decidió una sola fuente con procedencia declarada
(docs/mapa-fuentes.md).

Lo usan build_mapa_geo.py (atlas) y build_perfiles.py (vistas previas y
localizador de empresas). Las rutas son relativas a la carpeta de trabajo del
pipeline, como en el resto de los build_*.

geoBoundaries no trae el departamento: el par (departamento, provincia) se
recupera por cruce ESPACIAL contra el archivo publicado «simple» —el punto
representativo de cada forma nueva dentro de la forma vieja—, no por nombre.
Del archivo viejo solo se toman los nombres; su geometría no se publica.
"""
import warnings

import geopandas as gpd

GB_PROVINCIAS = "data/ign/provincias_gb.geojson"
NOMBRES_PROVINCIAS = "data/peru_provincial_simple.geojson"

CIERRE = 0.0008     # ~90 m: cierra las rendijas entre provincias vecinas
AREA_MIN = 0.0001   # ~1.2 km²: lo menor es astilla, no territorio


def provincias():
    """GeoDataFrame de provincias de geoBoundaries con FIRST_NOMB (departamento)
    y NOMBPROV (provincia), en EPSG:4326, sin simplificar."""
    vieja = gpd.read_file(NOMBRES_PROVINCIAS).to_crs(4326)
    gb = gpd.read_file(GB_PROVINCIAS).to_crs(4326)
    gb["geometry"] = gb.geometry.buffer(0)
    pt = gb.copy()
    pt["geometry"] = gb.geometry.representative_point()
    j = gpd.sjoin(pt, vieja[["FIRST_NOMB", "NOMBPROV", "geometry"]],
                  how="left", predicate="within")
    # Si el punto cae en dos formas viejas (bordes que se tocan), una sola:
    # la primera. Sin esto el cruce devuelve más filas que provincias.
    j = j[~j.index.duplicated(keep="first")]
    gb["FIRST_NOMB"] = j["FIRST_NOMB"].values
    gb["NOMBPROV"] = j["NOMBPROV"].values
    sin = int(gb["NOMBPROV"].isna().sum())
    if sin:
        print(f"  aviso: {sin} provincias de geoBoundaries sin ubicar, se descartan")
    return gb[gb["NOMBPROV"].notna()].copy()


def departamentos(prov=None):
    """GeoDataFrame NOMBDEP + geometry: la unión de las provincias de cada
    departamento, con las rendijas entre vecinas cerradas. Sin simplificar."""
    if prov is None:
        prov = provincias()
    dep = prov[["FIRST_NOMB", "geometry"]].dissolve(by="FIRST_NOMB").reset_index()
    dep = dep.rename(columns={"FIRST_NOMB": "NOMBDEP"})
    # El buffer va en grados a propósito (~90 m a esta latitud): solo cierra
    # rendijas, no mide nada, y geopandas avisaría por el CRS geográfico.
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        dep["geometry"] = dep.geometry.buffer(CIERRE).buffer(-CIERRE)
    return dep


def exteriores(geom, dec):
    """Anillos exteriores de mayor a menor, sin astillas, redondeados a `dec`
    decimales. Los mapas del sitio rellenan cada anillo por separado: un hueco
    se pintaría como tierra, así que no se guardan."""
    partes = geom.geoms if geom.geom_type == "MultiPolygon" else [geom]
    out = []
    for p in sorted(partes, key=lambda p: -p.area):
        if p.is_empty or p.area < AREA_MIN:
            continue
        r = [[round(x, dec), round(y, dec)] for x, y in p.exterior.coords]
        if len(r) > 3:
            out.append(r)
    return out
