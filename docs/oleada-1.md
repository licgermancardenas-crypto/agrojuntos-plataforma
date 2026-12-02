# Oleada 1 — Correcciones críticas de la auditoría

Los hallazgos de prioridad alta de `docs/ux-audit.md` (1 a 4) y casi todos los
medios ya se resolvieron en UX-1 a UX-3 (#30, #31, #33), antes de esta rama. La
oleada 1 re-verificó cada punto que pide el prompt y cerró los que faltaban.

## Verificado (ya estaba)

| Pedido | Estado |
|---|---|
| Contraste AA, incluidos textos de 11–12 px | axe sin violaciones en claro y oscuro (68 aperturas); Lighthouse accesibilidad 100 en las cinco páginas medidas. |
| Foco visible | `:focus-visible` en todo control; enlace «saltar al contenido». |
| Landmarks | `main`, `nav` y regiones con nombre propio en tablas y paginadores (#30). |
| Navegación por teclado del menú | Enlaces y botones nativos; el menú móvil es navegación (#30, #31). |
| Estados de carga y error | Esqueletos con la medida del dato (#28) y aviso con «Reintentar» si un dato no llega (#30). |

## Hecho en esta oleada

| Pedido | Qué había | Qué hay |
|---|---|---|
| Tablas por teclado | El orden se cambiaba con un clic en la celda de cabecera, que no recibe el foco: con teclado no se podía ordenar ninguna tabla. | Cada cabecera lleva un botón; Enter ordena y el foco vuelve al mismo botón tras repintar. Se ve igual que antes. |
| Estado vacío | Un filtro sin resultados dejaba la tabla sin cuerpo, igual que una tabla que no cargó. | «Ningún resultado con estos filtros.» en una fila propia. |
| Gráficos en canvas con resumen textual | La curva mensual, el localizador de empresa y el lienzo del atlas eran imágenes mudas. | `role="img"` y `aria-label` armados con los mismos datos: la curva enumera los doce meses con su porcentaje y el pico; el localizador dice empresa y departamento; el atlas remite a la lista de zonas, que tiene los mismos datos. |
| Nivel geográfico y unidad | En el Resumen, «Las 24 regiones» no decía que son departamentos, la curva no decía su unidad y el embudo no decía su alcance. | «Por departamento · modelo v3», «Nacional · % de la demanda anual», «Embudo · nacional». Verificado contra `resumen.json`: 24 departamentos, porcentajes que suman 100, cifras nacionales. |

## Inventario de rótulos

Se recorrieron los 63 títulos de tarjeta de las 16 vistas. Las de Comercio,
Exportación, Productos, Precios y Expansión ya declaran unidad, alcance y
período (p. ej. «Ubigeo del manifiesto · 2022–2024», «FOB medido, sin
anualizar», «S/ por kg»). Las tarjetas de texto (Método, Decisiones) no llevan
unidad porque no muestran una cifra.

**Pendiente**: los rótulos que escribe el script según el filtro (Canasta
«Todo el país», Comercio «CIF por familia», que depende del periodo elegido) no
nombran la unidad; agregarla exige seguir cada caso en `app.js` y queda para la
oleada 2, junto con el componente de cabecera de figura.

## Verificado

- `verificar.py` TODO OK (una corrida falló por una espera intermitente al hacer
  clic en un control del atlas; repetida, pasa entera).
- Las 3,035 cifras visibles, idénticas a main.
