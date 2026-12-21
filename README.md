<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/heroe-oscuro.webp"/>
    <img src="docs/assets/heroe-claro.webp" alt="Lab de curl: un pangolín enroscado con escamas azules y verdes. Teclea el comando y mira qué línea de la petición pone cada pieza." width="100%"/>
  </picture>
</p>

<p align="center">
  <b>Laboratorio de <code>curl</code> en el navegador: 98 ejercicios en los que tecleas tú el comando, ves la petición que sale y a qué línea va cada pieza; un Dojo de 16 retos para tu curl real, y 16 casos guiados más 100 tareas de auditoría sobre el OWASP Top 10 y la metodología WSTG.</b>
</p>

<p align="center">
  <a href="https://curl-lab-heindall92.vercel.app"><img alt="Abrir el Lab de curl" src="https://img.shields.io/badge/ABRIR-curl--lab--heindall92.vercel.app-4C8DFF?style=for-the-badge"/></a>
  <a href="index.html"><img alt="Descargar index.html y abrirlo sin instalar nada" src="https://img.shields.io/badge/O%20DESCARGA-index.html%20%C2%B7%20sin%20instalar%20nada-2F6FE0?style=for-the-badge"/></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/LICENCIA-MIT-4169A1?style=flat"/></a>
  <img alt="Versión 2.0.0" src="https://img.shields.io/badge/versi%C3%B3n-2.0.0-4C8DFF?style=flat"/>
  <img alt="OWASP Top 10 2021" src="https://img.shields.io/badge/OWASP-Top%2010%3A2021-1679A7?style=flat"/>
  <img alt="Metodología WSTG" src="https://img.shields.io/badge/metodolog%C3%ADa-WSTG-7B4FD1?style=flat"/>
  <img alt="Ruta eWPT" src="https://img.shields.io/badge/ruta-eWPT-E07B39?style=flat"/>
  <img alt="98 ejercicios tecleados y 16 retos" src="https://img.shields.io/badge/98%20ejercicios-16%20retos-4C8DFF?style=flat"/>
  <img alt="axe-core: 0 violaciones" src="https://img.shields.io/badge/axe--core-0%20violaciones-2E8B57?style=flat"/>
  <img alt="Interfaz ES/EN" src="https://img.shields.io/badge/UI-ES%20%2F%20EN-2E8B57?style=flat"/>
  <img alt="Offline, 0 peticiones a terceros" src="https://img.shields.io/badge/offline%20%C2%B7%20peticiones-0-2E8B57?style=flat"/>
  <img alt="Iconos Lucide" src="https://img.shields.io/badge/iconos-Lucide-F56565?style=flat&logo=lucide&logoColor=white"/>
</p>

<p align="center">
  <img src="shots/05-light-en.png" alt="Portada del Lab de curl en modo claro: el menú lateral, el siguiente paso y los módulos de práctica con su progreso" width="880"/>
</p>

> **Aviso.** Material de estudio y **simulación**. Todo ocurre dentro del navegador: ningún comando sale a Internet ni ataca ningún sistema real. Pensado para preparar la certificación **eWPT**.

Para soltarse con `curl` en explotación web hay que lanzar muchas cadenas, y cuando un objetivo necesita cinco o seis pasos encadenados es fácil perderse. El Lab de curl reúne **16 ejercicios guiados** y **10 auditorías** sobre objetivos de laboratorio inventados, y sobre todo **98 ejercicios** en los que escribes tú cada comando en una terminal que imita bash y curl 8.5. Con él practicas:

- la mecánica de `curl`: cookies (`-c`/`-b`), método (`-X`), cabeceras (`-H`), cuerpo (`--data-urlencode`), `-G`, `-L`, `-o`, `-I` y el `grep -oP` que caza la flag;
- el flujo CSRF que confunde a todo el mundo: `GET` → extraer `_token` → `POST`;
- el OWASP Top 10 en la práctica: SSRF/LFI, IDOR, escalada de privilegios, XXE, path traversal, subida de ficheros, lógica de negocio, XSS, SQLi, condición de carrera, CSRF y confusión de guard;
- la metodología **WSTG** de principio a fin en el modo Auditoría, sin pistas, montando tú las cadenas;
- las ayudas del analista: glosario, chuleta de `curl`, referencia rápida de WSTG y buscador con `Ctrl + K`.

