"""Arma dashboard/landing.html: la landing pública (/landing).

La raíz (/) abre el panel, así que la landing vive en su propia ruta
(cleanUrls de vercel.json: /landing -> landing.html). Es HTML estático, sin
JavaScript propio, y no toca el panel ni su router.

Las tarjetas de los 17 módulos y la sección de créditos salen de
dashboard/img/creditos.json (lo escribe scripts/build_imagenes.py): una sola
fuente para imagen, ruta, autor y licencia. Las descripciones de abajo dicen
solo lo que cada vista muestra; donde hay una cifra, sale de los datos del
sitio y se cita el archivo.

    python scripts/build_imagenes.py   # si cambian las imágenes
    python scripts/build_landing.py
    python scripts/versionar_assets.py
"""
import html
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import iconos_def  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
D = Path(__file__).resolve().parent.parent / "dashboard"
CRED = json.loads((D / "img" / "creditos.json").read_text(encoding="utf-8"))
FICHAS = json.loads((D / "data" / "fichas.json").read_text(encoding="utf-8"))["cuenta"]
RES = json.loads((D / "data" / "resumen.json").read_text(encoding="utf-8"))
K = RES["kpi"]

# Grupo del menú -> clave de firma (tokens.css) y glifo de la oleada V3.
GRUPOS = [("Mercado", "mercado"), ("Territorio", "territorio"), ("Empresas", "empresas"),
          ("Comercio exterior", "comercio"), ("Metodología", "metodologia")]

DESC = {
    "resumen": "Tamaño del mercado (TAM y SAM), embudo de productores a clientes, "
               "demanda mes a mes y las %d regiones ordenadas por atractivo." % len(RES["regiones"]),
    "canasta": "Qué insumo se compra, para qué cultivo y en qué mes, por departamento.",
    "precios": "Precio de los cultivos de la canasta por año, en soles de hoy, según el "
               "Gran Mercado Mayorista de Lima.",
    "productos": "Qué se cultiva, qué se exporta y por qué aduana sale, por departamento.",
    "departamentos": "Ficha de cada departamento: mercado, clientes, cultivos, logística "
                     "y estacionalidad.",
    "territorios": "Los %d territorios de venta, con su mercado, el centro que los sirve "
                   "y si se recorren en un día." % K["territorios"],
    "mapa": "Atlas con sectores, hexágonos, provincias, territorios, red vial y centros, "
            "y un mapa propio por departamento, territorio y provincia.",
    "logistica": "Horas al centro provincial y al puerto, y lo que cuesta servir cada región.",
    "expansion": "Qué centros de distribución abrir primero según el radio que se acepte, "
                 "y las rutas de visita.",
    "empresas": "Directorio de empresas con RUC: clase, región, territorio de venta y "
                "comercio exterior, con búsqueda y filtros.",
    "fichas": "Fichas de %s productos y %s moléculas: precio, concentración y, por cultivo "
              "y plaga, las opciones con su carencia." % (f"{FICHAS['productos']:,}", f"{FICHAS['moleculas']:,}"),
    "registro": "El padrón técnico de SENASA con la concentración leída de cada etiqueta y "
                "el documento que respalda cada dato.",
    "comercio": "Importadores de insumos y agroexportadores lado a lado, cada mitad con su "
                "período declarado.",
    "importacion": "Qué importa el agro peruano, por categoría y partida, desde los "
                   "manifiestos de aduanas.",
    "exportacion": "Cinco años de agroexportación medida: qué sale, a dónde, de qué "
                   "departamento y quién embarca.",
    "metodo": "Cómo se calcula el mercado, contra qué se contrastó, las fuentes y los "
              "límites de lo que se afirma.",
    "decisiones": "Las decisiones del proyecto —qué contar, dónde estar, cómo servir— con "
                  "la evidencia de cada una y qué la daría vuelta.",
}


def e(s):
    return html.escape(s, quote=True)


def ico(n):
    return f'<svg class="ico" aria-hidden="true"><use href="#i-{n}"/></svg>'


def nf(v, d=0):
    return f"{v:,.{d}f}"


def usd(v):
    if v >= 1e9:
        return "US$ " + f"{v / 1e6:,.0f}" + " MM"
    return "US$ " + f"{v / 1e6:,.1f}" + " MM"


