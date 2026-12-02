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
| `dashboard/portada-relieve.webp` | Relieve del hero de /portada | Versión reducida (520 px, escala de grises) de `data/relieve.jpg`: teselas Terrarium (Tilezen); SRTM y GMTED2010 (USGS), ETOPO1 (NOAA). | Igual que `relieve.jpg`; atribución en el pie de /portada. |
| `dashboard/og-portada.png` | Imagen Open Graph de /portada | Propia: `scripts/build_og_portada.py` desde `docs/figuras/fig_hero.png` (figura del reporte) y `data/resumen.json`, con Archivo e IBM Plex (OFL). | Obra del proyecto. |
| Red vial | Capa del atlas | OpenStreetMap, © colaboradores de OpenStreetMap | ODbL 1.0 — la atribución aparece en el pie del atlas. |
| Mapa base del atlas | Fondo de `/mapa` (MapLibre) | OpenFreeMap: teselas vectoriales OpenMapTiles sobre datos de OpenStreetMap; glifos Noto Sans | Uso libre, también comercial; atribución obligatoria «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» en el control del mapa y en el pie. Datos OSM bajo ODbL 1.0; Noto Sans bajo OFL 1.1. |
| Imagen satelital de los puertos | Vista «Satélite 3D» del atlas | Sentinel-2 cloudless 2016, EOX IT Services GmbH (contiene datos Copernicus Sentinel modificados, 2016) | CC BY 4.0; atribución en la vista (control del mapa y panel lateral). Solo la capa 2016: las posteriores son no comerciales. |

## Herramientas de medición

| Recurso | Uso | Licencia |
|---|---|---|
| `dashboard/vendor/maplibre-gl.js`, `maplibre-gl.css` (MapLibre GL JS 5.24.1) | Motor del mapa multicapa | BSD-3-Clause — `dashboard/vendor/LICENSE-maplibre-gl.txt` |
| `dashboard/vendor/pmtiles.js` (PMTiles 4.5.0, Protomaps) | Lectura del archivo de teselas | BSD-3-Clause — `dashboard/vendor/LICENSE-pmtiles.txt` |
| `dashboard/vendor/lucide-sprite.svg` (Lucide 1.86.0, `lucide-static`; 31 íconos), embebido en `index.html`, `mapa.html` y `landing.html` | Íconos del menú, de los KPI, de las tarjetas y figuras de la landing | ISC (algunos íconos derivados de Feather, MIT) — `dashboard/vendor/LICENSE-lucide.txt` |
| `scripts/vendor/axe.min.js` (axe-core 4.10.2, Deque Systems) | Medir accesibilidad sin red | Mozilla Public License 2.0 |

<!-- imagenes:inicio (lo escribe scripts/build_imagenes.py) -->
## Fotografías y mapas de la landing y los módulos

Descargadas de sus fichas originales el 02/12/2026; todas disponibles, ninguna sustituida. La portada alternativa (Gustavo Fring, Pexels, «A man standing with a notepad in a field», id 4975400) quedó sin usar porque la principal estaba disponible. Recorte 16:10 en las tarjetas; WebP.

