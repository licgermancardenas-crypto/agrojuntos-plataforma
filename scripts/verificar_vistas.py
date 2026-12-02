"""Comprueba la carga por vista: ningún archivo de vista usa código de otra.

El código del sitio está partido en `dashboard/app.js` (lo común, siempre
cargado) y `dashboard/vistas/<vista>.js` (lo de cada vista, que se baja al
abrirla). Las declaraciones de nivel superior son globales, de modo que una
vista *puede* llamar a una función de otra vista sin que nada se queje... hasta
que alguien entra directo a la primera sin haber pasado por la segunda y
recibe un ReferenceError.

Este chequeo lo impide:

1. Cada archivo de vista solo nombra declaraciones propias o de `app.js`.
2. `app.js` solo nombra código de vistas dentro de las funciones que lo
   esperan con `conVista` (el router y sus dos vecinos).
3. Cada vista que existe en `vistas/` está en `VISTA_JS` de index.html.

Si algo nuevo lo usan dos vistas, su lugar es `app.js`.

    python scripts/verificar_vistas.py
"""
import io
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
D = Path(__file__).resolve().parent.parent / "dashboard"

# Funciones de app.js que nombran código de vistas a propósito: todas lo hacen
# detrás de conVista(), que espera a que el archivo llegue.
PERMITIDAS = {"ir", "aplicarPeriodo"}


def limpiar(js: str) -> str:
    """Quita comentarios, cadenas y plantillas: lo que queda son nombres."""
    patron = re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|`(?:\\.|[^`\\])*`',
                        re.S)
    js = patron.sub(lambda m: " " * len(m.group(0)) if "\n" not in m.group(0)
                    else "\n" * m.group(0).count("\n"), js)
    # Expresiones regulares literales (/peso/i en ICONO_KPI): su texto no son
    # nombres. Se reconocen por lo que las precede —[ ( , = : ! & | ? return—,
    # que es donde una / no puede ser una división.
    regex = re.compile(r'((?:[\[(,=:!&|?]|\breturn)\s*)/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[gimsuy]*')
    return regex.sub(lambda m: m.group(1) + " " * (len(m.group(0)) - len(m.group(1))), js)


def declaraciones(js: str):
    """Nombres declarados en la columna 0 (nivel superior)."""
    nombres = set(re.findall(r"^function\s+([A-Za-z_$][\w$]*)", js, re.M))
    for linea in re.findall(r"^(?:var|let|const)\s+([^;=]+)", js, re.M):
        nombres.update(re.findall(r"(?:^|,)\s*([A-Za-z_$][\w$]*)", linea))
    return nombres


def bloques(js: str):
    """(nombre de la declaración o '(arranque)', texto) por cada bloque de nivel superior."""
    partes = re.split(r"(?m)^(?=function\s|var\s|let\s|const\s)", js)
    for p in partes:
        m = re.match(r"(?:function\s+|(?:var|let|const)\s+)([A-Za-z_$][\w$]*)", p)
        yield (m.group(1) if m else "(arranque)"), p


def nombres_usados(js: str):
    # Sin «.nombre» (propiedad) ni «nombre:» (clave de objeto).
    usados = set()
    for m in re.finditer(r"(?<![\w$.])([A-Za-z_$][\w$]*)(?!\s*:(?!:))", js):
        usados.add(m.group(1))
    return usados


def main() -> int:
    mal = 0
    comun = limpiar((D / "app.js").read_text(encoding="utf-8"))
    base = declaraciones(comun)
    vistas = {}
    for f in sorted((D / "vistas").glob("*.js")):
        vistas[f.stem] = limpiar(f.read_text(encoding="utf-8"))
    propias = {v: declaraciones(t) for v, t in vistas.items()}

    dueno = {}
    for v, ns in propias.items():
        for n in ns:
            if n in base:
                print("  %s declara %s, que ya está en app.js" % (v, n)); mal += 1
            if n in dueno:
                print("  %s y %s declaran %s" % (dueno[n], v, n)); mal += 1
            dueno[n] = v

    print("vistas que usan código de otra vista")
    for v, t in vistas.items():
        ajenos = sorted(n for n in nombres_usados(t) if n in dueno and dueno[n] != v)
        if ajenos:
            mal += 1
            print("  %-14s usa %s" % (v, ", ".join("%s (de %s)" % (n, dueno[n]) for n in ajenos)))
    if not mal:
        print("  ninguna")

    print("app.js nombrando código de vistas")
    malos = 0
    for nombre, texto in bloques(comun):
        # `conVista("fichas", fchRutear)` espera al archivo: no cuenta. (La
        # cadena ya está en blanco: queda «conVista(   , fchRutear)».)
        texto = re.sub(r"conVista\(\s*,\s*[\w$]+\s*\)", " ", texto)
        usa = sorted(n for n in nombres_usados(texto) if n in dueno)
        if usa and nombre not in PERMITIDAS:
            malos += 1
            print("  %s usa %s sin conVista" % (nombre, ", ".join(usa)))
    mal += malos
    if not malos:
        print("  solo en %s y en conVista(...)" % ", ".join(sorted(PERMITIDAS)))

    print("VISTA_JS en index.html")
    idx = (D / "index.html").read_text(encoding="utf-8")
    listadas = set(re.findall(r'"/vistas/([a-z]+)\.js', idx))
    for v in sorted(set(vistas) - listadas):
        print("  falta %s" % v); mal += 1
    for v in sorted(listadas - set(vistas)):
        print("  %s está listada y no existe" % v); mal += 1
    if listadas == set(vistas):
        print("  las %d vistas" % len(vistas))

    print("\n" + ("TODO OK" if not mal else "HAY %d PROBLEMA(S)" % mal))
    return 1 if mal else 0


if __name__ == "__main__":
    sys.exit(main())
