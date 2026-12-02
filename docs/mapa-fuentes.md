# Mapa multicapa — fuentes y licencias

Regla del proyecto: una geometría, tesela o imagen de terceros entra solo con
la licencia verificada y su atribución a la vista. Si no se puede verificar,
no se usa. **No se usa GADM** (su licencia no permite el uso comercial).

## `dashboard/tiles/peru.pmtiles` (oleada M)

Generado por `scripts/build_teselas.py`: teselas vectoriales MVT, gzip, zoom 2
a 10, 1,419 teselas, 2.4 MB. MapLibre lo lee por pedidos de rango: no hay
servidor de teselas ni mapa base de terceros.

| Capa | Fuente | Licencia | Verificación |
|---|---|---|---|
| `provincias` (196) | geoBoundaries PER ADM2; fuente declarada: Instituto Geográfico Nacional y OCHA ROLAC | **CC BY 3.0 IGO**: uso comercial permitido con atribución | API de geoBoundaries, campo `boundaryLicense` de `gbOpen/PER/ADM2`, consultada el 01/12/2026; origen en https://data.humdata.org/dataset/limites-de-peru |
| `departamentos` (25) | Disolución de esas mismas provincias por departamento | Hereda CC BY 3.0 IGO | — |
| `sam` (24 puntos) | Punto representativo de cada departamento con el SAM y los clientes del modelo v3 (`data/resumen.json`) | Dato propio | Callao no tiene fila propia en el modelo (va dentro de Lima) y no lleva burbuja |
| `hex` (1,993 celdas) | Grilla H3 del atlas con el SAM por celda (miles de US$) | Dato propio; H3 es software Apache 2.0 | — |
| `vial` (10,656 trazos, 3 niveles) | OpenStreetMap, vía `build_vial_mapa.py` | **ODbL 1.0**, © colaboradores de OpenStreetMap | Atribución en el mapa |

La atribución está en el control (i) del mapa —«Límites: geoBoundaries (IGN,
OCHA), CC BY 3.0 IGO · Vías: © OpenStreetMap, ODbL»— y en los metadatos del
PMTiles.

### Lo que se dejó fuera, y por qué

- **Contorno departamental del WFS del IGN.** Es el que usa hoy el atlas
  (`/mapa`). No se encontró su licencia: Geo Perú remite a «las
  consideraciones definidas por las entidades productoras» y un agregador lo
  lista como «Copyright». Hasta verificarla, la capa nueva no lo usa: los
  departamentos salen de disolver las provincias de geoBoundaries.
- **geoBoundaries PER ADM1.** Su licencia es dominio público, pero su fuente es
  una imagen de Wikimedia Commons: no sirve como límite.
- **Sectores estadísticos de MIDAGRI.** Licencia no verificada.

## Librerías

| Archivo | Proyecto | Licencia |
|---|---|---|
| `dashboard/vendor/maplibre-gl.js`, `.css` | MapLibre GL JS 5.24.1 | BSD-3-Clause — `vendor/LICENSE-maplibre-gl.txt` |
| `dashboard/vendor/pmtiles.js` | PMTiles 4.5.0 (Protomaps) | BSD-3-Clause — `vendor/LICENSE-pmtiles.txt`; la especificación es CC0 |

## Atlas y vistas previas (cambiado el 01/12/2026)

El atlas (`/mapa`, `DATA.deps`) dibujaba el contorno departamental del WFS del
IGN, y las vistas previas y el localizador de empresas (`data/geo_min.json`)
usaban `peru_departamental_simple.geojson`, publicado en GitHub. Ninguna de
las dos licencias se pudo verificar. Desde esta fecha los dos salen de la
unión por departamento de las provincias de geoBoundaries (CC BY 3.0 IGO),
con `scripts/contorno_geoboundaries.py`: la misma fuente que el mapa
multicapa.

- Atlas: 21,777 vértices (antes 22,868), misma tolerancia de 222 m; nombres,
  claves y cajas de encuadre recalculadas.
- `geo_min.json`: 25 departamentos, 42.7 KB, tolerancia de ~2 km.
- Diferencia visible: el lago Titicaca ya no se pinta como tierra de Puno
  (las provincias de geoBoundaries no lo incluyen).
- El pipeline ya lo produce así: `build_mapa_geo.py` y `build_perfiles.py`
  toman los límites de `scripts/limites.py` (geoBoundaries + cruce espacial
  para recuperar el departamento; del archivo publicado «simple» solo se
  usan los nombres). `build_atlas_html.py` no toca el contorno. Probado con
  una carpeta de trabajo de ensayo: la salida coincide anillo por anillo con
  lo publicado. `contorno_geoboundaries.py` queda para rehacerlo desde lo ya
  publicado, sin la carpeta de trabajo.