# ------------------------------------------------- figuras con datos reales --
MES_L = {"Ene": "enero", "Feb": "febrero", "Mar": "marzo", "Abr": "abril", "May": "mayo",
         "Jun": "junio", "Jul": "julio", "Ago": "agosto", "Set": "setiembre", "Sep": "setiembre",
         "Oct": "octubre", "Nov": "noviembre", "Dic": "diciembre"}


def fig_curva():
    cur = RES["curva"]
    mx = max(x["pct"] for x in cur)
    top4 = [x["m"] for x in sorted(cur, key=lambda x: -x["pct"])[:4]]
    pico = max(cur, key=lambda x: x["pct"])
    conc = sum(x["pct"] for x in cur if x["m"] in top4)
    W, H, base, alto = 300, 130, 108, 84
    bw = W / len(cur)
    barras = []
    for i, x in enumerate(cur):
        h = alto * x["pct"] / mx
        cls = "pico" if x is pico else ("fuerte" if x["m"] in top4 else "")
        barras.append(f'<rect class="fb {cls}" x="{i * bw + 3:.1f}" y="{base - h:.1f}" '
                      f'width="{bw - 6:.1f}" height="{h:.1f}" rx="2"/>'
                      f'<text class="ft" x="{i * bw + bw / 2:.1f}" y="{base + 14}">{x["m"][0]}</text>')
    orden = [x["m"] for x in cur]
    idx = sorted(orden.index(m) for m in top4)
    seguidos = all(idx[i] == idx[i - 1] + 1 for i in range(1, len(idx)))
    tramo = (f"entre {MES_L[orden[idx[0]]]} y {MES_L[orden[idx[-1]]]}" if seguidos
             else "en " + ", ".join(MES_L[orden[i]] for i in idx))
    frase = (f"El {nf(conc)}% de la demanda de insumos cae {tramo}; el pico es "
             f"{MES_L[pico['m']]} ({nf(pico['pct'], 1)}% del año).")
    aria = "Demanda de insumos por mes, en % del año: " + ", ".join(
        f"{MES_L[x['m']]} {nf(x['pct'], 1)}%" for x in cur) + "."
    return ("calendar", "Demanda mes a mes", W, H, "".join(barras), aria, frase, "/#resumen")


def fig_embudo():
    emb = RES["embudo"]
    base = emb[0]["v"]
    W, H = 300, 130
    filas = []
    for i, x in enumerate(emb):
        w = max(4, 290 * x["v"] / base)
        y = 6 + i * 31
        filas.append(f'<rect class="fb {"fuerte" if i == 2 else "pico" if i == 3 else ""}" x="0" y="{y}" '
                     f'width="{w:.1f}" height="12" rx="2"/>'
                     f'<text class="ft fl" x="0" y="{y + 25}">{e(x["n"])} · {nf(x["v"])}</text>')
    frase = (f"De {nf(emb[0]['v'])} productores agropecuarios, {nf(K['clientes'])} ya compran "
             f"insumos y {nf(K['credito'])} compran a crédito.")
    aria = "Embudo: " + "; ".join(f"{x['n']} {nf(x['v'])}" for x in emb) + "."
    return ("funnel", "De productores a clientes", W, H, "".join(filas), aria, frase, "/#resumen")


def fig_sam():
    regs = sorted(RES["regiones"], key=lambda r: -r["sam"])
    top = regs[:6]
    mx = top[0]["sam"]
    cinco = sum(r["sam"] for r in regs[:5])
    W, H = 300, 130
    filas = []
    for i, r in enumerate(top):
        y = 4 + i * 21
        w = 150 * r["sam"] / mx
        filas.append(f'<text class="ft fl" x="0" y="{y + 11}">{e(r["n"])}</text>'
                     f'<rect class="fb {"pico" if i == 0 else "fuerte"}" x="92" y="{y + 1}" '
                     f'width="{w:.1f}" height="12" rx="2"/>'
                     f'<text class="ft fl" x="{98 + w:.1f}" y="{y + 11}">{usd(r["sam"]).replace("US$ ", "")}</text>')
    frase = (f"Cinco departamentos suman el {nf(100 * cinco / K['sam'])}% del SAM de "
             f"{usd(K['sam'])}.")
    aria = "SAM por departamento, los seis mayores: " + "; ".join(
        f"{r['n']} {usd(r['sam'])}" for r in top) + "."
    return ("map-pinned", "El SAM por departamento", W, H, "".join(filas), aria, frase, "/#departamentos")


