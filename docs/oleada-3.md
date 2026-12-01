# Oleada 3 — Navegación

## Qué se hizo

| Pedido | Qué había | Qué hay |
|---|---|---|
| Menú numerado por grupo | Cinco grupos con rótulo («Mercado», «Territorio»…). | «01 Mercado» … «05 Metodología». El número sale de un contador CSS, en mono y color de acento; reordenar el menú no obliga a renumerar. Cada rótulo entra en una línea en los 182 px del menú, con las fuentes web y con los respaldos, y el menú sigue sin scroll a 900 px de alto. |
| Ctrl+K con resultados agrupados por tipo | Ya agrupaba (empresas, regiones, provincias, territorios), con el orden de los grupos decidido por la calidad de la coincidencia. Pero no encontraba las vistas: «exportación» devolvía empresas que se llaman EXPORT… | Grupo «Vistas» con las 17 entradas del menú (incluido el atlas). No depende del índice de empresas, así que responde al instante. Con el campo vacío, Ctrl+K lista las vistas: es el acceso rápido. Buscar el nombre de un grupo («mercado») trae sus vistas. Funciona igual desde el atlas. |
| Migas de pan | La ficha de empresa tenía «← Volver al directorio». La exploración de importaciones ya tenía migas propias. | Ficha: «Empresas › Directorio › CAMPOSOL S.A.», con `nav aria-label="Ruta"`, `aria-current` en el último tramo, una sola línea (18 px, igual que el enlace que reemplaza) y el nombre recortado con puntos suspensivos si no entra. |
| Móvil | Desde #31: barra de grupos arriba, menú del grupo abierto debajo, filtros plegables, mapa primero. | Sin cambios. |

## Verificación

- Ctrl+K vacío → «Ir a una vista» y la lista; «expo» → Exportación primero, luego
  empresas; Enter navega; «junin» sigue trayendo región, provincias,
  territorios y empresas; desde /mapa, «canasta» lleva a `/#canasta`.
- `verificar.py` TODO OK (una corrida falló por un timeout de navegación intermitente en el bloque de CLS; repetida, pasa entera). Mayor CLS de las 34 aperturas: 0.037.

## Pendiente

- La barra de grupos del teléfono no lleva el número: con cinco botones en 390 px
  no hay lugar sin achicar el texto por debajo de 12 px.
- Las migas en las demás vistas de un solo nivel no aportan (el menú ya marca
  dónde se está); se agregan cuando una vista tenga un segundo nivel.
