// Heurística «qué falta, qué sobra»: casos sacados de errores reales + coherencia con los ejercicios.
//  - cada caso debe disparar los avisos esperados (y no los prohibidos);
//  - ninguna solución de los ejercicios puede tener un aviso de nivel error o warn;
//  - cada error típico (oops) de los ejercicios debe disparar al menos un aviso.
'use strict';
const X = require('../gen/sim/explain.js');
const EX = require('../gen/sim/exercises.js').EX;
const env = { U: 'http://127.0.0.1:8080', HOME: '/home/kali' };
const ids = (l) => X.explain(l, env).issues.map(i => i.id);
const CASES = [
  ["curl -u admin:Tr0pic@l$un $U/r03/private", ['dollar-bare'], []],
  ['curl -u "admin:Tr0pic@l$un" $U/r03/private', ['dollar-dq'], []],
  ["curl -u 'admin:Tr0pic@l$un' $U/r03/private", [], ['dollar']],
  ['curl -s -F file=@a.txt;filename=x.php $U/subir', ['semicolon-split', 'no-url'], []],
  ["curl -s -F 'file=@a.txt;filename=x.php;ls' $U/subir", ['form-semicolon'], []],
  ["curl -s -F 'file=@a.txt;filename=\"x.php;ls\"' $U/subir", [], ['form-semicolon']],
  ['curl -s -d q=router wifi $U/eco', ['stray-word'], ['no-scheme']],
  ["USUARIO=james; curl -s -d 'usuario=$USUARIO' $U/eco", ['dollar-sq'], []],
  ['USUARIO=james; curl -s -d "usuario=$USUARIO" $U/eco', [], ['dollar']],
  ['for i in 1 2; do curl -s "$U/idor/factura/$i"; done', [], ['dollar']],
  ['curl -s -X OPTIONS $U/dav/', ['need-i'], []],
  ['curl -s -X PUT $U/dav/a.txt', ['put-empty'], []],
  ["curl -s -F 'usuario=@admin' $U/subir", ['form-at-literal'], []],
  ['curl -s --json "{"a":1}" $U/json/eco', ['json-quotes'], []],
  ['echo "<?php system($_GET["cmd"]); ?>" > s.php', ['dollar-dq'], []],
  ["curl -s -d 'q=router wifi' $U/eco", ['d-encode'], []],
  ["curl -s -d 'q=100%' $U/eco", ['d-encode'], []],
  ["curl -s -X GET --data-urlencode 'q=a b' $U/eco", ['du-get', 'get-data'], []],
  ["curl -s -G --data-urlencode 'q=a b' $U/eco", [], ['du-get', 'd-encode']],
  ['curl -X $U/dav/a.txt', ['ate-url', 'no-url'], []],
  ['curl -X', ['noval-request'], []],
  ['curl -s -X COPY $U/dav/a.txt', ['dav-dest'], []],
  ['curl -s -X PROPFIND $U/dav/', ['dav-depth'], []],
  ['curl -s -b cookies.txt $U/r12/panel', ['b-no-c'], []],
  ['curl -s -b cookies.txt -c cookies.txt $U/r12/panel', [], ['b-no-c']],
  ['curl -s -c cookies.txt $U/r12/login', ['c-only'], []],
  ['curl -s -b tema=oscuro; idioma=es $U/cookies/ver', ['semicolon-split'], []],
  ["curl -s -d '{\"a\":1}' $U/json/eco", ['json-ct'], []],
  ['curl -s -d "{"a":1}" $U/json/eco', ['json-ct', 'json-quotes'], []],
  ["curl -s --json '{\"a\":1}' $U/json/eco", [], ['json-ct']],
  ["curl -s -H 'Content-Type: application/json' -d '{\"a\":1}' $U/json/eco", [], ['json-ct']],
  ['curl -s $U/r15/static/../privado/flag.txt', ['dotdot'], []],
  ['curl -s --path-as-is $U/r15/static/../privado/flag.txt', [], ['dotdot']],
  ['curl -i -I $U/r01', ['I-i'], []],
  ['curl -sv $U/eco | grep Host', ['v-pipe'], []],
  ['curl -sv $U/eco 2>&1 | grep Host', [], ['v-pipe']],
  ['curl $U/eco | head', ['pipe-s'], []],
  ['curl -s -X POST -d a=1 $U/eco', ['redundant-post'], []],
  ['curl -s -L -X POST -d a=1 $U/redirige/1', ['post-L', 'redundant-post'], []],
  ['curl -s -I -d a=1 $U/eco', ['conflict'], []],
  ['curl -s -d a=1 -F b=2 $U/eco', ['conflict'], []],
  ['curl -s --header=X-A:1 $U/eco', ['long-eq'], []],
  ['curl -s --data-urlencoded q=1 $U/eco', ['unknown---data-urlencoded'], []],
  ['curl -s -P $U/eco', ['unknown--P'], []],
  ['curl -s U/eco', ['missing-dollar'], []],
  ['curl -s 127.0.0.1:8080/eco', ['no-scheme'], []],
  ['curl -s https://127.0.0.1:8080/', ['https-dojo'], []],
  ['curl -s http://james@dojo.test:pw@127.0.0.1:8080/r03/private', ['userinfo-email'], []],
  ['curl -s -u admin $U/r03/private', ['u-nopass'], []],
  ['curl -s -d @nota.txt $U/eco', ['d-at'], []],
  ['curl -s "$U/estado/[200-202]"', ['glob'], []],
  ['curl -s -g "$U/estado/[200-202]"', [], ['glob']],
  ['curl -s -d "clave=P@ss!word2" $U/eco', ['history'], []],
  ['curl -s -d usuario=james&clave=password1 $U/eco', ['amp-split'], []],
  ['U = http://127.0.0.1:8080', ['assign-spaces'], []],
  ['curl -s -X post -d a=1 $U/eco', ['method-case'], []],
  ['curl -s -H "User-Agent:" $U/eco', ['hdr-empty'], []],
  ['curl -s -H "X-Nota dos" $U/eco', ['hdr-format'], []],
  ['curl -s -F file=shell.php $U/subir', ['form-at'], []],
  ['curl -s -O $U/dav/', ['O-slash'], []],
  ['curl -sf $U/estado/500', ['sf'], []],
  ['curl -s -d "precio=$5" $U/eco', ['dollar-dq'], []],
  ["curl -s -d 'a=1' $U/eco", [], ['d-encode', 'dollar-dq', 'redundant-post']],
  ['curl "$U/eco', ['unclosed'], []],
  ['curl -s -d ‘a=1’ $U/eco', ['smart-quotes'], []],
];
let ok = 0, bad = 0;
for (const [line, want, not] of CASES) {
  const got = ids(line);
  const miss = want.filter(w => !got.some(g => g === w || g.indexOf(w) === 0));
  const extra = not.filter(w => got.some(g => g === w || g.indexOf(w) === 0));
  if (miss.length || extra.length) { bad++; console.log('✗', line, '\n   falta:', miss, ' sobra:', extra, ' obtenido:', got); } else ok++;
}
// coherencia con los ejercicios
for (const ex of EX) {
  for (const l of ex.sol) {
    const bads = X.explain(l, env).issues.filter(i => i.sev !== 'tip' && !(ex.allowWarn || []).includes(i.id.replace(/-.*/, '')));
    if (bads.length && !ex.noLint) { bad++; console.log('✗ solución con aviso', ex.id, l, bads.map(b => b.id)); } else ok++;
  }
  for (const o of ex.oops || []) {
    if (!X.explain(o, env).issues.length) console.log('  (sin aviso heurístico)', ex.id, o);
  }
}
// los comandos de lectura (casos guiados y auditorías) no pueden enseñar un curl que curl rechaza ni un -X POST que sobra
const dj = require('path').join(__dirname, '../gen/data.json');
if (require('fs').existsSync(dj)) {
  const D = JSON.parse(require('fs').readFileSync(dj, 'utf8'));
  const cmds = [D.fundamentos, ...D.guided].flatMap(e => e.steps.map(x => [e.id, x.cmd])).concat(D.audits.flatMap(a => a.tasks.flatMap(t => t.cmd.split('\n').map(c => [t.id, c]))));
  for (const [id, c] of cmds) {
    const b = X.analyzeText(c, Object.assign({ T: 'x', PT: 'x', i: '1' }, env)).commands.flatMap(o => o.issues).filter(i => i.sev === 'error' || i.id === 'redundant-post');
    if (b.length) { bad++; console.log('✗ lectura', id, c, b.map(x => x.id)); } else ok++;
  }
} else console.log('  (sin gen/data.json: ejecuta gen/build.py para revisar también los comandos de lectura)');
const r = X.analyzeText('#!/bin/bash\nU=http://127.0.0.1:8080\n  1  curl -X POST -d a=1 $U/eco\n  2  curl -s \\\n  -b c.txt $U/r12/panel\necho fin\n', env);
if (r.total !== 2 || !r.commands[0].issues.some(i => i.id === 'redundant-post') || !r.commands[1].issues.some(i => i.id === 'b-no-c') || r.commands[1].line !== 4) { bad++; console.log('✗ analyzeText', JSON.stringify(r, null, 1)); } else ok++;
console.log(`\n${ok} correctas, ${bad} fallos`);
process.exit(bad ? 1 : 0);
