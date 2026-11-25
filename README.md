# Lab de curl · eWPT

Laboratorio **interactivo y offline** para aprender a usar `curl` en pentesting web, paso a paso, cubriendo el **OWASP Top 10 (2021)** y la metodología **WSTG** de OWASP. Un solo archivo HTML, sin conexión y sin servidor.

> **Aviso.** Material de estudio y **simulación**. Todo ocurre dentro del navegador: ningún comando sale a Internet ni ataca ningún sistema real. Pensado para preparación de la certificación eWPT.

## Qué es

Un único `index.html` autocontenido (HTML + CSS + JS en línea). Se abre con doble clic (`file://`) o servido por HTTP, funciona **sin internet** y el progreso se guarda en el navegador (`localStorage`).

## Partes

### A · Ejercicios guiados (16)
Una vulnerabilidad web por ejercicio, agrupadas por categoría OWASP Top 10. Cada una trae:
- Escenario (endpoint, OWASP, CWE, CVSS, severidad) y objetivo.
- La **cadena de `curl` paso a paso**, cada comando en su bloque con botón *Copiar* y la explicación de cada flag (porque las secuencias de varios pasos confunden).
- Un **terminal simulado** que muestra la respuesta y revela las flags.
- Nota de remediación.

Temas: SSRF/LFI, IDOR, escalada de privilegios, XXE, path traversal, subida de ficheros, lógica de negocio, XSS almacenado y reflejado, SQLi, condición de carrera (TOCTOU), CSRF, confusión de guard y validación asimétrica. Incluye además un módulo de **fundamentos de `curl`** (cookies, `-X`, `-H`, `--data-urlencode`, `-G`, `-L`, flujo CSRF `GET → _token → POST`).

### B · Modo Auditoría (10 auditorías × 10 ejercicios)
Botón **Auditoría** en el lateral: 10 objetivos ficticios, independientes y distintos (banca, salud, logística, campus, inmobiliaria, reparto, documentos, entradas, fitness, sede electrónica). Cada auditoría tiene 10 tareas, **una por cada familia WSTG** (INFO, CONF, IDNT, ATHN, ATHZ, SESS, INPV, ERRH/CRYP, BUSL, CLNT), **sin pistas paso a paso**: tú reconstruyes el `curl` y buscas las flags (con «Pista» y «Mostrar solución» plegables).

## Flags y progreso
Cada ejercicio pide **dos flags** en formato `FLAG{...}`: una de **usuario** (objetivo básico) y una de **root** (objetivo encadenado). Al acertarlas suman **XP** y se marcan en verde. Niveles: **Aprendiz → Explorador → Analista Jr → Pentester → Red Teamer → Maestro OWASP**.

Extras: búsqueda con **Ctrl + K**, glosario, chuleta de flags de `curl`, referencia rápida de WSTG, **ES/EN**, tema **claro/oscuro** y 7 acentos, y reinicio de progreso.

## Cómo usarlo (offline)
1. Descarga `index.html`.
2. Ábrelo con el navegador (doble clic) — funciona sin internet.
3. Empieza por *Fundamentos*, luego los ejercicios guiados y después el modo *Auditoría*.

## Capturas

| Inicio (oscuro) | Ejercicio guiado |
| --- | --- |
| ![Inicio](shots/01-home-dark.png) | ![Ejercicio](shots/02-exercise.png) |

| Auditoría | Claro / EN | Móvil |
| --- | --- | --- |
| ![Auditoría](shots/03-audit-list.png) | ![Claro](shots/05-light-en.png) | ![Móvil](shots/06-mobile.png) |

## Estructura / reconstrucción
El `index.html` se genera desde las fuentes en `gen/`:

```bash
cd gen
python3 build.py      # genera data.json (contenido + flags deterministas)
python3 assemble.py   # ensambla ../index.html con CSS y JS en línea
```

- `gen/content.py` — fundamentos + 16 ejercicios guiados.
- `gen/audits.py` — generador de las 10 auditorías WSTG.
- `gen/build.py` — calcula flags y datos, escribe `data.json`.
- `gen/styles.css` · `gen/app.js` — estilos y lógica de la app.
- `gen/assemble.py` — inyecta todo en un único HTML offline.

---

Huelva, España.
