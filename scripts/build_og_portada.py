"""Arma dashboard/og-portada.png: la imagen Open Graph de /portada (1200×630).

Sale de dos cosas del proyecto y de nada más:
  - docs/figuras/fig_hero.png, la figura del reporte (el mapa de productores);
  - data/resumen.json, de donde se leen TAM, SAM y clientes con el mismo
    formato que el sitio (usd/nf de formato.js, replicados aquí).
Ninguna cifra está escrita a mano. Las tipografías son las del sitio
(Archivo e IBM Plex, OFL), pasadas de WOFF2 a TTF solo para dibujar.

    python scripts/build_og_portada.py
"""
import io
import json
import os
import sys
import tempfile
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from fontTools.ttLib import TTFont
from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
RAIZ = Path(__file__).resolve().parent.parent
D = RAIZ / "dashboard"

# Colores del tema oscuro (tokens.css).
BG, INK, MUTED, MENTA, LIMA, LINEA = "#06120F", "#E4EFEA", "#95ABA3", "#4FD1A5", "#C8F169", "#1C3830"


def ttf(woff2):
    f = TTFont(str(D / "fuentes" / woff2))
    f.flavor = None
    out = os.path.join(tempfile.gettempdir(), woff2.replace(".woff2", ".ttf"))
    f.save(out)
    font_manager.fontManager.addfont(out)
    return font_manager.FontProperties(fname=out)


TIT = ttf("archivo-latin.woff2")
SANS = ttf("plexsans-latin.woff2")
MONO = ttf("plexmono-600-latin.woff2")


def nf(v, d=0):
    return f"{v:,.{d}f}"


def usd(v):
    """La misma regla que usd() de formato.js."""
    if v >= 1e9:
        return "US$ " + nf(v / 1e6) + " MM"
    if v >= 1e6:
        return "US$ " + nf(v / 1e6, 1) + " MM"
    if v >= 1e3:
        return "US$ " + nf(v / 1e3) + " mil"
    return "US$ " + nf(v)


k = json.loads((D / "data" / "resumen.json").read_text(encoding="utf-8"))["kpi"]

# La figura del reporte, con el blanco del fondo vuelto transparente.
fig_hero = Image.open(RAIZ / "docs" / "figuras" / "fig_hero.png").convert("RGBA")
px = fig_hero.load()
for y in range(fig_hero.size[1]):
    for x in range(fig_hero.size[0]):
        r, g, b, a = px[x, y]
        if r > 245 and g > 245 and b > 245:
            px[x, y] = (r, g, b, 0)

W, H, DPI = 1200, 630, 100
fig = plt.figure(figsize=(W / DPI, H / DPI), dpi=DPI)
fig.patch.set_facecolor(BG)
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis("off")

# Mapa a la derecha.
alto = H - 60
ancho = alto * fig_hero.size[0] / fig_hero.size[1]
ax.imshow(fig_hero, extent=(W - ancho - 40, W - 40, 30 + alto, 30), zorder=1)

x0 = 64
ax.text(x0, 92, "AGROJUNTOS · INTELIGENCIA DE MERCADO", color=MENTA, fontproperties=MONO,
        fontsize=14)
ax.text(x0, 130, "Dónde está el mercado\nde insumos agrícolas\ndel Perú.", color=INK,
        fontproperties=TIT, fontsize=44, fontweight="bold", va="top", linespacing=1.05)
ax.text(x0, 330, "Medido sobre fuentes oficiales: MIDAGRI, INEI y SUNAT.", color=MUTED,
        fontproperties=SANS, fontsize=18)

cifras = [("TAM", usd(k["tam"]), MENTA), ("SAM", usd(k["sam"]), LIMA),
          ("CLIENTES", nf(k["clientes"]), MENTA)]
cx = x0
for etq, val, color in cifras:
    ax.text(cx, 422, etq, color=MUTED, fontproperties=MONO, fontsize=13)
    ax.text(cx, 440, val, color=color, fontproperties=MONO, fontsize=20, va="top")
    cx += 230
ax.plot([x0, x0 + 600], [395, 395], color=LINEA, lw=1)
ax.text(x0, 560, "agrojuntos.vercel.app/portada", color=MUTED, fontproperties=SANS, fontsize=15)

salida = D / "og-portada.png"
fig.savefig(salida, dpi=DPI, facecolor=BG)
plt.close(fig)
img = Image.open(salida).convert("RGB")
img.save(salida, optimize=True)
print("%s: %dx%d, %.0f KB · TAM %s, SAM %s, clientes %s" % (
    salida.name, img.size[0], img.size[1], salida.stat().st_size / 1024,
    usd(k["tam"]), usd(k["sam"]), nf(k["clientes"])))
