# Dojo de curl

16 retos con flag para practicar con **tu** curl, no con la simulación del navegador.

```bash
python3 dojo/server.py               # Python 3.8 o posterior, sin instalar nada
python3 dojo/server.py --port 9000   # si el 8080 está ocupado
```

En otra terminal:

```bash
U=http://127.0.0.1:8080
curl -s $U/              # menú
curl -s $U/retos/1       # enunciado del reto 1
curl -s $U/eco           # te devuelve la petición tal y como llega
curl -s -X POST $U/reset # deja el WebDAV como al principio
```

Las flags son las mismas que en la web: pégalas en la sección **Dojo** para sumar puntos.

## Seguridad

- Escucha solo en `127.0.0.1`. Si usas `--host` con otra interfaz, avisa: es un servidor vulnerable a propósito.
- El WebDAV y los ficheros son diccionarios en memoria: no escribe en tu disco.
- La webshell y la inyección de comandos están simuladas: no ejecuta nada en tu equipo.

¿Te atascas? La [guía de curl](../docs/Guia_curl.md) explica cada opción por el sitio de la petición en el que escribe.