| Imagen | Archivos | Autor | Fuente | Licencia | Texto alternativo | Notas |
|---|---|---|---|---|---|---|
| Portada (/landing) | `dashboard/img/landing/portada-768.webp`<br>`dashboard/img/landing/portada-1280.webp`<br>`dashboard/img/landing/portada-1920.webp` | Matthew Mayer | [ficha](https://www.pexels.com/photo/stunning-landscape-in-arequipa-peru-at-dawn-29756103/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Andenes y campos de cultivo de Arequipa al amanecer, con montañas al fondo. | — |
| Resumen (/#resumen) | `dashboard/img/modulos/resumen-480.webp`<br>`dashboard/img/modulos/resumen-800.webp` | Sam McCool | [ficha](https://www.pexels.com/photo/aerial-view-of-vast-green-farmland-at-sunset-33786597/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Vista aérea de campos de cultivo al atardecer. | — |
| Canasta (/#canasta) | `dashboard/img/modulos/canasta-480.webp`<br>`dashboard/img/modulos/canasta-800.webp` | Mariam Antadze | [ficha](https://www.pexels.com/photo/assorted-beans-placed-in-rows-on-white-fabric-5913170/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Granos de distintas variedades ordenados en filas sobre una tela blanca. | — |
| Precios (/#precios) | `dashboard/img/modulos/precios-480.webp`<br>`dashboard/img/modulos/precios-800.webp` | Bia Limova | [ficha](https://www.pexels.com/photo/financial-analysis-with-calculator-and-documents-33175651/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Persona revisando documentos con cifras junto a una calculadora. | — |
| Productos (/#productos) | `dashboard/img/modulos/productos-480.webp`<br>`dashboard/img/modulos/productos-800.webp` | fabersam (Pixabay) | [ficha](https://pixabay.com/photos/fertilizer-white-balls-pearls-5201380/) | Pixabay Content License (pixabay.com/service/license-summary): uso libre, también comercial; atribución no obligatoria | Primer plano de gránulos blancos de fertilizante. | — |
| Departamentos (/#departamentos) | `dashboard/img/modulos/departamentos-480.webp`<br>`dashboard/img/modulos/departamentos-800.webp` | Alexis Eco | [ficha](https://commons.wikimedia.org/wiki/File:Departamentos_del_Per%C3%BA.svg) | CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0): atribución obligatoria; la adaptación se comparte con la misma licencia | Mapa de los departamentos del Perú con sus capitales. | Adaptación: rasterizado a PNG por Wikimedia, compuesto sobre fondo claro, recortado a 16:10 y convertido a WebP. |
| Territorios (/#territorios) | `dashboard/img/modulos/territorios-480.webp`<br>`dashboard/img/modulos/territorios-800.webp` | Viajes con Astro Cartografía | [ficha](https://unsplash.com/photos/a-river-running-through-a-lush-green-valley-GeIMAtqkFhM) | Unsplash License (unsplash.com/license): uso libre, también comercial; atribución no obligatoria | Río que atraviesa un valle verde entre cerros áridos, en el valle de Supe (Lima). | Ubicada por la ficha en Caral, valle de Supe. |
| Mapa (/mapa) | `dashboard/img/modulos/mapa-480.webp`<br>`dashboard/img/modulos/mapa-800.webp` | Maulucioni (derivada de «South America satellite») | [ficha](https://commons.wikimedia.org/wiki/File:Imagen_satelital_de_Per%C3%BA.jpg) | CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0): atribución obligatoria; la adaptación se comparte con la misma licencia | Imagen satelital del Perú con el relieve de los Andes y el fondo marino. | Adaptación: recortada a 16:10 y convertida a WebP. |
| Logística (/#logistica) | `dashboard/img/modulos/logistica-480.webp`<br>`dashboard/img/modulos/logistica-800.webp` | Marek Piwnicki | [ficha](https://www.pexels.com/photo/rural-road-in-rainy-peruvian-countryside-33461179/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Camino de tierra en un paisaje rural lluvioso del Perú. | — |
| Expansión (/#expansion) | `dashboard/img/modulos/expansion-480.webp`<br>`dashboard/img/modulos/expansion-800.webp` | Hyukman Kwon | [ficha](https://www.pexels.com/photo/man-and-woman-talking-and-looking-on-a-field-13212978/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Dos personas conversan mientras observan un campo de cultivo. | — |
| Directorio (/#empresas) | `dashboard/img/modulos/empresas-480.webp`<br>`dashboard/img/modulos/empresas-800.webp` | Centre for Ageing Better | [ficha](https://www.pexels.com/photo/employees-looking-at-the-clipboard-while-standing-near-metal-shelves-13804490/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Dos trabajadoras revisan un inventario en un almacén. | — |
| Fichas (/#fichas) | `dashboard/img/modulos/fichas-480.webp`<br>`dashboard/img/modulos/fichas-800.webp` | Miguel González | [ficha](https://www.pexels.com/photo/a-woman-is-standing-behind-a-counter-in-a-store-28153646/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Comerciante detrás del mostrador de una tienda. | Tomada en una tienda de Lerma de Villada (México), según la ficha. |
| Registro (/#registro) | `dashboard/img/modulos/registro-480.webp`<br>`dashboard/img/modulos/registro-800.webp` | MART PRODUCTION | [ficha](https://www.pexels.com/photo/a-businessman-signing-documents-on-a-clipboard-7643734/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Persona firmando documentos en un escritorio. | — |
| Comercio (/#comercio) | `dashboard/img/modulos/comercio-480.webp`<br>`dashboard/img/modulos/comercio-800.webp` | Daniel Reynaga | [ficha](https://www.pexels.com/photo/the-big-port-27744456/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Puerto del Callao con grúas y contenedores. | — |
| Importación (/#importacion) | `dashboard/img/modulos/importacion-480.webp`<br>`dashboard/img/modulos/importacion-800.webp` | Jubair Hosen Junet | [ficha](https://www.pexels.com/photo/workers-loading-sacks-onto-a-truck-outside-warehouse-29948458/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Trabajadores cargando sacos en un camión frente a un almacén. | — |
| Exportación (/#exportacion) | `dashboard/img/modulos/exportacion-480.webp`<br>`dashboard/img/modulos/exportacion-800.webp` | Mark Stebnicki | [ficha](https://www.pexels.com/photo/top-view-of-containers-with-blueberries-2478276/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Cajas apiladas con arándanos, vistas desde arriba. | — |
| Método (/#metodo) | `dashboard/img/modulos/metodo-480.webp`<br>`dashboard/img/modulos/metodo-800.webp` | SHVETS production | [ficha](https://www.pexels.com/photo/a-magnifying-glass-on-a-graphing-paper-and-green-pen-9743042/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Lupa y lápiz sobre un cuaderno cuadriculado. | — |
| Decisiones (/#decisiones) | `dashboard/img/modulos/decisiones-480.webp`<br>`dashboard/img/modulos/decisiones-800.webp` | Mikael Blomkvist | [ficha](https://www.pexels.com/photo/a-group-of-people-with-graphs-and-pie-charts-on-table-6476258/) | Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria | Equipo revisando gráficos y computadoras sobre una mesa. | — |
<!-- imagenes:fin -->

<!-- puertos:inicio -->
## Fotos de puertos (atlas)

Las arma `scripts/build_fotos_puertos.py` desde Wikimedia Commons; se muestran en la ficha de cada puerto del atlas con autor, licencia y enlace. Las CC BY-SA se recortaron a 16:10 y reescalaron a 640 px; esa adaptación se publica con la misma licencia.

| Puerto | Archivo | Autor | Licencia | Ficha |
|---|---|---|---|---|
| Callao | `dashboard/img/puertos/callao.webp` | GORE Callao | Public domain | https://commons.wikimedia.org/wiki/File:LLEGADA_DEL_BUQUE_MAS_GRANDE_AL_PUERTO_DEL_CALLAO_-_53986264115.jpg |
| Paita | `dashboard/img/puertos/paita.webp` | U.S. Navy photo by Mass Communication Specialist 2nd Class Eric C. Tretter | Public domain | https://commons.wikimedia.org/wiki/File:US_Navy_110430-N-NY820-273_The_Military_Sealift_Command_hospital_ship_USNS_Comfort_(T-AH_20)_is_anchored_off_Paita,_Peru_during_a_Continuing_Promis.jpg |
| Salaverry | `dashboard/img/puertos/salaverry.webp` | Spanchrash | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Salaverry.JPG |
| Matarani | `dashboard/img/puertos/matarani.webp` | Dttejada | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Panoramica_de_Pueblo_Viejo_de_Islay.jpg |
| Pisco (Gral. San Martín) | `dashboard/img/puertos/pisco.webp` | Diego Delso | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Puerto_de_Paracas,_Per%C3%BA,_2015-07-29,_DD_07.JPG |
| Chancay | `dashboard/img/puertos/chancay.webp` | Lamder | CC0 | https://commons.wikimedia.org/wiki/File:Juan_Brignardello_Vela_en_el_Puerto_de_Chancay_Al_Culminar_las_Obras-cut.jpg |
| Chimbote | `dashboard/img/puertos/chimbote.webp` | Stephlu04 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Puerto_Pesquero_de_Chimbote.jpg |
| Ilo | `dashboard/img/puertos/ilo.webp` | Ciudades | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Malecon_del_Puerto_de_Ilo_en_el_Per%C3%BA_2.jpg |
| Supe | `dashboard/img/puertos/supe.webp` | Ministerio de la Producción | Public domain | https://commons.wikimedia.org/wiki/File:Supe_Puerto_en_2025.jpg |
| Huacho | `dashboard/img/puertos/huacho.webp` | Ditafel | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Playa_Chorrillos_de_Huacho.jpg |
| Talara | `dashboard/img/puertos/talara.webp` | The West Coast Leader, Ltd. | Public domain | https://commons.wikimedia.org/wiki/File:(CCC_No._43,_1929)_-_Nuevo_Muelle_petrolero_de_Talara.png |
| Eten | `dashboard/img/puertos/eten.webp` | Aleks Clark | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Muelle_de_Puerto_Et%C3%A9n_-_Et%C3%A9n_Puerto_Pier.jpg |
| Iquitos | `dashboard/img/puertos/iquitos.webp` | M M from Switzerland | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Amazonas,_Iquitos_-_Leticia,_Kolumbien_(11472332073).jpg |
| Yurimaguas | `dashboard/img/puertos/yurimaguas.webp` | Maurice Chédel | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Cargo-Passenger-Ship_Eduardo_VIII.jpg |
| Pucallpa | `dashboard/img/puertos/pucallpa.webp` | Nicol Yurimico | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Frontis_del_puerto_N%C2%B0_1_de_Pucallpa.jpg |
| Puerto Maldonado | `dashboard/img/puertos/puerto-maldonado.webp` | Alet123 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Puerto_Maldonado_Madre_de_Dios_river.jpg |
<!-- puertos:fin -->
