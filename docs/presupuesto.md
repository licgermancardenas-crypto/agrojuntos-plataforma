# Presupuesto de rendimiento

Lo que una vista puede gastar para seguir siendo usable en un teléfono de gama
media con red 4G lenta (la emulación por defecto de Lighthouse móvil: Moto G,
CPU 4×). Se mide con `scripts/medir_ux.py` (Lighthouse 12.6, mediana de tres
corridas, más axe por severidad) y se compara contra `docs/medicion-antes*.json`.

## Metas

| Métrica | Meta | Por qué |
|---|---|---|
| CLS | < 0.1 en todas las vistas, en móvil y escritorio | Umbral «bueno» de Core Web Vitals. `verificar.py` lo exige en cada PR (34 aperturas, fuentes bloqueadas). |
| TBT móvil | ≤ ~300 ms | Por encima, tocar un filtro mientras carga se siente trabado. |
| LCP móvil | ≤ 4 s (bueno ≤ 2.5 s) | El primer dato a la vista. |
| Accesibilidad Lighthouse | ≥ 95 | |
| axe | 0 critical, 0 serious | WCAG 2.2 AA. |
| Regresión | ninguna métrica peor que la base en más de 10 % | Regla de cada oleada. |

## Presupuesto por recurso (transferido, comprimido)

| Recurso | Presupuesto | Hoy | Nota |
|---|---|---|---|
| HTML de una vista | 20 KB | ~13 KB | Incluye esqueletos y scripts en línea del `<head>`. |
| CSS crítico (`styles.css` + `fuentes.css`) | 25 KB | ~17 KB | Bloquea el pintado: crece solo con motivo. |
| `app.js` | 90 KB | ~81 KB | Todas las vistas en un archivo; ver «Carga por vista». |
| Fuentes | 130 KB, 2 precargadas | ~126 KB en 5 WOFF2 | Propias desde la oleada 0; antes, Google Fonts bloqueaba ~1 s. |
| Datos de la vista abierta | 400 KB | Exportación: 376 KB (`exportadores_min.json`) | El mayor de las vistas del sitio. |
| `/mapa` (página con datos embebidos) | — | ~2.3 MB con capas | Fuera de presupuesto: ver «Atlas». |

## Decisiones y lo que queda fuera de presupuesto

**Fuentes propias, `font-display: optional`.** Sin pedidos a otro dominio antes
del primer pintado. Con la precarga, en una red normal la fuente llega dentro de
los ~100 ms de `optional`; si no, esa visita usa el respaldo ajustado al mismo
ancho y nada salta.

**Carga por vista de `app.js` (diagnosticada, no implementada).** De 265 KB sin
comprimir, ~68 KB son compartidos (router, formato, tablas, esqueletos) y ~197 KB
son de cada vista (Comercio 45 KB, Exportación 23 KB, perfil de empresa 20 KB,
el resto menos de 17 KB cada una). Partirlo ahorraría ~55 KB comprimidos por
apertura, pero el tiempo de `app.js` en Lighthouse es sobre todo ejecución de
la vista (pintar), no parseo (24 ms). El costo es reestructurar un IIFE de
5,700 líneas con estado compartido. Queda como decisión pendiente.

**Atlas (`/mapa`).** Su TBT móvil (3.9 s en producción) viene de parsear ~1.5 MB
de datos embebidos y dibujar 6,873 sectores en canvas, no de JavaScript del
sitio. Optimizar el motor actual compite con la oleada M, que propone
reemplazarlo por teselas vectoriales; por eso no se tocó en la oleada 0.
