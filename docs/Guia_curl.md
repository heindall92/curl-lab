# Guía de curl: entender dónde va cada cosa

Material de apoyo del [Lab de curl](../README.md). Está pensada para leerse **con la terminal delante**: cada comando se puede lanzar en el lab (`index.html` → *Terminal libre*) o contra el Dojo local con tu curl de Kali. Fuera del lab, úsalo solo en sistemas propios o con autorización por escrito.

> Todas las salidas de esta guía son reales: curl 8.5.0 contra `dojo/server.py`. Las líneas recortadas se marcan con `…`. Para repetirlas:
>
> ```bash
> python3 dojo/server.py          # en una terminal
> U=http://127.0.0.1:8080         # en otra
> ```

## Índice

1. [La idea que lo ordena todo](#1-la-idea-que-lo-ordena-todo)
2. [Dónde va cada opción](#2-dónde-va-cada-opción)
3. [Ver lo que pasa de verdad](#3-ver-lo-que-pasa-de-verdad)
4. [Las comillas de bash](#4-las-comillas-de-bash)
5. [Enviar datos](#5-enviar-datos)
6. [Cookies y sesiones](#6-cookies-y-sesiones)
7. [Autenticación](#7-autenticación)
8. [Subir ficheros](#8-subir-ficheros)
9. [Métodos y WebDAV](#9-métodos-y-webdav)
10. [Rutas y traversal](#10-rutas-y-traversal)
11. [Bucles](#11-bucles)
12. [Ocho errores y su arreglo](#12-ocho-errores-y-su-arreglo)
13. [Método para montar cualquier curl](#13-método-para-montar-cualquier-curl)
14. [Autoevaluación](#14-autoevaluación)
15. [Glosario](#15-glosario)

---

## 1. La idea que lo ordena todo

curl hace una sola cosa: **escribir un texto y enviarlo por la red**. Ese texto, la petición HTTP, tiene siempre tres zonas:

```text
POST /eco HTTP/1.1                                 ← 1. línea de petición: método + ruta
Host: 127.0.0.1:8080                               ← 2. cabeceras, una por línea
Cookie: rol=user
X-Prueba: 1
Content-Type: application/x-www-form-urlencoded
                                                   ← línea en blanco: fin de las cabeceras
q=hola                                             ← 3. cuerpo
```

**Aprender curl es saber qué opción escribe en qué zona.** Ese mismo texto sale de este comando:

```bash
curl -s -b 'rol=user' -H 'X-Prueba: 1' -d 'q=hola' $U/eco
```

| Parte | Qué hace | Por qué |
|---|---|---|
| `curl` | El programa | Es el cliente HTTP |
| `-s` | Quita la barra de progreso | No toca la petición: solo cambia lo que ves |
| `-b 'rol=user'` | Escribe `Cookie: rol=user` | La cookie es una cabecera más |
| `-H 'X-Prueba: 1'` | Escribe esa cabecera tal cual | Para cualquier cabecera sin opción propia |
| `-d 'q=hola'` | Escribe el cuerpo, cambia el método a `POST` y añade `Content-Type` y `Content-Length` | Un formulario web hace justo eso |
| `$U/eco` | Pone la ruta `/eco` y la cabecera `Host` | De la URL salen dos cosas, no una |

**Qué buscar en la salida.** `/eco` te devuelve lo que ha recibido. Compara línea a línea: si algo no aparece ahí, no lo has enviado.

```text
Método: POST
Ruta: /eco
Cabeceras:
  Host: 127.0.0.1:8080
  User-Agent: curl/8.5.0
  Accept: */*
  Cookie: rol=user
  X-Prueba: 1
  Content-Length: 6
  Content-Type: application/x-www-form-urlencoded
Cuerpo (6 bytes):
q=hola
```

---

## 2. Dónde va cada opción

| Quieres poner algo en… | Opción | Ejemplo |
|---|---|---|
| **La URL** (tras `?`) | escribirlo, o `-G` + `--data-urlencode` | `curl -s -G --data-urlencode 'q=a b' $U/eco` |
| **El método** | `-X`, `-I` (HEAD) | `curl -s -X DELETE $U/dav/x.txt` |
| **Una cabecera** | `-H` | `-H 'X-Forwarded-For: 127.0.0.1'` |
| **User-Agent / Referer** | `-A` / `-e` | `-A 'Mozilla/5.0'` |
| **Cookie enviada** | `-b` | `-b 'sesion=abc'` o `-b jar.txt` |
| **Usuario y clave** | `-u` | `-u 'admin:clave'` |
| **El cuerpo: formulario** | `-d`, `--data-urlencode` | `-d 'usuario=james'` |
| **El cuerpo: JSON** | `--json` (curl ≥ 7.82) o `-H` + `-d` | `--json '{"a":1}'` |
| **El cuerpo: fichero en formulario** | `-F` | `-F 'file=@foto.png'` |
| **El cuerpo: fichero en crudo (PUT)** | `-T` | `curl -T shell.php $U/dav/` |

Y estas **no cambian lo que envías**, solo lo que ves o guardas:

| Opción | Para qué |
|---|---|
| `-s` | Silencio: imprescindible al encadenar con `\|` |
| `-i` | Muestra también las cabeceras de la respuesta |
| `-v` | Muestra la petición (`>`) y la respuesta (`<`) |
| `-o fichero` / `-O` | Guarda el cuerpo con el nombre que digas / con el nombre remoto |
| `-w '%{http_code}\n'` | Imprime datos de la transferencia |
| `-c jar.txt` | **Guarda** las cookies recibidas |

---

## 3. Ver lo que pasa de verdad

| Necesitas ver… | Usa |
|---|---|
| Solo el cuerpo | `curl -s URL` |
| Cabeceras de respuesta y cuerpo | `curl -si URL` |
| Lo que tú envías | `curl -sv URL` |
| Cada byte del cuerpo que envías | `curl -s --trace-ascii - URL` |
| Solo el código | `curl -s -o /dev/null -w '%{http_code}\n' URL` |

### `-i` no es `-I`

`-i` hace la petición normal y te enseña las cabeceras. `-I` **cambia el método a HEAD**: es otra petición, y el servidor puede contestar distinto. Con el reto 01 del Dojo:

```bash
curl -sI $U/r01
```

```text
HTTP/1.1 200 OK
…
X-Pista: Has hecho HEAD (-I). La flag solo se envia en GET. Usa -i (minuscula).
```

### `-v` escribe en stderr

La tubería `|` solo pasa **stdout**, y `-v` escribe en **stderr**. Por eso esto parece no filtrar nada:

```bash
curl -sv $U/eco | grep '^>'          # mal: grep no recibe las líneas de -v
curl -sv $U/eco 2>&1 | grep '^>'     # bien: 2>&1 junta stderr con stdout
```

---

## 4. Las comillas de bash

La mitad de los errores «de curl» son de bash: **bash lee el comando antes que curl** y puede cambiarlo.

| Escribes | Bash entiende | Úsalo cuando |
|---|---|---|
| `'texto $x ; "y"'` | Literal, sin tocar nada | Payloads, hashes, PHP, JSON |
| `"texto $x"` | Sustituye `$x` por su valor | Quieres meter una variable (bucles) |
| `"texto \$x"` | `\` escapa el `$`: queda literal | Necesitas dobles y un `$` literal |
| `'it'"'"'s'` | Cierra, mete `'` entre dobles, reabre | Una comilla simple dentro de simples |

La prueba. Mismo payload, distintas comillas:

```bash
curl -s -d "p=<?php system($_GET['c']); ?>" $U/eco     # dobles
```

```text
Cuerpo (25 bytes):
p=<?php system(['c']); ?>
```

```bash
curl -s -d 'p=<?php system($_GET["c"]); ?>' $U/eco     # simples
```

```text
Cuerpo (30 bytes):
p=<?php system($_GET["c"]); ?>
```

**Qué buscar.** Los bytes: 25 contra 30. Bash sustituyó `$_GET` por nada y la webshell llegó rota, sin ningún mensaje de error.

> **Regla:** comillas simples siempre, salvo que necesites una variable dentro.

La URL también se entrecomilla si lleva `&`: sin comillas, bash corta el comando ahí y lo manda a segundo plano.

```bash
curl -s 'http://127.0.0.1:8080/eco?a=1&b=2'
```

---

## 5. Enviar datos

### `-d` no codifica

En un formulario, `&` separa campos, `=` separa nombre y valor, `+` es un espacio y `%` empieza un código. Si tu **valor** los lleva, hay que codificarlos, y `-d` no lo hace:

| Comando | Cuerpo que sale | Lo que entiende el servidor |
|---|---|---|
| `-d 'q=a&b=c'` | `q=a&b=c` | **Dos** campos: `q=a` y `b=c` |
| `--data-urlencode 'q=a&b=c d+e'` | `q=a%26b%3Dc+d%2Be` | **Un** campo: `a&b=c d+e` |

> **Regla:** valor simple, `-d`. Valor con símbolos (SQLi, XSS, contraseñas), `--data-urlencode`.

### Lo mismo, pero en la URL: `-G`

`-G` coge lo que iría en el cuerpo y lo pone tras `?`, con método GET:

```bash
curl -s -G --data-urlencode "filtro=' OR '1'='1' -- -" $U/eco
```

```text
Método: GET
Ruta: /eco?filtro=%27+OR+%271%27%3d%271%27+--+-
```

Aquí las comillas son dobles porque el payload lleva simples y no lleva ningún `$`.

### JSON

`-d` por sí solo anuncia `application/x-www-form-urlencoded` aunque el cuerpo sea JSON, y muchas API lo rechazan. Dos formas correctas:

```bash
curl -s -H 'Content-Type: application/json' -d '{"a":1}' $U/eco
curl -s --json '{"a":1}' $U/eco      # curl 7.82 o posterior; pone también Accept
```

En JSON, `true` es un booleano y `"true"` es un texto. En una asignación masiva esa diferencia decide si funciona.

### Desde un fichero

`-d @datos.txt` lee el fichero pero **quita los saltos de línea**. `--data-binary @datos.txt` lo manda intacto.

---

## 6. Cookies y sesiones

| Opción | Dirección | Qué hace |
|---|---|---|
| `-b 'k=v'` | Tú → servidor | Envía esa cookie |
| `-b jar.txt` | Fichero → servidor | Lee las cookies del fichero y las envía |
| `-c jar.txt` | Servidor → fichero | Guarda las cookies que has recibido |

Truco: si el valor de `-b` lleva `=`, es una cookie; si no, es un **fichero**.

El flujo de una sesión (reto 12 del Dojo):

```bash
curl -s -i -c jar.txt -d 'usuario=james' -d 'clave=password1' $U/r12/login
```

```text
HTTP/1.1 200 OK
…
Set-Cookie: session=0a46df0928ce84ea; Path=/r12; HttpOnly
```

```bash
curl -s -b jar.txt -c jar.txt $U/r12/panel
```

```text
Panel. Te doy una segunda cookie 'paso'. Ve a /r12/flag con AMBAS.
```

| Parte | Qué hace | Por qué |
|---|---|---|
| `-b jar.txt` | Envía lo guardado en el paso anterior | Sin esto eres un desconocido |
| `-c jar.txt` | Guarda además lo nuevo | El panel da una segunda cookie; sin `-c` la pierdes |

> **Regla:** en un flujo de varios pasos, `-b jar.txt -c jar.txt` siempre juntos.

### CSRF: tres pasos

El token va atado a tu sesión, así que el GET y el POST tienen que usar el mismo tarro.

```bash
T=$(curl -s -b jar.txt -c jar.txt $U/csrf/form | grep -oP 'name="_token" value="\K[^"]+')
curl -s -b jar.txt --data-urlencode "_token=$T" --data-urlencode 'email=yo@test.local' $U/csrf/perfil
```

`$( )` ejecuta y guarda la salida. En `grep -oP`, `-o` imprime solo lo que coincide y `\K` descarta lo anterior. Aquí sí hacen falta comillas dobles: quieres que bash ponga el valor de `$T`.

---

## 7. Autenticación

`-u` no envía la contraseña cifrada, solo codificada en base64:

```bash
curl -s -u 'admin:Tr0pic@l$un' $U/eco
```

```text
Authorization: Basic YWRtaW46VHIwcGljQGwkdW4=
```

```bash
echo YWRtaW46VHIwcGljQGwkdW4= | base64 -d
```

```text
admin:Tr0pic@l$un
```

**Compruébalo así cuando recibas un `401`.** Con comillas dobles, la cabecera era `YWRtaW46VHIwcGljQGw=`, que descodificada es `admin:Tr0pic@l`: bash se había comido `$un`.

| Mecanismo | Cómo se envía |
|---|---|
| Basic Auth | `-u 'usuario:clave'` |
| Token Bearer | `-H 'Authorization: Bearer TOKEN'` |
| Sesión de una web | Cookie: `-b jar.txt` |
| Clave de API | La cabecera que diga la API: `-H 'X-Api-Key: …'` |

Un `401` significa «no sé quién eres»; un `403`, «sé quién eres, o me da igual, y no puedes».

---

## 8. Subir ficheros

```bash
curl -s -F 'file=@foto.png' $U/subir
```

`-F` monta un formulario *multipart*. En su valor, el `;` **separa atributos**:

| Trozo | Qué es |
|---|---|
| `file=` | Nombre del campo; tiene que ser el que espera el servidor |
| `@foto.png` | Fichero de tu disco |
| `;filename=x.php` | El nombre que verá el servidor |
| `;type=image/png` | El `Content-Type` de esa parte |

Por eso un nombre con `;` dentro se corta:

| Comando | Lo que recibe el servidor |
|---|---|
| `-F 'file=@/etc/hostname;filename=x;id.png'` | `filename="x"` |
| `-F 'file=@/etc/hostname;filename="x;id.png"'` | `filename="x;id.png"` |

Las comillas dobles protegen el `;` de **curl**; las simples de fuera lo protegen de **bash**. Hacen falta las dos.

`-T` es distinto: manda el fichero en crudo con `PUT`, sin formulario. Es lo que usa WebDAV.

---

## 9. Métodos y WebDAV

`-X` solo cambia la palabra del método. Con `-d` **sobra** `-X POST`: ya es POST. Además, con `-L` obliga a repetir ese método en cada redirección.

| Método | Comando | Para qué |
|---|---|---|
| `OPTIONS` | `curl -si -X OPTIONS $U/dav/` | Qué métodos dice aceptar |
| `PROPFIND` | `curl -s -X PROPFIND -H 'Depth: 1' $U/dav/` | Listar, ocultos incluidos |
| `PUT` | `curl -s -T shell.php $U/dav/` | Subir |
| `COPY` / `MOVE` | `curl -s -X COPY -H "Destination: $U/dav/b.txt" $U/dav/a.txt` | Copiar o renombrar en el servidor |
| `DELETE` | `curl -si -X DELETE $U/dav/b.txt` | Borrar |

`COPY` y `MOVE` llevan **dos** URL: el destino en la cabecera y el origen al final. Si olvidas la segunda:

```text
curl: (2) no URL specified
```

`Allow` es lo que el servidor **dice**. En el Dojo no aparece `PUT` y, sin embargo, funciona. Pruébalo siempre, dentro del alcance autorizado.

---

## 10. Rutas y traversal

curl limpia los `../` **antes de enviar**:

| Comando | Ruta que llega |
|---|---|
| `curl -s $U/eco/../x` | `/x` |
| `curl -s --path-as-is $U/eco/../x` | `/eco/../x` |

Si el traversal va en la **ruta**, añade `--path-as-is`. Si va en un **parámetro** (`?f=../../etc/passwd`), no hace falta: curl no toca lo que hay tras `?`.

---

## 11. Bucles

```bash
for i in $(seq -w 0 99); do
  c=$(curl -s -o /dev/null -w '%{http_code}' "$U/otp?codigo=$i")
  [ "$c" = 200 ] && echo "$i" && break
done
```

| Parte | Qué hace | Por qué |
|---|---|---|
| `seq -w 0 99` | `00, 01 … 99` | `-w` rellena con ceros: `7` y `07` no son lo mismo |
| `-o /dev/null` | Tira el cuerpo | Solo interesa el código |
| `-w '%{http_code}'` | Imprime el código | Es lo que comparas |
| `"$U/otp?codigo=$i"` | Comillas **dobles** | Quieres que `$i` se sustituya |

Si todos los intentos dan `200`, compara otra cosa: el tamaño (`%{size_download}`) o un texto con `grep`.

---

## 12. Ocho errores y su arreglo

Del 2 al 5 ocurrieron en un CTF real; los demás son los tropiezos más frecuentes al empezar.

| # | Síntoma | Causa | Arreglo |
|---|---|---|---|
| 1 | `401` con la contraseña correcta | `$` dentro de comillas dobles | Comillas simples |
| 2 | `401` con el email | Basic Auth usa el usuario de `.htpasswd`, no el de la aplicación | Averigua de qué almacén sale el usuario |
| 3 | `no URL specified` | `COPY` sin la URL de origen | Destino en `Destination`, origen al final |
| 4 | El nombre del fichero llega cortado | `;` sin comillas dobles dentro de `-F` | `filename="x;y"` |
| 5 | «`PUT` no está permitido» sin haberlo probado | Fiarse de `Allow` | Probarlo |
| 6 | La webshell se sube y no hace nada | Bash vació `$_GET` | Comillas simples y comprobar los bytes |
| 7 | El paso 3 de un login falla | Falta `-c` en el paso 2 | `-b jar.txt -c jar.txt` |
| 8 | `grep` no encuentra las líneas de `-v` | Van por stderr | `2>&1` antes de la tubería |

---

## 13. Método para montar cualquier curl

1. **¿A dónde?** La URL, entre comillas si lleva `?` o `&`.
2. **¿Qué método?** Si envías cuerpo con `-d`, `-F` o `-T`, ya está decidido.
3. **¿Quién soy?** Nada, `-u`, `-b` o una cabecera `Authorization`.
4. **¿Qué envío y en qué formato?** Formulario, JSON o fichero.
5. **¿Qué necesito ver?** `-s`, y luego `-i`, `-v` o `-w`.
6. **¿Falla?** Cambia la URL por `$U/eco` y mira qué sale de verdad. Después pregúntate **qué falta**, **qué sobra** y **qué está en el sitio equivocado**.

El paso 6 es el importante: no adivines, míralo.

---

## 14. Autoevaluación

Escribe la respuesta antes de abrirla en [las soluciones](#soluciones).

1. ¿Qué tres cosas cambia `-d` en la petición?
2. Quieres enviar la contraseña `a&b$c` en el campo `clave`. ¿Qué comando?
3. ¿Por qué `curl -I` puede no enseñar una cabecera que `curl -i` sí enseña?
4. ¿Qué diferencia hay entre `-b jar.txt` y `-c jar.txt`?
5. `curl -s -X POST -d 'a=1' URL`: ¿qué sobra?
6. ¿Por qué `curl URL/../../etc/passwd` no prueba un traversal?
7. ¿Qué dos juegos de comillas necesita `filename=x;id.png` y contra quién protege cada uno?
8. Recibes `401`. ¿Cómo compruebas qué credenciales has enviado?

### Soluciones

1. El método pasa a `POST`, aparece `Content-Type: application/x-www-form-urlencoded` con su `Content-Length`, y se escribe el cuerpo.
2. `curl -s --data-urlencode 'clave=a&b$c' URL`: simples por el `$` y codificado por el `&`.
3. Porque `-I` hace `HEAD`, que es otra petición, y el servidor puede responder distinto.
4. `-b` lee y envía; `-c` guarda lo recibido.
5. `-X POST`: `-d` ya lo implica.
6. Porque curl resuelve los `../` antes de enviar. Falta `--path-as-is`.
7. Dobles alrededor del nombre, contra curl; simples alrededor de todo, contra bash.
8. Con `-v`, copiando la cabecera `Authorization` y pasándola por `base64 -d`.

---

## 15. Glosario

| Término | Significado |
|---|---|
| **Cabecera** | Línea `Nombre: valor` con información sobre la petición o la respuesta |
| **Cuerpo** | Los datos que van tras la línea en blanco |
| **Query string** | Lo que va en la URL detrás de `?` |
| **Codificación URL** | Escribir un símbolo como `%` y su código: `&` es `%26` |
| **Multipart** | Cuerpo dividido en partes, para enviar ficheros en un formulario |
| **Cookie jar** | Fichero donde curl guarda y lee cookies |
| **stdout / stderr** | Las dos salidas de un programa: resultado y mensajes |
| **Token CSRF** | Valor secreto del formulario que demuestra que la petición sale de esa web |
| **WebDAV** | Extensión de HTTP para gestionar ficheros con `PUT`, `COPY`, `MOVE`… |

Ahora practica: [98 ejercicios](Ejercicios_curl.md) y, solo después de intentarlos, [sus soluciones](Soluciones_curl.md).