Son **98 ejercicios de práctica + 16 retos del Dojo + 16 casos guiados + 100 tareas de auditoría (10 × 10)**; los casos y las tareas llevan **flag de usuario y flag de root** en formato `FLAG{...}`. Funciona en el navegador, sin servidor, sin cuenta y sin conexión: es **un solo archivo HTML**, y tu progreso no sale del equipo.

<div align="center">

## `$ cat curl-lab.yaml`

<table>
  <thead>
    <tr>
      <th colspan="2" align="left"><code>curl-lab:~$ cat curl-lab.yaml</code></th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td width="50%" valign="top"><code>├─ ◈ contenido:</code><br><br>
        <sub><code>98 ejercicios tecleados · 16 retos del Dojo · 16 casos guiados · 10 auditorías · 100 tareas WSTG · 2 flags por ejercicio</code></sub>
      </td>
      <td width="50%" valign="top"><code>├─ ⌕ metodología:</code><br><br>
        <sub><code>OWASP Top 10:2021 · WSTG (INFO, CONF, IDNT, ATHN, ATHZ, SESS, INPV, ERRH/CRYP, BUSL, CLNT) · CWE · CVSS v3.1</code></sub>
      </td>
    </tr>
    <tr>
      <td valign="top"><code>├─ ✦ aplicación:</code><br><br>
        <sub><code>HTML · CSS · JavaScript · ES/EN · claro/oscuro · 8 acentos · iconos Lucide</code></sub>
      </td>
      <td valign="top"><code>├─ ⚙ build:</code><br><br>
        <sub><code>Python (gen/build.py + gen/assemble.py) → index.html con CSS y JS en línea</code></sub>
      </td>
    </tr>
    <tr>
      <td valign="top"><code>├─ ◉ pruebas:</code><br><br>
        <sub><code>98 ejercicios resueltos tecleando · salida comparada con curl real · axe-core 0 violaciones</code></sub>
      </td>
      <td valign="top"><code>╰─ ⌁ seguridad:</code><br><br>
        <sub><code>offline · simulación · cero peticiones de red · progreso solo en localStorage</code></sub>
      </td>
    </tr>
  </tbody>
  <tfoot>
    <tr>
      <td colspan="2"><code>version: 2.0.0&nbsp;&nbsp;·&nbsp;&nbsp;OWASP: Top 10:2021&nbsp;&nbsp;·&nbsp;&nbsp;niveles: Aprendiz → Maestro OWASP&nbsp;&nbsp;·&nbsp;&nbsp;licencia: MIT</code></td>
    </tr>
  </tfoot>
</table>

</div>

---

## Índice

