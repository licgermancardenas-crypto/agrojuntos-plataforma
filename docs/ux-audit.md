# Auditoría UI/UX de AgroJuntos

Realizada el 30 de noviembre de 2026 sobre las 17 vistas y `/mapa`, a 1440 y 390 px, en tema claro y oscuro: 68 aperturas medidas con axe-core 4.10 (WCAG 2.2 AA y buenas prácticas), medidas propias de objetivos táctiles, tamaño de texto, jerarquía de títulos y scroll, y revisión visual de capturas. Una versión con capturas está publicada como página aparte.

**Lo que ya estaba bien:** contraste AA en los dos temas, sin scroll horizontal, títulos sin saltos de nivel, sin errores de consola, enlace «saltar al contenido», foco visible, `aria-sort` en tablas, direcciones por vista y CLS < 0.1 tras la oleada de CLS (#28).

## Hallazgos y estado

| # | Prioridad | Hallazgo | Estado |
|---|---|---|---|
| 1 | Alta | Si un dato no carga, la vista queda con 342 esqueletos girando para siempre, sin mensaje. | Resuelto en UX-1 (#30): aviso `role=alert` con «Reintentar». |
| 2 | Alta | `/mapa` sin doctype (modo quirks), sin `lang` ni `<main>`. | Resuelto en UX-1 (#30). |
| 3 | Alta | En el teléfono el encabezado ocupa ~170 px antes del primer dato. | Resuelto en UX-2 (#31): una fila; primer dato en y=74. |
| 4 | Alta | «Cifras» aparece en 17 vistas y actúa en 8. | Resuelto en UX-1 (#30). |
| 5 | Media | Objetivos táctiles de 14 a 22 px. | Resuelto en UX-1 (#30). |
| 6 | Media | Párrafos de ~170 caracteres por línea en escritorio. | Resuelto en UX-3 (#33): 75ch. |
| 7 | Media | Tablas de 49 a 177 filas sin paginar; Directorio y Registro de a 100. | Resuelto en UX-3 (#33): de a 25, CSV completo. |
| 8 | Media | Texto de 9 a 11.5 px (atlas y rótulos). | Resuelto en UX-3 (#33): mínimo 12 px en el sitio, 11 px en el atlas. |
| 9 | Media | En el teléfono el rótulo de la tarjeta le gana al título (hasta 5 líneas). | Resuelto en UX-2 (#31). |
| 10 | Media | Dos menús distintos en el teléfono (sitio abajo, atlas arriba). | Resuelto en UX-2 (#31). |
| 11 | Baja | Fichas: un párrafo de hasta cien enlaces corridos. | Resuelto en UX-3 (#33): lista en columnas. |
| 12 | Baja | Regiones de tabla sin nombre único; menú móvil fuera de región. | Resuelto en UX-1 (#30). |
| 13 | A decidir | Mayúsculas monoespaciadas en casi todos los rótulos: ordena pero compite con los datos. | Pendiente: decisión de identidad visual. |

## Lo que no se midió

Safari e iOS (sin equipo), lectores de pantalla reales, recorrido completo con teclado y pruebas con usuarios. El viewport de 390 px es emulado en Chrome.

## Lo que la auditoría no cubría y apareció después

La medición base de Lighthouse (`docs/medicion-antes.json`) muestra que el problema pendiente es el **rendimiento en móvil**: Exportación bloquea el hilo principal 11.3 s, `/mapa` 5.9 s, con LCP de 6 a 10 s y 2.3 MB transferidos en el atlas.
