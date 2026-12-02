"""Imágenes de la landing y de los 17 módulos: descarga, recorte y créditos.

Para cada imagen se registra su ficha original, la URL de descarga, autor,
licencia, texto alternativo y el punto focal del recorte. El script:

  1. baja el original a una carpeta de caché (fuera del repo) si no está;
  2. recorta a 16:10 alrededor del punto focal (todas las tarjetas tienen el
     mismo recorte) y escribe WebP de 480 y 800 px de ancho en
     dashboard/img/modulos/; la portada va sin recortar en 3 anchos en
     dashboard/img/landing/;
  3. escribe dashboard/img/creditos.json (lo lee la landing para su sección
     de créditos) y la sección de imágenes de IMAGE_CREDITS.md.

Licencias verificadas en cada ficha el 02/12/2026 (ver IMAGE_CREDITS.md):
Pexels License, Pixabay Content License y Unsplash License permiten el uso
comercial sin atribución obligatoria (igual se acredita); los dos mapas de
Wikimedia Commons son CC BY-SA 4.0: se atribuyen y se indica la adaptación,
y la versión adaptada se publica bajo la misma licencia.

    python scripts/build_imagenes.py [--cache CARPETA]
"""
import io
import json
import os
import sys
import tempfile
import urllib.request
from pathlib import Path

from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
RAIZ = Path(__file__).resolve().parent.parent
D = RAIZ / "dashboard" / "img"
CACHE = Path(sys.argv[sys.argv.index("--cache") + 1]) if "--cache" in sys.argv else \
    Path(tempfile.gettempdir()) / "agrojuntos_img_orig"

PEXELS = "Pexels License (pexels.com/license): uso libre, también comercial; atribución no obligatoria"
UNSPLASH = "Unsplash License (unsplash.com/license): uso libre, también comercial; atribución no obligatoria"
PIXABAY = "Pixabay Content License (pixabay.com/service/license-summary): uso libre, también comercial; atribución no obligatoria"
CCBYSA = "CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0): atribución obligatoria; la adaptación se comparte con la misma licencia"


def pexels(i):
    return f"https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&cs=tinysrgb&w=2000"


