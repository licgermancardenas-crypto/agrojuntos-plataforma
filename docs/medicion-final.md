# Medición final de la v2

`docs/medicion-despues.json`: `scripts/medir_ux.py` sobre la rama
(`ux/plataforma-v2`, servida con compresión), Lighthouse 12.6 con mediana de 3
corridas más axe, las mismas cinco páginas que `docs/medicion-antes.json`
(producción, 30/11/2026) y `docs/medicion-antes-local.json` (main local).

## Lo que mejoró sin discusión

| | Antes (producción) | Después |
|---|---|---|
| Accesibilidad Lighthouse | 100 en las 10 | 100 en las 10 |
| axe | 0 en todas | 0 critical, 0 serious, 0 moderate, 0 minor en las 10 |
| CLS máximo | 0.125 (`/mapa` teléfono) | **0.004** |
| Atlas incrustado, teléfono | TBT 1,436 ms, LCP 5,711 ms, perf 35 | TBT 1,106 ms, LCP 4,018 ms, perf 56 |
| `/mapa`, teléfono | TBT 3,904 ms, LCP 6,063 ms, perf 29 | TBT 1,504 ms, LCP 4,082 ms, perf 53 |
| Atlas incrustado, escritorio | perf 55 | perf 90 |
| Exportación, escritorio | LCP 3,139 ms, perf 55 | LCP 1,011 ms, perf 69 |
| LCP del Resumen (teléfono / escritorio) | 3,555 / 1,280 ms | 3,011 / 771 ms |
| JavaScript propio por apertura | 81.5 KB | 24.4–35.7 KB (carga por vista) |

## Lo que Lighthouse marca peor, y por qué no es trabajo de más

El TBT del Resumen sube: en un A/B alternado main/rama de la misma sesión,
teléfono 111 → 2,667 ms y escritorio 0 → 611 ms (mediana de 3). Exportación y
Directorio en escritorio suben menos (50 → 276, 0 → 60 ms).

Lo que se comprobó:

1. **El trabajo total del hilo principal no sube: baja.** Con CPU 4× y la misma
   página (métricas de CDP, mediana de 5): Resumen 1,100 → 1,053 ms de tareas,
   Exportación 1,888 → 1,627, Directorio 1,180 → 1,132, ficha 1,284 → 1,252;
   tiempo de script 30–40 % menor en las cuatro.
2. **Cambia cuándo cae.** La traza del arranque muestra que la tarea larga es la
   evaluación de `app.js` (813 ms con CPU 4×), y que 692 de esos ms son el
   layout de la página, el mismo que hace main (Style & Layout 1,501 ms en main,
   1,267 en la rama). En main ese trabajo ocurre **antes** del primer pintado
   —que espera a Google Fonts— y el TBT, que solo cuenta desde el primer
   pintado, no lo ve. En la rama el primer pintado llega 600–950 ms antes
   (fuentes propias, oleada 0) y el mismo trabajo pasa a contarse. Es el efecto
   que ya documentó la oleada 0.
3. **En escritorio, el mapa del Resumen** suma MapLibre (~386 KB transferidos)
   en tiempo ocioso después de `load`; una parte de los ~400–600 ms puede
   venir de su parseo.

Lo que sí era trabajo de más, y se corrigió al medir: la curva mensual leía
`clientWidth` y `getComputedStyle` mientras la página se armaba, forzando el
layout completo en cada repintado (~730 ms de CPU con 4×); ahora toma el tamaño
del `ResizeObserver` y lee los colores una vez (~65 ms). La tabla de regiones
se pinta en una tarea aparte.

## Pendiente para bajar el TBT de verdad

- El layout inicial del Resumen es caro (~170 ms reales en un teléfono medio):
  candidatos `content-visibility: auto` en las tarjetas de abajo del pliegue, o
  dejar de forzar el layout desde el script al arrancar.
- En escritorio, cargar MapLibre recién con la primera interacción o al
  desplazarse, en vez de en tiempo ocioso.
- Medir en un equipo con más RAM: esta máquina (3.4 GB, con 300–350 MB libres
  durante las corridas) da rangos de TBT de hasta 6× entre corridas.
