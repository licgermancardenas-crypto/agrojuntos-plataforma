# -*- coding: utf-8 -*-
"""Sirve el dashboard como lo hace Vercel, para poder verificarlo de verdad.

`http.server` a secas no resuelve `/mapa` -> `mapa.html`, que es la regla
`cleanUrls` de vercel.json. Sin ella la comprobación local pasa por rutas que
no son las que usa el sitio publicado, justo donde viven los enlaces de la
navegación.

Uso:
    python servir.py [puerto]
"""
import functools
import http.server
import os
import sys

RAIZ = os.path.dirname(os.path.abspath(__file__))


class Limpio(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        real = super().translate_path(path)
        if not os.path.exists(real) and not real.endswith((os.sep, "/")):
            html = real + ".html"
            if os.path.isfile(html):
                return html
        return real

    def log_message(self, *a):
        pass

    # Pedidos por rango (`Range: bytes=a-b`), como los atiende Vercel: el
    # mapa multicapa lee peru.pmtiles de a trozos y sin esto no carga.
    def send_head(self):
        rango = self.headers.get("Range")
        if not rango or not rango.startswith("bytes="):
            return super().send_head()
        ruta = self.translate_path(self.path)
        if not os.path.isfile(ruta):
            return super().send_head()
        total = os.path.getsize(ruta)
        a, _, b = rango[6:].split(",")[0].partition("-")
        if a == "":
            ini, fin = max(0, total - int(b)), total - 1
        else:
            ini, fin = int(a), (int(b) if b else total - 1)
        fin = min(fin, total - 1)
        if ini > fin:
            self.send_error(416)
            return None
        f = open(ruta, "rb")
        f.seek(ini)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(ruta))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (ini, fin, total))
        self.send_header("Content-Length", str(fin - ini + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        self._resto = fin - ini + 1
        return f

    def copyfile(self, fuente, destino):
        resto = getattr(self, "_resto", None)
        if resto is None:
            return super().copyfile(fuente, destino)
        self._resto = None
        while resto > 0:
            trozo = fuente.read(min(65536, resto))
            if not trozo:
                break
            destino.write(trozo)
            resto -= len(trozo)


puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8899
h = functools.partial(Limpio, directory=RAIZ)
print(f"http://127.0.0.1:{puerto}")


class Servidor(http.server.ThreadingHTTPServer):
    """La cola por defecto admite 5 conexiones pendientes y en Windows las que
    sobran se rechazan (ERR_CONNECTION_REFUSED). Una vista abre una docena a la
    vez —fuentes, estilos, scripts de la vista, datos, la textura—, y la suite
    fallaba de vez en cuando por un archivo que el servidor ni atendió."""
    request_queue_size = 128
    daemon_threads = True


Servidor(("127.0.0.1", puerto), h).serve_forever()
