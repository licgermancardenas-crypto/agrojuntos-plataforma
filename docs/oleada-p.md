# Oleada P — Portada

`/portada`: una página para clientes e inversores, separada de la herramienta.

## Qué hay

- **Ruta propia.** `dashboard/portada.html` + `portada.css` + `portada.js`. No
  carga `app.js` ni `styles.css` ni toca el router de la plataforma: comparte
  solo `fuentes.css`, `tokens.css` y `formato.js`. Pesa ~60 KB de HTML, CSS y
  JS propios más los datos.
- **Hero.** Propuesta de valor, las cuatro cifras clave (TAM, SAM, clientes,
  territorios) y «Entrar a la plataforma» (`/#resumen`) + «Ver el atlas». A la
  derecha (debajo, en el teléfono), el Perú con su relieve: el contorno sale de
  `data/geo_min.json` (geoBoundaries) y el relieve de `portada-relieve.webp`,
  una versión de 23 KB del relieve del atlas (Terrarium/Tilezen), recortada
  con el contorno.
- **Recorrido en cuatro pasos con figura fija** (patrón de Pulso Energético):
  1. **El mercado**: TAM = hectáreas cosechadas × gasto por hectárea
     (4.55 M ha × US$ 381 = US$ 1,734 MM).
  2. **Lo atendible**: SAM = clientes × gasto por cliente (156,880 ×
     US$ 3,265 = US$ 512.3 MM), con burbujas de área proporcional al SAM de
     cada departamento; los cinco mayores suman el 43 %.
  3. **La temporada**: 45 % de la demanda de setiembre a diciembre, pico en
     octubre (12.9 %), con las doce barras.
  4. **Dónde empezar**: los cinco primeros del ranking por atractivo (Junín,
     La Libertad, San Martín, Lambayeque, Ica).
  En escritorio la figura queda fija a la derecha y manda el paso del centro
  de la pantalla; en el teléfono la figura queda arriba y manda el paso que
  pasa por la franja de abajo, para que la tarjeta no tape la figura.
- **Open Graph.** `og-portada.png` (1200 × 630), generada por
  `scripts/build_og_portada.py` desde `docs/figuras/fig_hero.png` y
  `data/resumen.json`, con las tipografías del sitio.

## Datos

Ninguna cifra está escrita a mano: el HTML trae «—» y `portada.js` escribe
todo desde `data/resumen.json` con `usd()`, `nf()` y `pct()` de `formato.js`.
Las frases que combinan cifras se verificaron contra el archivo (TAM y SAM
cuadran como productos de sus factores). Nada es ilustrativo: el contorno, el
relieve, las burbujas y las barras son datos.

## Verificación

`verificar.py` suma una sección «portada», a 1440 y 390 px:
sin `app.js`, las cuatro cifras iguales a las de `resumen.json` con el mismo
formato, ninguna desborda su celda, el botón lleva a `/#resumen`, sin errores
de consola y CLS < 0.1.

## Pendiente

- La plataforma no enlaza todavía a la portada (la portada sí enlaza a la
  plataforma). Si se quiere que `agrojuntos.vercel.app` abra en la portada,
  es un cambio de rutas en `vercel.json` que conviene decidir aparte: hoy esa
  dirección es la herramienta y hay enlaces compartidos que apuntan a ella.
