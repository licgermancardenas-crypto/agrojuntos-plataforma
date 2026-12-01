# Oleada V2 — Movimiento

Patrones portados del repo Pulso Energético (`licgermancardenas-crypto/ENERGIA-EEUU`,
licencia MIT, mismo autor), leído sin modificarlo. Allí son componentes React;
aquí, JavaScript y CSS sin framework.

| Patrón en Pulso | Aquí | Detalle |
|---|---|---|
| `Conteo` (`mapa-animado/conteo.tsx`): el número sube desde 0, desacelerando (cúbica), con `aria-label` de la cifra final | `contar()` en `app.js` | Se aplica a cada parrilla de KPI la primera vez que se llena (un `MutationObserver` sobre `#vistas`). Solo cambia el número: prefijo, sufijo, decimales y separadores quedan como los escribió el formateador, y al terminar el texto es exactamente el original. Duración `--dur-cuenta` (800 ms). |
| Entradas por CSS con `prefers-reduced-motion` | `@keyframes crece` y `entra` en `styles.css` | Las barras (`.bt i`, `.ftrack i`) crecen desde la izquierda al llegar el dato. Al cambiar de vista, sus bloques entran escalonados (40 ms entre uno y otro). |
| `hh-latido` (anillos que laten en puntos del mapa) y `flujo-ilustrativo` (trazo que avanza) | — | Quedan para la oleada M: son de mapa. |

## Reglas que se respetaron

- **Solo `transform` y `opacity`.** Nada mueve el layout: el CLS no cambia
  (máximo 0.036 en las 34 aperturas, igual que antes).
- **Nada en la primera carga que retrase el LCP.** La entrada escalonada corre
  solo al *cambiar* de vista; la primera vista aparece entera desde el primer
  cuadro. El conteo cambia texto dentro de una celda de ancho fijo.
- **`prefers-reduced-motion: reduce` apaga todo**: barras, entradas y conteo.
- **Navegadores automatizados no cuentan** (`navigator.webdriver`): las
  verificaciones leen cifras y tienen que leer la final.

## Verificación

- Conteo probado con `webdriver` forzado a falso: 156 pasos de texto desde
  «US$ 0 MM» hasta la cifra final; al terminar, el texto es idéntico al
  formateado y no queda `aria-label`.
- `verificar.py` TODO OK. Se ajustó una prueba (Territorios) que leía las
  filas apenas aparecía cualquiera: desde la carga por vista podía leer las del
  esqueleto; ahora espera filas con todas sus columnas.
