# Créditos de recursos de terceros

Todo recurso visual o tipográfico de terceros que usa el sitio, con su licencia
verificada antes de incorporarlo. Si un recurso no tiene licencia verificable,
no se usa.

## Tipografías

Servidas desde el propio sitio (`dashboard/fuentes/`), solo el subconjunto
latino. Descargadas de Google Fonts el 30/11/2026; las licencias se copiaron
del repositorio oficial `google/fonts` y viajan junto a los archivos.

| Familia | Archivos | Autores | Licencia |
|---|---|---|---|
| Archivo | `archivo-latin.woff2` (variable, 100–900) | The Archivo Project Authors (Omnibus-Type) | SIL Open Font License 1.1 — `dashboard/fuentes/OFL-Archivo.txt` |
| IBM Plex Sans | `plexsans-latin.woff2` (variable, 100–700) | IBM Corp. | SIL Open Font License 1.1 — `dashboard/fuentes/OFL-IBMPlexSans.txt` |
| IBM Plex Mono | `plexmono-{400,500,600}-latin.woff2` | IBM Corp. | SIL Open Font License 1.1 — `dashboard/fuentes/OFL-IBMPlexMono.txt` |

## Imágenes y datos de mapa

| Recurso | Uso | Fuente | Licencia |
|---|---|---|---|
| `dashboard/data/relieve.jpg` | Sombreado de relieve del atlas | Teselas de elevación Terrarium de AWS (proyecto Tilezen/joerd, `elevation-tiles-prod`), procesadas por `scripts/build_relieve_web.py`. Para Perú los datos de origen son SRTM y GMTED2010 (USGS) y ETOPO1 (NOAA). | Datos de dominio público con atribución requerida según https://github.com/tilezen/joerd/blob/master/docs/attribution.md : «SRTM y GMTED2010 por cortesía del U.S. Geological Survey; ETOPO1 de la NOAA». La atribución aparece en el pie del atlas. |
| `dashboard/topografia.svg` | Textura de fondo (curvas de nivel) | Propia: relieve sintético generado por `scripts/generar_topografia.py` (suma de ondas, semilla fija). No representa ningún lugar ni sale de ningún dato de terceros. | Obra del proyecto; sin licencia de terceros. |
| `dashboard/tiles/peru.pmtiles` | Mapa multicapa del Resumen | Provincias y departamentos: geoBoundaries PER ADM2 (IGN, OCHA ROLAC); red vial: OpenStreetMap; SAM y grilla: propios. Detalle en `docs/mapa-fuentes.md`. | CC BY 3.0 IGO (límites) y ODbL 1.0 (vías); atribución en el control (i) del mapa. |
| Contorno departamental del atlas y de las vistas previas | `DATA.deps` en `mapa.html` y `data/geo_min.json` | Unión por departamento de geoBoundaries PER ADM2 (IGN, OCHA ROLAC), con `scripts/contorno_geoboundaries.py`. | CC BY 3.0 IGO. |
| Distritos (`peru_distrital_simple.geojson`) | Láminas departamentales impresas y ubicación por Ubigeo en el pipeline | `juaneladio/peru-geojson` en GitHub; geoBoundaries no publica distritos de Perú | Mozilla Public License 2.0 (declarada por el repositorio; no indica de dónde salen los polígonos) |
| Red vial | Capa del atlas | OpenStreetMap, © colaboradores de OpenStreetMap | ODbL 1.0 — la atribución aparece en el pie del atlas. |

## Herramientas de medición

| Recurso | Uso | Licencia |
|---|---|---|
| `dashboard/vendor/maplibre-gl.js`, `maplibre-gl.css` (MapLibre GL JS 5.24.1) | Motor del mapa multicapa | BSD-3-Clause — `dashboard/vendor/LICENSE-maplibre-gl.txt` |
| `dashboard/vendor/pmtiles.js` (PMTiles 4.5.0, Protomaps) | Lectura del archivo de teselas | BSD-3-Clause — `dashboard/vendor/LICENSE-pmtiles.txt` |
| `scripts/vendor/axe.min.js` (axe-core 4.10.2, Deque Systems) | Medir accesibilidad sin red | Mozilla Public License 2.0 |
