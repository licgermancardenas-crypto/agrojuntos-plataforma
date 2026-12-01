# Oleada 2 — Sistema de componentes y consistencia

## Qué se hizo

| Pedido | Qué se hizo | Verificación |
|---|---|---|
| Una sola fuente de verdad para los tokens | `tokens.css` reúne la paleta (claro y oscuro), tipografía, radios, espacios, movimiento y barras de desplazamiento. El atlas, que tenía su copia, conserva solo lo suyo (tierra, vías, latón de selección, sombra de panel). Los respaldos de fuente pasan a `fuentes.css`. | 12 capturas (4 vistas, 1440 y 390 px, claro y oscuro): 0 píxeles distintos antes y después. |
| Una sola función de formato | `formato.js` (`nf`, `usd`, `pct`, `hayDato`, `SIN_DATO`) lo cargan el sitio y el atlas; las copias del atlas se eliminaron. | 3,035 cifras visibles idénticas a main. |
| Filtros que se ven, se limpian y van en la dirección | El año de Exportación pasa a la dirección (`#exportacion?anio=2022`). Un desplegable en su opción por defecto no se escribe. «Limpiar filtros» en el Directorio, con una función genérica (`limpiarFiltros(vista)`) que usa la misma lista de filtros que la dirección. | Filtrar por texto, región y clase y limpiar vuelve a 25,959 empresas y a `#empresas`; un enlace con `?anio=2022` abre en 2022. |
| Controles de período coherentes | Ya había uno solo (encabezado), y desde UX-1 aparece solo donde actúa. | — |
| Documentación | `docs/design-system.md`: archivos, tokens, formato, componentes y estados. | — |

Al agregar el botón «Limpiar filtros» apareció un salto en el Directorio en el
teléfono (CLS 0.105): el desplegable de territorios nacía con 168 px y crecía a
318 al llenarse, y empujaba el botón a la línea siguiente. Se le fijó el ancho
que tiene lleno: CLS 0.

## Pendiente

- El bloque de importaciones del Directorio (vista Año/Evolución, año, serie)
  no va a la dirección: es un panel de detalle con su propia navegación.
- Los componentes nuevos que pide el prompt (cabecera de vista con frase de
  hallazgo, tooltip común, leyenda agrupada) dependen de la dirección visual
  (oleadas V0–V2).