# id, grupo, nombre del módulo, ruta, ficha, descarga, autor, licencia, alt, foco (x, y), nota
IMAGENES = [
    ("portada", None, "Portada", "/landing",
     "https://www.pexels.com/photo/stunning-landscape-in-arequipa-peru-at-dawn-29756103/",
     pexels(29756103), "Matthew Mayer", PEXELS,
     "Andenes y campos de cultivo de Arequipa al amanecer, con montañas al fondo.", (.5, .5), ""),
    ("resumen", "Mercado", "Resumen", "/#resumen",
     "https://www.pexels.com/photo/aerial-view-of-vast-green-farmland-at-sunset-33786597/",
     pexels(33786597), "Sam McCool", PEXELS,
     "Vista aérea de campos de cultivo al atardecer.", (.5, .55), ""),
    ("canasta", "Mercado", "Canasta", "/#canasta",
     "https://www.pexels.com/photo/assorted-beans-placed-in-rows-on-white-fabric-5913170/",
     pexels(5913170), "Mariam Antadze", PEXELS,
     "Granos de distintas variedades ordenados en filas sobre una tela blanca.", (.5, .42), ""),
    ("precios", "Mercado", "Precios", "/#precios",
     "https://www.pexels.com/photo/financial-analysis-with-calculator-and-documents-33175651/",
     pexels(33175651), "Bia Limova", PEXELS,
     "Persona revisando documentos con cifras junto a una calculadora.", (.5, .5), ""),
    ("productos", "Mercado", "Productos", "/#productos",
     "https://pixabay.com/photos/fertilizer-white-balls-pearls-5201380/",
     "https://cdn.pixabay.com/photo/2020/05/21/15/38/fertilizer-5201380_1280.jpg", "fabersam (Pixabay)", PIXABAY,
     "Primer plano de gránulos blancos de fertilizante.", (.5, .5), ""),
    ("departamentos", "Mercado", "Departamentos", "/#departamentos",
     "https://commons.wikimedia.org/wiki/File:Departamentos_del_Per%C3%BA.svg",
     "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Departamentos_del_Per%C3%BA.svg/1280px-Departamentos_del_Per%C3%BA.svg.png",
     "Alexis Eco", CCBYSA,
     "Mapa de los departamentos del Perú con sus capitales.", (.55, .42),
     "Adaptación: rasterizado a PNG por Wikimedia, compuesto sobre fondo claro, recortado a 16:10 y convertido a WebP."),
    ("territorios", "Territorio", "Territorios", "/#territorios",
     "https://unsplash.com/photos/a-river-running-through-a-lush-green-valley-GeIMAtqkFhM",
     "https://images.unsplash.com/photo-1724355198514-6628d3f7b87a?fm=jpg&q=85&w=2000&auto=format&fit=crop",
     "Viajes con Astro Cartografía", UNSPLASH,
     "Río que atraviesa un valle verde entre cerros áridos, en el valle de Supe (Lima).", (.5, .55),
     "Ubicada por la ficha en Caral, valle de Supe."),
    ("mapa", "Territorio", "Mapa", "/mapa",
     "https://commons.wikimedia.org/wiki/File:Imagen_satelital_de_Per%C3%BA.jpg",
     "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Imagen_satelital_de_Per%C3%BA.jpg/1280px-Imagen_satelital_de_Per%C3%BA.jpg",
     "Maulucioni (derivada de «South America satellite»)", CCBYSA,
     "Imagen satelital del Perú con el relieve de los Andes y el fondo marino.", (.5, .42),
     "Adaptación: recortada a 16:10 y convertida a WebP."),
    ("logistica", "Territorio", "Logística", "/#logistica",
     "https://www.pexels.com/photo/rural-road-in-rainy-peruvian-countryside-33461179/",
     pexels(33461179), "Marek Piwnicki", PEXELS,
     "Camino de tierra en un paisaje rural lluvioso del Perú.", (.5, .6), ""),
    ("expansion", "Territorio", "Expansión", "/#expansion",
     "https://www.pexels.com/photo/man-and-woman-talking-and-looking-on-a-field-13212978/",
     pexels(13212978), "Hyukman Kwon", PEXELS,
     "Dos personas conversan mientras observan un campo de cultivo.", (.5, .5), ""),
    ("empresas", "Empresas", "Directorio", "/#empresas",
     "https://www.pexels.com/photo/employees-looking-at-the-clipboard-while-standing-near-metal-shelves-13804490/",
     pexels(13804490), "Centre for Ageing Better", PEXELS,
     "Dos trabajadoras revisan un inventario en un almacén.", (.5, .4), ""),
    ("fichas", "Empresas", "Fichas", "/#fichas",
     "https://www.pexels.com/photo/a-woman-is-standing-behind-a-counter-in-a-store-28153646/",
     pexels(28153646), "Miguel González", PEXELS,
     "Comerciante detrás del mostrador de una tienda.", (.5, .45),
     "Tomada en una tienda de Lerma de Villada (México), según la ficha."),
    ("registro", "Empresas", "Registro", "/#registro",
     "https://www.pexels.com/photo/a-businessman-signing-documents-on-a-clipboard-7643734/",
     pexels(7643734), "MART PRODUCTION", PEXELS,
     "Persona firmando documentos en un escritorio.", (.5, .5), ""),
    ("comercio", "Comercio exterior", "Comercio", "/#comercio",
     "https://www.pexels.com/photo/the-big-port-27744456/",
     pexels(27744456), "Daniel Reynaga", PEXELS,
     "Puerto del Callao con grúas y contenedores.", (.5, .45), ""),
    ("importacion", "Comercio exterior", "Importación", "/#importacion",
     "https://www.pexels.com/photo/workers-loading-sacks-onto-a-truck-outside-warehouse-29948458/",
     pexels(29948458), "Jubair Hosen Junet", PEXELS,
     "Trabajadores cargando sacos en un camión frente a un almacén.", (.5, .62), ""),
    ("exportacion", "Comercio exterior", "Exportación", "/#exportacion",
     "https://www.pexels.com/photo/top-view-of-containers-with-blueberries-2478276/",
     pexels(2478276), "Mark Stebnicki", PEXELS,
     "Cajas apiladas con arándanos, vistas desde arriba.", (.5, .5), ""),
    ("metodo", "Metodología", "Método", "/#metodo",
     "https://www.pexels.com/photo/a-magnifying-glass-on-a-graphing-paper-and-green-pen-9743042/",
     pexels(9743042), "SHVETS production", PEXELS,
     "Lupa y lápiz sobre un cuaderno cuadriculado.", (.5, .5), ""),
    ("decisiones", "Metodología", "Decisiones", "/#decisiones",
     "https://www.pexels.com/photo/a-group-of-people-with-graphs-and-pie-charts-on-table-6476258/",
     pexels(6476258), "Mikael Blomkvist", PEXELS,
     "Equipo revisando gráficos y computadoras sobre una mesa.", (.5, .5), ""),
]


