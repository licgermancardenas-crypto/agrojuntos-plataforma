"""Genera dashboard/topografia.svg: curvas de nivel de un relieve sintético.

Es la textura de fondo del sitio (oleada V0). No dibuja ningún lugar real ni
sale de ningún dato: es una suma de ondas con frecuencias enteras sobre un
cuadrado, de modo que el relieve es periódico y el mosaico empalma sin
costuras en los cuatro bordes. Al ser propia, no hay licencia que verificar.

El SVG solo trae trazos; el color lo pone el CSS (se usa como máscara), así
que la misma textura sirve en claro y en oscuro.

    python scripts/generar_topografia.py
"""
import math
import random
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

LADO = 640          # px del mosaico
N = 256             # resolución de la grilla
NIVELES = 15
SEMILLA = 27        # fija: el archivo no cambia entre corridas

rng = random.Random(SEMILLA)
x = np.linspace(0, 2 * math.pi, N, endpoint=False)
X, Y = np.meshgrid(x, x)
Z = np.zeros_like(X)
for _ in range(14):
    kx, ky = rng.randint(-4, 4), rng.randint(-4, 4)
    if kx == 0 and ky == 0:
        continue
    amp = 1.0 / math.hypot(kx, ky) ** 1.3
    Z += amp * np.cos(kx * X + ky * Y + rng.uniform(0, 2 * math.pi))
# Repetir una fila y una columna para que las curvas crucen el borde enteras.
Zp = np.pad(Z, ((0, 1), (0, 1)), mode="wrap")
xp = np.linspace(0, LADO, N + 1)

fig = plt.figure()
cs = plt.contour(xp, xp, Zp, levels=NIVELES)
plt.close(fig)

trazos = []
for camino in cs.get_paths():
    for poli in camino.to_polygons(closed_only=False):
        if len(poli) < 3:
            continue
        # Un punto cada ~4 px basta para una línea de 1 px a esta opacidad.
        pts, ult = [], None
        for px, py in poli:
            if ult is None or math.hypot(px - ult[0], py - ult[1]) >= 4:
                pts.append((px, py)); ult = (px, py)
        if len(pts) < 3:
            continue
        d = "M" + " ".join("%.0f %.0f" % p for p in pts)
        trazos.append(d)

svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'
       '<path fill="none" stroke="#000" stroke-width="1" d="%s"/></svg>\n'
       % (LADO, LADO, LADO, LADO, " ".join(trazos)))
salida = Path(__file__).resolve().parent.parent / "dashboard" / "topografia.svg"
salida.write_text(svg, encoding="utf-8")
print("%s: %d trazos, %.1f KB" % (salida.name, len(trazos), len(svg) / 1024))
