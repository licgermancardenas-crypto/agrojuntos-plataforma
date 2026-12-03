# Sistema de diseño de AgroJuntos

Una herramienta densa y sobria: los datos son lo único saturado en pantalla.
Este documento describe lo que existe hoy en el código; cada componente tiene
una sola implementación y se usa igual en todas las vistas.

## Archivos

| Archivo | Qué tiene | Quién lo carga |
|---|---|---|
| `dashboard/tokens.css` | Color (claro y oscuro), escala tipográfica, radios, espacios, movimiento, barras de desplazamiento | El sitio y el atlas |
| `dashboard/fuentes.css` | Archivo, IBM Plex Sans y Mono (propias, OFL) y sus respaldos ajustados | El sitio y el atlas |
| `dashboard/formato.js` | `nf()`, `usd()`, `pct()`, `hayDato()`, `SIN_DATO` | El sitio y el atlas |
| `dashboard/styles.css` | Componentes del sitio | El sitio |
| `index.html` `<head>` | `esqueleto()`, vista inicial y tema antes de pintar | El sitio |

Regla: no se escriben valores sueltos. Color, tamaño, radio, espacio, duración y
curva salen de un token.

## Tokens

**Color.** `--bg` fondo · `--surf`, `--surf2`, `--surf3` superficies ·
`--ink`, `--ink2` texto · `--muted`, `--faint` texto secundario (medidos a 6:1 y
4.5:1) · `--line`, `--line2` bordes · `--forest`, `--forest2` acento estructural
· `--brass`, `--brass2` lo que no se puede pasar por alto · `--sky`, `--danger`,
`--good` semánticos · `--sobre-acento` texto sobre el acento. Cada uno tiene su
valor oscuro; el tema se elige antes de pintar (sin parpadeo) y `auto` sigue al
sistema.

**Tipografía** (por función, no por tamaño): `--t-micro` 9.5 (marcas dentro de
un gráfico) · `--t-etiqueta` 12 (rótulos) · `--t-menor` 12 · `--t-apoyo` 12.5 ·
`--t-dato` 14 (celdas, párrafos de tarjeta) · `--t-base` 14 (controles) ·
`--t-cuerpo` 15 · `--t-titulo` 20 · `--t-cifra` 22 (KPI). Ningún texto de lectura
baja de 12 px; el atlas, de 11 px.

**Radios** `--r-xs` 3 · `--r-sm` 4 · `--r-md` 7 · `--r-lg` 10 · `--r-pill` 20.
**Espacios** `--e-xs` 4 · `--e-sm` 8 · `--e-md` 12 · `--e-lg` 16 · `--e-xl` 24.
**Movimiento** `--dur-rapida` 150 ms · `--dur-media` 240 · `--dur-lenta` 420 ·
`--dur-cuenta` 800 · `--curva-entrada`, `--curva-salida`, `--curva-estandar`.
`prefers-reduced-motion` anula toda transición.

## Paleta navy y tipografía (diciembre 2026, PR #41–#44)

El sitio tomó el sistema visual de Pulso Energético. Los nombres de los tokens
no cambiaron; cambiaron sus valores:

- **Oscuro (el de entrada):** `--bg` #0B1F3A navy, `--surf` #102A4C, líneas
  #23446F; `--forest` es el acento **naranja** #F08A4B (con `--sobre-acento`
  navy) y `--lima`, la cifra clave, **ámbar** #F0C45C.
- **Claro:** papel #F4F1EA, tarjetas blancas, `--forest` **navy** #0B1F3A y
  `--lima` naranja tostado #A84414.
- **`--serie`** (nuevo): color de las barras de datos, celeste #5FB3E6 en
  oscuro y azul #2F6FB8 en claro, con `--serie-suave`. El acento queda para
  botones y lo que se destaca, y los gráficos no son del color de los botones.
