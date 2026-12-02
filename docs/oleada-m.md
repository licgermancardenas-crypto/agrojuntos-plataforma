# Oleada M — Mapa multicapa

## Qué se hizo

- **`tiles/peru.pmtiles`**: cinco capas con licencia verificada (provincias,
  departamentos, burbujas de SAM, grilla hexagonal, red vial), generadas por
  `scripts/build_teselas.py` en Python (`shapely`, `mapbox-vector-tile`,
  `pmtiles`), sin tippecanoe. Fuentes y licencias en `docs/mapa-fuentes.md`.
- **Mapa del Resumen** (`mapa-capas.js` + MapLibre GL alojado en el sitio):
  ocupa la columna derecha que V1 dejó como «mapa pendiente».
  - Burbujas con área proporcional al SAM de cada departamento; la mayor en
    lima, el resto en menta.
  - Capas conmutables: SAM, Departamentos, Provincias, Hexágonos, Red vial.
  - Detalle al pasar sobre una burbuja; colores del tema, que se rehacen al
    cambiarlo; gestos cooperativos (Ctrl + rueda) para no adueñarse del
    desplazamiento de la página.
  - `aria-label` con los cinco mayores y remisión a la tabla de regiones.
  - Sin WebGL, o si algo no llega, la tarjeta lo dice.
- **Carga**: MapLibre (~1 MB) se baja recién cuando la tarjeta está a 200 px de
  la pantalla y el navegador está ocioso, después de `load`. El alto está
  reservado desde el HTML.
- **Resumen reordenado**: KPI y demanda mensual a la izquierda, mapa a la
  derecha a toda altura; el embudo baja a ancho completo.
- **Atlas en el teléfono**: el recuadro vacío detrás del zoom (visto al
  verificar el #34) era el panel «Controles» plegado, que compartía el pie del
  mapa con el zoom y la leyenda. Zoom y leyenda suben a las esquinas de arriba.
- `servir.py` atiende pedidos por rango, como Vercel.

## Medición (Lighthouse, mediana de 3; antes = `317e7d0`)

| Resumen | TBT | LCP | FCP |
|---|---|---|---|
| Teléfono | 749 → 674 ms | 3,107 → 3,029 ms | 2,341 → 2,226 ms |
| Escritorio | 591 → 383 ms | 777 → 738 ms | 606 → 569 ms |

Sin regresión. En el teléfono el mapa está debajo del primer pantallazo y no se
carga; en escritorio llega después de `load`, en tiempo ocioso.

## Lo que queda

- **Atlas sobre MapLibre.** El atlas (`/mapa`) sigue con su motor en canvas y
  sus datos embebidos (TBT móvil ~2.8 s). Pasarlo a estas teselas es el paso
  natural, pero es reescribir 2,000 líneas con filtros, unidades enlazables,
  lista, detalle y doce representaciones: queda como oleada propia.
- **Contorno del IGN en el atlas**: licencia no verificada (ver
  `docs/mapa-fuentes.md`).
- Latido y flujo de Pulso (V2) para puertos y rutas: cuando el atlas pase a
  MapLibre.
