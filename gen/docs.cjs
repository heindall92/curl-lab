// Genera docs/Ejercicios_curl.md y docs/Soluciones_curl.md a partir de gen/sim/exercises.js.
// Uso: node gen/docs.cjs           (con --check solo comprueba que están al día)
'use strict';
const fs = require('fs'), path = require('path');
const { EX, MODULES } = require('./sim/exercises.js');
const DOCS = path.join(__dirname, '..', 'docs');
const cell = s => String(s || '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const code = s => { const v = String(s).replace(/\n/g, ' '); return v.includes('`') ? '`` ' + v + ' ``' : '`' + v + '`'; };
const of = m => EX.filter(e => e.mod === m.id);
const num = e => EX.indexOf(e) + 1;
const bash = l => '```bash\n' + l.join('\n') + '\n```\n';

let q = `# ${EX.length} ejercicios de curl\n\nTeclea cada comando tú, en el lab o en Kali contra \`dojo/server.py\` con \`U=http://127.0.0.1:8080\`. Muchos aceptan varias respuestas: cuenta la petición que sale, no el texto. Las soluciones están aparte, en [Soluciones_curl.md](Soluciones_curl.md), para que no se te vayan los ojos.\n\n`;
q += '| Módulo | Ejercicios |\n|---|---|\n' + MODULES.map(m => `| ${m.id}. ${cell(m.es)} | ${of(m).length} |`).join('\n') + '\n';
let s = `# Soluciones de los ${EX.length} ejercicios de curl\n\nInténtalo antes con [los enunciados](Ejercicios_curl.md). Cada solución viene desmontada pieza a pieza.\n`;
for (const m of MODULES) {
  q += `\n## ${m.id}. ${m.es}\n`; s += `\n## ${m.id}. ${m.es}\n`;
  for (const e of of(m)) {
    q += `\n### ${num(e)}. ${e.es}\n\n${e.goal.es}\n\n**Concepto.** ${e.concept.es}\n`;
    s += `\n### ${num(e)}. ${e.es}\n\n${bash(e.sol)}`;
    if (e.parts.length) s += '\n| Parte | Qué hace | Por qué |\n|---|---|---|\n' + e.parts.map(p => `| ${code(p[0]).replace(/\|/g, '\\|')} | ${cell(p[1])} | ${cell(p[2])} |`).join('\n') + '\n';
    s += `\n**Qué buscar en la salida.** ${e.look.es}\n`;
    if (e.oops && e.oops.length) s += '\n**Errores típicos** (no son la solución):\n\n' + bash(e.oops);
  }
}
let stale = 0;
for (const [f, t] of [['Ejercicios_curl.md', q], ['Soluciones_curl.md', s]]) {
  const p = path.join(DOCS, f);
  if (!process.argv.includes('--check')) fs.writeFileSync(p, t);
  else if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== t) { console.error('Desactualizado: docs/' + f + ' (ejecuta node gen/docs.cjs)'); stale = 1; }
}
process.exit(stale);
