// Ejecuta cada ejercicio de la Práctica en una terminal simulada limpia:
//  - la solución (sol) debe PASAR la corrección;
//  - cada error típico (oops) debe NO pasarla.
// Uso: node tests/exercises.test.cjs [filtro-id]
'use strict';
const { mk } = require('./sim.cjs');
const X = require('../gen/sim/exercises.js');

function play(lines) {
  const sh = mk();
  const ctx = { last: null, runs: [], env: sh.env, fs: sh.fs };
  for (const line of lines) {
    const r = sh.runText(line);
    const run = Object.assign({ cmd: line }, r, { steps: sh.steps.slice() });
    ctx.runs.push(run); ctx.last = run;
  }
  return ctx;
}

const filt = process.argv[2] || '';
let ok = 0, bad = 0;
const ids = new Set();
for (const ex of X.EX) {
  if (filt && ex.id.indexOf(filt) < 0) continue;
  if (ids.has(ex.id)) { console.log('DUPLICADO', ex.id); bad++; }
  ids.add(ex.id);
  for (const k of ['es', 'en']) if (!ex[k] || !ex.goal[k] || !ex.concept[k] || !ex.look[k]) { console.log('FALTA TEXTO', ex.id, k); bad++; }
  if (!ex.hints.length || !ex.parts.length || !ex.sol.length) { console.log('FALTAN PISTAS/PARTES/SOL', ex.id); bad++; }
  let c;
  try { c = play(ex.sol); } catch (e) { console.log('EXCEPCIÓN sol', ex.id, e.stack); bad++; continue; }
  let pass = false;
  try { pass = !!ex.check(c); } catch (e) { console.log('EXCEPCIÓN check', ex.id, e.message); }
  if (pass) ok++; else { bad++; console.log('✗ SOL NO PASA', ex.id, '\n  $', ex.sol.join('\n  $ '), '\n' + c.runs.map(r => r.text).join('---\n').slice(0, 1500)); }
  for (const o of ex.oops || []) {
    const pre = ex.sol.slice(0, -1);
    let co;
    try { co = play(pre.concat([o])); } catch (e) { console.log('EXCEPCIÓN oops', ex.id, o, e.stack); bad++; continue; }
    let p2 = false;
    try { p2 = !!ex.check(co); } catch (e) { p2 = false; }
    if (p2) { bad++; console.log('✗ OOPS PASA', ex.id, o, '\n' + co.last.text.slice(0, 600)); } else ok++;
  }
}
console.log(`\n${ok} correctas, ${bad} fallos, ${ids.size} ejercicios`);
process.exit(bad ? 1 : 0);
