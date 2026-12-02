# Oleada V3 — Firma visual por grupo

Cada grupo del menú tiene una firma propia: color y glifo. Dice dónde está uno
sin competir con los datos, que siguen en menta, ni con lo clave, que sigue en
lima.

| Grupo | Color (oscuro / claro) | Glifo | Vistas |
|---|---|---|---|
| Mercado | menta `#4FD1A5` / `#0F4C3F` | tres barras crecientes | Resumen, Canasta, Precios, Productos, Departamentos |
| Territorio | celeste `#5CB8D6` / `#235E7B` | curvas de nivel | Territorios, Logística, Expansión (y el atlas) |
| Empresas | latón `#D9A94E` / `#7A5418` | grilla de cuatro | Directorio, Fichas, Registro, ficha de empresa |
| Comercio exterior | lavanda `#9AA8F5` / `#3F4DA8` | flecha de salida | Comercio, Importación, Exportación |
| Metodología | neutro `#95ABA3` / `#545C56` | círculo con centro | Método, Decisiones |

Todos dan ≥ 6:1 como texto sobre el fondo y la tarjeta, en los dos temas.

## Dónde aparece

- **Cabecera de vista** (`.vcab`): cada vista abre con un eyebrow «Grupo ·
  Vista» en el color del grupo, con su glifo. Está en el HTML, no lo pone el
  script: no mueve nada al cargar. Resumen y Exportación suman la frase de
  hallazgo de V1.
- **Filete de las tarjetas**: el borde superior de cada tarjeta toma el color
  del grupo, mezclado al 55 % con el borde.
- **Menú**: el rótulo de cada grupo y el número de la entrada activa.

## Cómo se arma

- `data-grupo` en cada `<section class="view">` (en el HTML) y `data-g` en
  cada grupo del menú fijan `--firma` y `--glifo`.
- Los tokens `--firma-<grupo>` viven en `tokens.css`, con su valor para cada
  tema.
- Los glifos son SVG de 12 × 12 dibujados para el sitio, embebidos en el CSS
  como máscara: toman `currentColor` y no piden archivos.

## Verificación

`verificar.py` TODO OK; CLS máximo 0.035 en las 34 aperturas.
