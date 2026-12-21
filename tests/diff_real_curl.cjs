// Prueba diferencial: cada solución y cada error típico se ejecuta dos veces,
//  1) en bash + curl REALES contra dojo/server.py (en una pseudo-terminal, como cuando tecleas), y
//  2) en la simulación del navegador (gen/sim),
// y la salida tiene que ser la misma (tras normalizar fechas, ids de sesión, boundaries y el medidor de progreso).
// Uso: node tests/diff_real_curl.cjs [filtro-id]     (necesita python3, curl y script de util-linux)
'use strict';
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { mk } = require('./sim.cjs');
const X = require('../gen/sim/exercises.js');

const PORT = 8080, U = 'http://127.0.0.1:' + PORT, SEP = '@@@@';
const ROOT = path.join(__dirname, '..');

function http(method, p) {
  return cp.spawnSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '-X', method, U + p], { encoding: 'utf8', env: { PATH: process.env.PATH } }).stdout;
}
async function startDojo() {
  if (http('GET', '/') === '200') return null;                      // ya hay uno levantado
  const p = cp.spawn('python3', [path.join(ROOT, 'dojo', 'server.py'), '--port', String(PORT), '--quiet'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { if (http('GET', '/') === '200') return p; await new Promise(r => setTimeout(r, 100)); }
  throw new Error('el Dojo no arranca en ' + U);
}

function norm(t) {
  return t
    .replace(/\x1b\]8;;[^\x1b]*\x1b\\/g, '')                     // hiperenlaces OSC 8 que curl pone en Location
    .replace(/\x1b\[[0-9;]*m/g, '')                              // negrita de curl en terminal (-i/-v)
    .replace(/\r(?!\n)/g, '\n')                                      // repintados del medidor
    .replace(/^ +% Total[\s\S]*?(?=^(?! *[\d.:kMG-]+( +[\d.:kMG-]+)+ *$)(?! +Dload)(?! *$))/gm, '<PROGRESO>\n')
    .replace(/^ *[\d.:kMG-]+( +[\d.:kMG-]+){5,} *\n/gm, '')
    .replace(/\n{2,}<PROGRESO>/g, '\n<PROGRESO>')
    .replace(/(Date: |date: )[^\r\n]+/g, '$1<FECHA>')
    .replace(/\b(session|csrf_sess)=[0-9a-f]{8}\b/g, '$1=<SID>')
    .replace(/\b[0-9a-f]{32}\b/g, '<TOKEN>')
    .replace(/-{24}[A-Za-z0-9]{16,24}/g, '<BOUNDARY>')
    .replace(/boundary=<BOUNDARY>/g, 'boundary=<BOUNDARY>')
    .replace(/Content-Length: \d+(\r?\n)(?=[\s\S]*<BOUNDARY>)/g, 'Content-Length: <N>$1')
    .replace(/, (\d+) bytes \(0x[0-9a-f]+\)/g, (m, n) => m)        // trace: se compara tal cual
    .replace(/\d+\.\d+ seconds/g, '<T> seconds')
    .replace(/\(0x[0-9a-f]+\)(?=[\s\S]*<BOUNDARY>)/g, '(0x?)');
}

function real(lines, home) {
  const script = lines.join('\necho ' + SEP + '\n') + '\necho ' + SEP + '\n';
  const f = path.join(home, '.run.sh');
  fs.writeFileSync(f, 'cd ' + JSON.stringify(home) + '\n' + script);
  const r = cp.spawnSync('script', ['-qec', 'stty -onlcr; bash ' + f, '/dev/null'], {
    encoding: 'utf8', timeout: 20000,
    env: { HOME: '/home/kali',   // misma longitud que en la simulación (cuenta en Content-Length); se trabaja en el directorio temporal
           PATH: '/usr/local/bin:/usr/bin:/bin', U, TERM: 'dumb', LANG: 'C.UTF-8', USER: 'kali', SHELL: '/bin/bash' }
  });
  return (r.stdout || '').replace(/^\r?\n/, '')
    .split(home).join('/home/kali')                                 // la simulación vive en /home/kali
    .replace(/^bash: line \d+: |^\/home\/kali\/\.run\.sh: line \d+: /gm, '');      // prefijo de bash al leer un script
}
function sim(lines) {
  const sh = mk();
  let t = '';
  for (const l of lines) { t += sh.runText(l).out.filter(x => x.kind !== 'labnote').map(x => x.text).join('').replace(/^bash: (?=.*No such file or directory)/gm, ''); t += sh.runText('echo ' + SEP).text; }
  return t;
}


// Comandos sueltos que un alumno teclea de verdad (variantes, errores y combinaciones fuera de los ejercicios).
const EXTRA = [
  ['curl -I $U/r01'], ['curl -sI $U/eco'], ['curl -i $U/estado/404'], ['curl -sf $U/estado/500; echo "salida=$?"'],
  ['curl -s -o pag.txt $U/eco; cat pag.txt | head -n 2'], ['curl -s -O $U/descarga/informe.txt; ls; cat informe.txt'],
  ["curl -s -o /dev/null -w '%{http_code}\\n' $U/estado/418"], ["curl -s -w '%{http_code} %{size_download}\\n' -o /dev/null $U/eco"],
  ['curl -s -c tarro.txt $U/cookies/pon; cat tarro.txt'], ['curl -s -c t.txt $U/r12/login; curl -s -b t.txt -c t.txt $U/r12/panel; curl -s -b t.txt $U/r12/flag'],
  ["curl -s --json '{\"usuario\":\"james\",\"clave\":\"password1\"}' $U/api/login"], ["curl -s -H 'Content-Type: application/json' -d '{\"a\": 1,}' $U/json/eco"],
  ["curl -s -d '{\"a\":1}' $U/json/eco"], ['curl -s -X PROPFIND -H "Depth: 1" $U/dav/ | grep -o "<D:href>[^<]*"'],
  ['curl -s -X COPY $U/dav/borrador.txt'], ['curl -X'], ['curl'], ['curl --foo $U/'], ['curl -s http://localhost:8081/'], ['curl -s http://noexiste.test/'],
  ['curl -s https://127.0.0.1:8080/'], ['curl -s "$U/redirige/{1,2}"'], ['curl -s "$U/estado/[200-202]"'], ['curl -s $U/estado/{200,201'],
  ['curl -sL -d a=1 $U/redirige/1'], ['curl -sL -X POST -d a=1 $U/redirige/1'], ['curl -s -A "Mozilla/5.0" $U/ua'], ['curl -s -e https://google.com $U/referer'],
  ["curl -s -u 'admin:Tr0pic@l$un' $U/r03/private"], ['curl -s -u "admin:Tr0pic@l$un" $U/r03/private'], ['curl -s -u admin@dojo.test:x $U/r03/private'],
  ['curl -s http://admin:x@127.0.0.1:8080/r03/private'], ['echo hola > a.txt; curl -s -F "f=@a.txt;type=text/plain" $U/subir'],
  ['echo hola > a.txt; curl -s -F f=@a.txt -F nota=hola $U/subir'], ['curl -s -F "f=@noexiste.txt" $U/subir; echo $?'], ['curl -s -d @noexiste.txt $U/eco; echo $?'],
  ['curl -s -d a=1 -F b=2 $U/eco'], ['curl -s -I -d a=1 $U/eco'], ['curl -s -G -d a=1 -d b=2 $U/eco'], ['curl -s -H "X-A: 1" -H "User-Agent:" -H "Accept;" $U/eco'],
  ['curl -s --data-binary $\'a\\nb\' $U/eco'], ['printf "l1\\nl2\\n" > f.txt; curl -s -d @f.txt $U/eco; curl -s --data-binary @f.txt $U/eco'],
  ['curl -s --path-as-is "$U/r15/static/../privado/flag.txt"'], ['curl -s "$U/leer2?f=....//....//etc/passwd"'], ['curl -s $U/idor/factura/3'],
  ["curl -s -G --data-urlencode \"filtro=' OR '1'='1' -- -\" $U/r06"], ['for i in $(seq 1 3); do curl -s -o /dev/null -w "$i %{http_code}\\n" $U/idor/factura/$i; done'],
  ['curl -sv $U/eco 2>&1 | grep -i "^< server"'], ['curl -s $U/api/perfil -H "Authorization: Bearer x"'], ['curl -s -T noexiste $U/dav/'],
  ['curl -s -X DELETE $U/dav/noexiste.txt -i'], ['curl -s -X OPTIONS -I $U/dav/'], ['curl -s -X post -d a=1 $U/eco'], ['curl -s $U/estado/abc']
];

function firstDiff(a, b) {
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const s = Math.max(0, a.lastIndexOf('\n', i - 1) - 200);
  return { real: JSON.stringify(a.slice(i - 80, i + 300)), sim: JSON.stringify(b.slice(i - 80, i + 300)) };
}

(async () => {
  const dojo = await startDojo();
  const filt = process.argv[2] || '';
  let ok = 0, bad = 0, skipped = 0;
  const cases = [];
  for (const ex of X.EX) {
    if (filt && ex.id.indexOf(filt) < 0) continue;
    if (ex.interactiveOnly) { skipped++; continue; }
    cases.push([ex.id + ' sol', ex.sol]);
    (ex.oops || []).forEach((o, i) => {
      // un & suelto manda curl al fondo: su salida llega cuando quiere (carrera), no se puede comparar byte a byte
      if (/(^|[^&>|])&(?![&>])/.test(o.replace(/'[^']*'|"[^"]*"/g, ''))) { skipped++; return; }
      cases.push([ex.id + ' oops' + (i + 1), ex.sol.slice(0, -1).concat([o])]);
    });
  }
  if (!filt || filt === 'extra') EXTRA.forEach((l, i) => cases.push(['extra-' + (i + 1), l]));
  for (const [name, lines] of cases) {
    http('POST', '/reset');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'curl-lab-'));
    const a = norm(real(lines, home)), b = norm(sim(lines));
    http('POST', '/reset');
    fs.rmSync(home, { recursive: true, force: true });
    if (a === b) { ok++; continue; }
    bad++;
    const d = firstDiff(a, b);
    console.log('✗', name, '\n  $ ' + lines.join('\n  $ ') + '\n--- real ---\n' + d.real + '\n--- sim ----\n' + d.sim + '\n');
  }
  if (dojo) dojo.kill();
  console.log(`${ok} iguales, ${bad} distintas, ${skipped} omitidas (solo interactivas o con & en segundo plano)`);
  process.exit(bad ? 1 : 0);
})();
