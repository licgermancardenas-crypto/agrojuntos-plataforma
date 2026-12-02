"""Fotos de los 16 puertos del atlas: descarga, recorte y créditos.

Cada foto es un archivo de Wikimedia Commons con licencia libre, elegido a
mano (el título exacto va abajo). El script:

  1. pide a la API de Commons la ficha del archivo (autor, licencia y su
     URL) y una versión de 1200 px; la baja a una caché fuera del repo;
  2. recorta a 16:10 alrededor del punto focal y escribe un WebP de 640 px en
     dashboard/img/puertos/<clave>.webp;
  3. escribe dashboard/img/puertos/creditos.json (lo lee el atlas para la
     ficha de cada puerto) y la sección de puertos de IMAGE_CREDITS.md.

Licencias: dominio público, CC0, CC BY y CC BY-SA. Todas se atribuyen en la
ficha del puerto (autor, licencia y enlace a la ficha de Commons); las CC
BY-SA se recortan y reescalan, y esa adaptación se publica con la misma
licencia.

    python scripts/build_fotos_puertos.py [--cache CARPETA]
"""
import io
import json
import re
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
RAIZ = Path(__file__).resolve().parent.parent
D = RAIZ / "dashboard" / "img" / "puertos"
CACHE = Path(sys.argv[sys.argv.index("--cache") + 1]) if "--cache" in sys.argv else \
    Path(tempfile.gettempdir()) / "agrojuntos_puertos_orig"
UA = {"User-Agent": "AgroJuntosBuild/1.0 (fotos de puertos con licencia libre)"}

# puerto (como en DATA.puertos), clave de archivo, título en Commons, texto
# alternativo, foco (x, y) del recorte, nota (qué muestra si no es el
# terminal mismo).
FOTOS = [
    ("Callao", "callao", "File:LLEGADA DEL BUQUE MAS GRANDE AL PUERTO DEL CALLAO - 53986264115.jpg",
     "Grúas pórtico y un buque portacontenedores en el muelle del Callao.", (.5, .5), ""),
    ("Paita", "paita", "File:US Navy 110430-N-NY820-273 The Military Sealift Command hospital ship USNS "
     "Comfort (T-AH 20) is anchored off Paita, Peru during a Continuing Promis.jpg",
     "Bahía de Paita con un buque fondeado frente a la costa.", (.5, .55), "Buque hospital fondeado en la bahía (2011)."),
    ("Salaverry", "salaverry", "File:Salaverry.JPG",
     "Muelle de carga de Salaverry visto desde el mar.", (.5, .5), ""),
    ("Matarani", "matarani", "File:Panoramica de Pueblo Viejo de Islay.jpg",
     "Puerto de Matarani al fondo, visto desde el pueblo viejo de Islay.", (.6, .45),
     "El puerto actual, visto desde Islay."),
    ("Pisco (Gral. San Martín)", "pisco", "File:Puerto de Paracas, Perú, 2015-07-29, DD 07.JPG",
     "Muelle en la bahía de Paracas, donde está el puerto General San Martín.", (.6, .5),
     "Bahía de Paracas (Pisco)."),
    ("Chancay", "chancay", "File:Juan Brignardello Vela en el Puerto de Chancay Al Culminar las Obras-cut.jpg",
     "Muelles del puerto de Chancay al culminar las obras.", (.6, .55), "Al culminar las obras."),
    ("Chimbote", "chimbote", "File:Puerto Pesquero de Chimbote.jpg",
     "Puerto pesquero de Chimbote con el cerro al fondo.", (.5, .5), ""),
    ("Ilo", "ilo", "File:Malecon del Puerto de Ilo en el Perú 2.jpg",
     "Bahía de Ilo con embarcaciones fondeadas, desde el malecón.", (.5, .5), ""),
    ("Supe", "supe", "File:Supe Puerto en 2025.jpg",
     "Muelle de Supe Puerto sobre el mar.", (.5, .5), ""),
    ("Huacho", "huacho", "File:Playa Chorrillos de Huacho.jpg",
     "Costa de Huacho en la playa Chorrillos.", (.5, .5), "La costa de Huacho; no el muelle."),
    ("Talara", "talara", "File:(CCC No. 43, 1929) - Nuevo Muelle petrolero de Talara.png",
     "Muelle petrolero de Talara en 1929.", (.5, .5), "Foto de 1929."),
    ("Eten", "eten", "File:Muelle de Puerto Etén - Etén Puerto Pier.jpg",
     "Muelle de Puerto Etén sobre el Pacífico.", (.5, .5), ""),
    ("Iquitos", "iquitos", "File:Amazonas, Iquitos - Leticia, Kolumbien (11472332073).jpg",
     "Embarque de pasajeros y carga en lanchas del Amazonas en Iquitos.", (.5, .4), ""),
    ("Yurimaguas", "yurimaguas", "File:Cargo-Passenger-Ship Eduardo VIII.jpg",
     "Lancha de carga y pasajeros de la ruta Yurimaguas–Iquitos.", (.5, .5), ""),
    ("Pucallpa", "pucallpa", "File:Frontis del puerto N° 1 de Pucallpa.jpg",
     "Embarcaciones en el río Ucayali, en el puerto de Pucallpa.", (.5, .5), ""),
    ("Puerto Maldonado", "puerto-maldonado", "File:Puerto Maldonado Madre de Dios river.jpg",
     "Río Madre de Dios con canoas en la orilla de Puerto Maldonado.", (.5, .5), ""),
]


