# Oleada V1 — Resumen y Exportación

Sin mockup en el repo: se siguió la especificación aprobada el 01/12/2026. Los
valores del mockup eran de ejemplo; todo lo que se ve sale de los datos.

## Encabezado (todo el sitio)

- **Chip «Corte de datos».** Muestra la fecha del último registro de la vista
  abierta cuando el archivo la trae: Exportación `28/08/2026`
  (`exportaciones/mercado.json → ultimo_registro`), Importación `24/08/2026`
  (`importacion.json → meta.hasta`). En las demás vistas dice **pendiente**
  (en latón): sus archivos traen la fecha de *procesamiento* (`generado`), que
  no es un corte, y no se usa. Ancho fijo: cambiar de vista no mueve el
  encabezado. En el teléfono no se muestra (no entra sin partir el encabezado
  en tres filas).
- **Menú numerado dentro de cada grupo**: 01 Resumen, 02 Canasta… Reemplaza el
  número de grupo de la oleada 3. Solo en el menú lateral.
- Buscador Ctrl+K: sin cambios (oleada 3).

## Resumen

| Pieza | De dónde sale |
|---|---|
| Eyebrow «Mercado · Resumen» y frase de hallazgo (20 px, 500) | `resumen.json → curva`: los cuatro meses de mayor demanda (si son seguidos, «de setiembre a diciembre»), su suma (45 %) y el pico (octubre, 12.9 %). |
| Fila 1: TAM y SAM grandes, una línea, cifra en mono | TAM en menta; SAM con borde y cifra en lima, subtítulo «30% del TAM» calculado (`sam / tam`). En el teléfono TAM y SAM ocupan una fila cada uno. |
| Fila 2: clientes, gasto anual, hectáreas, territorios | Sin cambios de datos. |
| Columna derecha | «Mapa pendiente», sin contorno dibujado; las burbujas del SAM por departamento llegan con la oleada M. |
| Demanda mensual, ene–dic | Valor sobre cada barra (% del año, la unidad está en el rótulo), pico en lima, los otros tres meses fuertes en menta, el resto en un teal apagado mezclado del acento y la tarjeta. |

## Exportación

| Pieza | De dónde sale |
|---|---|
| Pestañas Comercio · Importación · Exportación · Registro | También en las otras tres vistas. `div role="navigation"`; el router marca la activa igual que en el menú. |
| Frase de hallazgo | «Esta plataforma mide US$ 14,790 MM de agroexportación en 2025, un 1.5% menos que los US$ 15,013 MM que publica MIDAGRI.» La primera cifra y el porcentaje se calculan del archivo. |
| 4 KPI | Agroexportado, exportadores con RUC, familias de producto, variación con base declarada («01 a 06 de 2026 contra 2025, solo meses cerrados»). Sin cambios de datos. |
| Puente | Tres puntos sobre un eje recortado y rotulado: 14,790 (medido) → 15,013 (oficial MIDAGRI) → 15,206 (con capítulos no agro), con las diferencias +223 y +193. Eje de 14,600 a 15,400 (14,700–15,300 en el teléfono), con la nota «no empieza en cero». Sin desglose por capítulo: el aviso que lo acompaña nombra los capítulos pero ya no da sus montos, que no reconcilian con el puente. `PUENTE_EXP` en `vistas/exportacion.js` es el único lugar de las dos cifras externas. |
| «Qué sale» y «A dónde va» | Top 5 en barras horizontales, nombres completos y valores; el período en el rótulo («Top 5 · FOB acumulado 2022–2026»). |

## Cifras que cambiaron respecto de main

Comparación automática de todas las cifras visibles (`nums.py`):

- Resumen: se agregan 45 % y 12.9 % (la frase de hallazgo).
- Exportación: salen los montos por capítulo del aviso (802, 308, 181, 167,
  141) y las barras 6 a 12 de las dos listas; entran las cifras del puente y
  las marcas del eje. El «1%» del aviso viejo pasa a «1.5%» (un decimal).
- Las otras 12 páginas comparadas (11 vistas y el atlas): idénticas.

## Verificación

- `verificar.py` TODO OK; CLS de las vistas tocadas ≤ 0.019 (las frases, el
  aviso y el puente tienen el alto reservado desde el esqueleto).
- Capturas antes/después en `docs/capturas/v1-*.jpg` (tema oscuro, 1440 y
  390 px).
