# Oleada V0 — Identidad

## Decisiones tomadas (aprobadas el 01/12/2026)

- **Tema oscuro por defecto.** Sin elección guardada, la primera visita es
  oscura, diga lo que diga el sistema. Una elección guardada manda: claro u
  oscuro fijos, o «Auto», que sigue a `prefers-color-scheme`. El tema se aplica
  en el `<head>`, antes de pintar: sin parpadeo. Igual en el atlas.
- **Sin fotos.** Las superficies de vidrio van sobre la textura de relieve.

## Qué cambió

| Pieza | Detalle |
|---|---|
| Paleta oscura teal | Fondo `#06120F`, superficies `#0B1C18`→`#132A24`, bordes finos `#1C3830`. Acento menta `#4FD1A5` (el `--forest` del tema oscuro). |
| Lima `--lima` | `#C8F169` en oscuro (13.6:1 sobre la tarjeta), oliva `#4E6B0B` en claro (6.1:1 sobre blanco). Reservado para lo clave; se usa desde V1 (SAM, pico). |
| Contraste | Todo texto sobre toda superficie ≥ 5.0:1 (el más tenue, `--faint` sobre `--surf3`). |
| Relieve de fondo | `topografia.svg` (13 KB comprimido): curvas de nivel propias, periódicas, aplicadas como máscara fija detrás de todo; el color sale de `--topo` (7.5 % de menta en oscuro, 6 % de verde en claro). |
| Vidrio | Solo en el encabezado y las parrillas de KPI: superficie translúcida + `backdrop-filter: blur`. Donde el navegador no difumina, la superficie es opaca. |
| Tipografía | Tokens `--f-mono`, `--f-sans`, `--f-titulo`; las ocho declaraciones sueltas de Plex Mono pasan a `var(--f-mono)` (mismo valor). Eyebrows y rótulos en mono, como ya estaban. |
| Atlas | Toma la paleta de `tokens.css`; tierra y bordes retocados al teal (`--land #0E1F1A`, `--land-line #1F3A32`). Relieve y vidrio en el atlas quedan para la oleada M. |

## Verificación

- `verificar.py` TODO OK (contraste de etiquetas en oscuro 8.6:1; CLS máximo
  0.036 en 34 aperturas).
- Capturas: Resumen a 1440 y 390 px en oscuro, Resumen en claro, atlas en
  oscuro.

## De paso

`servir.py` (servidor local de la suite) tenía la cola de conexiones por
defecto, 5: con una docena de archivos pedidos a la vez, Windows rechazaba
algunos y la suite fallaba de forma intermitente (`ERR_CONNECTION_REFUSED`).
Ahora admite 128.
