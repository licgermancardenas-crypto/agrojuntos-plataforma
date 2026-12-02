# Oleada 0 — Base técnica y rendimiento

## Qué se hizo

| Cambio | Por qué | Efecto medido |
|---|---|---|
| `mapa.html` declara `<meta name="viewport">` | Nunca la tuvo: en un teléfono real el atlas se armaba a 980 px y se achicaba, así que ninguna regla móvil del atlas (menú al pie, filtros plegables, alto del mapa) llegaba a aplicarse. Va también aparte, en #34, para publicarlo sin esperar a la v2. | CLS del atlas en móvil de 0.12 a 0; TBT móvil del atlas incrustado de 10.2 s a 1.8 s. |
| Fuentes propias (`dashboard/fuentes/`, `fuentes.css`) | La hoja de Google Fonts bloqueaba el primer pintado ~1 s en móvil (Lighthouse, render-blocking). Cinco WOFF2 del subconjunto latino, dos precargadas, `font-display: optional` como se decidió en #29. Licencia SIL OFL 1.1, copiada junto a los archivos. | Cero pedidos a otro dominio antes del pintado; buenas prácticas de 93–96 a 100 en el atlas. |
| `nf()` reutiliza un `Intl.NumberFormat` por cantidad de decimales | `toLocaleString` con opciones creaba un formateador por llamada; en el atlas eran 210 ms con CPU 4×. | Mismo texto: 3,035 cifras visibles comparadas contra main, idénticas. |
| `bordes()` del menú, al cuadro siguiente y solo en el teléfono | Leer el desplazamiento al cargar forzaba un layout completo de la página (429 ms con CPU 4×), también en escritorio. | — |
| Tokens de movimiento (`--dur-*`, `--curva-*`) | Para que las oleadas visuales no introduzcan valores sueltos. | — |
| `IMAGE_CREDITS.md` y atribución del relieve en el pie del atlas | El relieve (Terrarium: SRTM y GMTED2010 de USGS, ETOPO1 de NOAA) no tenía atribución. | — |
| `scripts/medir_ux.py` | Lighthouse 12.6 móvil y escritorio, mediana de tres corridas, más axe por severidad. | — |

## Medición

Base: `docs/medicion-antes.json` (producción) y `docs/medicion-antes-local.json`
(main servido localmente con compresión, el mismo entorno que la rama).
Después: `docs/medicion-oleada-0.json`. Comparación en el mismo entorno local:

| Página | Formato | TBT ms | LCP ms | CLS | Perf |
|---|---|---|---|---|---|
| Atlas incrustado | móvil | 10,191 → 1,802 | 4,934 → 3,963 | 0.119 → 0 | 34 → 52 |
| /mapa | móvil | 5,442 → 2,837 | 5,166 → 3,988 | 0.12 → 0 | 32 → 51 |
| Exportación | móvil | 3,028 → 915 | 5,372 → 5,148 | 0.003 → 0.008 | 48 → 57 |
| Exportación | escritorio | 521 → 111 | 1,263 → 1,111 | 0.019 → 0.019 | 75 → 96 |
| Directorio | móvil | 620 → 947 | 5,832 → 5,823 | 0.116 → 0 | 57 → 52 |
| Resumen | móvil | 256 → 698 | 3,123 → 2,987 | 0 → 0 | 84 → 75 |

Accesibilidad 100 y axe sin violaciones en todas las páginas, antes y después.

## Verificación A/B de las regresiones

La medición mostró TBT más alto en Resumen y Directorio en móvil. Con el ruido
de Lighthouse en esta máquina, se verificó con corridas alternadas main/rama
(5 cada uno, mediana):

| Caso | TBT main → rama | LCP main → rama |
|---|---|---|
| Resumen, móvil (antes del arreglo) | 252 → 604 ms | 3,275 → 3,121 ms |
| Directorio, móvil (antes del arreglo) | 272 → 593 ms | 5,859 → 5,512 ms |
| Directorio, escritorio | 0 → 33 ms | 751 → 740 ms |
| /mapa, escritorio | 310 → 416 ms | 2,089 → 1,984 ms |
| **Resumen, móvil (después del arreglo)** | **112 → 244 ms** | **3,182 → 2,674 ms** |
| **Directorio, móvil (después del arreglo)** | **297 → 506 ms** | **5,821 → 5,281 ms** |

**Causa.** No es más trabajo: es el mismo trabajo medido en otro momento. TBT
solo cuenta tareas largas después del primer pintado (FCP). Sin la hoja de
Google Fonts bloqueando, la rama pinta ~500 ms antes (FCP 2,290 contra 2,802 ms
en Resumen), y las tareas de `app.js` que en main corrían *antes* del primer
pintado ahora caen *después*. El trabajo total del hilo principal subió ~10 %
(2.7–3.0 s contra 3.0–3.3 s), por usar la fuente web en vez del respaldo.

**Arreglo.** Al arrancar se repintaban en vano las vistas previas de mapa
(`initTema` → `aplicarTema` → `repintarPrevias`, 263 ms con CPU 4×). Quitado:
Resumen baja de 604 a 244 ms.

**Desvío explicado.** Resumen queda dentro de la meta de TBT (≤ 300 ms). El
Directorio queda en 506 ms: su arranque pinta la tabla y mide su desborde
(~320 ms con CPU 4×) y el menú móvil fuerza el primer layout (~170 ms). El
contenido aparece antes en las dos (LCP −16 % y −9 %).

## Pendiente y decisiones

- **Carga por vista de `app.js`**: diagnosticada en `docs/presupuesto.md`, no
  implementada. Requiere tu decisión.
- **TBT del atlas** (2.8 s en móvil): parseo de ~1.5 MB embebidos y dibujo de
  6,873 sectores en canvas. Lo resuelve de fondo la oleada M (teselas
  vectoriales); optimizar el motor actual sería trabajo que se tira.