- [Cómo se usa](#-cómo-se-usa)
- [Mapa mental](#-mapa-mental)
- [Práctica: tecleas tú](#-práctica-tecleas-tú)
- [Dojo con tu curl real](#-dojo-con-tu-curl-real)
- [Las dos partes de lectura](#-las-dos-partes-de-lectura)
- [Cómo se corrige](#-cómo-se-corrige)
- [Ayudas del analista](#-ayudas-del-analista)
- [Capturas](#-capturas)
- [Movimiento y diseño](#-movimiento-y-diseño)
- [Arranque rápido](#-arranque-rápido)
- [Arquitectura](#-arquitectura)
- [Pruebas](#-pruebas)
- [Privacidad y seguridad](#-privacidad-y-seguridad)
- [Estructura](#-estructura)
- [Licencia](#-licencia)
- [Autor](#-autor)

---

## <img src="docs/assets/icons/route.svg" width="20" height="20" valign="middle"/> Cómo se usa

1. **Empieza por Práctica.** Lees el enunciado, tecleas el comando y miras qué petición ha salido. Si te atascas, tienes la [guía de curl](docs/Guia_curl.md).
2. **Pasa al Dojo.** 16 retos sin pistas, en la web o con el curl de tu Kali.
3. **Haz los casos guiados.** Están agrupados por categoría OWASP. Cada uno trae el escenario (endpoint, OWASP, CWE, CVSS), el objetivo y la **cadena de `curl` paso a paso**, con un botón de copiar y la explicación de cada comando.
4. **Mira el terminal simulado.** Debajo de la cadena sale la respuesta (offline) con la flag dentro, resaltada en verde.
5. **Entrega las flags.** Pega la **flag de usuario** y la **flag de root** (`FLAG{...}`). Al acertarlas suman XP y el reto se marca en verde.
6. **Salta al modo Auditoría.** Elige una de las 10 auditorías y resuelve sus 10 tareas **sin pistas paso a paso**: montas tú la cadena y, si te atascas, abres «Pista» o «Mostrar solución».

## <img src="docs/assets/icons/brain-circuit.svg" width="20" height="20" valign="middle"/> Mapa mental

```mermaid
mindmap
  root((Lab de curl))
    Practica
      98 ejercicios tecleados
      Pieza a pieza hasta la peticion
      Que falta y que sobra
    Dojo
      16 retos con flag
      Navegador o curl real
    Fundamentos de curl
      Cookies -c y -b
      Metodo -X y cabeceras -H
      --data-urlencode y -G
      Flujo CSRF GET token POST
      grep -oP para la flag
    16 ejercicios guiados
      Agrupados por OWASP Top 10
      Cadena paso a paso
      Terminal simulado
      Flag de usuario y de root
    Modo Auditoria
      10 objetivos distintos
      10 tareas por auditoria
      Metodologia WSTG
      Sin pistas paso a paso
    Gamificacion
      XP y niveles
      Aprendiz a Maestro OWASP
      Insignias en verde
    Garantias
      Un solo HTML sin conexion
      Simulacion, nada real
      ES e EN, claro y oscuro
      axe-core 0 violaciones
```

## <img src="docs/assets/icons/terminal.svg" width="20" height="20" valign="middle"/> Práctica: tecleas tú

98 ejercicios en 13 módulos, de la primera petición a cadenas de CTF: `-v` y redirecciones, cabeceras, datos, comillas de bash, JSON, autenticación, cookies, `-F`, WebDAV, traversal y bucles.

- **Tu comando, pieza a pieza.** Mientras escribes, cada trozo dice qué es. Al ejecutar, tocas una pieza y se enciende la línea de la petición que ha puesto.
- **Heurística, no comparación de texto.** Se corrige la petición que salió, así que valen todas las formas correctas. Si fallas, te dice qué **falta**, qué **sobra** o qué va en otro sitio, y las pistas se abren por pasos.
- **Analizar comandos.** Sueltas un `.sh`, tu historial o las notas de un CTF y revisa cada `curl`: comillas que pierden un `$`, `;` sueltos en `-F`, JSON sin `Content-Type`…
- **Plan de estudio.** Un calendario para repartir los módulos y ver los días con actividad.

Material para leer o imprimir: [guía de curl](docs/Guia_curl.md) ([PDF](docs/Guia_curl.pdf)), [enunciados](docs/Ejercicios_curl.md) ([PDF](docs/Ejercicios_curl.pdf)) y [soluciones](docs/Soluciones_curl.md) ([PDF](docs/Soluciones_curl.pdf)).

## <img src="docs/assets/icons/target.svg" width="20" height="20" valign="middle"/> Dojo con tu curl real

Un servidor local en Python, sin dependencias, con las mismas 16 flags que la web:

```bash
python3 dojo/server.py                 # solo escucha en 127.0.0.1:8080
U=http://127.0.0.1:8080; curl -s $U/   # en otra terminal
```

Más detalle en [dojo/README.md](dojo/README.md).

## <img src="docs/assets/icons/list-checks.svg" width="20" height="20" valign="middle"/> Las dos partes de lectura

| | Parte | Contenido |
|---|---|---|
| <img src="docs/assets/icons/terminal.svg" width="18"/> | **A · Ejercicios guiados** | 16 vulnerabilidades, una por ejercicio, agrupadas por OWASP Top 10:2021. Escenario, objetivo, cadena de `curl` explicada comando a comando, terminal simulado y nota de remediación. Incluye el módulo de fundamentos de `curl`. |
| <img src="docs/assets/icons/target.svg" width="18"/> | **B · Modo Auditoría** | 10 auditorías independientes de objetivos ficticios distintos (banca, salud, logística, campus, inmobiliaria, reparto, documentos, entradas, fitness, sede electrónica). Cada una con 10 tareas, **una por familia WSTG**, sin pistas paso a paso. |

**Temas cubiertos (Parte A):** SSRF + LFI (`/.env`), IDOR de facturas, escalada de rol (mass assignment), XXE, path traversal de lectura y de escritura, subida de ficheros sin restricción, lógica de negocio (saldo sin pago, cantidad fraccionaria), XSS almacenado y reflejado, SQLi con UNION, condición de carrera (TOCTOU), CSRF, confusión de guard y validación asimétrica.

**Familias WSTG (Parte B):** INFO (recopilación), CONF (configuración), IDNT (identidades), ATHN (autenticación), ATHZ (autorización), SESS (sesiones), INPV (validación de entradas), ERRH/CRYP (errores y criptografía), BUSL (lógica de negocio) y CLNT (lado cliente).

## <img src="docs/assets/icons/flag.svg" width="20" height="20" valign="middle"/> Cómo se corrige

Los ejercicios de **Práctica** se corrigen solos al ejecutar el comando. Cada caso guiado y cada tarea de auditoría pide **dos flags** en formato `FLAG{...}`:

- **Flag de usuario** — el objetivo básico (p. ej. leer `/etc/passwd`, reflejar un `<script>`, descargar tu propia factura).
- **Flag de root** — el objetivo encadenado o escalado (p. ej. leer el `.env`, llegar a `/admin/mantenimiento`, volcar la base de datos con `UNION SELECT`).

Las flags son deterministas y aparecen dentro del terminal simulado. Al meterlas bien suman **XP** y el reto se marca en verde. Subes de nivel: **Aprendiz → Explorador → Analista Jr → Pentester → Red Teamer → Maestro OWASP**. El progreso (flags, XP) se guarda en `localStorage` y se puede reiniciar.

## <img src="docs/assets/icons/compass.svg" width="20" height="20" valign="middle"/> Ayudas del analista

- **Buscador `Ctrl + K`** sobre práctica, casos, auditorías y referencias.
- **Glosario** de términos (SSRF, IDOR, XXE, TOCTOU, WSTG…).
- **Chuleta de `curl`** con los flags más usados.
- **Referencia rápida de WSTG** con las 10 familias de pruebas.
- **ES/EN**, tema **claro/oscuro** y 8 acentos.

## <img src="docs/assets/icons/image.svg" width="20" height="20" valign="middle"/> Capturas

<table>
<tr>
<td width="50%"><img src="shots/08-practice.png" alt="Ejercicio de práctica: la terminal, las piezas del comando y la petición con la línea de la cookie encendida"/><br/><sub><b>Práctica</b> · tocas <code>-b</code> y se enciende su línea</sub></td>
<td width="50%"><img src="shots/09-analyze.png" alt="Informe del analizador con los avisos de cada comando curl"/><br/><sub><b>Analizar comandos</b> · qué falta y qué sobra en tus notas</sub></td>
</tr>
<tr>
<td width="50%"><img src="shots/02-exercise.png" alt="Ejercicio guiado con la cadena de curl paso a paso y el terminal simulado"/><br/><sub><b>Caso guiado</b> · cadena de <code>curl</code> paso a paso y terminal simulado</sub></td>
<td width="50%"><img src="shots/04-audit-task.png" alt="Tarea de auditoría con pista y solución plegables"/><br/><sub><b>Tarea de auditoría</b> · brief, «Pista» y «Mostrar solución» plegables</sub></td>
</tr>
<tr>
<td><img src="shots/03-audit-list.png" alt="Lista de las 10 auditorías con su progreso"/><br/><sub><b>Modo Auditoría</b> · 10 objetivos distintos con su progreso</sub></td>
<td><img src="shots/05-light-en.png" alt="Portada en inglés y modo claro"/><br/><sub><b>Inglés y modo claro</b> · interruptores ES|EN y claro|oscuro</sub></td>
</tr>
<tr>
<td colspan="2"><img src="shots/01-home-dark.png" alt="Portada en modo oscuro"/><br/><sub><b>Modo oscuro</b> · la misma portada con el tema oscuro</sub></td>
</tr>
</table>

<p align="center">
  <img src="shots/06-mobile.png" alt="Inicio en el móvil" width="260"/>
  &nbsp;&nbsp;
  <img src="shots/07-mobile-menu.png" alt="Menú lateral en el móvil" width="260"/>
  <br/><sub><b>Móvil</b> · portada y menú lateral que entra desde el lado (se cierra tocando fuera)</sub>
</p>

## <img src="docs/assets/icons/wand-sparkles.svg" width="20" height="20" valign="middle"/> Movimiento y diseño

**¿Por qué un pangolín?** Se enrosca (*to curl up*), y sus escamas encajan como las piezas de un comando: método, cabeceras, cookies y cuerpo, cada una en su sitio. Las ilustraciones y el logo se generaron con ChatGPT (ver [NOTICE](NOTICE)).

| Pieza | Comportamiento |
|---|---|
| Entrada de contenido | Entra con `ease-out` y una leve subida; las listas aparecen escalonadas. |
| Botones | Se hunden al pulsarlos (entre el 94 % y el 97 % de su tamaño). |
| Terminal y bloques de código | Monoespaciados y oscuros, con botón de copiar que confirma en verde. |
| Nivel y XP | La barra de XP se rellena con una transición suave al sumar puntos. |
| Movimiento reducido | Con `prefers-reduced-motion` se quitan los desplazamientos y los bucles; solo quedan los fundidos que ayudan a entender. |

Oscuro casi negro frío (`#0e1116` / `#171b22`) o claro gris perla (`#f3f5f8` / `#ffffff`), con **un solo acento** (cian por defecto, 8 a elegir) y las recompensas en **verde**. Sombras suaves, sin bordes ni barras laterales de acento, sin rejillas de fondo y contraste de texto AA comprobado con axe-core. Iconos de **Lucide**. El interruptor de tema, el buscador, la zona de arrastre, las tarjetas de tareas, el calendario y las pestañas están adaptados de [Pin UI](https://github.com/shadcn-labs/Pin-UI) (MIT, ver [NOTICE](NOTICE)).

## <img src="docs/assets/icons/rocket.svg" width="20" height="20" valign="middle"/> Arranque rápido

**En línea:** [curl-lab-heindall92.vercel.app](https://curl-lab-heindall92.vercel.app).

**En local, sin instalar nada:** descarga [`index.html`](index.html) y ábrelo en el navegador. Es la aplicación completa en un fichero, y funciona sin conexión.

**Para reconstruirlo** (Python 3):

```bash
git clone https://github.com/heindall92/curl-lab.git
cd curl-lab/gen
python3 build.py       # genera data.json (contenido + flags deterministas)
python3 assemble.py    # ensambla ../index.html con CSS y JS en línea
cd .. && node gen/docs.cjs   # enunciados y soluciones en docs/
```

## <img src="docs/assets/icons/network.svg" width="20" height="20" valign="middle"/> Arquitectura

- **Un solo HTML.** Todo el CSS y el JavaScript van en línea en `index.html`; no hay dependencias en tiempo de ejecución ni peticiones de red.
- **Contenido generado.** Los ejercicios y las auditorías se definen en `gen/content.py` y `gen/audits.py`; `gen/build.py` calcula las flags y escribe `data.json`, y `gen/assemble.py` lo inyecta junto con `styles.css` y `app.js` en el HTML final.
- **Render en el cliente.** La app pinta el lateral y el contenido desde un objeto de datos; el idioma, el tema y el progreso se aplican al vuelo.
- **Motor de curl.** `gen/sim/` imita bash y curl 8.5 en JavaScript, y lleva un gemelo del servidor del Dojo.
- **Simulación.** Los terminales muestran respuestas modeladas; **ninguna petición sale del navegador**.

## <img src="docs/assets/icons/list-checks.svg" width="20" height="20" valign="middle"/> Pruebas

```bash
node tests/exercises.test.cjs    # cada solución resuelve su ejercicio y cada error típico no
node tests/explain.test.cjs      # la heurística
python3 tests/dojo_test.py       # el servidor del Dojo por una conexión reutilizada
node tests/diff_real_curl.cjs    # la simulación frente a bash y curl 8.5 reales
npm i --no-save playwright axe-core && npx playwright install chromium
node tests/ui.test.cjs           # resuelve los ejercicios tecleando y recorre todas las vistas
node tests/a11y.test.cjs         # axe-core en claro y oscuro, móvil y escritorio
```

La comparación necesita curl 8.5 (Ubuntu 24.04) y Python 3.13. Se ejecutan solas en cada *pull request*.

## <img src="docs/assets/icons/lock-keyhole.svg" width="20" height="20" valign="middle"/> Privacidad y seguridad

- **Cero peticiones a terceros.** Se abre con `file://` y no necesita Internet.
- **Simulación, no ataque.** No hay ningún sistema real detrás; es material de estudio para el eWPT.
- **Tu progreso es tuyo.** Flags y XP viven solo en el `localStorage` de tu navegador y se pueden borrar desde la propia app.

## <img src="docs/assets/icons/folder-tree.svg" width="20" height="20" valign="middle"/> Estructura

```
curl-lab/
├─ index.html          · la aplicación completa (offline, un solo fichero)
├─ gen/                · fuentes para regenerar el HTML
│  ├─ content.py       · fundamentos + 16 ejercicios guiados
│  ├─ audits.py        · generador de las 10 auditorías WSTG
│  ├─ build.py         · calcula flags y datos → data.json
│  ├─ styles.css       · estilos
│  ├─ app.js           · navegación, casos, auditorías y ajustes
│  ├─ practice.js      · terminal, ejercicios, Dojo, analizador, plan y perfil
│  ├─ pin.js           · componentes adaptados de Pin UI
│  ├─ practice.css     · estilos de la práctica
│  ├─ img/             · logo, icono e imágenes de portada (van dentro del HTML)
│  ├─ sim/             · motor de curl, servidor simulado, ejercicios y heurística
│  ├─ docs.cjs         · genera enunciados y soluciones
│  └─ assemble.py      · ensambla todo en index.html
├─ shots/              · capturas (claro, oscuro, móvil)
├─ dojo/server.py      · el Dojo para tu curl real
├─ tests/              · pruebas
├─ docs/               · guía, enunciados y soluciones (.md y .pdf)
├─ README.md
├─ NOTICE
└─ LICENSE
```

## <img src="docs/assets/icons/scale.svg" width="20" height="20" valign="middle"/> Licencia

[MIT](LICENSE) © Yoandy Ramírez Delgado.

## <img src="docs/assets/icons/user-round.svg" width="20" height="20" valign="middle"/> Autor

<table>
<tr>
<td align="center" width="100%" valign="top">
<img src="https://avatars.githubusercontent.com/u/238087465?v=4" alt="Yoandy Ramírez Delgado" width="110"/><br/>
<b>Yoandy Ramírez Delgado</b><br/>
<sub><b>Diseño y desarrollo del Lab de curl</b></sub><br/>
<sub>Junior Pentester · eJPTv2 · AI Governance (ISO 42001) · SysAdmin</sub><br/><br/>
<a href="https://www.linkedin.com/in/yoandyrd92/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-0A66C2?style=flat&logo=linkedin&logoColor=white"/></a>
<a href="https://github.com/heindall92"><img alt="GitHub" src="https://img.shields.io/badge/GitHub-181717?style=flat&logo=github&logoColor=white"/></a>
<a href="https://yoandyramirez.com"><img alt="Portafolio" src="https://img.shields.io/badge/Portafolio-4C8DFF?style=flat&logo=googlechrome&logoColor=white"/></a>
<a href="https://profile.hackthebox.com/profile/019c5812-b4ca-7315-b12f-14db6d2b42fa"><img alt="HackTheBox" src="https://img.shields.io/badge/HackTheBox-9FEF00?style=flat&logo=hackthebox&logoColor=black"/></a>
</td>
</tr>
</table>

Otras herramientas del autor:

- [Megalodon](https://github.com/heindall92/megalodon): laboratorio de Wireshark.
- [Blue-Jr](https://github.com/heindall92/Blue-Jr): simulador de SOC de nivel 1.
- [WhiteFox](https://github.com/heindall92/WhiteFox): laboratorio de Nessus.
- [RiskManager-Jr](https://github.com/heindall92/RiskManager-Jr): auditar IA y SaaS.
- [Rosetta](https://github.com/heindall92/rosetta_multinorma): mapa multinorma.
- [CTEM-Nexus](https://github.com/heindall92/ctem-nexus): exposición y rutas de ataque.
- [Astrolabio](https://github.com/heindall92/astrolabio): entrevistas con el método STAR.

Para errores o propuestas, abre una *issue* o escribe a <a href="mailto:yoandyramirezdelgado@gmail.com">yoandyramirezdelgado@gmail.com</a>.

<p align="center">
  <img src="docs/assets/footer.svg" alt="Lab de curl · lanza el comando, caza la flag" width="100%"/>
</p>