- **Escalas de datos del atlas** (`mapa.html`, PR #45): la de mercado y
  clientes cambia con el tema (`RAMPA_OSC` azules → celeste → ámbar, de modo
  que el valor alto es lo que más brilla sobre el navy; `RAMPA_CLA` celestes →
  navy). Accesibilidad y bandas de isócrona: frío = cerca, cálido = lejos.
  Los colores de territorios (`PALETA`) no cambiaron.

**Sin monoespaciada.** `--f-mono` apunta a IBM Plex Sans: Plex Mono no llegaba
a tiempo en una primera visita (`font-display: optional`) y las cifras caían en
Courier New. Las columnas alinean con `font-variant-numeric: tabular-nums`, que
el `body` aplica a todo. Las cifras grandes (KPI, tarjetas) van en Archivo.

**KPI y tarjetas** son tarjetas separadas (borde, radio 12, sombra), no una
planilla con divisiones. **Rótulos** (`.eyebrow`) en sans 11.5 px, 600,
mayúsculas con espaciado .07em.

**Menú.** Lateral sin numeración, la entrada activa como pastilla. En el
teléfono, una sola barra con los cinco grupos («Comercio exterior» se abrevia
«Comex», con el nombre entero en `aria-label`); tocar un grupo despliega sus
módulos en un panel (`.navmov.desplegado`) que se cierra al elegir, tocar fuera
o con Esc.

Al tocar un CSS hay que correr `scripts/versionar_assets.py`: el `?v=` de cada
hoja tiene que coincidir con su contenido o falla la verificación.

## Formato de cifras

`usd()`: «US$ 1,734 MM» desde mil millones, «US$ 512.3 MM» desde un millón,
«US$ 4 mil», «US$ 85». `nf(v, d)`: es-PE con coma de miles. `pct(v, d)`: un
decimal por defecto. Un dato que falta se escribe «—», nunca «NaN» ni «0».

## Componentes

**Tarjeta** `.card` > `.h` (título `h3` + rótulo `.eyebrow` con unidad, alcance
y período + botón `.csv` si tiene tabla) > `.b` (cuerpo). En el teléfono el
rótulo pasa debajo del título.

**Parrilla de KPI** `.kpis`, con `data-n` (cantidad de celdas, lo escribe el
script). Celda: `.v` cifra, `.l` rótulo, `.s` nota. `.kpis.jer`: las dos
primeras celdas forman una fila principal más grande (TAM y SAM).

**Tabla** `tabla(el, columnas, filas, opciones)`: orden con botón en cada
cabecera (`aria-sort`), columnas con prioridad (`p: 2|3`: se ocultan primero
cuando no caben, con aviso), primera columna fija al desplazar, botón CSV con
todo lo filtrado, `pagina: 25` para tablas de más de 30 filas, `limite` para
«las 100 mayores», fila «Ningún resultado con estos filtros» si queda vacía, y
nombre propio para lector de pantalla (`nombreTabla()`).

**Barras** `.barras` > `.bar` (nombre, valor, barra, porcentaje); `.bar.clic`
si lleva a algún lado.

**Fichas de filtro** `.chips` > `.chip[aria-pressed]`. **Selector de período**
`.periodo` (Medido / Mensual / Anual): uno solo, en el encabezado, visible solo
en las vistas cuyas cifras dependen de él (`VISTAS_CON_CIFRAS`).

**Filtros y dirección.** `FILTROS` (en `app.js`) lista los filtros de cada
vista; se escriben en la dirección (`#empresas?q=…&reg=…`) sin los valores por
defecto, se aplican al abrir un enlace y se limpian con
`<button data-limpiar="vista">`.

**Notas** `.note` (contexto) y `.note.brass` («Lo que decide»).

**Estados.** Carga: esqueleto con la forma y el tamaño del dato (`data-sk` y
variantes; ver `docs/oleada-0.md` y #28). Vacío: fila o mensaje que lo dice.
Error: `.fallo` con `role="alert"` y «Reintentar». Sin dato: «—».

**Mapa incrustado** `.mapaslot`: vista previa en canvas y el atlas completo en
un iframe al pulsar «Ver el mapa».

**Etiquetas** `.tag.P|A|C|V|E|I`: clase de empresa, con colores propios en los
dos temas.

## Lo que falta para las oleadas visuales

Cabecera de vista (eyebrow + título + frase de hallazgo + chips), tooltip
común, leyenda agrupada y acento secundario lima: se definen en las oleadas
V0–V2, sobre estos tokens.