def bajar(i, url):
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / (i + (".png" if url.split("?")[0].endswith(".png") else ".jpg"))
    if not f.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "AgroJuntosBuild/1.0 (imagenes del sitio)"})
        with urllib.request.urlopen(req, timeout=120) as r, open(f, "wb") as o:
            o.write(r.read())
    return f


def recorte(im, ratio, fx, fy):
    """El mayor rectángulo de proporción `ratio` centrado en el foco."""
    w, h = im.size
    if w / h > ratio:
        nw, nh = round(h * ratio), h
    else:
        nw, nh = w, round(w / ratio)
    x = min(max(round(fx * w - nw / 2), 0), w - nw)
    y = min(max(round(fy * h - nh / 2), 0), h - nh)
    return im.crop((x, y, x + nw, y + nh))


def webp(im, ruta, ancho, q=72):
    alto = round(im.size[1] * ancho / im.size[0])
    im.resize((ancho, alto), Image.LANCZOS).save(ruta, "WEBP", quality=q, method=6)
    return ruta.stat().st_size


(D / "modulos").mkdir(parents=True, exist_ok=True)
(D / "landing").mkdir(parents=True, exist_ok=True)
creditos = []
for i, grupo, nombre, ruta, ficha, url, autor, lic, alt, (fx, fy), nota in IMAGENES:
    im = Image.open(bajar(i, url))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        fondo = Image.new("RGBA", im.size, (238, 242, 236, 255))
        fondo.alpha_composite(im)
        im = fondo
    im = im.convert("RGB")
    if i == "portada":
        archivos = []
        for w in (768, 1280, 1920):
            p = D / "landing" / f"portada-{w}.webp"
            kb = webp(im, p, w, q=70) / 1024
            archivos.append(f"img/landing/portada-{w}.webp")
            print(f"  {p.name:28s} {kb:5.0f} KB")
    else:
        c = recorte(im, 16 / 10, fx, fy)
        archivos = []
        for w in (480, 800):
            p = D / "modulos" / f"{i}-{w}.webp"
            kb = webp(c, p, w) / 1024
            archivos.append(f"img/modulos/{i}-{w}.webp")
            print(f"  {p.name:28s} {kb:5.0f} KB")
    creditos.append({"id": i, "grupo": grupo, "modulo": nombre, "ruta": ruta,
                     "archivos": archivos, "autor": autor, "ficha": ficha,
                     "descarga": url, "licencia": lic, "alt": alt, "nota": nota})

(D / "creditos.json").write_text(json.dumps(creditos, ensure_ascii=False, indent=1), encoding="utf-8")

# Sección de IMAGE_CREDITS.md, entre marcas: se reescribe en cada corrida.
filas = ["| Imagen | Archivos | Autor | Fuente | Licencia | Texto alternativo | Notas |",
         "|---|---|---|---|---|---|---|"]
for c in creditos:
    filas.append("| %s | %s | %s | [ficha](%s) | %s | %s | %s |" % (
        c["modulo"] + (" (" + c["ruta"] + ")" if c["ruta"] else ""),
        "<br>".join("`dashboard/" + a + "`" for a in c["archivos"]),
        c["autor"], c["ficha"], c["licencia"], c["alt"], c["nota"] or "—"))
bloque = ("<!-- imagenes:inicio (lo escribe scripts/build_imagenes.py) -->\n"
          "## Fotografías y mapas de la landing y los módulos\n\n"
          "Descargadas de sus fichas originales el 02/12/2026; todas disponibles, ninguna "
          "sustituida. La portada alternativa (Gustavo Fring, Pexels, «A man standing with a "
          "notepad in a field», id 4975400) quedó sin usar porque la principal estaba "
          "disponible. Recorte 16:10 en las tarjetas; WebP.\n\n" + "\n".join(filas) +
          "\n<!-- imagenes:fin -->")
ic = RAIZ / "IMAGE_CREDITS.md"
s = ic.read_text(encoding="utf-8")
if "<!-- imagenes:inicio" in s:
    a = s.index("<!-- imagenes:inicio")
    b = s.index("<!-- imagenes:fin -->") + len("<!-- imagenes:fin -->")
    s = s[:a] + bloque + s[b:]
else:
    s = s.rstrip() + "\n\n" + bloque + "\n"
ic.write_text(s, encoding="utf-8")
print("créditos:", len(creditos), "imágenes")
