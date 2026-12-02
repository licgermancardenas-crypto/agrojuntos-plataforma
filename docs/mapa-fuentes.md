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
IGN, cuya licencia no se pudo verificar. Las vistas previas y el localizador
de empresas (`data/geo_min.json`) usaban `peru_departamental_simple.geojson`
de `juaneladio/peru-geojson`. **Corrección:** ese repositorio sí declara
licencia —Mozilla Public License 2.0— y una versión anterior de este documento
decía, sin haberlo consultado, que no se había podido verificar. Su README no
dice de dónde salen los polígonos (por sus campos, del INEI o del IGN), así
que no está claro que su autor pudiera licenciarlos.

Por decisión del dueño del proyecto (01/12/2026), todo el proyecto usa una
sola fuente de límites: las provincias de geoBoundaries (CC BY 3.0 IGO,
procedencia declarada IGN y OCHA ROLAC) y su unión por departamento, en
`scripts/limites.py`. `peru_departamental_simple.geojson` se sacó del
repositorio (`datos/geo/` y la copia cruda de `agro_insumos_pe_data/`) y
`publicar.py` ya no lo publica.

- Atlas: 21,777 vértices (antes 22,868), misma tolerancia de 222 m; nombres,
  claves y cajas de encuadre recalculadas.
- `geo_min.json`: 25 departamentos, 42.7 KB, tolerancia de ~2 km.
- Diferencia visible: el lago Titicaca ya no se pinta como tierra de Puno
  (las provincias de geoBoundaries no lo incluyen).
- Lo usan también las figuras y láminas impresas: `build_mapas_pdf.py`,
  `build_laminas_dep.py`, `build_mapas_dep.py`, `build_multiples.py`,
  `build_figs_nuevas.py`, `build_mapdata.py` y `build_relieve.py` dibujan
  departamentos (y las tres que lo hacen, provincias) desde `limites.py`.
- Siguen en `juaneladio/peru-geojson` (MPL-2.0): los **distritos**, porque
  geoBoundaries no publica ese nivel para Perú (las láminas departamentales
  los dibujan, y `build_ccpp`, `build_comercio`, `build_empresas` y
  `build_hubs` los usan para ubicar por Ubigeo), y las provincias que
  `build_logistica.py` y `build_ruteo.py` usan para asignar puntos: cambiar
  esa geometría movería cifras publicadas. `limites.py` también lee los
  nombres del archivo provincial para ubicar cada provincia de geoBoundaries
  en su departamento; su geometría no se publica.
- El pipeline ya lo produce así: `build_mapa_geo.py` y `build_perfiles.py`
  toman los límites de `scripts/limites.py` (geoBoundaries + cruce espacial
  para recuperar el departamento; del archivo publicado «simple» solo se
  usan los nombres). `build_atlas_html.py` no toca el contorno. Probado con
  una carpeta de trabajo de ensayo: la salida coincide anillo por anillo con
  lo publicado. `contorno_geoboundaries.py` queda para rehacerlo desde lo ya
  publicado, sin la carpeta de trabajo.

## Atlas sobre MapLibre (02/12/2026)

El atlas (`/mapa`) se dibuja sobre un mapa base completo, como el de Pulso
Energético, con las capas de AgroJuntos encima. El lienzo anterior queda como
respaldo: si el navegador no tiene WebGL o MapLibre no carga, el atlas sigue
igual que antes (también se fuerza con `?nogl`).

| Capa | Fuente | Licencia y atribución |
|---|---|---|
| Mapa base (agua, rutas, países, relieve sombreado de fondo) | OpenFreeMap, estilos `dark` y `positron` (teselas vectoriales OpenMapTiles sobre datos de OpenStreetMap) | Uso libre, también comercial, sin clave ni límite de pedidos y sin garantía de servicio (openfreemap.org). Atribución obligatoria «OpenFreeMap © OpenMapTiles Data from OpenStreetMap»: la pone MapLibre en el control de atribución y figura en el pie del atlas. Datos OSM bajo ODbL 1.0. |
| Relieve (sombreado y 3D) | Teselas Terrarium de AWS (`elevation-tiles-prod`) | Igual que `relieve.jpg`: SRTM y GMTED2010 (USGS), ETOPO1 (NOAA); atribución en el control y en el pie. |
| Tipografía de rótulos | Noto Sans (glifos servidos por OpenFreeMap) | SIL Open Font License 1.1. |
| Fotos de puertos | Wikimedia Commons, una por puerto, con `scripts/build_fotos_puertos.py` | Dominio público, CC0, CC BY y CC BY-SA; autor, licencia y enlace en la ficha del puerto y en `IMAGE_CREDITS.md`. |

Del mapa base se ocultan los rótulos de departamentos, ciudades y poblados: las
ciudades las rotula AgroJuntos (ordenadas por mercado) y las de la base salían
repetidas al lado. Las vistas «Ir a» (Costa norte, Lima e Ica, Sierra central,
Sur andino, Selva) son cajas aproximadas de cada zona; no son datos.

### Puertos: tarjetas al estilo Pulso (02/12/2026)

El atlas toma el sistema visual de Pulso Energético (solo la interfaz; los
colores de los datos no cambian): en oscuro, fondo casi negro azulado,
tarjetas navy y acentos naranja (marítimo), celeste (fluvial), violeta y
ámbar; en claro, papel con tarjetas blancas y navy. KPI y celdas del panel
Detalle son tarjetas con rótulo de color, nota y cifra grande.

Cada puerto tiene tres tarjetas: la **ficha** (en el panel Detalle), la
**mini tarjeta** del globo del mapa y la de la **galería** bajo el atlas. La
ficha lleva la vista aérea embebida (como `VistaAerea` de Pulso: mosaicos sin
librería, con Lejos/Medio/Cerca = niveles 12/13/14), la foto y el entorno:

- **Mercado a menos de 100 km**: suma de las celdas del atlas cuyo centro
  queda a menos de 100 km del puerto (mercado, clientes, exportadores).
- **Ciudad más cercana** (de las ciudades del atlas) y **centro de
  distribución propuesto más cercano** (entre los 6 primeros del modelo, con
  el radio elegido en Centros).
- Todo en línea recta: la ficha dice que no es el área de influencia real del
  puerto (no es dato público). El departamento sale del contorno de
  geoBoundaries que contiene al puerto.

| Capa | Fuente | Licencia |
|---|---|---|
| Imagen satelital | Sentinel-2 cloudless **2016** de EOX (`tiles.maps.eox.at`, capa `s2cloudless_3857`) | CC BY 4.0, según el propio servicio (WMTSCapabilities): «Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)». Las capas 2017–2025 son CC BY-NC-SA (no comerciales): **no se usan**. Esri World Imagery se descartó porque sus términos para uso comercial sin cuenta no se pudieron confirmar. |

Límites que la vista declara: la imagen es de 2016 y de 10 m por píxel (se
ven muelles, rompeolas y patios; no barcos ni grúas); «Cerca» es el último
nivel nítido. Chancay se inauguró en 2024 y en esa imagen todavía no está; la
ficha lo dice. La ventana «Satélite 3D» anterior se reemplazó por esta vista
embebida.
