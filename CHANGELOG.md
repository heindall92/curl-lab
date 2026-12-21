# Cambios

## 2.0.0 · diciembre de 2026

**Ahora tecleas tú.**

- **Práctica.** 98 ejercicios en 13 módulos con una terminal que imita bash y curl 8.5. Se corrige la petición que sale, no el texto del comando, así que valen todas las formas correctas.
- **Heurística.** Dice qué es cada pieza, en qué línea de la petición acaba, qué falta y qué sobra. Al tocar una pieza se enciende su línea.
- **Dojo.** 16 retos con flag, en la web o con tu curl contra `dojo/server.py`.
- **Analizador.** Sueltas un `.sh`, tu historial o tus notas y revisa cada `curl`.
- **Plan de estudio, buscador, perfil y «Acerca de».**
- **Documentos.** Guía de curl, enunciados y soluciones, en Markdown y PDF.
- **Imagen.** El pangolín: portada en claro y oscuro, logo e icono.
- **Pruebas.** Motor, heurística, Dojo, comparación con curl real, interfaz y accesibilidad, en cada *pull request*.

Correcciones hechas durante el desarrollo:

- El Dojo lee el cuerpo de cada petición en conexiones reutilizadas y devuelve `204` cuando un `PUT` reemplaza un fichero.
- Los ficheros descargados salen exactos, sin un salto de línea de más.
- El enlace «Saltar al contenido» y el botón de cerrar los diálogos ya no afectan a la bienvenida.

## 1.0.0 · noviembre de 2026

- 16 casos guiados sobre el OWASP Top 10 y 10 auditorías WSTG de 10 tareas, con flag de usuario y de root.