figuras = []
for icono, titulo, W, H, cuerpo, aria, frase, ruta in (fig_curva(), fig_embudo(), fig_sam()):
    figuras.append(f'''      <figure class="ld-fig">
        <figcaption><span class="ld-fig-t">{ico(icono)}{e(titulo)}</span></figcaption>
        <svg viewBox="0 0 {W} {H}" role="img" aria-label="{e(aria)}">{cuerpo}</svg>
        <p>{e(frase)} <a href="{ruta}">Ver en el panel</a></p>
      </figure>''')

portada = next(c for c in CRED if c["id"] == "portada")
mods = [c for c in CRED if c["id"] != "portada"]
assert len(mods) == 17, len(mods)
assert set(DESC) == {c["id"] for c in mods}

bloques = []
for nombre, clave in GRUPOS:
    tarjetas = []
    for c in (m for m in mods if m["grupo"] == nombre):
        a480, a800 = c["archivos"]
        tarjetas.append(f'''      <li><a class="ld-card" href="{e(c["ruta"])}">
        <img src="/{a480}" srcset="/{a480} 480w, /{a800} 800w"
             sizes="(max-width: 600px) 92vw, (max-width: 1100px) 45vw, 360px"
             width="480" height="300" loading="lazy" decoding="async" alt="">
        <span class="ld-card-txt"><strong>{ico(iconos_def.MODULO[c["id"]])}{e(c["modulo"])}</strong>
        <span>{e(DESC[c["id"]])}</span></span></a></li>''')
    bloques.append(f'''  <section class="ld-grupo" data-grupo="{clave}" aria-labelledby="g-{clave}">
    <h3 class="ld-gt" id="g-{clave}">{e(nombre)}</h3>
    <ul class="ld-cards">
{chr(10).join(tarjetas)}
    </ul>
  </section>''')

creditos = []
for c in CRED:
    lic = c["licencia"].split(" (")[0]
    url_lic = c["licencia"].split("(")[1].split(")")[0] if "(" in c["licencia"] else ""
    nota = (" " + e(c["nota"])) if c["nota"] else ""
    creditos.append(f'      <li><b>{e(c["modulo"])}</b>: {e(c["autor"])} · '
                    f'<a href="{e(c["ficha"])}" rel="noopener">ficha</a> · '
                    f'<a href="https://{e(url_lic)}" rel="noopener">{e(lic)}</a>.{nota}</li>')

p768, p1280, p1920 = portada["archivos"]
pagina = f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AgroJuntos · Inteligencia del mercado de insumos agrícolas del Perú</title>
<meta name="description" content="Plataforma de inteligencia del mercado peruano de insumos agrícolas, construida sobre fuentes oficiales: tamaño del mercado, territorios, empresas y comercio exterior.">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>">
<!-- La foto de portada es el elemento mayor de la primera pantalla: se pide
     primero y con prioridad alta. -->
<link rel="preload" as="image" href="/{p1280}" imagesrcset="/{p768} 768w, /{p1280} 1280w, /{p1920} 1920w" imagesizes="100vw" fetchpriority="high">
<link rel="preload" href="/fuentes/plexsans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fuentes/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fuentes.css?v=0">
<link rel="stylesheet" href="/tokens.css?v=0">
<link rel="stylesheet" href="/landing.css?v=0">
<script>
/* Mismo criterio de tema que el panel: oscuro salvo elección guardada. */
(function(){{var t=null;try{{t=localStorage.getItem("tema");}}catch(e){{}}
if(t==="light")document.documentElement.dataset.theme="light";
else if(t!=="auto")document.documentElement.dataset.theme="dark";}})();
</script>
</head>
<body>
<a class="saltar" href="#principal">Saltar al contenido</a>

