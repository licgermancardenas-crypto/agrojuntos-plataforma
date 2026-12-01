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
| `app.js` (común) + `vistas/<vista>.js` | 40 KB por apertura | 24.4 KB + 1.2–11.3 KB (máx. 35.7 KB, Directorio) | Carga por vista desde `be86770`; antes, 81.5 KB en cada apertura. |
| Fuentes | 130 KB, 2 precargadas | ~126 KB en 5 WOFF2 | Propias desde la oleada 0; antes, Google Fonts bloqueaba ~1 s. |
| Datos de la vista abierta | 400 KB | Exportación: 376 KB (`exportadores_min.json`) | El mayor de las vistas del sitio. |
| `/mapa` (página con datos embebidos) | — | ~2.3 MB con capas | Fuera de presupuesto: ver «Atlas». |

## Decisiones y lo que queda fuera de presupuesto

**Fuentes propias, `font-display: optional`.** Sin pedidos a otro dominio antes
del primer pintado. Con la precarga, en una red normal la fuente llega dentro de
los ~100 ms de `optional`; si no, esa visita usa el respaldo ajustado al mismo
ancho y nada salta.

**Carga por vista de `app.js` (implementada, `be86770`).** `app.js` dejó de ser
un IIFE de 5,800 líneas: lo común (router, formato, tablas, esqueletos, filtros,
resumen) queda en `app.js` y el código de cada vista en `vistas/<vista>.js`, que
se baja la primera vez que se abre. El `<head>` precarga el archivo de la vista
del enlace con que se entra; al pasar el puntero por un enlace se pide el de
destino. Si una descarga falla, la vista muestra «Reintentar». El buscador no
depende de ninguna vista. `scripts/verificar_vistas.py` (también en CI) impide
que una vista use código de otra.

JavaScript propio por apertura, comprimido (gzip -9):

| Apertura | Antes | Después |
|---|---|---|
| Resumen | 81.5 KB | 24.4 KB |
| Territorios (la más liviana) | 81.5 KB | 25.6 KB |
| Exportación | 81.5 KB | 31.8 KB |
| Ficha de empresa | 81.5 KB | 32.7 KB |
| Directorio (la más pesada) | 81.5 KB | 35.7 KB |

Hilo principal, teléfono emulado (390 px, CPU 4×), mediana de 5 corridas
alternadas antes/después (`be86770^` contra `be86770`, servidos con
compresión):

| Vista | JS sin comprimir | Tareas del hilo principal | FCP |
|---|---|---|---|
| Resumen | 285 → 83 KB | 858 → 895 ms | 520 → 532 ms |
| Exportación | 285 → 105 KB | 1,476 → 1,439 ms | 556 → 576 ms |
| Directorio | 285 → 120 KB | 1,034 → 1,003 ms | 420 → 452 ms |
| Ficha de empresa | 285 → 111 KB | 928 → 1,073 ms | 392 → 392 ms |

Lo que se gana es transferencia y parseo (un 60–70 % menos de JavaScript por
apertura, que en una red lenta es tiempo antes de que la vista arranque); el
tiempo de hilo principal no cambia dentro del ruido, como anticipaba el
diagnóstico: lo caro es pintar la vista, no compilar su código.

Lighthouse móvil sobre el Resumen, 5 corridas alternadas: TBT 868 → 716 ms
(rango después 624–820; antes 743–6,502), LCP 3,128 → 2,755 ms, FCP 2,343 →
2,088 ms. Una primera tanda de 3 corridas había dado TBT 743 → 1,255 ms con un
rango de 888–3,014 ms: era ruido de la máquina (3.4 GB de RAM, con 335 MB
libres en ese momento), no una regresión. Los valores absolutos de esta tanda
no se comparan con los de la oleada 0: la máquina estaba bastante más cargada.

**Atlas (`/mapa`).** Su TBT móvil (3.9 s en producción) viene de parsear ~1.5 MB
de datos embebidos y dibujar 6,873 sectores en canvas, no de JavaScript del
sitio. Optimizar el motor actual compite con la oleada M, que propone
reemplazarlo por teselas vectoriales; por eso no se tocó en la oleada 0.
