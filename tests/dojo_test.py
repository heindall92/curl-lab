#!/usr/bin/env python3
"""El Dojo sobre UNA conexión HTTP reutilizada, como hace curl con varias URL. Uso: python3 tests/dojo_test.py"""
import http.client
import os
import sys
import threading
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dojo"))
import server  # noqa: E402

FORM = {"Content-Type": "application/x-www-form-urlencoded"}


class Dojo(unittest.TestCase):
    def setUp(self):
        self.srv = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Dojo)
        self.srv.quiet = True
        self.srv.daemon_threads = True
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.c = http.client.HTTPConnection("127.0.0.1", self.srv.server_port, timeout=5)
        self.req("POST", "/reset")

    def tearDown(self):
        self.c.close()
        self.srv.shutdown()
        self.srv.server_close()

    def req(self, method, path, body=None, headers=None):
        self.c.request(method, path, body, headers or {})
        r = self.c.getresponse()
        return r.status, r.read()

    def test_cada_peticion_tiene_su_cuerpo(self):
        self.assertIn(b"uno=1", self.req("POST", "/eco", "uno=1", FORM)[1])
        out = self.req("POST", "/eco", "dos=22", FORM)[1]
        self.assertIn(b"dos=22", out)
        self.assertNotIn(b"uno=1", out)
        self.assertIn(b"(0 bytes)", self.req("GET", "/eco")[1])

    def test_un_rechazo_no_deja_el_cuerpo_en_la_conexion(self):
        self.assertEqual(self.req("POST", "/r06", "filtro=x", FORM)[0], 405)
        self.assertIn("Método: GET\n".encode(), self.req("GET", "/eco")[1])

    def test_put_crea_reemplaza_y_devuelve_el_fichero_exacto(self):
        self.assertEqual(self.req("PUT", "/dav/a.bin", b"sin salto")[0], 201)
        self.assertEqual(self.req("PUT", "/dav/a.bin", b"\x00otro")[0], 204)
        self.assertEqual(self.req("GET", "/dav/a.bin"), (200, b"\x00otro"))

    def test_content_length_invalido(self):
        self.assertEqual(self.req("POST", "/eco", None, {"Content-Length": "abc"})[0], 400)


if __name__ == "__main__":
    unittest.main()