<header class="ld-hero">
  <img class="ld-hero-img" src="/{p1280}" srcset="/{p768} 768w, /{p1280} 1280w, /{p1920} 1920w"
       sizes="100vw" width="1920" height="1280" fetchpriority="high" decoding="async"
       alt="{e(portada["alt"])}">
  <div class="ld-hero-velo" aria-hidden="true"></div>
  <nav class="ld-barra" aria-label="Principal">
    <a class="ld-marca" href="/landing">AgroJuntos</a>
    <a class="ld-btn ld-btn-sec" href="/#resumen">Explorar el panel</a>
  </nav>
  <div class="ld-hero-txt">
    <span class="ld-eyebrow">Inteligencia de mercado · Perú</span>
    <h1>El mercado de insumos agrícolas del Perú, medido.</h1>
    <p>AgroJuntos estima cuánto vale el mercado de fertilizantes y fitosanitarios, dónde
      está, quién compra y en qué mes, sobre fuentes oficiales: MIDAGRI, INEI, SENASA y SUNAT.</p>
    <dl class="ld-cifras">
      <div><dt>Mercado total (TAM)</dt><dd>{usd(K["tam"])}</dd></div>
      <div><dt>Atendible hoy (SAM)</dt><dd>{usd(K["sam"])}</dd></div>
      <div><dt>Clientes</dt><dd>{K["clientes"]:,}</dd></div>
    </dl>
    <a class="ld-btn" href="/#resumen">Explorar el panel</a>
  </div>
</header>

<main id="principal">
  <section class="ld-captura" aria-labelledby="ld-captura-t">
    <div class="ld-captura-txt">
      <span class="ld-eyebrow">Así se ve el Resumen</span>
      <h2 id="ld-captura-t">La demanda mes a mes y el SAM de cada departamento, en una vista.</h2>
      <p>Captura real de la vista Resumen: el tamaño del mercado, la demanda de cada mes
        con su pico y el mapa del SAM por departamento, con capas de provincias, hexágonos
        y red vial.</p>
      <a class="ld-btn ld-btn-sec" href="/#resumen">Abrir el Resumen</a>
    </div>
    <figure class="ld-captura-fig">
      <img src="/img/landing/resumen-captura-1200.webp"
           srcset="/img/landing/resumen-captura-720.webp 720w, /img/landing/resumen-captura-1200.webp 1200w"
           sizes="(max-width: 900px) 92vw, 720px" width="1200" height="693"
           loading="lazy" decoding="async"
           alt="Captura de la vista Resumen: TAM de {usd(K["tam"])} y SAM de {usd(K["sam"])}, barras de demanda mensual con el pico en octubre y mapa del Perú con burbujas del SAM por departamento.">
      <figcaption>Captura de la plataforma, vista Resumen, tema oscuro.</figcaption>
    </figure>
  </section>

  <section class="ld-cifras-sec" aria-labelledby="ld-cifras-t">
    <span class="ld-eyebrow">En cifras</span>
    <h2 id="ld-cifras-t">Lo que muestran los datos</h2>
    <div class="ld-figs">
{chr(10).join(figuras)}
    </div>
    <p class="ld-fuente">Figuras armadas con los mismos datos que la plataforma (modelo v3 de AgroJuntos sobre INEI, MIDAGRI y SUNAT).</p>
  </section>

  <section class="ld-modulos" aria-labelledby="ld-modulos-t">
    <span class="ld-eyebrow">17 módulos</span>
    <h2 id="ld-modulos-t">Todo lo que hay en el panel</h2>
{chr(10).join(bloques)}
  </section>
</main>

<footer class="ld-pie">
  <p><b>Fuentes de los datos.</b> MIDAGRI, INEI (IV Censo Nacional Agropecuario 2012,
    costos de producción ENA 2018), SENASA (padrón y etiquetas) y SUNAT (padrón RUC y
    manifiestos de aduanas). Las cifras de mercado son estimaciones del modelo de
    AgroJuntos sobre esas fuentes; la metodología está en <a href="/#metodo">Método</a>.</p>
  <details class="ld-creditos">
    <summary>Créditos de las imágenes</summary>
    <ul>
{chr(10).join(creditos)}
    </ul>
    <p>Los dos mapas de Wikimedia Commons se publican aquí adaptados (recorte 16:10 y
      conversión a WebP; el de departamentos, además, compuesto sobre fondo claro) bajo la
      misma licencia CC BY-SA 4.0.</p>
  </details>
</footer>
</body>
</html>
'''
(D / "landing.html").write_text(pagina, encoding="utf-8")
print("landing.html:", len(pagina) // 1024, "KB ·", len(mods), "módulos ·", len(CRED), "créditos")
