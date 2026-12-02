"""Qué ícono lleva cada módulo y cuáles usan los KPI: una sola fuente.

Los íconos son de Lucide (lucide-static, licencia ISC; algunos derivados de
Feather, MIT): ver dashboard/vendor/LICENSE-lucide.txt e IMAGE_CREDITS.md.
build_iconos.py arma con ellos el sprite que va embebido en cada página;
build_landing.py los usa en las tarjetas y en la franja de figuras; app.js
(ICONO_KPI) elige entre los de KPI según el rótulo.
"""

# Módulo (id de la vista o de la ruta) -> nombre del ícono en Lucide.
MODULO = {
    "resumen": "layout-dashboard",
    "canasta": "shopping-basket",
    "precios": "tags",
    "productos": "sprout",
    "departamentos": "map-pinned",
    "territorios": "mountain",
    "mapa": "map",
    "logistica": "truck",
    "expansion": "warehouse",
    "empresas": "building-2",
    "fichas": "flask-conical",
    "registro": "file-check",
    "comercio": "ship",
    "importacion": "package-open",
    "exportacion": "container",
    "metodo": "microscope",
    "decisiones": "scale",
}

# Íconos de los rótulos de KPI (la regla que los asigna vive en app.js) y de
# la franja de figuras de la landing.
KPI = ["target", "crosshair", "users", "coins", "wheat", "calendar", "trending-up",
       "weight", "layers", "tag", "store", "clock", "globe", "funnel"]

TODOS = sorted(set(MODULO.values()) | set(KPI))