def bajar(url, intentos=6):
    espera = 3
    for k in range(intentos):
        try:
            time.sleep(1.0)
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == intentos - 1:
                raise
            time.sleep(espera); espera *= 2


def limpio(h):
    t = re.sub(r"<[^>]+>", "", h or "")
    return re.sub(r"\s+", " ", t).strip()


def ficha(titulo):
    q = urllib.parse.urlencode({"action": "query", "titles": titulo, "prop": "imageinfo",
                                "iiprop": "url|extmetadata", "iiurlwidth": 1200, "format": "json"})
    d = json.loads(bajar("https://commons.wikimedia.org/w/api.php?" + q))
    p = next(iter(d["query"]["pages"].values()))
    i = p["imageinfo"][0]; m = i["extmetadata"]
    v = lambda k: limpio(m.get(k, {}).get("value"))
    return {"thumb": i["thumburl"], "pagina": i["descriptionurl"], "autor": v("Artist") or "Autor desconocido",
            "licencia": v("LicenseShortName"), "licencia_url": v("LicenseUrl")}


def recorte(im, foco, ratio=16 / 10):
    w, h = im.size
    if w / h > ratio:
        nw = round(h * ratio); x = min(max(0, round(foco[0] * w - nw / 2)), w - nw)
        return im.crop((x, 0, x + nw, h))
    nh = round(w / ratio); y = min(max(0, round(foco[1] * h - nh / 2)), h - nh)
    return im.crop((0, y, w, y + nh))


CACHE.mkdir(parents=True, exist_ok=True); D.mkdir(parents=True, exist_ok=True)
creditos = []
for puerto, clave, titulo, alt, foco, nota in FOTOS:
    f = ficha(titulo)
    if not re.match(r"^(CC BY(-SA)? \d|CC0|Public domain|PD)", f["licencia"], re.I):
        sys.exit(f"{puerto}: licencia no admitida ({f['licencia']})")
    orig = CACHE / f"{clave}.img"
    if not orig.exists():
        orig.write_bytes(bajar(f["thumb"]))
    im = recorte(Image.open(orig).convert("RGB"), foco)
    im = im.resize((640, 400), Image.LANCZOS)
    salida = D / f"{clave}.webp"
    im.save(salida, "WEBP", quality=78, method=6)
    adapt = "Recortada y reducida." if "SA" in f["licencia"].upper() else ""
    creditos.append({"puerto": puerto, "archivo": f"img/puertos/{clave}.webp", "alt": alt, "nota": nota,
                     "titulo": titulo[5:], "ficha": f["pagina"], "autor": f["autor"][:120],
                     "licencia": f["licencia"], "licencia_url": f["licencia_url"], "adaptacion": adapt})
    print(f"{puerto:26s} {salida.stat().st_size // 1024:3d} KB  {f['licencia']:14s} {f['autor'][:40]}")

(D / "creditos.json").write_text(json.dumps(creditos, ensure_ascii=False, indent=1), encoding="utf-8")

# Sección de puertos en IMAGE_CREDITS.md, entre marcas.
md = RAIZ / "IMAGE_CREDITS.md"
txt = md.read_text(encoding="utf-8")
filas = ["<!-- puertos:inicio -->", "## Fotos de puertos (atlas)", "",
         "Las arma `scripts/build_fotos_puertos.py` desde Wikimedia Commons; se muestran en la ficha de "
         "cada puerto del atlas con autor, licencia y enlace. Las CC BY-SA se recortaron a 16:10 y "
         "reescalaron a 640 px; esa adaptación se publica con la misma licencia.", "",
         "| Puerto | Archivo | Autor | Licencia | Ficha |", "|---|---|---|---|---|"]
for c in creditos:
    filas.append(f"| {c['puerto']} | `dashboard/{c['archivo']}` | {c['autor'].replace('|', '/')} | "
                 f"{c['licencia']} | {c['ficha']} |")
filas.append("<!-- puertos:fin -->")
bloque = "\n".join(filas)
if "<!-- puertos:inicio -->" in txt:
    a = txt.index("<!-- puertos:inicio -->"); b = txt.index("<!-- puertos:fin -->") + len("<!-- puertos:fin -->")
    txt = txt[:a] + bloque + txt[b:]
else:
    txt = txt.rstrip() + "\n\n" + bloque + "\n"
md.write_text(txt, encoding="utf-8")
print("créditos:", len(creditos))
