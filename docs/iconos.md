# Íconos y figuras

## Íconos (Lucide, ISC)

Un solo juego de íconos de línea: Lucide 1.86.0 (`lucide-static`, licencia
ISC; algunos íconos derivados de Feather, MIT). Solo los 31 que usa el sitio,
en `dashboard/vendor/lucide-sprite.svg`, embebidos en cada página (un
`<use href="#i-…">` no pide archivos y toma el color del texto).

| Dónde | Qué |
|---|---|
| Menú del panel y del atlas | Un ícono por módulo, en el color de su grupo; el del módulo abierto, en el acento. |
| Tarjetas de la landing | El mismo ícono del módulo junto a su nombre. |
| KPI del panel | Un ícono chico en la esquina superior derecha de cada recuadro, elegido por `ICONO_KPI` en `app.js` según lo que mide (quién, dinero, superficie, tiempo…); un rótulo que no coincide con ninguna regla queda sin ícono. Va fuera del flujo del texto (delante del rótulo hacía pasar rótulos largos a dos líneas: CLS 0.33 en Expansión) y solo se muestra donde cada recuadro tiene lugar (*container query* sobre la parrilla): en escritorio ancho, desde ~1400 px, en 8 vistas; en pantallas más chicas y en el teléfono no aparece, para no pisar cifras largas. |
| Figuras de la landing | Un ícono por figura. |

Módulo → ícono: `scripts/iconos_def.py` (Resumen `layout-dashboard`, Canasta
`shopping-basket`, Precios `tags`, Productos `sprout`, Departamentos
`map-pinned`, Territorios `mountain`, Mapa `map`, Logística `truck`,
Expansión `warehouse`, Directorio `building-2`, Fichas `flask-conical`,
Registro `file-check`, Comercio `ship`, Importación `package-open`,
Exportación `container`, Método `microscope`, Decisiones `scale`).

```
python scripts/build_landing.py
python scripts/build_iconos.py [--lucide CARPETA_DE_SVG]   # sprite + menús
python scripts/versionar_assets.py
```

`build_iconos.py` comprueba que todo ícono que nombra `ICONO_KPI` esté en el
sprite.

## Figuras de la landing («En cifras»)

Tres figuras en SVG estático, armadas por `build_landing.py` con los mismos
datos que la plataforma (`data/resumen.json`): demanda mes a mes (el pico en
lima, la temporada en menta), el embudo de productores a clientes y el SAM de
los seis mayores departamentos. Cada una con su frase calculada, su
`aria-label` con los valores y un enlace a la vista del panel.
