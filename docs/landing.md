# Landing pública (`/landing`) e imágenes de los módulos

## Dónde vive

La raíz (`/`) abre el panel, así que la landing está en **`/landing`**
(`dashboard/landing.html`, servida por `cleanUrls` de `vercel.json`, como
`/mapa`). Es HTML estático: no carga `app.js` ni `styles.css` ni toca el
router del panel; comparte `fuentes.css` y `tokens.css`. El panel conserva
todas sus rutas (`/#resumen`, `/#canasta`, … y `/mapa`).

## Contenido

- **Portada.** Titular, descripción y botón «Explorar el panel» → `/#resumen`,
  sobre la foto de Arequipa al amanecer (Matthew Mayer, Pexels), con TAM, SAM y
  clientes leídos de `data/resumen.json` al armar la página. La foto se precarga
  con prioridad alta; en el teléfono pasa a ser un bloque arriba, encuadrado en
  montañas y andenes, con el texto debajo.
- **Captura real del Resumen** (`img/landing/resumen-captura-*.webp`): tomada
  de la plataforma con la demanda mes a mes y el mapa del SAM ya dibujado.
- **Los 17 módulos** en tarjetas con imagen, nombre, descripción y enlace a su
  ruta real, agrupados como el menú (Mercado, Territorio, Empresas, Comercio
  exterior, Metodología), con la firma de color de cada grupo. Las
  descripciones dicen solo lo que cada vista muestra; las cifras salen de los
  datos (`resumen.json`, `fichas.json`).
- **Créditos** de cada imagen al pie, con la atribución CC BY-SA 4.0 de los dos
  mapas de Wikimedia y su adaptación.

## Imágenes en la plataforma

Cada vista del panel con cabecera (16) lleva su imagen en una miniatura
de 96 × 60 px (72 × 45 en el teléfono) junto al rótulo: la misma imagen y el
mismo recorte 16:10 que su tarjeta. Comparte fila solo con el rótulo, así que
la frase de hallazgo y los altos reservados no cambian, y tablas, filtros,
gráficos y controles quedan donde estaban. El Mapa (`/mapa`) es una vista
densa: su entrada visual es la tarjeta de la landing.

## Cómo se arma

```
python scripts/build_imagenes.py   # baja, recorta, convierte a WebP, créditos
python scripts/build_landing.py    # escribe landing.html desde img/creditos.json
python scripts/versionar_assets.py
```

- Recorte: 16:10 alrededor de un punto focal por imagen; WebP de 480 y 800 px
  (tarjetas, con `srcset`); portada sin recortar en 768, 1280 y 1920 px.
- Carga: portada con `preload` y `fetchpriority="high"`; tarjetas, captura y
  miniaturas con `loading="lazy"` (las miniaturas de vistas ocultas no se
  piden hasta abrir la vista); todas con `width`/`height` para reservar su
  lugar.
- Registro de cada imagen (archivo, autor, ficha, licencia, texto alternativo,
  notas): `dashboard/img/creditos.json` y la sección correspondiente de
  `IMAGE_CREDITS.md`, que escribe el mismo script.

## Sustituciones

Ninguna: las 18 fichas (portada y 17 módulos) estaban disponibles el
02/12/2026. La portada alternativa (Gustavo Fring, Pexels) no se usó porque la
principal estaba disponible.

## Verificación

`verificar.py`, sección «landing», a 1440 y 390 px:

- la portada carga y tiene texto alternativo;
- 17 tarjetas, con las rutas exactas del menú, y sus 17 imágenes cargadas;
- el botón principal lleva a `/#resumen`;
- sin `app.js`, sin errores de consola, CLS < 0.1;
- clic en las tarjetas de Canasta y Exportación (enlaces con `#`) y de Mapa
  (`/mapa`): cada una abre su módulo; el botón principal abre el Resumen;
- las 16 miniaturas del panel responden.
