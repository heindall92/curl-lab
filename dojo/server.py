#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dojo de curl: un servidor HTTP local y deliberadamente "vulnerable" contra el que
practicas curl DE VERDAD, desde tu terminal.

- Solo Python 3.8+ estándar: sin dependencias.
- Escucha por defecto en 127.0.0.1:8080 (solo tu equipo). No toca el disco:
  el "WebDAV" y los "ficheros" son diccionarios en memoria.
- Cada reto sale de un fallo real cometido en un CTF. La flag solo aparece si la
  petición es correcta; si te equivocas, el servidor te dice qué le ha llegado.

Uso:
    python3 dojo/server.py              # http://127.0.0.1:8080
    python3 dojo/server.py --port 9000
    curl -s http://127.0.0.1:8080/      # menú de retos
"""
import argparse
import base64
import hashlib
import json
import posixpath
import re
import secrets
import sys
import threading
from email.parser import BytesParser
from email.policy import HTTP as EMAIL_HTTP
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

# ---------------------------------------------------------------- flags
# Misma derivación que gen/build.py (la UI guarda solo el SHA-256 de cada flag).
SALT = "ewpt-curl-lab-2026"


def flag_id(rid):
    h = hashlib.md5((SALT + rid + "|" + "user").encode()).hexdigest()[:8]
    return "FLAG{" + rid + "-" + h + "}"


def flag(reto):
    return flag_id("dojo-%02d" % reto)


LAB_FLAGS = ["lab-galleta", "lab-csrf", "lab-idor", "lab-otp", "lab-leer", "lab-leer2", "lab-eval",
             "lab-inyeccion", "lab-webshell"]


def fnv(text):
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return "%08x" % h


def csrf_token(sid):
    return fnv("a" + sid) + fnv("b" + sid) + fnv("c" + sid) + fnv("d" + sid)


API_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJ1c3VhcmlvIjoiamFtZXMifQ.dojo-firma"
GALLETA_NORMAL = base64.b64encode(b'{"logged_in": true, "admin": false}').decode()
CLIENTES = {1: "Marta Ortega Ruiz", 2: "Luis Pardo Gil", 3: "Ana Ferrer Soto", 4: "James (tú)", 5: "Irene Vidal Cano"}


# ---------------------------------------------------------------- retos (enunciados)
RETOS = [
    (1, "Cabeceras: -i frente a -I", "/r01",
     "La flag de este reto viaja en una CABECERA de la respuesta a un GET.\n"
     "Prueba primero `curl -s URL` (solo cuerpo) y luego `curl -sI URL`.\n"
     "¿Por qué con -I no sale? ¿Qué opción te enseña cabeceras Y hace un GET?"),
    (2, "Redirecciones: -L y -v", "/r02",
     "Este recurso te redirige. La flag va en una cabecera del SALTO intermedio,\n"
     "no en la página final. Con -L llegas al final... pero ¿ves el camino?\n"
     "Usa -v (o -i junto con -L) para ver cada respuesta."),
    (3, "Basic Auth con -u (usuario, no email; y cuidado con $)", "/r03/",
     "El área /r03/private está protegida con HTTP Basic Auth. Hay un directorio\n"
     "de copias de seguridad listable en /r03/backup/. Consigue las credenciales\n"
     "y entra con -u. Ojo a QUÉ usuario usa Basic Auth y a las comillas de bash."),
    (4, "Comillas de bash y el $", "/r04",
     "Envía por POST el campo `payload` con EXACTAMENTE este valor (una webshell):\n"
     "    <?php system($_GET[\"c\"]); ?>\n"
     "El servidor te dirá qué le ha llegado. Si falta algo, culpa a tu shell."),
    (5, "-d frente a --data-urlencode", "/r05",
     "Envía por POST el campo `q` con EXACTAMENTE este valor:\n"
     "    a&b=c d+e%41\n"
     "Con -d verás que el servidor recibe otra cosa. Descubre por qué."),
    (6, "--get / -G con --data-urlencode", "/r06",
     "Este buscador SOLO acepta GET. Envía el parámetro `filtro` con el valor:\n"
     "    ' OR '1'='1' -- -\n"
     "Sin escribir tú los %27 ni los + a mano."),
    (7, "WebDAV: OPTIONS", "/dav/",
     "Pregunta al servidor qué métodos acepta en /dav/ (y fíjate en TODAS las\n"
     "cabeceras de la respuesta). Recuerda: lo que dice Allow es informativo."),
    (8, "WebDAV: PUT con -T", "/dav/",
     "Sube a /dav/prueba.txt un fichero cuyo contenido sea `hola`.\n"
     "Fíjate en que Allow (reto 7) no listaba PUT... pruébalo igualmente."),
    (9, "WebDAV: PROPFIND y Depth", "/dav/",
     "El listado normal de /dav/ oculta los ficheros que empiezan por punto.\n"
     "Lista el directorio con PROPFIND (cabecera Depth: 1) y busca la flag."),
    (10, "WebDAV: COPY (y el error de -X sin URL)", "/dav/",
     "Hay un fichero oculto /dav/.flag. Un GET devuelve 403 (regla del servidor\n"
     "para ficheros que empiezan por punto). Cópialo en el servidor a un nombre\n"
     "sin punto con COPY + cabecera Destination, y léelo. COPY lleva DOS URL."),
    (11, "WebDAV: MOVE y DELETE", "/dav/",
     "Mueve /dav/borrador.txt a /dav/final.txt con MOVE y después borra\n"
     "/dav/final.txt con DELETE. La respuesta a DELETE es 204 (sin cuerpo):\n"
     "la flag va en una cabecera. Si rompes algo: curl -X POST URL/reset"),
    (12, "Cookies: -c y -b (cookie jar)", "/r12/login",
     "Inicia sesión por POST en /r12/login con usuario=james y clave=password1,\n"
     "visita /r12/panel y luego /r12/flag. Cada paso te da una cookie nueva:\n"
     "si no las GUARDAS y las REENVÍAS todas, no llegas."),
    (13, "JSON con -H y -d", "/r13/api",
     "Envía por POST a /r13/api el JSON {\"usuario\":\"james\",\"admin\":true}\n"
     "(admin es un booleano, no un texto). El servidor exige el Content-Type\n"
     "correcto y un JSON válido."),
    (14, "-F con ; dentro de filename=", "/r14/upload",
     "Sube cualquier fichero en el campo `file` (multipart) pero declarando al\n"
     "servidor este nombre exacto:\n"
     "    a.txt;id;#\n"
     "curl usa ; para separar opciones dentro de -F. ¿Cómo lo proteges?"),
    (15, "Path traversal y --path-as-is", "/r15/static/logo.txt",
     "/r15/static/ sirve ficheros sin validar la ruta. La flag está en\n"
     "/r15/privado/flag.txt, pero esa carpeta está prohibida si la pides\n"
     "directamente. Sal de static/ con ../ ... y asegúrate de que el ../ LLEGA."),
    (16, "Lo que envías: --trace-ascii y -d @fichero", "/r16",
     "Crea nota.txt con tres líneas: printf 'linea1\\nlinea2\\nlinea3\\n' > nota.txt\n"
     "y envíalo por POST a /r16 con Content-Type: text/plain, intacto.\n"
     "Si el servidor dice que no llegó igual, mira con --trace-ascii - qué mandas."),
]

# ---------------------------------------------------------------- estado en memoria
LOCK = threading.RLock()


def estado_inicial():
    return {
        "dav": {
            "/dav/leeme.txt": b"Directorio WebDAV del dojo. Nada que ver aqui... o si.\n",
            "/dav/borrador.txt": b"borrador del informe\n",
            "/dav/.flag": (flag(10) + "\n").encode(),
            "/dav/.oculto-09": b"Este fichero solo se ve con PROPFIND.\n",
        },
        "moved_final": False,   # final.txt se creó con MOVE desde borrador.txt
        "sessions": {},         # sid -> paso
        "csrf": set(),          # sesiones de /csrf/form
        # sistema de ficheros del "servidor" (lo que leen el traversal, la webshell y la inyección)
        "vfs": {
            "/etc/passwd": "root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\n"
                           "james:x:1000:1000:James:/home/james:/bin/bash\n",
            "/etc/hostname": "dojo\n",
            "/etc/flag.txt": flag_id("lab-leer") + "\n",
            "/opt/flag2.txt": flag_id("lab-leer2") + "\n",
            "/root/cmd_flag.txt": flag_id("lab-inyeccion") + "\n",
            "/var/www/html/flag_webshell.txt": flag_id("lab-webshell") + "\n",
            "/var/www/html/index.php": "<?php echo 'Dojo'; ?>\n",
            "/var/www/html/docs/manual.txt": "Manual del dojo: pide ?f=manual.txt\n",
            "/var/www/html/v2/ayuda.txt": "Version 2: ahora filtramos '../' (o eso creemos).\n",
        },
    }


STATE = estado_inicial()

APP_SQL = """-- dump de la aplicación (tabla users)
INSERT INTO users (id,email,password) VALUES (1,'admin@dojo.test','Tr0pic@l$un');
INSERT INTO users (id,email,password) VALUES (2,'james@dojo.test','password1');
"""
HTPASSWD = """# /etc/apache2/.htpasswd (copia)  — migrado: misma clave que en la app
admin:$apr1$dj0c0rl$Qx0m3u7m1nGq1rS8v2lFh.
"""
BASIC_USER, BASIC_PASS = "admin", "Tr0pic@l$un"
PAYLOAD_04 = '<?php system($_GET["c"]); ?>'
Q_05 = "a&b=c d+e%41"
FILTRO_06 = "' OR '1'='1' -- -"
FILENAME_14 = "a.txt;id;#"
NOTA_16 = b"linea1\nlinea2\nlinea3\n"


EXTRAS = [
    ("/eco", "te devuelve EXACTAMENTE la petición que le llega (método, ruta, cabeceras, cuerpo)"),
    ("/estado/NNN", "responde con el código de estado NNN"),
    ("/redirige/N", "N redirecciones encadenadas"),
    ("/descarga/informe.txt", "un fichero para -o / -O"),
    ("/ua  /referer", "solo aceptan cierto User-Agent / Referer"),
    ("/cookies/pon?k=v  /cookies/ver", "pone cookies / te enseña las que envías"),
    ("/api/login  /api/perfil", "API JSON con token Bearer"),
    ("/json/eco", "analiza tu JSON y te dice el tipo de cada campo"),
    ("/galleta/login  /galleta/admin", "cookie de sesión sin firmar (base64)"),
    ("/csrf/form  /csrf/perfil", "formulario con _token CSRF"),
    ("/subir", "te describe cada parte del multipart que envías con -F"),
    ("/idor/factura/N  /otp?codigo=NN", "enumeración y fuerza bruta"),
    ("/leer?f=  /leer2?f=", "lectura de ficheros con traversal en parámetro"),
    ("/vuln/mensaje  /vuln/upload  /uploads/", "eval() y la inyección por nombre de fichero"),
]


def menu(host):
    base = "http://" + host
    out = ["Dojo de curl — retos reales en tu terminal (servidor local, simulación)",
           "=" * 72,
           "Enunciado de cada reto:  curl -s %s/retos/N" % base,
           "Reiniciar el WebDAV:     curl -s -X POST %s/reset" % base,
           ""]
    for n, titulo, ruta, _ in RETOS:
        out.append("  %02d  %-55s %s" % (n, titulo, ruta))
    out += ["", "Endpoints de práctica:"]
    for ruta, desc in EXTRAS:
        out.append("  %-38s %s" % (ruta, desc))
    out += ["", "Pega cada FLAG{...} en la sección Dojo de la web del lab.", ""]
    return "\n".join(out)


# ---------------------------------------------------------------- handler
class Dojo(BaseHTTPRequestHandler):
    server_version = "DojoCurl/1.0"
    sys_version = "(simulacion-local)"
    protocol_version = "HTTP/1.1"

    # -- utilidades ------------------------------------------------------
    def log_message(self, fmt, *args):  # log compacto y útil para aprender
        if not getattr(self.server, "quiet", False):
            sys.stderr.write("[dojo] %s %s -> %s\n" % (self.command, self.path, args[1] if len(args) > 1 else ""))

    def body(self):
        if hasattr(self, "_body"):
            return self._body
        te = (self.headers.get("Transfer-Encoding") or "").lower()
        data = b""
        if "chunked" in te:
            while True:
                line = self.rfile.readline().strip()
                size = int(line.split(b";")[0] or b"0", 16)
                if size == 0:
                    self.rfile.readline()
                    break
                data += self.rfile.read(size)
                self.rfile.readline()
        else:
            n = int(self.headers.get("Content-Length") or 0)
            data = self.rfile.read(n) if n > 0 else b""
        self._body = data
        return data

    def send(self, code, text="", headers=None, ctype="text/plain; charset=utf-8"):
        raw = not isinstance(text, str)                      # un fichero se sirve byte a byte; a los mensajes se les pone \n final
        payload = text if raw else text.encode("utf-8")
        if payload and not raw and not payload.endswith(b"\n") and ctype.startswith("text/plain"):
            payload += b"\n"
        self.send_response(code)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        if code != 204:
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        if self.command != "HEAD" and code != 204:
            self.wfile.write(payload)

    def form(self):
        ct = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if ct != "application/x-www-form-urlencoded":
            return None
        return parse_qs(self.body().decode("utf-8", "replace"), keep_blank_values=True)

    def cookies(self):
        out = {}
        for part in (self.headers.get("Cookie") or "").split(";"):
            if "=" in part:
                k, v = part.strip().split("=", 1)
                out[k] = v
        return out

    @property
    def route(self):
        return urlsplit(self.path).path

    @property
    def query(self):
        return parse_qs(urlsplit(self.path).query, keep_blank_values=True)

    # -- despacho por método ----------------------------------------------
    def do_GET(self):
        self.dispatch()

    def do_HEAD(self):
        self.dispatch()

    def do_POST(self):
        self.dispatch()

    def do_PUT(self):
        self.dispatch()

    def do_DELETE(self):
        self.dispatch()

    def do_OPTIONS(self):
        self.dispatch()

    def do_PROPFIND(self):
        self.dispatch()

    def do_COPY(self):
        self.dispatch()

    def do_MOVE(self):
        self.dispatch()

    def __getattr__(self, name):          # cualquier otro método (PATCH, MKCOL, TRACE…) pasa por el despacho
        if name.startswith("do_"):
            return self.dispatch
        raise AttributeError(name)

    def dispatch(self):
        r = self.route
        self.__dict__.pop("_body", None)                     # la conexión se reutiliza: el cuerpo es de cada petición
        try:
            self.body()                                      # leerlo siempre: lo que quede sin leer se tomaría por otra petición
        except (ValueError, OSError):
            self.close_connection = True
            return self.send(400, "400: el cuerpo no coincide con Content-Length o Transfer-Encoding.")
        try:
            if r == "/" and self.command in ("GET", "HEAD"):
                return self.send(200, menu(self.headers.get("Host", "127.0.0.1:8080")))
            if r.startswith("/retos/"):
                return self.reto_enunciado(r)
            if r == "/reset":
                return self.reset()
            if r.startswith("/r01"):
                return self.r01()
            if r.startswith("/r02"):
                return self.r02()
            if r.startswith("/r03"):
                return self.r03()
            if r == "/r04":
                return self.r04()
            if r == "/r05":
                return self.r05()
            if r == "/r06":
                return self.r06()
            if r.startswith("/dav"):
                return self.dav()
            if r.startswith("/r12"):
                return self.r12()
            if r == "/r13/api":
                return self.r13()
            if r == "/r14/upload":
                return self.r14()
            if r.startswith("/r15"):
                return self.r15()
            if r == "/r16":
                return self.r16()
            return self.extras(r)
        except Exception as e:  # nunca tumbar el servidor por una petición rara
            return self.send(500, "500: el dojo no pudo procesar la petición (%s)" % type(e).__name__)

    # -- generales ---------------------------------------------------------
    def reto_enunciado(self, r):
        try:
            n = int(r.rsplit("/", 1)[1])
        except ValueError:
            return self.send(404, "Usa /retos/1 … /retos/%d" % len(RETOS))
        for num, titulo, ruta, texto in RETOS:
            if num == n:
                host = self.headers.get("Host", "127.0.0.1:8080")
                return self.send(200, "Reto %02d — %s\nEndpoint: http://%s%s\n\n%s" % (num, titulo, host, ruta, texto))
        return self.send(404, "Usa /retos/1 … /retos/%d" % len(RETOS))

    def reset(self):
        if self.command != "POST":
            return self.send(405, "Usa POST: curl -s -X POST URL/reset", {"Allow": "POST"})
        global STATE
        with LOCK:
            STATE = estado_inicial()
        return self.send(200, "Estado del dojo reiniciado (WebDAV y sesiones).")

    # -- 01: -i vs -I ------------------------------------------------------
    def r01(self):
        if self.command == "HEAD":
            return self.send(200, "", {"X-Pista": "Has hecho HEAD (-I). La flag solo se envia en GET. Usa -i (minuscula)."})
        if self.command != "GET":
            return self.send(405, "Solo GET.", {"Allow": "GET, HEAD"})
        return self.send(200, "La flag no está en el cuerpo. Mira las cabeceras de esta respuesta.",
                         {"X-Flag": flag(1)})

    # -- 02: redirecciones -------------------------------------------------
    def r02(self):
        if self.route == "/r02/destino":
            return self.send(200, "Has llegado al destino. La flag viajaba en el SALTO anterior (302).\n"
                                  "Repite con -v o con -iL para ver todas las respuestas.")
        return self.send(302, "Redirigiendo a /r02/destino", {"Location": "/r02/destino", "X-Flag": flag(2)})

    # -- 03: Basic Auth ----------------------------------------------------
    def r03(self):
        r = self.route
        if r in ("/r03", "/r03/"):
            return self.send(200, "Índice de /r03/\n  backup/\n  private/   (protegido con Basic Auth)")
        if r == "/r03/backup/":
            return self.send(200, "Índice de /r03/backup/\n  app.sql\n  htpasswd.bak")
        if r == "/r03/backup/app.sql":
            return self.send(200, APP_SQL)
        if r == "/r03/backup/htpasswd.bak":
            return self.send(200, HTPASSWD)
        if r.rstrip("/") == "/r03/private":
            return self.basic_auth()
        return self.send(404, "404: no existe %s" % r)

    def basic_auth(self):
        auth = self.headers.get("Authorization") or ""
        realm = {"WWW-Authenticate": 'Basic realm="Zona privada del dojo"'}
        if not auth.lower().startswith("basic "):
            return self.send(401, "401: falta autenticación. Basic Auth con curl: -u 'usuario:clave'", realm)
        try:
            user, _, pwd = base64.b64decode(auth.split(" ", 1)[1]).decode("utf-8", "replace").partition(":")
        except Exception:
            return self.send(400, "400: cabecera Authorization mal formada.")
        if user == BASIC_USER and pwd == BASIC_PASS:
            return self.send(200, "Bienvenido a la zona privada.\n" + flag(3))
        pistas = ["401: credenciales incorrectas. Recibí usuario '%s' y una clave de %d caracteres." % (user, len(pwd))]
        if "@" in user:
            pistas.append("Pista: Basic Auth usa el usuario del .htpasswd (la parte antes de ':'), NO el email de la app.")
        if pwd == BASIC_PASS.split("$")[0] or (pwd.startswith("Tr0pic@l") and "$" not in pwd):
            pistas.append("Pista: tu clave llegó cortada justo donde había un '$'. Bash expandió $un (vacía) "
                          "porque usaste comillas dobles o ninguna. Usa comillas SIMPLES: -u 'admin:...'.")
        return self.send(401, "\n".join(pistas), realm)

    # -- 04: comillas y $ ----------------------------------------------------
    def r04(self):
        if self.command != "POST":
            return self.send(405, "Este endpoint espera POST (p. ej. con -d o --data-urlencode).", {"Allow": "POST"})
        f = self.form()
        if f is None:
            return self.send(415, "415: espero un formulario (application/x-www-form-urlencoded). -d ya lo pone.")
        val = (f.get("payload") or [""])[0]
        if val == PAYLOAD_04:
            return self.send(200, "Payload intacto. " + flag(4))
        msg = ["No coincide. Me llegó payload = %r" % val]
        if "system(" in val and "$_GET" not in val:
            msg.append("Pista: falta '$_GET'. Tu shell lo sustituyó por una variable vacía: estabas dentro de "
                       "comillas DOBLES. Envuelve el argumento en comillas SIMPLES.")
        elif '"c"' not in val and "c" in val:
            msg.append("Pista: se perdieron las comillas dobles de \"c\". ¿Las cerró tu shell?")
        if "payload" not in f:
            msg.append("Pista: no veo el campo 'payload'. Campos recibidos: %s" % list(f.keys()))
        return self.send(400, "\n".join(msg))

    # -- 05: -d vs --data-urlencode ----------------------------------------
    def r05(self):
        if self.command != "POST":
            return self.send(405, "Espero POST.", {"Allow": "POST"})
        raw = self.body().decode("utf-8", "replace")
        f = self.form()
        if f is None:
            return self.send(415, "415: espero application/x-www-form-urlencoded.")
        val = (f.get("q") or [""])[0]
        if val == Q_05 and list(f.keys()) == ["q"]:
            return self.send(200, "Valor exacto recibido. " + flag(5))
        lines = ["No coincide.", "Cuerpo en bruto recibido: %s" % raw,
                 "Campos que entendí: %s" % json.dumps({k: v[0] for k, v in f.items()}, ensure_ascii=False)]
        if len(f) > 1:
            lines.append("Pista: el '&' de tu valor se interpretó como separador de campos.")
        if "+" not in val and "e" in val:
            lines.append("Pista: el '+' se decodifica como espacio y '%41' como 'A'. -d envía tal cual: "
                         "tú eres responsable de codificar. ¿Qué opción codifica por ti?")
        return self.send(400, "\n".join(lines))

    # -- 06: -G ----------------------------------------------------------------
    def r06(self):
        if self.command != "GET":
            return self.send(405, "405: este buscador solo acepta GET. Has enviado %s: -d/--data-urlencode "
                                  "implican POST salvo que añadas -G (--get)." % self.command, {"Allow": "GET"})
        q = self.query
        if not q:
            return self.send(200, "Buscador. Uso: ?filtro=...")
        val = (q.get("filtro") or [""])[0]
        if val == FILTRO_06:
            return self.send(200, "SQL: SELECT * FROM productos WHERE nombre = '' OR '1'='1' -- -'\n"
                                  "Resultados: 42 filas (todas).\n" + flag(6))
        return self.send(400, "No coincide. Me llegó filtro = %r\nQuery en bruto: %s" % (val, urlsplit(self.path).query))

    # -- 07-11: WebDAV -------------------------------------------------------
    def dav_path(self, p):
        p = posixpath.normpath(unquote(p))
        return p if p.startswith("/dav") else None

    def dav(self):
        m, r = self.command, self.route
        dav_hdr = {"DAV": "1,2", "MS-Author-Via": "DAV"}
        with LOCK:
            store = STATE["dav"]
            if m == "OPTIONS":
                h = dict(dav_hdr)
                h["Allow"] = "OPTIONS,GET,HEAD,DELETE,PROPFIND,COPY,MOVE"   # PUT no aparece... pero funciona
                h["X-Flag"] = flag(7)
                return self.send(200, "", h)
            if m in ("GET", "HEAD"):
                if r in ("/dav", "/dav/"):
                    vis = sorted(k.rsplit("/", 1)[1] for k in store if not k.rsplit("/", 1)[1].startswith("."))
                    return self.send(200, "Índice de /dav/\n" + "\n".join("  " + v for v in vis))
                p = self.dav_path(r)
                if p and p.rsplit("/", 1)[1].startswith("."):
                    return self.send(403, "403 Forbidden: el servidor deniega cualquier URL cuyo fichero empiece por "
                                          "'.' (regla tipo <FilesMatch \"^\\.\">).")
                if p in store:
                    data = store[p]
                    php = re.search(rb"system\(\s*\$_(?:GET|REQUEST)\[\s*['\"](\w+)['\"]\s*\]", data)
                    if p.endswith((".php", ".phtml")) and php:     # Apache ejecuta PHP en /dav/: la webshell funciona
                        cmd = (self.query.get(php.group(1).decode()) or [""])[0]
                        pre = data.split(b"<?php")[0].decode("utf-8", "replace")
                        return self.send(200, pre + (self.fake_sh(cmd) if cmd else ""))
                    return self.send(200, data)
                return self.send(404, "404: %s no existe" % r)
            if m == "PUT":
                p = self.dav_path(r)
                if not p or p.endswith("/"):
                    return self.send(409, "409: ruta no válida para PUT")
                data = self.body()
                existed = p in store
                store[p] = data
                if not data:
                    return self.send(201, "Creado %s pero VACÍO. ¿Olvidaste -T fichero (o --data-binary)?\n"
                                          "-X PUT solo cambia el verbo; no envía contenido." % p)
                if p == "/dav/prueba.txt" and data.strip() == b"hola":
                    return self.send(201, "Resource /dav/prueba.txt has been created.\n" + flag(8))
                return self.send(204 if existed else 201, "" if existed else "Resource %s has been created." % p)
            if m == "PROPFIND":
                depth = self.headers.get("Depth")
                if depth is None or depth.lower() == "infinity":
                    return self.send(403, "403: PROPFIND con Depth: infinity está desactivado (DavDepthInfinity Off).\n"
                                          "Envía la cabecera Depth: 0 (solo la carpeta) o Depth: 1 (y su contenido).")
                items = ["/dav/"]
                if depth == "1":
                    items += sorted(store)
                resp = ['<?xml version="1.0" encoding="utf-8"?>',
                        '<D:multistatus xmlns:D="DAV:" xmlns:dojo="urn:dojo">']
                for it in items:
                    size = len(store.get(it, b""))
                    extra = "<dojo:flag>%s</dojo:flag>" % flag(9) if it == "/dav/.oculto-09" else ""
                    resp.append("<D:response><D:href>%s</D:href><D:propstat><D:prop>"
                                "<D:getcontentlength>%d</D:getcontentlength>%s</D:prop>"
                                "<D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>" % (it, size, extra))
                resp.append("</D:multistatus>")
                return self.send(207, "\n".join(resp) + "\n", ctype='application/xml; charset="utf-8"')
            if m in ("COPY", "MOVE"):
                dest = self.headers.get("Destination")
                if not dest:
                    return self.send(400, "400: %s necesita la cabecera Destination: URL-destino.\n"
                                          "Recuerda: el ORIGEN es la URL normal del comando y el DESTINO va en la cabecera." % m)
                src = self.dav_path(r)
                dst = self.dav_path(urlsplit(dest).path)
                if src not in store:
                    return self.send(404, "404: el origen %s no existe (¿pusiste la URL de origen?)" % r)
                if not dst:
                    return self.send(502, "502: Destination debe apuntar dentro de /dav/")
                existed = dst in store
                store[dst] = store[src]
                if m == "MOVE":
                    del store[src]
                    if src == "/dav/borrador.txt" and dst == "/dav/final.txt":
                        STATE["moved_final"] = True
                return self.send(204 if existed else 201, "" if existed else "Destination %s has been created." % dst)
            if m == "DELETE":
                p = self.dav_path(r)
                if p not in store:
                    return self.send(404, "404: %s no existe" % r)
                del store[p]
                h = {}
                if p == "/dav/final.txt" and STATE["moved_final"]:
                    h["X-Flag"] = flag(11)
                    STATE["moved_final"] = False
                elif p == "/dav/borrador.txt":
                    h["X-Pista"] = "Has borrado el borrador sin moverlo. Reinicia con POST /reset y haz MOVE primero."
                return self.send(204, "", h)
        return self.send(405, "405: método %s no permitido en /dav/" % m)

    # -- 12: cookies ----------------------------------------------------------
    def r12(self):
        r, c = self.route, self.cookies()
        if r == "/r12/login":
            if self.command != "POST":
                return self.send(405, "El login es POST: -d 'usuario=...&clave=...'", {"Allow": "POST"})
            f = self.form() or {}
            if (f.get("usuario") or [""])[0] == "james" and (f.get("clave") or [""])[0] == "password1":
                sid = secrets.token_hex(8)
                with LOCK:
                    STATE["sessions"][sid] = 1
                return self.send(200, "Login correcto. Te he dado la cookie 'session'. Ahora visita /r12/panel "
                                      "ENVIÁNDOMELA (y guarda lo que te dé después).",
                                 {"Set-Cookie": "session=%s; Path=/r12; HttpOnly" % sid})
            return self.send(401, "Credenciales incorrectas. Campos recibidos: %s" % list(f.keys()))
        sid = c.get("session")
        with LOCK:
            valid = sid in STATE["sessions"]
        if not c:
            return self.send(401, "401: no me has enviado NINGUNA cookie. -b envía cookies (fichero o 'k=v').")
        if not valid:
            return self.send(401, "401: la cookie session no es válida. ¿Hiciste login y la guardaste con -c?")
        if r == "/r12/panel":
            return self.send(200, "Panel. Te doy una segunda cookie 'paso'. Ve a /r12/flag con AMBAS.",
                             {"Set-Cookie": "paso=2; Path=/r12"})
        if r == "/r12/flag":
            if c.get("paso") != "2":
                return self.send(403, "403: tengo tu session pero falta la cookie 'paso' que te di en /r12/panel.\n"
                                      "Si usas -b fichero, añade también -c fichero para que curl GUARDE las nuevas.")
            return self.send(200, "Sesión completa. " + flag(12))
        return self.send(404, "404")

    # -- 13: JSON ---------------------------------------------------------------
    def r13(self):
        if self.command != "POST":
            return self.send(405, "Espero POST.", {"Allow": "POST"})
        ct = (self.headers.get("Content-Type") or "(ninguno)").split(";")[0].strip()
        if ct.lower() != "application/json":
            return self.send(415, "415: Content-Type recibido: %s. Para JSON añade -H 'Content-Type: application/json' "
                                  "(-d por defecto declara application/x-www-form-urlencoded)." % ct)
        raw = self.body().decode("utf-8", "replace")
        try:
            obj = json.loads(raw)
        except json.JSONDecodeError as e:
            return self.send(400, "400: JSON inválido (%s, posición %d).\nCuerpo recibido: %s\n"
                                  "Pista: JSON exige comillas DOBLES en claves y textos; envuelve todo en comillas SIMPLES de bash."
                             % (e.msg, e.pos, raw))
        if not isinstance(obj, dict):
            return self.send(400, "400: espero un objeto {...}")
        if obj.get("usuario") == "james" and obj.get("admin") is True:
            return self.send(200, json.dumps({"ok": True, "rol": "admin", "flag": flag(13)}),
                             ctype="application/json")
        msg = "JSON válido pero no autorizado: %s" % json.dumps(obj, ensure_ascii=False)
        if obj.get("admin") == "true":
            msg += "\nPista: admin llegó como TEXTO \"true\". Tiene que ser el booleano true (sin comillas)."
        return self.send(403, msg)

    # -- 14: -F filename con ; -------------------------------------------------
    def r14(self):
        if self.command != "POST":
            return self.send(405, "Espero POST multipart (-F).", {"Allow": "POST"})
        ct = self.headers.get("Content-Type") or ""
        if not ct.lower().startswith("multipart/form-data"):
            return self.send(415, "415: espero multipart/form-data (lo que genera -F). Recibí: %s" % ct)
        msg = BytesParser(policy=EMAIL_HTTP).parsebytes(
            b"Content-Type: " + ct.encode() + b"\r\nMIME-Version: 1.0\r\n\r\n" + self.body())
        parts = []
        for part in msg.iter_parts():
            parts.append((part.get_param("name", header="content-disposition"),
                          part.get_param("filename", header="content-disposition")))
        files = [p for p in parts if p[0] == "file"]
        if not files:
            return self.send(400, "No veo el campo 'file'. Campos recibidos: %s" % [p[0] for p in parts])
        fname = files[0][1]
        if fname == FILENAME_14:
            return self.send(200, "Nombre recibido intacto: %s\n%s" % (fname, flag(14)))
        hint = ""
        if fname in ("a.txt", "a.txt\"", "\"a.txt"):
            hint = ("\nPista: tu nombre se cortó en el primer ';'. Dentro de -F, ';' separa opciones "
                    "(;type=, ;filename=). Pon el nombre entre comillas DOBLES y todo el argumento entre SIMPLES:\n"
                    "  -F 'file=@t.txt;filename=\"...\"'")
        return self.send(400, "No coincide. filename recibido: %r%s" % (fname, hint))

    # -- 15: --path-as-is --------------------------------------------------------
    VFS15 = {"/r15/static/logo.txt": "[logo del dojo]", "/r15/static/ayuda.txt": "Ficheros estáticos."}

    def r15(self):
        raw = self.route
        if self.command not in ("GET", "HEAD"):
            return self.send(405, "Solo GET.", {"Allow": "GET"})
        if raw.startswith("/r15/static/"):
            # handler vulnerable: une la ruta pedida sin validar
            resolved = posixpath.normpath(unquote(raw))
            if resolved == "/r15/privado/flag.txt":
                return self.send(200, "Leído vía static/ (traversal): " + flag(15))
            if resolved in self.VFS15:
                return self.send(200, self.VFS15[resolved])
            return self.send(404, "404: %s (resuelto a %s)" % (raw, resolved))
        if raw.startswith("/r15/privado"):
            return self.send(403, "403: /r15/privado/ está prohibido si lo pides directamente.\n"
                                  "La ruta me ha llegado así: %s  (sin '../'). Si tú escribiste '../', curl lo "
                                  "'limpió' antes de enviarlo: usa --path-as-is." % raw)
        return self.send(404, "404")

    # -- 16: --trace-ascii / -d @fichero ----------------------------------------
    def r16(self):
        if self.command != "POST":
            return self.send(405, "Espero POST.", {"Allow": "POST"})
        data = self.body()
        ct = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if data == NOTA_16 and ct == "text/plain":
            return self.send(200, "Nota recibida byte a byte. " + flag(16))
        msg = ["No llegó igual.", "Bytes recibidos: %r" % data, "Content-Type recibido: %s" % (ct or "(ninguno)")]
        if data.replace(b"\n", b"") == NOTA_16.replace(b"\n", b"") and data != NOTA_16:
            msg.append("Pista: han desaparecido los saltos de línea. '-d @fichero' los ELIMINA; "
                       "'--data-binary @fichero' envía el fichero tal cual. Compruébalo con --trace-ascii -")
        if ct != "text/plain":
            msg.append("Pista: falta -H 'Content-Type: text/plain'.")
        return self.send(400, "\n".join(msg))

    # ================================================================ endpoints de práctica
    def not_found(self, r):
        return self.send(404, "404: no existe %s. Menú: curl -s http://%s/" % (r, self.headers.get("Host", "")))

    def extras(self, r):
        m = self.command
        if r == "/eco":
            return self.eco()
        if r.startswith("/estado/"):
            try:
                code = int(r.split("/")[2])
            except ValueError:
                return self.send(400, "Uso: /estado/404")
            if not 200 <= code <= 599:
                return self.send(400, "Uso: un código entre 200 y 599")
            return self.send(code, "" if code in (204, 304) else "Estado %d" % code)
        if r.startswith("/redirige/"):
            try:
                n = int(r.split("/")[2])
            except ValueError:
                return self.send(400, "Uso: /redirige/3")
            if n <= 0:
                return self.send(200, "Fin de las redirecciones.")
            return self.send(302, "Quedan %d saltos" % n, {"Location": "/redirige/%d" % (n - 1)})
        if r == "/descarga/informe.txt":
            return self.send(200, "Informe de prueba del dojo\nlinea 2: descargado con curl\n")
        if r == "/ua":
            ua = self.headers.get("User-Agent") or "(ninguno)"
            if "Mozilla" in ua:
                return self.send(200, "Navegador aceptado. Has cambiado tu User-Agent con éxito.")
            return self.send(403, "403: el WAF bloquea clientes que no parecen un navegador.\nTu User-Agent: %s\n"
                                  "Pista: cámbialo con -A 'Mozilla/5.0 ...'" % ua)
        if r == "/referer":
            ref = self.headers.get("Referer") or "(ninguno)"
            if ref.startswith("http") and ref.rstrip("/").endswith("/admin"):
                return self.send(200, "Vienes del panel /admin: acción permitida.")
            return self.send(403, "403: solo acepto peticiones que vengan de /admin.\nReferer recibido: %s\n"
                                  "Pista: -e 'http://127.0.0.1:8080/admin'" % ref)
        if r == "/cookies/pon":
            q = self.query
            if not q:
                return self.send(400, "Uso: /cookies/pon?nombre=valor")
            self.send_response(200)
            names = []
            for k, v in q.items():
                self.send_header("Set-Cookie", "%s=%s; Path=/" % (k, v[0]))
                names.append(k)
            payload = ("Cookies puestas: %s\n" % ", ".join(names)).encode("utf-8")
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            if m != "HEAD":
                self.wfile.write(payload)
            return None
        if r == "/cookies/ver":
            c = self.cookies()
            if not c:
                return self.send(200, "No me has enviado ninguna cookie (la cabecera Cookie no ha llegado).")
            return self.send(200, "Cookies recibidas:\n" + "\n".join("  %s = %s" % kv for kv in c.items()))
        if r == "/api/login":
            return self.api_login()
        if r == "/api/perfil":
            auth = self.headers.get("Authorization") or ""
            if not auth:
                return self.send(401, json.dumps({"error": "falta la cabecera Authorization: Bearer <token>"}, ensure_ascii=False), ctype="application/json")
            if auth != "Bearer " + API_TOKEN:
                return self.send(401, json.dumps({"error": "token inválido", "recibido": auth}, ensure_ascii=False), ctype="application/json")
            return self.send(200, json.dumps({"usuario": "james", "rol": "analista", "equipo": "red team"}, ensure_ascii=False), ctype="application/json")
        if r == "/json/eco":
            return self.json_eco()
        if r.startswith("/galleta/"):
            return self.galleta(r)
        if r.startswith("/csrf/"):
            return self.csrf(r)
        if r == "/subir":
            return self.subir()
        if r.startswith("/idor/factura/"):
            try:
                n = int(r.split("/")[3])
            except (ValueError, IndexError):
                return self.send(400, "Uso: /idor/factura/N")
            if n not in CLIENTES:
                return self.send(404, "404: la factura %d no existe" % n)
            extra = "\n" + flag_id("lab-idor") if n == 3 else ""
            return self.send(200, "Factura %d\nCliente: %s\nTotal: %d,00 EUR%s" % (n, CLIENTES[n], 40 + n * 17, extra))
        if r == "/otp":
            code = (self.query.get("codigo") or [""])[0]
            if not code:
                return self.send(400, "Uso: /otp?codigo=NN (dos cifras)")
            if code == "37":
                return self.send(200, "OTP correcto. " + flag_id("lab-otp"))
            return self.send(401, "OTP incorrecto")
        if r in ("/leer", "/leer2"):
            return self.leer(r)
        if r == "/vuln/mensaje":
            return self.vuln_mensaje()
        if r == "/vuln/upload":
            return self.vuln_upload()
        if r.startswith("/uploads/"):
            p = "/var/www/html" + posixpath.normpath(unquote(r))
            with LOCK:
                c = STATE["vfs"].get(p)
            return self.send(200, c.encode()) if c is not None else self.send(404, "404: %s no existe" % r)
        return self.not_found(r)

    def eco(self):
        body = self.body()
        lines = ["Método: %s" % self.command, "Ruta: %s" % self.path, "Cabeceras:"]
        lines += ["  %s: %s" % (k, v) for k, v in self.headers.items()]
        lines.append("Cuerpo (%d bytes):" % len(body))
        txt = "\n".join(lines) + "\n"
        if body:
            txt += body.decode("utf-8", "replace") + ("\n" if not body.endswith(b"\n") else "")
        return self.send(200, txt)

    def api_login(self):
        if self.command != "POST":
            return self.send(405, json.dumps({"error": "usa POST"}), {"Allow": "POST"}, ctype="application/json")
        ct = (self.headers.get("Content-Type") or "(ninguno)").split(";")[0].strip()
        if ct.lower() != "application/json":
            return self.send(415, json.dumps({"error": "espero JSON", "content_type_recibido": ct}, ensure_ascii=False), ctype="application/json")
        try:
            obj = json.loads(self.body().decode("utf-8", "replace"))
        except json.JSONDecodeError as e:
            return self.send(400, json.dumps({"error": "JSON inválido: %s" % e.msg}, ensure_ascii=False), ctype="application/json")
        if isinstance(obj, dict) and obj.get("usuario") == "james" and obj.get("clave") == "password1":
            return self.send(200, json.dumps({"ok": True, "token": API_TOKEN}), ctype="application/json")
        return self.send(401, json.dumps({"ok": False, "error": "credenciales incorrectas"}, ensure_ascii=False), ctype="application/json")

    def json_eco(self):
        if self.command != "POST":
            return self.send(405, "Espero POST con un JSON.", {"Allow": "POST"})
        ct = (self.headers.get("Content-Type") or "(ninguno)").split(";")[0].strip()
        raw = self.body().decode("utf-8", "replace")
        try:
            obj = json.loads(raw)
        except json.JSONDecodeError as e:
            return self.send(400, "Content-Type: %s\nJSON inválido (%s, posición %d).\nCuerpo recibido: %s" % (ct, e.msg, e.pos, raw))
        if not isinstance(obj, dict):
            return self.send(400, "Content-Type: %s\nEspero un objeto {...}" % ct)

        def tipo(v):
            if isinstance(v, bool):
                return "booleano"
            if isinstance(v, (int, float)):
                return "número"
            if isinstance(v, str):
                return "texto"
            if v is None:
                return "null"
            return "lista" if isinstance(v, list) else "objeto"
        lines = ["Content-Type: %s" % ct, "Campos:"]
        lines += ["  %s: %s (%s)" % (k, tipo(v), json.dumps(v, ensure_ascii=False, separators=(",", ":"))) for k, v in obj.items()]
        return self.send(200, "\n".join(lines))

    def galleta(self, r):
        if r == "/galleta/login":
            if self.command != "POST":
                return self.send(405, "El login es POST.", {"Allow": "POST"})
            f = self.form() or {}
            if (f.get("usuario") or [""])[0] == "james" and (f.get("clave") or [""])[0] == "password1":
                return self.send(200, "Login correcto. Mira la cookie que te he dado (-i).",
                                 {"Set-Cookie": "session=%s; Path=/galleta" % GALLETA_NORMAL})
            return self.send(401, "Credenciales incorrectas.")
        if r == "/galleta/admin":
            raw = self.cookies().get("session")
            if not raw:
                return self.send(401, "401: sin cookie session. Haz login en /galleta/login.")
            try:
                data = json.loads(base64.b64decode(raw, validate=True).decode("utf-8"))
            except Exception:
                return self.send(400, "400: no entiendo tu cookie (¿base64 de un JSON?). Recibí: %s" % raw)
            if not isinstance(data, dict) or data.get("logged_in") is not True:
                return self.send(401, "401: la cookie no indica sesión iniciada.")
            if data.get("admin") is True:
                return self.send(200, "Panel de administración. " + flag_id("lab-galleta"))
            return self.send(403, "403: eres un usuario normal (admin=%s)." % json.dumps(data.get("admin")))
        return self.not_found(r)

    def csrf(self, r):
        if r == "/csrf/form":
            sid = secrets.token_hex(8)
            with LOCK:
                STATE["csrf"].add(sid)
            html = ('<form method="POST" action="/csrf/perfil">\n'
                    '  <input type="hidden" name="_token" value="%s">\n'
                    '  <input name="email" value="james@dojo.test">\n'
                    '  <button>Guardar</button>\n</form>' % csrf_token(sid))
            return self.send(200, html, {"Set-Cookie": "csrf_sess=%s; Path=/csrf; HttpOnly" % sid}, ctype="text/html; charset=utf-8")
        if r == "/csrf/perfil":
            if self.command != "POST":
                return self.send(405, "Espero POST.", {"Allow": "POST"})
            sid = self.cookies().get("csrf_sess")
            with LOCK:
                valid = sid in STATE["csrf"]
            if not valid:
                return self.send(403, "403: sesión ausente o caducada. ¿Guardaste la cookie de /csrf/form con -c y la envías con -b?")
            f = self.form() or {}
            tok = (f.get("_token") or [""])[0]
            if tok != csrf_token(sid):
                return self.send(403, "403: token CSRF inválido. Recibí _token=%r (debe ser el del formulario de TU sesión)." % tok)
            email = (f.get("email") or [""])[0]
            if not email:
                return self.send(422, "Falta el campo email.")
            return self.send(200, "Email cambiado a %s. %s" % (email, flag_id("lab-csrf")))
        return self.not_found(r)

    def multipart(self):
        ct = self.headers.get("Content-Type") or ""
        if not ct.lower().startswith("multipart/form-data"):
            return None, ct
        msg = BytesParser(policy=EMAIL_HTTP).parsebytes(
            b"Content-Type: " + ct.encode() + b"\r\nMIME-Version: 1.0\r\n\r\n" + self.body())
        parts = []
        for part in msg.iter_parts():
            parts.append({"name": part.get_param("name", header="content-disposition"),
                          "filename": part.get_param("filename", header="content-disposition"),
                          "type": part.get("Content-Type") and part.get_content_type() if part.get("Content-Type") else None,
                          "data": part.get_payload(decode=True) or b""})
        return parts, ct

    def subir(self):
        if self.command != "POST":
            return self.send(405, "Espero POST multipart (-F).", {"Allow": "POST"})
        parts, ct = self.multipart()
        if parts is None:
            return self.send(415, "415: espero multipart/form-data (lo que genera -F). Recibí: %s" % (ct or "(ninguno)"))
        lines = ["Recibido multipart con %d parte%s:" % (len(parts), "" if len(parts) == 1 else "s")]
        for p in parts:
            txt = p["data"].decode("utf-8", "replace")
            if p["filename"] is not None:
                lines.append("  - campo «%s» · fichero «%s» · Content-Type %s · %d bytes · contenido %s"
                             % (p["name"], p["filename"], p["type"] or "(ninguno)", len(p["data"]), json.dumps(txt, ensure_ascii=False)))
            else:
                lines.append("  - campo «%s» = %s" % (p["name"], json.dumps(txt, ensure_ascii=False)))
        return self.send(200, "\n".join(lines))

    def leer(self, r):
        f = (self.query.get("f") or [None])[0]
        if f is None:
            return self.send(400, "Uso: %s?f=manual.txt" % r)
        if r == "/leer":
            base = "/var/www/html/docs/"
        else:
            base = "/var/www/html/v2/"
            f = f.replace("../", "")          # "filtro" que no es recursivo
        resolved = posixpath.normpath(base + f)
        with LOCK:
            c = STATE["vfs"].get(resolved)
        if c is None:
            return self.send(404, "404: no existe %s" % resolved)
        return self.send(200, c.encode())

    # --- shell falso del servidor (para eval, webshell e inyección) ---
    def fake_sh(self, line):
        out = []
        for seg in line.split(";"):
            seg = seg.strip()
            if not seg or seg.startswith("#"):
                if seg.startswith("#"):
                    break
                continue
            out.append(self.fake_pipeline(seg))
        return "".join(out)

    def fake_pipeline(self, seg):
        m = re.match(r"^echo\s+([A-Za-z0-9+/=]+)\s*\|\s*base64\s+-d\s*\|\s*(sh|bash)$", seg)
        if m:
            try:
                return self.fake_sh(base64.b64decode(m.group(1)).decode("utf-8", "replace"))
            except Exception:
                return "base64: invalid input\n"
        redir = None
        m = re.match(r"^(.*?)\s*>\s*(\S+)$", seg)
        if m:
            seg, redir = m.group(1), m.group(2)
        out = self.fake_cmd(seg)
        if redir:
            with LOCK:
                STATE["vfs"][posixpath.normpath(redir)] = out
            return ""
        return out

    def fake_cmd(self, seg):
        argv = seg.split()
        if not argv:
            return ""
        c, args = argv[0], argv[1:]
        with LOCK:
            vfs = dict(STATE["vfs"])
        if c == "id":
            return "uid=33(www-data) gid=33(www-data) groups=33(www-data)\n"
        if c == "whoami":
            return "www-data\n"
        if c == "pwd":
            return "/var/www/html\n"
        if c == "hostname":
            return "dojo\n"
        if c == "uname":
            return "Linux dojo 6.1.0-dojo x86_64 GNU/Linux\n"
        if c == "echo":
            return " ".join(args) + "\n"
        if c == "cat":
            res = ""
            for a in args:
                p = posixpath.normpath(a if a.startswith("/") else "/var/www/html/" + a)
                res += vfs[p] if p in vfs else "cat: %s: No such file or directory\n" % a
            return res
        if c == "ls":
            d = posixpath.normpath(([a for a in args if not a.startswith("-")] or ["/var/www/html"])[0])
            names = sorted({k[len(d) + 1:].split("/")[0] for k in vfs if k.startswith(d + "/")})
            return "\n".join(names) + ("\n" if names else "")
        return "sh: 1: %s: not found\n" % c

    def vuln_mensaje(self):
        msg = (self.query.get("message") or [None])[0]
        if msg is None:
            return self.send(400, "Uso: /vuln/mensaje?message=hola   (el servidor hace eval('echo \"' . $message . '\";'))")
        if '"' not in msg:
            return self.send(200, msg)
        m = re.match(r'^(.*?)";\s*system\("([^"]*)"\);\s*//', msg)
        if m:
            return self.send(200, m.group(1) + self.fake_sh(m.group(2)))
        return self.send(500, "PHP Parse error: syntax error, unexpected end of file in /var/www/html/vuln/mensaje.php(3) : eval()'d code on line 1\n"
                              "Pista: cierra la cadena con \"; ejecuta system(\"…\"); y comenta el resto con //")

    def vuln_upload(self):
        if self.command != "POST":
            return self.send(405, "Espero POST multipart con el campo file.", {"Allow": "POST"})
        parts, ct = self.multipart()
        if parts is None:
            return self.send(415, "415: espero multipart/form-data.")
        files = [p for p in parts if p["name"] == "file" and p["filename"] is not None]
        if not files:
            return self.send(400, "Falta el campo file con un fichero.")
        name = files[0]["filename"].split("/")[-1]        # PHP se queda con lo que va tras la última /
        self.fake_sh("file " + name)                         # shell_exec("file " . $nombre): la salida no se devuelve
        return self.send(200, "Fichero «%s» subido. (El servidor no muestra nada más.)" % name)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Dojo de curl: servidor local de retos")
    ap.add_argument("--host", default="127.0.0.1", help="interfaz (por defecto 127.0.0.1: solo tu equipo)")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--quiet", action="store_true", help="no registrar peticiones")
    a = ap.parse_args(argv)
    srv = ThreadingHTTPServer((a.host, a.port), Dojo)
    srv.quiet = a.quiet
    srv.daemon_threads = True
    print("Dojo de curl escuchando en http://%s:%d/  (Ctrl+C para salir)" % (a.host, a.port), flush=True)
    if a.host not in ("127.0.0.1", "localhost", "::1"):
        print("AVISO: escuchas fuera de localhost. Es un servidor vulnerable a propósito.", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
