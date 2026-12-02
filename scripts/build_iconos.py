"""Íconos del sitio: sprite embebido y menú con ícono por módulo.

1. Con --lucide CARPETA (los SVG de `npm pack lucide-static`), arma
   dashboard/vendor/lucide-sprite.svg con solo los íconos de iconos_def.py.
   Sin --lucide usa el sprite ya guardado: el repo no depende de npm.
2. Embebe ese sprite en index.html, mapa.html y landing.html, entre las marcas
   <!-- iconos:inicio --> y <!-- iconos:fin -->, justo después de <body>: un
   <use href="#i-..."> no pide archivos y toma currentColor.
3. Pone el ícono de cada módulo en los enlaces del menú del panel (#nav en
   index.html) y del atlas (mapa.html). Es idempotente.
4. Comprueba que cada ícono que nombra app.js (ICONO_KPI) esté en el sprite.

    python scripts/build_iconos.py [--lucide CARPETA]
"""
import io
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import iconos_def as I  # noqa: E402

D = Path(__file__).resolve().parent.parent / "dashboard"
SPRITE = D / "vendor" / "lucide-sprite.svg"

if "--lucide" in sys.argv:
    src = Path(sys.argv[sys.argv.index("--lucide") + 1])
    simbolos = []
    for n in I.TODOS:
        svg = (src / f"{n}.svg").read_text(encoding="utf-8")
        cuerpo = svg[svg.index(">", svg.index("<svg")) + 1:svg.rindex("</svg>")].strip()
        cuerpo = re.sub(r"\s+", " ", cuerpo)
        simbolos.append(f'<symbol id="i-{n}" viewBox="0 0 24 24">{cuerpo}</symbol>')
    SPRITE.write_text("<!-- Lucide (lucide-static, ISC; ver LICENSE-lucide.txt): solo los "
                      "íconos que usa el sitio. Lo arma scripts/build_iconos.py. -->\n"
                      + "\n".join(simbolos) + "\n", encoding="utf-8")
    print("sprite:", len(simbolos), "íconos,", SPRITE.stat().st_size, "bytes")

simbolos = SPRITE.read_text(encoding="utf-8")
ids = set(re.findall(r'<symbol id="i-([a-z0-9-]+)"', simbolos))
falta = [n for n in I.TODOS if n not in ids]
if falta:
    sys.exit("faltan en el sprite: %s (correr con --lucide)" % falta)
cuerpo = "\n".join(l for l in simbolos.splitlines() if l.startswith("<symbol"))
BLOQUE = ('<!-- iconos:inicio -->\n<svg class="sprite" width="0" height="0" aria-hidden="true" '
          'style="position:absolute;width:0;height:0;overflow:hidden">\n' + cuerpo +
          '\n</svg>\n<!-- iconos:fin -->')


def ico(n, extra=""):
    return f'<svg class="ico{extra}" aria-hidden="true"><use href="#i-{n}"/></svg>'


def embeber(html):
    if "<!-- iconos:inicio -->" in html:
        a = html.index("<!-- iconos:inicio -->")
        b = html.index("<!-- iconos:fin -->") + len("<!-- iconos:fin -->")
        return html[:a] + BLOQUE + html[b:]
    # Después de <body>. mapa.html no declara <body> ni </head>: ahí va justo
    # antes de su primer bloque visible (el buscador).
    # La etiqueta real, al comienzo de una línea: index.html nombra «<body>»
    # dentro de un comentario del <head>.
    m = re.search(r"^<body[^>]*>", html, re.M)
    if m:
        i = m.end()
        return html[:i] + "\n" + BLOQUE + html[i:]
    i = html.index('<div class="buscador"')
    return html[:i] + BLOQUE + "\n" + html[i:]


def menu(html, inicio, fin):
    """Ícono delante del texto de cada enlace a un módulo, dentro de [inicio, fin)."""
    a = html.index(inicio)
    b = html.index(fin, a)
    trozo = html[a:b]

    def poner(m):
        href, attrs, texto = m.group(1), m.group(2), m.group(3)
        if 'class="ico' in texto:
            return m.group(0)
        clave = "mapa" if href == "/mapa" else href.split("#")[-1]
        n = I.MODULO.get(clave)
        if not n:
            return m.group(0)
        return f'<a href="{href}"{attrs}>{ico(n)}{texto}</a>'
    trozo = re.sub(r'<a href="(/?#[a-z]+|/mapa)"([^>]*)>(.*?)</a>', poner, trozo)
    return html[:a] + trozo + html[b:]


for pagina, nav in (("index.html", ('<nav id="nav"', "</nav>")),
                    ("mapa.html", ('<nav aria-label="Módulos">', "</nav>")),
                    ("landing.html", None)):
    ruta = D / pagina
    html = embeber(ruta.read_text(encoding="utf-8"))
    if nav:
        html = menu(html, *nav)
    ruta.write_text(html, encoding="utf-8")
    print(pagina, "·", html.count('class="ico"'), "íconos en el menú")

# app.js elige el ícono de cada KPI: todos tienen que existir en el sprite.
app = (D / "app.js").read_text(encoding="utf-8")
m = re.search(r"var ICONO_KPI = \[(.*?)\];", app, re.S)
if m:
    usados = set(re.findall(r'"([a-z0-9-]+)"\]', m.group(1)))
    falta = sorted(usados - ids)
    if falta:
        sys.exit("app.js nombra íconos que no están en el sprite: %s" % falta)
    print("ICONO_KPI:", len(usados), "íconos, todos en el sprite")
