# -*- coding: utf-8 -*-
"""Medición de UX y rendimiento: Lighthouse (móvil y escritorio) + axe.

Corre Lighthouse 12 (vía npx) contra cada página y guarda, por página y
formato: los cuatro puntajes, CLS, LCP, TBT, FCP, bytes transferidos y la
cantidad de violaciones de axe por severidad (axe corre dentro de Lighthouse,
pero sin severidad; por eso se corre aparte con Playwright).

Uso:
    python scripts/medir_ux.py <base_url> <salida.json> [--rapido]

`--rapido` mide solo móvil. Cada medida de Lighthouse es la mediana de
CORRIDAS (por defecto 3): en una máquina con poca memoria, una corrida
suelta del mismo sitio dio TBT de 11.3 s y otra de 1.1 s. Necesita Node (npx) y Chrome instalados, y el
archivo de axe-core en AXE_JS (por defecto, scripts/vendor/axe.min.js).
"""
import datetime
import io
import json
import os
import platform
import subprocess
import sys
import tempfile

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

PAGINAS = [
    ("resumen", "/#resumen"),
    ("exportacion", "/#exportacion"),
    ("tablas_directorio", "/#empresas"),
    ("atlas_incrustado", "/mapa?e=1#peru"),
    ("mapa", "/mapa"),
]
CHROME = os.environ.get("CHROME_PATH",
                        r"C:\Program Files\Google\Chrome\Application\chrome.exe")
CORRIDAS = int(os.environ.get("CORRIDAS", "3"))
AXE_JS = os.environ.get("AXE_JS", os.path.join(os.path.dirname(__file__), "vendor", "axe.min.js"))


def lighthouse(url, formato):
    salida = os.path.join(tempfile.gettempdir(), "lh_%s.json" % os.getpid())
    cmd = ["npx", "-y", "lighthouse@12.6.0", url, "--quiet", "--output=json",
           "--output-path=" + salida, "--chrome-flags=--headless=new --disable-extensions",
           "--only-categories=performance,accessibility,best-practices,seo"]
    if formato == "escritorio":
        cmd.append("--preset=desktop")
    env = dict(os.environ, CHROME_PATH=CHROME)
    # Hasta tres intentos: Lighthouse a veces no logra abrir Chrome cuando la
    # máquina está cargada, y una falla suelta no es una medida.
    for intento in range(3):
        try:
            subprocess.run(cmd, check=True, env=env, shell=(os.name == "nt"),
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)
            break
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            if intento == 2:
                raise
    r = json.load(open(salida, encoding="utf-8"))
    a = r["audits"]
    num = lambda k: a[k].get("numericValue")  # noqa: E731
    return {
        "puntajes": {k: round(v["score"] * 100) if v["score"] is not None else None
                     for k, v in r["categories"].items()},
        "cls": round(num("cumulative-layout-shift"), 3),
        "lcp_ms": round(num("largest-contentful-paint")),
        "tbt_ms": round(num("total-blocking-time")),
        "fcp_ms": round(num("first-contentful-paint")),
        "bytes_transferidos": round(num("total-byte-weight")),
        "lighthouse": r["lighthouseVersion"],
    }


def mediana_de(url, formato, n):
    import statistics
    corridas = [lighthouse(url, formato) for _ in range(n)]
    med = lambda xs: statistics.median(xs) if xs else None  # noqa: E731
    out = {"corridas": n, "lighthouse": corridas[0]["lighthouse"], "puntajes": {}}
    for cat in corridas[0]["puntajes"]:
        out["puntajes"][cat] = med([c["puntajes"][cat] for c in corridas if c["puntajes"][cat] is not None])
    for k in ("cls", "lcp_ms", "tbt_ms", "fcp_ms", "bytes_transferidos"):
        out[k] = med([c[k] for c in corridas])
        out[k + "_rango"] = [min(c[k] for c in corridas), max(c[k] for c in corridas)]
    return out


def axe(base):
    from playwright.sync_api import sync_playwright
    codigo = open(AXE_JS, encoding="utf-8").read()
    res = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for nombre, ruta in PAGINAS:
            for formato, (w, h) in (("movil", (390, 844)), ("escritorio", (1440, 900))):
                p = b.new_page(viewport={"width": w, "height": h})
                p.goto(base + ruta, wait_until="domcontentloaded", timeout=60000)
                p.wait_for_timeout(4500)
                p.add_script_tag(content=codigo)
                v = p.evaluate("""async () => { const r = await axe.run(document, {runOnly: {type: 'tag',
                    values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
                    const c = {critical: 0, serious: 0, moderate: 0, minor: 0};
                    r.violations.forEach(v => { c[v.impact] = (c[v.impact] || 0) + v.nodes.length; });
                    return {por_severidad: c, reglas: r.violations.map(v => v.id)}; }""")
                res.setdefault(nombre, {})[formato] = v
                p.close()
        b.close()
    return res


def main():
    base = sys.argv[1].rstrip("/")
    salida = sys.argv[2]
    rapido = "--rapido" in sys.argv
    formatos = ["movil"] if rapido else ["movil", "escritorio"]
    out = {
        "medido": datetime.datetime.now().isoformat(timespec="seconds"),
        "base": base,
        "entorno": {
            "so": platform.platform(), "python": platform.python_version(),
            "chrome": CHROME, "lighthouse": "12.6.0 (npx)",
            "nota": ("Lighthouse con su emulación por defecto: móvil = Moto G "
                     "con red 4G lenta y CPU 4x; escritorio = preset desktop."),
        },
        "paginas": {},
    }
    for nombre, ruta in PAGINAS:
        for formato in formatos:
            print(f"lighthouse {nombre} {formato}…", flush=True)
            out["paginas"].setdefault(nombre, {})[formato] = mediana_de(base + ruta, formato, CORRIDAS)
    print("axe…", flush=True)
    for nombre, por_formato in axe(base).items():
        for formato, v in por_formato.items():
            out["paginas"].setdefault(nombre, {}).setdefault(formato, {})["axe"] = v
    json.dump(out, open(salida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for nombre, d in out["paginas"].items():
        for formato, m in d.items():
            p = m.get("puntajes", {})
            print(f"{nombre:18s} {formato:10s} perf={p.get('performance')} a11y={p.get('accessibility')} "
                  f"bp={p.get('best-practices')} seo={p.get('seo')} cls={m.get('cls')} lcp={m.get('lcp_ms')} "
                  f"tbt={m.get('tbt_ms')} kb={round((m.get('bytes_transferidos') or 0)/1024)} "
                  f"axe={m.get('axe', {}).get('por_severidad')}")


if __name__ == "__main__":
    main()
