# Oleada 1b — Correcciones puntuales de la revisión

Los siete puntos de la oleada 1b se resolvieron en el PR #25 (en producción
desde el 30/11/2026). Esta rama los re-verificó contra main.

| Pedido | Dónde se resolvió | Verificación en esta rama |
|---|---|---|
| Barras de scroll con tema (`color-scheme`, `scrollbar-color`, WebKit) | #25 | Tokens en `styles.css` y `mapa.html`; Chrome y Firefox verificados en #25. |
| Sin scroll anidado que atrape la rueda | #25 (tablas sin scroll vertical, lista del atlas con `overscroll-behavior: auto` e indicador) | Sin cambios. |
| Atlas: el mapa primero | #25 y #31 (mapa arriba en el teléfono, filtros plegables) | La falta de `<meta viewport>` impedía que esto se viera en un teléfono real: corregido en la oleada 0 (#34). |
| KPIs sin saltos de línea, jerarquía TAM/SAM | #25 | Sin cambios; ninguna cifra se parte a 390 ni a 1440 px. |
| Resumen sin columna vacía | #25 (la curva ocupa el alto de su fila) | Sin cambios. |
| Consistencia de cifras entre vistas | #25 (156,880 clientes en todo el sitio; mismo truncado que el resumen) | Ver abajo. |

## Una sola función de formato

`usd()`, `nf()` y `pct()` de `app.js` son la única forma de escribir una cifra
en el sitio. El atlas (`mapa.html`) es otra página y tiene su copia; se igualó
`usd()` del atlas con la del sitio, que diferían desde mil millones («US$
1,734.0 MM» contra «US$ 1,734 MM»). Hoy ninguna cifra del atlas llega a ese
tamaño, así que no cambia nada visible; evita que dos páginas escriban distinto
la misma cifra el día que crezca. Unificar las dos copias en un archivo
compartido queda para la oleada 2 (tokens y componentes compartidos).
