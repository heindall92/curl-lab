/* ==========================================================================
   Práctica: tú tecleas, el lab ejecuta (bash + curl simulados), la heurística te dice qué falta,
   qué sobra y dónde va cada pieza, y la corrección mira la petición que salió de verdad.
   ========================================================================== */
var SIM = window.CurlSim, SRV = window.CurlSimServer, PX = window.CurlSimEx, XP = window.CurlExplain;
var DOJO_U = 'http://127.0.0.1:8080';
var HISTORY_MAX = 200;
['done', 'tries', 'hints', 'activity', 'dojo', 'plan', 'seenSol'].forEach(function (k) { if (!state[k] || typeof state[k] !== 'object') state[k] = {}; });
if (!Array.isArray(state.recent)) state.recent = [];

/* texto con `código` → HTML seguro */
function md(s) { return esc(s || '').replace(/`([^`]+)`/g, '<code>$1</code>'); }
function exById(id) { return PX.EX.filter(function (e) { return e.id === id; })[0] || null; }
function exOfMod(m) { return PX.EX.filter(function (e) { return e.mod === m; }); }
function isDone(id) { return !!state.done[id]; }
function nextEx(afterId) {
  var i = afterId ? PX.EX.findIndex(function (e) { return e.id === afterId; }) : -1, n = PX.EX.length;
  for (var k = 1; k <= n; k++) { var e = PX.EX[(i + k + n) % n]; if (!isDone(e.id)) return e; }
  return null;
}
function doneCount(list) { return list.filter(function (e) { return isDone(e.id); }).length; }
function modMinutes(m) { return exOfMod(m).length * 4; }
function newShell() { return new SIM.Shell({ server: new SRV.DojoServer(), fs: new SIM.FS({}), env: { U: DOJO_U } }); }

/* ---------------------------------------------------------------- opciones usadas en una línea (para comparar) */
var FAMILY = { data: 'body', 'data-raw': 'body', 'data-binary': 'body', 'data-ascii': 'body', 'data-urlencode': 'body', json: 'body', form: 'form', 'form-string': 'form' };
var NEUTRAL = { silent: 1, 'show-error': 1, verbose: 1, include: 1 };
function optsOf(line, env) {
  var out = {}, r = XP.explain(line, env);
  r.words.forEach(function (w) {
    if (/^(value|cmd|url|bash|unknown)$/.test(w.role) || w.value[0] !== '-') return;
    if (w.value.slice(0, 2) === '--') { out[w.value.slice(2)] = 1; return; }
    for (var i = 1; i < w.value.length; i++) { var n = SIM.SHORT[w.value[i]]; if (!n) break; out[n] = 1; if (SIM.LONG_ARG.indexOf(n) >= 0) break; }
  });
  return out;
}
function shortOf(name) { var s = Object.keys(SIM.SHORT).filter(function (c) { return SIM.SHORT[c] === name; })[0]; return s ? '-' + s : '--' + name; }
function pathsOf(line, env) { return XP.explain(line, env).words.filter(function (w) { return w.role === 'url'; }).map(function (w) { return w.value.replace(/^https?:\/\/[^/]+/, '').split('?')[0]; }); }
/* Compara lo tecleado con la solución por piezas, sin enseñarla: primero la familia, después la opción */
function coach(ex, ctx, tries) {
  var env = Object.assign({}, ctx.env), sol = {}, mine = {}, all = {}, tips = [];
  ex.sol.forEach(function (l) { Object.assign(sol, optsOf(l, env)); });
  Object.assign(mine, optsOf(ctx.last.cmd, env));
  ctx.runs.forEach(function (r) { Object.assign(all, optsOf(r.cmd, env)); });
  var used = Object.keys(all).map(function (k) { return FAMILY[k] || k; });
  Object.keys(sol).forEach(function (k) {
    if (all[k]) return;
    var fam = FAMILY[k], w = XP.WHERE[k]; if (!w) return;
    if (fam && used.indexOf(fam) >= 0) { tips.push({ t: 'swap', es: 'Mandas datos, pero con otra opción de la familia. Probablemente aquí conviene ' + (tries > 1 ? '`' + shortOf(k) + '`' : 'una que trate el valor de otra manera') + ': ' + w[1], en: 'You send data, but with another option of the family. Probably you need ' + (tries > 1 ? '`' + shortOf(k) + '`' : 'one that treats the value differently') + ': ' + w[2] }); return; }
    var role = XP.ROLE[w[0]];
    tips.push({ t: 'miss', es: 'Falta una pieza de tipo «' + role.es + '»' + (tries > 1 ? ' (`' + shortOf(k) + '`)' : '') + '. ' + w[1], en: 'A "' + role.en + '" piece is missing' + (tries > 1 ? ' (`' + shortOf(k) + '`)' : '') + '. ' + w[2] });
  });
  Object.keys(mine).forEach(function (k) {
    if (sol[k] || NEUTRAL[k] || (FAMILY[k] && Object.keys(sol).some(function (s) { return FAMILY[s] === FAMILY[k]; }))) return;
    tips.push({ t: 'extra', es: 'Probablemente sobra `' + shortOf(k) + '`: ' + (XP.WHERE[k] ? XP.WHERE[k][1] : ''), en: '`' + shortOf(k) + '` is probably not needed: ' + (XP.WHERE[k] ? XP.WHERE[k][2] : '') });
  });
  var sp = []; ex.sol.forEach(function (l) { sp = sp.concat(pathsOf(l, env)); });
  var mp = pathsOf(ctx.last.cmd, env);
  if (mp.length && sp.length && !mp.some(function (p) { return sp.indexOf(p) >= 0; }) && !/\$\(|for /.test(ctx.last.cmd)) tips.push({ t: 'path', es: 'Revisa la ruta: has pedido `' + mp[0] + '` y no es la de este ejercicio.', en: 'Check the path: you requested `' + mp[0] + '`, which is not this exercise\'s.' });
  return tips.slice(0, 4);
}

/* ---------------------------------------------------------------- analizador en vivo */
function analyzerHTML(line, env) {
  if (!line.trim()) return '<p class="an-empty">' + tx('Teclea un comando y verás aquí qué es cada pieza y a qué parte de la petición va.', 'Type a command and you will see what each piece is and which part of the request it goes to.') + '</p>';
  var r = XP.explain(line, env), h = '';
  if (r.words.length) {
    h += '<div class="an-words">' + r.words.map(function (w, i) {
      var role = w.role === 'value' ? (XP.WHERE[w.of] || ['value'])[0] : w.role, name = XP.ROLE[role] || XP.ROLE.value;
      return '<button type="button" class="an-w r-' + role + (w.role === 'value' ? ' val' : '') + '" data-w="' + i + '"><code>' + esc(w.raw) + '</code><small>' + esc(w.role === 'value' ? tx('valor', 'value') : tx(name.es, name.en)) + '</small></button>';
    }).join('') + '</div><p class="an-where" data-where>' + tx('Toca una pieza: se enciende la línea de la petición que ha puesto.', 'Tap a piece: the request line it produced lights up.') + '</p>';
  }
  h += issuesHTML(r.issues);
  return h;
}
function issuesHTML(list) {
  if (!list.length) return '';
  var nm = { error: tx('Error', 'Error'), warn: tx('Ojo', 'Careful'), tip: tx('Consejo', 'Tip') };
  return '<ul class="an-issues">' + list.map(function (x) { return '<li class="sev-' + x.sev + '"><b>' + nm[x.sev] + '</b><span>' + md(tx(x.es, x.en)) + '</span></li>'; }).join('') + '</ul>';
}
/* Enciende en la petición real las líneas que ha puesto la pieza `w` (null = apagar) */
var HDR_OF = { 'user-agent': 'user-agent', referer: 'referer' };
function mark(req, w) {
  var rows = [].slice.call(req.querySelectorAll('[data-src]')), role = '', name = '';
  if (w) {
    role = w.role === 'value' ? (XP.WHERE[w.of] || [''])[0] : w.role;
    if (role === 'header') { var m = /^([\w-]+)\s*:/.exec(w.value || ''); name = w.role === 'value' && HDR_OF[w.of] || (w.role === 'value' && m ? m[1].toLowerCase() : ''); }
  }
  var hits = !role || role === 'output' ? [] : rows.filter(function (r, i) {
    if (role === 'url' && i === 0) return true;                             // la línea de petición lleva siempre la ruta de la URL
    return r.classList.contains('r-' + role) && (!name || r.textContent.toLowerCase().indexOf(name + ':') === 0);
  });
  req.classList.toggle('lit', hits.length > 0);
  rows.forEach(function (r) { r.classList.toggle('hit', hits.indexOf(r) >= 0); });
  return hits.length;
}
function analyzerWire(root, line, env, req) {
  var words = XP.explain(line, env).words, out = root.querySelector('[data-where]');
  root.querySelectorAll('[data-w]').forEach(function (b) {
    function show() {
      var w = words[+b.getAttribute('data-w')], wh = w.role === 'value' && XP.WHERE[w.of] ? { es: XP.WHERE[w.of][1], en: XP.WHERE[w.of][2] } : w.where;
      root.querySelectorAll('[data-w]').forEach(function (x) { x.classList.toggle('on', x === b); });
      if (req) mark(req, w);
      out.innerHTML = '<code>' + esc(w.raw) + '</code> → ' + (wh ? md(tx(wh.es, wh.en)) : tx('Lo procesa bash, no curl.', 'Handled by bash, not curl.')) + (w.value !== w.raw && w.value ? ' <span class="faint">' + tx('curl recibe:', 'curl receives:') + ' <code>' + esc(w.value) + '</code></span>' : '');
    }
    b.onclick = show; b.onfocus = show; b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(); });
  });
}

/* ---------------------------------------------------------------- terminal */
var KEYS_ROW = ["'", '"', '$', '-', '/', '|', '&', ';', '@', '=', '\\', '{', '}', '%'];
function termHTML(id, mid) {
  return '<section class="tx" id="' + id + '" aria-label="' + tx('Terminal', 'Terminal') + '"><div class="tx-bar"><i></i><i></i><i></i><span>kali@kali: ~</span><button type="button" class="tx-tool" data-clear title="' + tx('Limpiar la pantalla (Ctrl+L)', 'Clear the screen (Ctrl+L)') + '">' + tx('Limpiar', 'Clear') + '</button><button type="button" class="tx-tool" data-reset title="' + tx('Terminal nueva: borra ficheros, cookies y variables y reinicia el servidor', 'New terminal: wipes files, cookies and variables and resets the server') + '">' + tx('Reiniciar', 'Reset') + '</button></div>' +
    '<div class="tx-out" role="log" aria-live="polite" tabindex="0"></div>' +
    '<div class="tx-in"><label for="' + id + '-i" class="tx-ps" aria-hidden="true">$</label><textarea id="' + id + '-i" rows="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="' + tx('Escribe un comando y pulsa Enter', 'Type a command and press Enter') + '" placeholder="curl …"></textarea><button type="button" class="btn pri tx-run" data-run>' + tx('Ejecutar', 'Run') + '</button></div>' +
    '<div class="tx-keys" aria-label="' + tx('Teclas rápidas', 'Quick keys') + '"><button type="button" data-hist="-1" aria-label="' + tx('Comando anterior', 'Previous command') + '">↑</button>' + KEYS_ROW.map(function (k) { return '<button type="button" data-k="' + esc(k).replace(/"/g, '&quot;') + '">' + esc(k) + '</button>'; }).join('') + '</div></section>' + (mid || '') +
    '<section class="an card soft" id="' + id + '-an"><h3 aria-level="2">' + ic('zap') + ' ' + tx('Tu comando, pieza a pieza', 'Your command, piece by piece') + '</h3><div class="an-body" data-an></div><div class="an-req" data-anat>' + anatomyHTML(null) + '</div></section>';
}
function termWire(id, opt) {
  var root = el(id), out = root.querySelector('.tx-out'), inp = root.querySelector('textarea'), card = el(id + '-an'), an = card.querySelector('[data-an]'), req = card.querySelector('[data-anat]');
  var T0 = { sh: opt.shell || newShell(), hist: [], hi: 0, draft: '' }, tm;
  function live() { card.classList.remove('ran'); mark(req, null); an.innerHTML = analyzerHTML(inp.value, T0.sh.env); analyzerWire(an, inp.value, T0.sh.env); }
  function grow() { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 180) + 'px'; }
  function set(v) { inp.value = v; grow(); live(); }
  function line(html, cls) { var d = document.createElement('div'); d.className = 'tl ' + (cls || ''); d.innerHTML = html; out.appendChild(d); return d; }
  function flagHi(s) { return esc(s).replace(/(FLAG\{[^}]+\})/g, '<span class="fl">$1</span>'); }
  function run() {
    var cmd = inp.value; if (!cmd.trim()) return;
    clearTimeout(tm);
    line('<span class="ps">$</span> ' + esc(cmd), 'cmd');
    var r = T0.sh.run(cmd);
    T0.hist.push(cmd); if (T0.hist.length > HISTORY_MAX) T0.hist.shift(); T0.hi = T0.hist.length; T0.draft = '';
    if (r.out.some(function (s) { return s.clear; }) || /^\s*clear\s*$/.test(cmd)) out.innerHTML = '';
    var box = line('', 'res');
    r.out.forEach(function (s) { var sp = document.createElement('span'); sp.className = s.kind ? 'k-' + s.kind : s.fd === 2 ? 'k-err' : ''; sp.innerHTML = flagHi(s.text.replace(/\r\n/g, '\n')); box.appendChild(sp); });
    if (!r.out.length) box.innerHTML = '<span class="k-labnote">' + tx('(sin salida)', '(no output)') + (r.exit ? ' · ' + tx('código', 'code') + ' ' + r.exit : '') + '</span>';
    var rec = { cmd: cmd, text: r.out.map(function (s) { return s.text; }).join(''), stdout: r.out.filter(function (s) { return s.fd === 1; }).map(function (s) { return s.text; }).join(''), exit: r.exit, transfers: r.transfers, steps: r.steps.slice(), error: r.error };
    inp.value = ''; grow();
    captureFlags(rec.text);
    if (opt.onRun) opt.onRun(rec, T0);
    // el análisis se queda con lo que acabas de ejecutar hasta que vuelvas a teclear
    an.innerHTML = analyzerHTML(cmd, T0.sh.env); analyzerWire(an, cmd, T0.sh.env, req);
    if (rec.transfers.length) { req.innerHTML = anatomyHTML(rec); card.classList.add('ran'); }
    while (out.childNodes.length > 400) out.removeChild(out.firstChild);
    out.scrollTop = out.scrollHeight;
  }
  function hist(d) { if (!T0.hist.length) return; if (T0.hi === T0.hist.length) T0.draft = inp.value; T0.hi = Math.max(0, Math.min(T0.hist.length, T0.hi + d)); set(T0.hi === T0.hist.length ? T0.draft : T0.hist[T0.hi]); inp.setSelectionRange(inp.value.length, inp.value.length); }
  inp.addEventListener('input', function () { grow(); clearTimeout(tm); tm = setTimeout(live, 90); });
  inp.addEventListener('keydown', function (e) {
    if (e.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); }
    else if (e.key === 'ArrowUp' && inp.value.slice(0, inp.selectionStart).indexOf('\n') < 0) { e.preventDefault(); hist(-1); }
    else if (e.key === 'ArrowDown' && inp.value.slice(inp.selectionEnd).indexOf('\n') < 0) { e.preventDefault(); hist(1); }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    else if (e.key === 'c' && e.ctrlKey && inp.selectionStart === inp.selectionEnd) { e.preventDefault(); line('<span class="ps">$</span> ' + esc(inp.value) + '^C', 'cmd'); set(''); }
    else if (e.key === 'Tab' && !e.shiftKey) {                                       // completa --opciones; si no hay nada que completar, Tab sigue moviendo el foco
      var m = /(--[a-z-]+)$/.exec(inp.value.slice(0, inp.selectionStart)); if (!m) return;
      var c = SIM.KNOWN_OPTIONS.filter(function (k) { return k.indexOf(m[1]) === 0; }).sort(function (a, b) { return a.length - b.length; }); if (!c.length || c[0] === m[1]) return;
      e.preventDefault(); insert(c[0].slice(m[1].length) + ' ');
    }
  });
  function insert(t) { var a = inp.selectionStart, b = inp.selectionEnd; inp.setRangeText(t, a, b, 'end'); inp.focus(); grow(); live(); }
  root.querySelector('[data-run]').onclick = function () { run(); inp.focus(); };
  root.querySelector('[data-clear]').onclick = function () { out.innerHTML = ''; inp.focus(); };
  root.querySelector('[data-reset]').onclick = function () { T0.sh = newShell(); out.innerHTML = ''; greet(); if (opt.onReset) opt.onReset(T0); inp.focus(); };
  root.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); b.onclick = function () { insert(b.getAttribute('data-k')); }; });
  root.querySelector('[data-hist]').onclick = function () { hist(-1); inp.focus(); };
  out.addEventListener('click', function () { if (!String(window.getSelection())) inp.focus(); });
  function greet() { line(opt.greet || tx('La variable $U ya vale ', 'The variable $U is already ') + DOJO_U + tx('. Todo ocurre en tu navegador.', '. Everything happens in your browser.'), 'k-labnote'); }
  greet(); live();
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) inp.focus({ preventScroll: true });
  T0.set = set; T0.inp = inp; return T0;
}
/* una flag del Dojo en pantalla cuenta como capturada */
function captureFlags(text) {
  (text.match(/FLAG\{dojo-\d\d-[0-9a-f]{8}\}/g) || []).forEach(function (f) { dojoSolve(f, true); });
}

/* ---------------------------------------------------------------- anatomía de la última petición */
var SRC_ROLE = { url: 'url', '-u': 'auth', '--user': 'auth', '--oauth2-bearer': 'auth', '-b': 'cookie', '--cookie': 'cookie', '-H': 'header', '-A': 'header', '-e': 'header', '-T': 'upload', '-F': 'form', '-I': 'output', '-X': 'method', 'default': 'plain' };
function anatomyHTML(rec) {
  var tr = rec && rec.transfers && rec.transfers[rec.transfers.length - 1];
  if (!tr) return '<p class="muted">' + tx('Ejecuta un curl y aquí verás la petición que salió, línea a línea, con la opción que puso cada una.', 'Run a curl and you will see here the request that was sent, line by line, with the option behind each one.') + '</p>';
  var q = tr.req, s = tr.res, opts = optsOf(rec.cmd, {});
  function row(txt, src, cls) { var role = SRC_ROLE[src] || 'body'; return '<div class="anat r-' + role + (cls || '') + '" data-src="' + esc(src) + '"><code>' + (esc(txt) || '&nbsp;') + '</code><span class="anat-src">' + esc(src === 'default' ? tx('curl, por defecto', 'curl, by default') : src === 'url' ? tx('la URL', 'the URL') : src) + '</span></div>'; }
  var bodyHdr = q.headers.filter(function (h) { return /^content-length$/i.test(h.n); })[0];
  var msrc = opts.request ? '-X' : opts.head ? '-I' : bodyHdr ? bodyHdr.src : opts.get ? '-G' : 'default';
  var h = '<h4 aria-level="3">' + tx('La petición que ha salido', 'The request that was sent') + (rec.transfers.length > 1 ? ' <span class="faint">(' + tx('última de ', 'last of ') + rec.transfers.length + ')</span>' : '') + '</h4><div class="anat-box">';
  h += row(q.method + ' ' + q.path + ' HTTP/1.1', msrc) + q.headers.map(function (x) { return row(x.n + ': ' + x.v, x.src || 'default'); }).join('');
  h += '<div class="anat gap"><code>' + tx('(línea en blanco: aquí acaban las cabeceras)', '(blank line: headers end here)') + '</code></div>';
  if (q.body != null) h += row(String(q.body).slice(0, 1500), bodyHdr ? bodyHdr.src : '-d', ' anat-body');
  h += '</div><h4 aria-level="3">' + tx('Lo que te responden', 'What you get back') + '</h4><div class="anat-box"><div class="anat r-plain"><code>HTTP/1.1 ' + s.status + ' ' + esc(SIM.REASONS[s.status] || '') + '</code><span class="anat-src">' + tx('código de estado', 'status code') + '</span></div>';
  h += s.headers.map(function (x) { var k = x[0].toLowerCase(), n = k === 'set-cookie' ? tx('guárdala con -c', 'save it with -c') : k === 'location' ? tx('síguela con -L', 'follow it with -L') : k === 'allow' ? tx('métodos permitidos', 'allowed methods') : ''; return '<div class="anat r-' + (k === 'set-cookie' ? 'cookie' : k === 'location' ? 'url' : 'plain') + '"><code>' + esc(x[0] + ': ' + x[1]) + '</code>' + (n ? '<span class="anat-src">' + n + '</span>' : '') + '</div>'; }).join('');
  return h + '</div>';
}

/* ---------------------------------------------------------------- vista: módulos */
var modFilter = null;
function renderPractice(arg) {
  var total = PX.EX.length, d = doneCount(PX.EX), nx = nextEx();
  var h = '<div class="fade"><h1 class="title">' + tx('Práctica: teclea curl hasta que salga solo', 'Practice: type curl until it comes naturally') + '</h1><p class="lead">' + tx('Lee el enunciado, escribe el comando y mira qué pasa. La corrección comprueba la petición que salió, no el texto: si hay varias formas correctas, valen todas.', 'Read the task, type the command and see what happens. Checking looks at the request that was sent, not the text: any correct way counts.') + '</p>';
  h += '<div class="pr-top"><div class="progwrap"><div class="bar"><i style="width:' + (d / total * 100) + '%"></i></div><span>' + d + '/' + total + '</span></div>' + (nx ? '<button class="btn pri" data-go="px:' + nx.id + '">' + (d ? tx('Continuar', 'Continue') : tx('Empezar', 'Start')) + ' · ' + esc(tx(nx.es, nx.en)) + '</button>' : '') + '</div><div class="ptasks">';
  PX.MODULES.forEach(function (m) {
    var list = exOfMod(m.id), dn = doneCount(list), started = list.some(function (e) { return state.tries[e.id]; });
    h += '<div id="mod-' + m.id + '">' + taskCard({ id: m.id, title: m.id + '. ' + tx(m.es, m.en), status: dn === list.length ? 'done' : dn || started ? 'doing' : 'todo', icon: 'terminal', prio: modMinutes(m.id) + ' min', tasks: list.map(function (e) { return { label: tx(e.es, e.en), done: isDone(e.id), active: nx && nx.id === e.id, go: 'px:' + e.id, tag: e.reto ? tx('reto', 'challenge') : '' }; }) }) + '</div>';
  });
  el('main').innerHTML = h + '</div></div>';
  wireGo(el('main'));
  if (arg) { var t = el('mod-' + arg); if (t) t.scrollIntoView({ block: 'start' }); }
}
function wireGo(root) { root.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-go'), i = v.indexOf(':'); if (i < 0) go(v); else go(v.slice(0, i), v.slice(i + 1)); }); }); }

/* ---------------------------------------------------------------- vista: ejercicio */
var PXS = null;                                            // estado del ejercicio abierto
function hintsHTML(ex) {
  var open = state.hints[ex.id] || 0;
  return '<ol class="hints">' + ex.hints.map(function (x, i) { return i < open ? '<li>' + md(tx(x.es, x.en)) + '</li>' : ''; }).join('') + '</ol>' +
    (open < ex.hints.length ? '<button class="btn sec" data-hint>' + ic('help') + ' ' + tx('Ver pista ', 'Show hint ') + (open + 1) + ' / ' + ex.hints.length + '</button>' : '<p class="faint">' + tx('No hay más pistas. Lo siguiente es la solución.', 'No more hints. Next stop is the solution.') + '</p>');
}
function solutionHTML(ex) {
  if (!isDone(ex.id) && !state.seenSol[ex.id]) return '<p class="muted">' + tx('Inténtalo antes: aprender curl es equivocarse tecleando. Si la abres, el ejercicio contará como resuelto con ayuda.', 'Try first: you learn curl by typing it wrong. If you open it, the exercise counts as solved with help.') + '</p><button class="btn sec" data-sol>' + tx('Mostrar la solución', 'Show the solution') + '</button>';
  var h = ex.sol.map(codeBlock).join('');
  h += '<div class="tblwrap"><table class="tbl parts"><thead><tr><th>' + tx('Parte', 'Part') + '</th><th>' + tx('Qué hace', 'What it does') + '</th><th>' + tx('Por qué', 'Why') + '</th></tr></thead><tbody>' + ex.parts.map(function (p) { return '<tr><td><code>' + esc(p[0]) + '</code></td><td>' + md(tx(p[1], p[3])) + '</td><td>' + (md(tx(p[2], p[4])) || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  if (ex.oops && ex.oops.length) h += '<h4 aria-level="2">' + tx('Errores típicos', 'Typical mistakes') + '</h4>' + ex.oops.map(codeBlock).join('');
  return h;
}
function goalHTML(ex) {
  return '<h4 aria-level="2">' + tx('Qué tienes que hacer', 'What to do') + '</h4><p>' + md(tx(ex.goal.es, ex.goal.en)) + '</p><h4 aria-level="2">' + tx('Concepto', 'Concept') + '</h4><p>' + md(tx(ex.concept.es, ex.concept.en)) + '</p><h4 aria-level="2">' + tx('Qué buscar en la salida', 'What to look for in the output') + '</h4><p>' + md(tx(ex.look.es, ex.look.en)) + '</p>';
}
function renderPx(id) {
  var ex = exById(id); if (!ex) { renderPractice(); return; }
  var m = PX.MODULES.filter(function (x) { return x.id === ex.mod; })[0], list = exOfMod(ex.mod), pos = list.indexOf(ex), gi = PX.EX.indexOf(ex);
  var h = '<div class="fade px"><nav class="crumb" aria-label="' + tx('Dónde estás', 'Breadcrumb') + '"><button class="linkish" data-go="practice:' + m.id + '">' + tx('Práctica', 'Practice') + ' · ' + esc(tx(m.es, m.en)) + '</button> <span>' + (pos + 1) + '/' + list.length + '</span></nav>';
  h += '<div class="px-h"><h1 class="title">' + esc(tx(ex.es, ex.en)) + '</h1><span class="px-nav">' + (gi > 0 ? '<button class="iconbtn" data-go="px:' + PX.EX[gi - 1].id + '" aria-label="' + tx('Ejercicio anterior', 'Previous exercise') + '" title="' + tx('Ejercicio anterior', 'Previous exercise') + '">' + ic('chevronl') + '</button>' : '') + (gi < PX.EX.length - 1 ? '<button class="iconbtn" data-go="px:' + PX.EX[gi + 1].id + '" aria-label="' + tx('Ejercicio siguiente', 'Next exercise') + '" title="' + tx('Ejercicio siguiente', 'Next exercise') + '">' + ic('chevron') + '</button>' : '') + '</span></div>';
  h += '<div id="px-ok"></div><div class="px-grid"><div class="px-l">' + liquidTabs('pxt', [
    { id: 'goal', label: tx('Enunciado', 'Task'), html: goalHTML(ex) },
    { id: 'hints', label: tx('Pistas', 'Hints'), html: '<div data-hints>' + hintsHTML(ex) + '</div>' },
    { id: 'sol', label: tx('Solución', 'Solution'), html: '<div data-solbox>' + solutionHTML(ex) + '</div>' }
  ], 'goal') + '</div><div class="px-r">' + termHTML('pxterm', '<div id="px-coach" aria-live="polite"></div>') + '</div></div></div>';
  el('main').innerHTML = h;
  liquidWire(el('pxt')); wireGo(el('main'));
  PXS = { ex: ex, runs: [], fails: 0, last: null };
  if (isDone(ex.id)) okBox(ex, false);
  wirePxPanels(ex);
  termWire('pxterm', { onRun: onPxRun, onReset: function () { PXS.runs = []; PXS.last = null; } });
}
function wirePxPanels(ex) {
  var hb = el('main').querySelector('[data-hint]');
  if (hb) hb.onclick = function () { openHint(ex); };
  var sb = el('main').querySelector('[data-sol]');
  if (sb) sb.onclick = function () { state.seenSol[ex.id] = 1; save(); el('main').querySelector('[data-solbox]').innerHTML = solutionHTML(ex); wireMain(); };
  wireMain();
}
function openHint(ex) {
  state.hints[ex.id] = Math.min(ex.hints.length, (state.hints[ex.id] || 0) + 1); save();
  el('main').querySelector('[data-hints]').innerHTML = hintsHTML(ex); wirePxPanels(ex);
}
function onPxRun(rec, term) {
  var ex = PXS.ex; PXS.runs.push(rec); PXS.last = rec;
  var ctx = { last: rec, runs: PXS.runs, env: term.sh.env, fs: term.sh.fs }, pass = false;
  try { pass = !!ex.check(ctx); } catch (e) { pass = false; }
  var co = el('px-coach');
  if (pass) { co.innerHTML = ''; solve(ex); return; }
  var isTry = !!rec.error || rec.steps.some(function (s) { return s.argv[0] === 'curl'; });
  if (!isTry || isDone(ex.id)) { co.innerHTML = ''; return; }
  PXS.fails++; state.tries[ex.id] = (state.tries[ex.id] || 0) + 1; save();
  var tips = rec.error ? [] : coach(ex, ctx, PXS.fails), need = 2 + (ex.sol.length - 1), hintNow = false;
  if (PXS.fails >= need && (PXS.fails - need) % 2 === 0 && (state.hints[ex.id] || 0) < ex.hints.length) { openHint(ex); hintNow = true; }
  var ic2 = { miss: tx('Falta', 'Missing'), extra: tx('Sobra', 'Extra'), swap: tx('Cambia', 'Swap'), path: tx('Ruta', 'Path') };
  var last = state.hints[ex.id] ? ex.hints[state.hints[ex.id] - 1] : null;
  co.innerHTML = '<div class="coach card soft"><h3 aria-level="2">' + ic('target') + ' ' + tx('Todavía no', 'Not yet') + '</h3>' +
    (tips.length ? '<ul class="an-issues">' + tips.map(function (t) { return '<li class="c-' + t.t + '"><b>' + ic2[t.t] + '</b><span>' + md(tx(t.es, t.en)) + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">' + (rec.error ? tx('bash no llegó a ejecutarlo. Mira el aviso de arriba.', 'bash never ran it. See the notice above.') : tx('Las piezas parecen las correctas: revisa los valores, las comillas y el orden. Debajo tienes la petición que salió de verdad.', 'The pieces look right: check values, quotes and order. The request really sent is right below.')) + '</p>') +
    (hintNow && last ? '<p class="coach-hint">' + ic('help') + '<span>' + md(tx(last.es, last.en)) + '</span></p>' : '') + '</div>';
}
function solve(ex) {
  var fresh = !isDone(ex.id);
  if (fresh) {
    var h = state.hints[ex.id] || 0, help = !!state.seenSol[ex.id], xp = help ? 4 : Math.max(8, 20 - h * 4), day = ymd(new Date()), before = badges().filter(function (b) { return b.on; }).length;
    state.done[ex.id] = { d: day, h: h, s: help ? 1 : 0 }; state.activity[day] = (state.activity[day] || 0) + 1; state.xp += xp; save();
    renderSide();
    var bs = badges().filter(function (b) { return b.on; });
    toast(tx('Resuelto', 'Solved') + ' · +' + xp + ' XP' + (bs.length > before ? ' · ' + tx('insignia nueva', 'new badge') : ''), true);
  }
  el('main').querySelector('[data-solbox]').innerHTML = solutionHTML(ex); wirePxPanels(ex);
  okBox(ex, fresh);
}
function okBox(ex, animate) {
  var nx = nextEx(ex.id), box = el('px-ok');
  box.innerHTML = '<div class="okbox"><span class="okbox-ic">' + ic('check') + '</span><div><b>' + tx('Resuelto', 'Solved') + '</b><p>' + md(tx(ex.look.es, ex.look.en)) + '</p></div>' + (nx ? '<button class="btn pri" data-go="px:' + nx.id + '">' + tx('Siguiente paso', 'Next step') + ' ' + ic('arrow') + '</button>' : '<button class="btn pri" data-go="dojo">' + tx('Ir al Dojo', 'Go to the Dojo') + '</button>') + '<button class="btn sec" data-why>' + tx('Ver el desmontaje', 'See the breakdown') + '</button></div>';
  wireGo(box); box.querySelector('[data-why]').onclick = function () { el('pxt')._select('sol'); el('pxt').scrollIntoView({ block: 'nearest', behavior: REDUCED.matches ? 'auto' : 'smooth' }); };
  if (animate && !REDUCED.matches) box.firstChild.animate({ opacity: [0, 1], transform: ['translateY(-8px) scale(.98)', 'none'] }, { duration: 320, easing: EASE_OUT });
  if (animate) { var r = box.getBoundingClientRect(); if (r.top < 60) box.scrollIntoView({ block: 'start', behavior: REDUCED.matches ? 'auto' : 'smooth' }); }
}

/* ---------------------------------------------------------------- vista: terminal libre */
function renderSandbox() {
  el('main').innerHTML = '<div class="fade"><h1 class="title">' + tx('Terminal libre', 'Free terminal') + '</h1><p class="lead">' + tx('Sin enunciado ni corrección: prueba, rompe y mira la petición. `curl $U/` enseña todo lo que hay en el servidor.', 'No task, no checking: try, break and look at the request. `curl $U/` lists everything on the server.').replace(/`([^`]+)`/g, '<code>$1</code>') + '</p><div class="sb">' + termHTML('sbterm') + '</div></div>';
  termWire('sbterm', {});
}

/* ---------------------------------------------------------------- vista: Dojo */
/* El servidor (Python y su gemelo) responde en español; aquí van los enunciados en inglés */
var RETOS_EN = [
  ['Headers: -i versus -I', 'This flag travels in a HEADER of the response to a GET. Try `curl -s URL` first (body only), then `curl -sI URL`. Why does -I miss it? Which option shows headers AND makes a GET?'],
  ['Redirects: -L and -v', 'This resource redirects you. The flag is in a header of the INTERMEDIATE hop, not on the final page. -L takes you to the end, but do you see the way there? Use -v (or -i with -L).'],
  ['Basic Auth with -u (user, not email; mind the $)', '/r03/private is protected with HTTP Basic Auth. There is a listable backup directory at /r03/backup/. Get the credentials and log in with -u. Mind WHICH user Basic Auth expects, and the bash quotes.'],
  ['Bash quotes and the $', 'POST the field `payload` with EXACTLY this value (a webshell):\n    <?php system($_GET["c"]); ?>\nThe server tells you what it got. If something is missing, blame your shell.'],
  ['-d versus --data-urlencode', 'POST the field `q` with EXACTLY this value:\n    a&b=c d+e%41\nWith -d the server receives something else. Find out why.'],
  ['--get / -G with --data-urlencode', "This search ONLY accepts GET. Send the parameter `filtro` with the value:\n    ' OR '1'='1' -- -\nWithout writing %27 or + by hand."],
  ['WebDAV: OPTIONS', 'Ask the server which methods it accepts on /dav/ (and look at ALL the response headers). Remember: Allow is only informative.'],
  ['WebDAV: PUT with -T', 'Upload a file containing `hola` to /dav/prueba.txt. Allow (challenge 7) did not list PUT... try it anyway.'],
  ['WebDAV: PROPFIND and Depth', 'The normal /dav/ listing hides files starting with a dot. List the directory with PROPFIND (header Depth: 1) and find the flag.'],
  ['WebDAV: COPY (and the -X without URL mistake)', 'There is a hidden file /dav/.flag. A GET returns 403. Copy it on the server to a name without a dot using COPY + the Destination header, then read it. COPY takes TWO URLs.'],
  ['WebDAV: MOVE and DELETE', 'MOVE /dav/borrador.txt to /dav/final.txt, then DELETE /dav/final.txt. The DELETE response is 204 (no body): the flag is in a header. If you break something: `curl -X POST $U/reset`'],
  ['Cookies: -c and -b (cookie jar)', 'POST a login to /r12/login with usuario=james and clave=password1, visit /r12/panel and then /r12/flag. Each step gives you a new cookie: if you do not SAVE and RESEND them all, you will not get there.'],
  ['JSON with -H and -d', 'POST to /r13/api the JSON {"usuario":"james","admin":true} (admin is a boolean, not text). The server requires the right Content-Type and valid JSON.'],
  ['-F with ; inside filename=', 'Upload any file in the field `file` (multipart) declaring this exact name:\n    a.txt;id;#\ncurl uses ; to separate options inside -F. How do you protect it?'],
  ['Path traversal and --path-as-is', '/r15/static/ serves files without validating the path. The flag is at /r15/privado/flag.txt, but that folder is forbidden if requested directly. Leave static/ with ../ and make sure the ../ ARRIVES.'],
  ['What you send: --trace-ascii and -d @file', "Create nota.txt with three lines: printf 'linea1\\nlinea2\\nlinea3\\n' > nota.txt and POST it to /r16 with Content-Type: text/plain, intact. If the server says it arrived changed, look at what you send with --trace-ascii -"]
];
function dojoSolve(flag, auto) {
  var m = /FLAG\{dojo-(\d\d)-[0-9a-f]{8}\}/i.exec(flag || ''); if (!m) return false;
  var n = parseInt(m[1], 10); if (SRV.flag(n).toLowerCase() !== m[0].toLowerCase()) return false;
  if (!state.dojo[n]) { state.dojo[n] = ymd(new Date()); state.xp += 40; save(); renderSide(); toast(tx('Reto ', 'Challenge ') + n + tx(' del Dojo superado', ' of the Dojo solved') + ' · +40 XP', true); if (auto && view.name === 'dojo') markDojo(); }
  return true;
}
function markDojo() { SRV.RETOS.forEach(function (r) { var c = el('dj-' + r[0]); if (c) c.classList.toggle('done', !!state.dojo[r[0]]); }); var k = el('dj-n'); if (k) k.textContent = Object.keys(state.dojo).length + '/16'; }
function renderDojo(arg) {
  var h = '<div class="fade"><h1 class="title">' + tx('Dojo: 16 retos sin pistas', 'Dojo: 16 challenges, no hints') + ' <span class="faint" id="dj-n"></span></h1><p class="lead">' + tx('Cada reto esconde una flag. Resuélvelos aquí o, mejor, con tu curl de Kali contra el servidor de verdad: las flags son las mismas.', 'Each challenge hides a flag. Solve them here or, better, with your Kali curl against the real server: the flags are the same.') + '</p>';
  h += '<div class="card soft"><h3 aria-level="2">' + ic('terminal') + ' ' + tx('En tu Kali, con curl real', 'On your Kali, with real curl') + '</h3>' + codeBlock('git clone https://github.com/heindall92/curl-lab && cd curl-lab\npython3 dojo/server.py') + '<p class="muted" style="margin-top:8px">' + tx('Solo escucha en 127.0.0.1 y no ejecuta comandos en tu máquina: el fallo de inyección y la webshell están simulados. En otra terminal: ', 'It only listens on 127.0.0.1 and runs no commands on your machine: the injection flaw and the webshell are simulated. In another terminal: ') + '<code>U=' + DOJO_U + '; curl $U/</code></p>';
  h += '<form class="finp" id="dj-f" style="margin-top:12px"><input type="text" id="dj-i" placeholder="FLAG{dojo-…}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Flag"><button class="btn pri">' + tx('Comprobar', 'Check') + '</button></form></div>';
  h += '<div class="dj-grid">' + SRV.RETOS.map(function (r) { return '<article class="dj" id="dj-' + r[0] + '"><header><span class="dj-n">' + String(r[0]).padStart(2, '0') + '</span><h3 aria-level="2">' + esc(tx(r[1], RETOS_EN[r[0] - 1][0])) + '</h3><span class="dj-ok">' + ic('checkcircle') + '</span></header><p>' + md(tx(r[3], RETOS_EN[r[0] - 1][1])).replace(/\n(?! )/g, ' ').replace(/ ?\n +/g, '<br>') + '</p><button class="linkish" data-try="' + esc(r[2]) + '"><code>$U' + esc(r[2]) + '</code> ' + tx('en la terminal', 'in the terminal') + '</button></article>'; }).join('') + '</div><div class="sb" id="dj-term">' + termHTML('djterm') + '</div></div>';
  el('main').innerHTML = h; wireMain(); markDojo();
  var t = termWire('djterm', {});
  el('dj-f').onsubmit = function (e) { e.preventDefault(); var i = el('dj-i'); if (dojoSolve(i.value.trim(), true)) { i.value = ''; toast(tx('Flag correcta', 'Correct flag'), true); } else toast(L('wrong'), false); };
  el('main').querySelectorAll('[data-try]').forEach(function (b) { b.onclick = function () { t.set('curl -i $U' + b.getAttribute('data-try')); el('dj-term').scrollIntoView({ block: 'start', behavior: REDUCED.matches ? 'auto' : 'smooth' }); t.inp.focus({ preventScroll: true }); }; });
  if (arg && el('dj-' + arg)) el('dj-' + arg).scrollIntoView({ block: 'center' });
}

/* ---------------------------------------------------------------- vista: analizar un fichero */
var SAMPLE = '#!/bin/bash\n# comandos de un CTF, con sus errores\nU=http://127.0.0.1:8080\ncurl -u "admin:Tr0pic@l$un" $U/r03/private\ncurl -X POST -d \'{"usuario":"james"}\' $U/r13/api\ncurl -s -F file=@a.txt;filename=x.php $U/subir\ncurl -s $U/r15/static/../privado/flag.txt\ncurl -v $U/eco | grep Host\ncurl -s -b cookies.txt $U/r12/panel\n';
function renderAnalyze() {
  el('main').innerHTML = '<div class="fade"><h1 class="title">' + tx('Analiza tus comandos', 'Analyse your commands') + '</h1><p class="lead">' + tx('Suelta un script, tu historial o las notas de un CTF: saco cada curl y te digo qué falta, qué sobra y por qué. No se ejecuta nada ni sale de tu navegador.', 'Drop a script, your history or CTF notes: every curl is checked for what is missing, what is extra and why. Nothing is run and nothing leaves your browser.') + '</p>' + dropZone('dz', tx('Suelta aquí un .sh, .txt o .md', 'Drop a .sh, .txt or .md here'), tx('o toca para elegirlo', 'or tap to choose it')) +
    '<div class="dz-act"><button class="btn sec" data-sample>' + tx('Probar con un ejemplo', 'Try an example') + '</button></div><details class="disc"><summary>' + ic('chevron', 'chev') + tx('O pega el texto', 'Or paste the text') + '</summary><textarea id="an-t" class="paste" rows="6" spellcheck="false" autocapitalize="off" aria-label="' + tx('Comandos', 'Commands') + '"></textarea><button class="btn pri" data-an-go>' + tx('Analizar', 'Analyse') + '</button></details><div id="an-r" aria-live="polite"></div></div>';
  dropWire(el('dz'), report);
  el('main').querySelector('[data-sample]').onclick = function () { el('dz')._take(SAMPLE, 'ctf.sh'); };
  el('main').querySelector('[data-an-go]').onclick = function () { report(el('an-t').value); };
}
function report(text) {
  var box = el('an-r'); if (!box) return;
  var r = XP.analyzeText(text, { U: DOJO_U, HOME: '/home/kali' });
  if (!r.total) { box.innerHTML = '<p class="card soft muted">' + tx('No he encontrado ningún comando curl en ese texto.', 'No curl commands found in that text.') + '</p>'; return; }
  var clean = r.commands.filter(function (c) { return !c.issues.length; }).length;
  box.innerHTML = '<h2 class="sec">' + r.total + ' ' + tx(r.total === 1 ? 'comando curl' : 'comandos curl', r.total === 1 ? 'curl command' : 'curl commands') + ' · ' + r.counts.error + ' ' + tx('errores', 'errors') + ' · ' + r.counts.warn + ' ' + tx('avisos', 'warnings') + ' · ' + clean + ' ' + tx('limpios', 'clean') + '</h2>' + r.commands.map(function (c) { return '<div class="card soft"><p class="faint">' + tx('Línea ', 'Line ') + c.line + '</p>' + codeBlock(c.cmd) + (c.issues.length ? issuesHTML(c.issues) : '<p class="solved" style="margin-top:10px">' + ic('check') + ' ' + tx('Sin avisos', 'No notices') + '</p>') + '</div>'; }).join('');
  wireMain();
}

/* ---------------------------------------------------------------- vista: plan de estudio */
var planSel = null;
function streak() { var n = 0, d = new Date(); if (!state.activity[ymd(d)]) d.setDate(d.getDate() - 1); while (state.activity[ymd(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function dayHTML(ds) {
  var ex = PX.EX.filter(function (e) { return state.done[e.id] && state.done[e.id].d === ds; }), pl = state.plan[ds] || [], d = parseYmd(ds);
  var h = '<h3 aria-level="2">' + d.getDate() + ' ' + (lang() === 'es' ? 'de ' : '') + MONTHS[lang()][d.getMonth()] + '</h3><h4 aria-level="3">' + tx('Planificado', 'Planned') + '</h4>';
  h += pl.length ? '<ul class="plan-l">' + pl.map(function (id) { var m = PX.MODULES.filter(function (x) { return x.id === id; })[0], l = exOfMod(id); return '<li><button class="linkish" data-go="practice:' + id + '">' + id + '. ' + esc(tx(m.es, m.en)) + '</button><span class="faint">' + doneCount(l) + '/' + l.length + '</span><button class="iconbtn" data-unplan="' + id + '" aria-label="' + tx('Quitar del plan', 'Remove from plan') + '">' + ic('x') + '</button></li>'; }).join('') + '</ul>' : '<p class="muted">' + tx('Nada todavía.', 'Nothing yet.') + '</p>';
  var free = PX.MODULES.filter(function (m) { return pl.indexOf(m.id) < 0 && doneCount(exOfMod(m.id)) < exOfMod(m.id).length; });
  if (free.length) h += '<div class="plan-add"><select id="plan-s" aria-label="' + tx('Módulo', 'Module') + '">' + free.map(function (m) { return '<option value="' + m.id + '">' + m.id + '. ' + esc(tx(m.es, m.en)) + ' (' + modMinutes(m.id) + ' min)</option>'; }).join('') + '</select><button class="btn sec" data-plan>' + tx('Añadir al día', 'Add to day') + '</button></div>';
  h += '<h4 aria-level="3">' + tx('Resuelto ese día', 'Solved that day') + '</h4>' + (ex.length ? '<ul class="plan-l">' + ex.map(function (e) { return '<li><button class="linkish" data-go="px:' + e.id + '">' + esc(tx(e.es, e.en)) + '</button></li>'; }).join('') + '</ul>' : '<p class="muted">' + tx('Ningún ejercicio.', 'No exercises.') + '</p>');
  return h;
}
function renderPlan() {
  if (!planSel) planSel = new Date();
  var marks = Object.assign({}, state.activity); Object.keys(state.plan).forEach(function (k) { if (state.plan[k].length && !marks[k]) marks[k] = .1; });
  el('main').innerHTML = '<div class="fade"><h1 class="title">' + tx('Plan de estudio', 'Study plan') + '</h1><p class="lead">' + tx('Elige un día y ponle módulos. Los días con actividad se marcan solos.', 'Pick a day and give it modules. Days with activity mark themselves.') + (streak() ? ' ' + tx('Llevas ', 'You are on a ') + '<b>' + streak() + ' ' + tx(streak() === 1 ? 'día' : 'días seguidos', '-day streak') + '</b>.' : '') + '</p><div class="plan">' + calendarCard({ id: 'cal', sel: planSel, marks: marks }) + '<section class="card soft plan-d" id="plan-d"></section></div></div>';
  function day() {
    var ds = ymd(planSel), box = el('plan-d'); box.innerHTML = dayHTML(ds); wireGo(box);
    var a = box.querySelector('[data-plan]'); if (a) a.onclick = function () { (state.plan[ds] = state.plan[ds] || []).push(+el('plan-s').value); save(); renderPlan(); };
    box.querySelectorAll('[data-unplan]').forEach(function (b) { b.onclick = function () { state.plan[ds] = state.plan[ds].filter(function (x) { return x !== +b.getAttribute('data-unplan'); }); if (!state.plan[ds].length) delete state.plan[ds]; save(); renderPlan(); }; });
  }
  calendarWire(el('cal'), { onPick: function (d) { planSel = parseYmd(d); day(); }, onMonth: function (n) { var last = new Date(planSel.getFullYear(), planSel.getMonth() + n + 1, 0).getDate(); planSel = new Date(planSel.getFullYear(), planSel.getMonth() + n, Math.min(planSel.getDate(), last)); renderPlan(); } });
  day();
}

/* ---------------------------------------------------------------- insignias, perfil y acerca de */
function badges() {
  var ids = Object.keys(state.done), clean = ids.filter(function (k) { return !state.done[k].h && !state.done[k].s; }).length;
  function mod(n) { var l = exOfMod(n); return doneCount(l) === l.length; }
  return [
    { es: 'Primer curl', en: 'First curl', w: ['Resuelve un ejercicio', 'Solve one exercise'], on: ids.length >= 1 },
    { es: 'Comillas domadas', en: 'Quotes tamed', w: ['Completa el módulo 5', 'Finish module 5'], on: mod(5) },
    { es: 'Tarro lleno', en: 'Full jar', w: ['Completa el módulo 8 (cookies)', 'Finish module 8 (cookies)'], on: mod(8) },
    { es: 'WebDAV', en: 'WebDAV', w: ['Completa el módulo 10', 'Finish module 10'], on: mod(10) },
    { es: 'Sin red', en: 'No safety net', w: ['25 ejercicios sin pistas ni solución', '25 exercises with no hints or solution'], on: clean >= 25 },
    { es: 'Tres días seguidos', en: 'Three days in a row', w: ['Racha de 3 días', '3-day streak'], on: streak() >= 3 },
    { es: 'Cinturón negro', en: 'Black belt', w: ['Los 16 retos del Dojo', 'All 16 Dojo challenges'], on: Object.keys(state.dojo).length >= 16 },
    { es: 'Curl completo', en: 'Full curl', w: ['Todos los ejercicios', 'Every exercise'], on: ids.length >= PX.EX.length }
  ];
}
function initials() { var n = (state.name || '').trim(); return n ? n.split(/\s+/).slice(0, 2).map(function (x) { return x[0].toUpperCase(); }).join('') : '?'; }
function paintProfile() { el('btn-prof').textContent = initials(); el('btn-prof').title = state.name || tx('Perfil (invitado)', 'Profile (guest)'); el('btn-prof').setAttribute('aria-label', tx('Perfil', 'Profile')); }
function accentsHTML() { return '<div class="swatches">' + ACCENTS.map(function (a) { return '<button class="sw' + (state.accent === a[0] ? ' on' : '') + '" data-ac="' + a[0] + '" style="background:' + a[1] + ';color:' + a[1] + '" aria-label="' + tx(a[2], a[3]) + '" title="' + tx(a[2], a[3]) + '" aria-pressed="' + (state.accent === a[0]) + '"></button>'; }).join('') + '</div>'; }
function wireAccents(root, after) { root.querySelectorAll('[data-ac]').forEach(function (b) { b.onclick = function () { state.accent = b.getAttribute('data-ac'); save(); applyPrefs(); after(); }; }); }
function renderProfile() {
  var li = levelInfo(), d = doneCount(PX.EX), clean = Object.keys(state.done).filter(function (k) { return !state.done[k].h && !state.done[k].s; }).length, bs = badges();
  el('main').innerHTML = '<div class="fade"><div class="prof-h"><span class="avatar xl">' + esc(initials()) + '</span><div><h1 class="title">' + esc(state.name || tx('Invitado', 'Guest')) + '</h1><p class="muted">' + li.cur[lang()] + ' · ' + state.xp + ' XP</p></div></div>' +
    '<dl class="stats"><div><dt>' + tx('Ejercicios', 'Exercises') + '</dt><dd>' + d + '/' + PX.EX.length + '</dd></div><div><dt>' + tx('Sin ayuda', 'Without help') + '</dt><dd>' + clean + '</dd></div><div><dt>Dojo</dt><dd>' + Object.keys(state.dojo).length + '/16</dd></div><div><dt>' + tx('Racha', 'Streak') + '</dt><dd>' + streak() + ' ' + tx('d', 'd') + '</dd></div></dl>' +
    '<section class="card soft"><h3 aria-level="2">' + tx('Tu nombre', 'Your name') + '</h3><form class="finp" id="pf"><input id="pf-n" type="text" maxlength="40" value="' + esc(state.name || '').replace(/"/g, '&quot;') + '" aria-label="' + tx('Nombre', 'Name') + '"><button class="btn pri">' + tx('Guardar', 'Save') + '</button></form><p class="faint" style="margin-top:8px">' + tx('Se guarda solo en este navegador.', 'Stored only in this browser.') + '</p><h3 style="margin-top:16px">' + L('accent') + '</h3>' + accentsHTML() + '</section>' +
    '<h2 class="sec">' + tx('Insignias', 'Badges') + '</h2><ul class="badges">' + bs.map(function (b) { return '<li class="' + (b.on ? 'on' : '') + '">' + ic(b.on ? 'award' : 'lock') + '<div><b>' + tx(b.es, b.en) + '</b><span>' + tx(b.w[0], b.w[1]) + '</span></div></li>'; }).join('') + '</ul></div>';
  el('pf').onsubmit = function (e) { e.preventDefault(); state.name = el('pf-n').value.trim(); save(); paintProfile(); renderProfile(); toast(tx('Guardado', 'Saved'), true); };
  wireAccents(el('main'), renderProfile);
}
function welcome() {
  openModal('<div class="modal" role="dialog" aria-modal="true" aria-label="' + tx('Bienvenida', 'Welcome') + '"><h3 aria-level="2">' + tx('¿Cómo te llamo?', 'What should I call you?') + '</h3><p class="muted">' + tx('Tu nombre y tu progreso se guardan solo en este navegador.', 'Your name and progress are stored only in this browser.') + '</p><form class="finp" id="wf" style="margin-top:14px"><input id="wf-n" type="text" maxlength="40" aria-label="' + tx('Nombre', 'Name') + '"><button class="btn pri">' + tx('Entrar', 'Enter') + '</button></form><button class="btn ter" data-guest style="margin-top:10px">' + tx('Seguir como invitado', 'Continue as guest') + '</button></div>');
  function end(n) { state.name = n; state.welcomed = 1; save(); closeModal(); paintProfile(); }
  el('wf').onsubmit = function (e) { e.preventDefault(); end(el('wf-n').value.trim()); renderMain(); };
  el('modal').querySelector('[data-guest]').onclick = function () { end(''); };
  el('wf-n').focus();
}
var BRAND = {"github": "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12", "hackthebox": "m22.5106 6.4566.0008-.0123a.888.888 0 0 0-.2717-.6384c-.0084-.0084-.018-.0155-.0267-.0235-.0186-.0166-.0371-.0333-.0572-.0484-.0193-.0147-.04-.0276-.0607-.0406-.0096-.006-.0182-.0131-.0281-.0188L12.4576.1266a.891.891 0 0 0-.9223.0043L1.933 5.6744c-.0107.0062-.0203.014-.0307.0205-.0073.0047-.015.008-.0223.0128-.007.0047-.013.0106-.02.0155a.8769.8769 0 0 0-.147.1333l-.0026.003a.8872.8872 0 0 0-.2218.5847l.0009.014c-.0002.0088-.0015.0176-.0015.0264v11.0708c0 .3277.1802.6288.469.7836l9.5986 5.5417c.0076.0044.0158.0075.0236.0117a.8754.8754 0 0 0 .166.0687c.0134.004.0266.0083.0401.0117a.8793.8793 0 0 0 .072.0142c.0117.0019.0232.0045.0349.006a.835.835 0 0 0 .2157 0c.0117-.0015.0232-.0041.0348-.006a.9.9 0 0 0 .072-.0142c.0135-.0034.0267-.0077.04-.0117a.895.895 0 0 0 .0646-.0217.9134.9134 0 0 0 .1015-.047c.0078-.0042.016-.0072.0236-.0117l9.5986-5.5417a.8888.8888 0 0 0 .469-.7836V6.4779c0-.0071-.0012-.0142-.0014-.0213zM5.2543 6.0822l6.5367-3.774a.4182.4182 0 0 1 .4182 0l6.5366 3.774a.4182.4182 0 0 1 0 .7243l-6.5367 3.774a.4182.4182 0 0 1-.4182 0l-6.5366-3.774a.4182.4182 0 0 1 0-.7243zm5.6134 14.3449a.4172.4172 0 0 1-.626.3613L3.718 17.0218a.4173.4173 0 0 1-.2086-.3613V9.1279a.4172.4172 0 0 1 .6258-.3613l6.524 3.7666a.4172.4172 0 0 1 .2086.3614v7.5325zm9.623-3.7666a.4173.4173 0 0 1-.2086.3613l-6.5239 3.7666a.4172.4172 0 0 1-.6259-.3613v-7.5325c0-.149.0796-.2868.2087-.3614l6.5239-3.7666a.4172.4172 0 0 1 .6258.3613v7.5326z"};
function brandIcon(n) { return BRAND[n] ? '<svg class="ic brand" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="' + BRAND[n] + '"/></svg>' : n === 'linkedin' ? '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>' : ic('globe'); }
function renderAbout() {
  var links = [['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/yoandyrd92/'], ['github', 'GitHub', 'https://github.com/heindall92'], ['globe', tx('Portafolio', 'Portfolio'), 'https://yoandyramirez.com'], ['hackthebox', 'HackTheBox', 'https://profile.hackthebox.com/profile/019c5812-b4ca-7315-b12f-14db6d2b42fa']];
  var labs = [['Megalodon', 'megalodon', 'Wireshark: capturas, filtros y retos.', 'Wireshark: captures, filters and challenges.'], ['WhiteFox', 'WhiteFox', 'Nessus: recorridos guiados y ejercicios.', 'Nessus: guided tours and exercises.'], ['Blue-Jr', 'Blue-Jr', 'Turnos de nivel 1 en un SOC.', 'Level-1 SOC shifts.'], ['Atlas GRC', 'atlas-grc', 'ISO/IEC 27001 desde cero.', 'ISO/IEC 27001 from scratch.']];
  function a(href, inner, cls) { return '<a class="' + (cls || 'btn sec') + '" href="' + href + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>'; }
  el('main').innerHTML = '<div class="fade"><h1 class="title">' + tx('Acerca de Lab curl', 'About Lab curl') + '</h1><p class="lead">' + tx('Un laboratorio sin conexión para aprender curl tecleándolo: ' + PX.EX.length + ' ejercicios, un Dojo con servidor propio y una ayuda que explica dónde va cada pieza.', 'An offline lab to learn curl by typing it: ' + PX.EX.length + ' exercises, a Dojo with its own server and help that explains where each piece goes.') + '</p>' +
    '<section class="card author"><span class="avatar xl">YR</span><div><h3 aria-level="2">Yoandy Ramírez Delgado</h3><p class="muted">Junior Pentester · eJPTv2 · AI Governance (ISO 42001) · SysAdmin</p><p class="links">' + links.map(function (l) { return a(l[2], brandIcon(l[0]) + ' ' + esc(l[1])); }).join('') + '</p></div></section>' +
    '<h2 class="sec">' + tx('Otros laboratorios', 'Other labs') + '</h2><div class="grid g2">' + labs.map(function (l) { return a('https://github.com/heindall92/' + l[1], '<h3 aria-level="2">' + l[0] + '</h3><p class="muted">' + tx(l[2], l[3]) + '</p>', 'tile'); }).join('') + '</div>' +
    '<section class="card soft"><h3 aria-level="2">' + tx('Hasta dónde llega la simulación', 'How far the simulation goes') + '</h3><p class="muted">' + tx('La terminal del navegador imita bash y curl 8.5 y se compara en las pruebas con los de verdad, pero no es un bash completo: si algo no se comporta como en tu Kali, manda tu Kali. HTTPS, proxies y HTTP/2 no están simulados.', 'The browser terminal imitates bash and curl 8.5 and is tested against the real ones, but it is not a full bash: if something differs from your Kali, trust your Kali. HTTPS, proxies and HTTP/2 are not simulated.') + '</p></section>' +
    '<section class="card soft"><h3 aria-level="2">' + tx('Privacidad y licencias', 'Privacy and licences') + '</h3><p class="muted">' + tx('Sin servidor, analítica ni cookies: tu progreso vive en este navegador. Código bajo MIT. Interruptor de tema, buscador, pestañas, tarjetas, calendario y zona de arrastre adaptados de ', 'No server, analytics or cookies: your progress lives in this browser. MIT-licensed code. Theme switch, search, tabs, cards, calendar and drop zone adapted from ') + a('https://github.com/shadcn-labs/Pin-UI', 'Pin UI', 'txt') + ' (MIT, © Rachit Thakur). ' + tx('Proyecto independiente, sin relación con curl ni con INE Security.', 'Independent project, not affiliated with curl or INE Security.') + '</p></section></div>';
}

/* ---------------------------------------------------------------- inicio */
function renderHome() {
  var d = doneCount(PX.EX), nx = nextEx(), m = nx && PX.MODULES.filter(function (x) { return x.id === nx.mod; })[0], today = (state.plan[ymd(new Date())] || []);
  var h = '<div class="fade"><section class="hero"><div class="hero-img" aria-hidden="true"></div><div class="hero-t"><h1 class="title">' + (state.name ? tx('Hola, ', 'Hi, ') + esc(state.name) : tx('Aprende curl tecleándolo', 'Learn curl by typing it')) + '</h1><p class="lead">' + tx('Lees, tecleas, ves la petición que sale y entiendes dónde va cada pieza.', 'You read, type, see the request that goes out and understand where each piece goes.') + '</p>';
  if (nx) h += '<p class="hero-n">' + (d ? tx('Siguiente paso', 'Next step') : tx('Empieza por aquí', 'Start here')) + ' · ' + esc(tx(m.es, m.en)) + '<b>' + esc(tx(nx.es, nx.en)) + '</b></p><button class="btn pri" data-go="px:' + nx.id + '">' + (d ? tx('Continuar', 'Continue') : tx('Empezar', 'Start')) + ' ' + ic('arrow') + '</button>';
  else h += '<button class="btn pri" data-go="dojo">' + tx('Ir al Dojo', 'Go to the Dojo') + ' ' + ic('arrow') + '</button>';
  h += '</div></section>';
  if (today.length) h += '<p class="today-l">' + ic('flag') + ' ' + tx('Hoy tenías planificado: ', 'Planned for today: ') + today.map(function (i) { return '<button class="linkish" data-go="practice:' + i + '">' + tx('módulo ', 'module ') + i + '</button>'; }).join(', ') + '</p>';
  h += '<div class="mods">' + PX.MODULES.map(function (x) { var l = exOfMod(x.id), n = doneCount(l); return '<button class="modrow" data-go="practice:' + x.id + '"><span class="modrow-n">' + x.id + '</span><span class="modrow-t">' + esc(tx(x.es, x.en)) + '</span><span class="bar"><i style="width:' + (n / l.length * 100) + '%"></i></span><span class="faint">' + n + '/' + l.length + '</span></button>'; }).join('') + '</div>';
  h += '<div class="grid g2 home-t">' + [['dojo', 'flag', tx('Dojo', 'Dojo'), tx('16 retos con flag, aquí o con tu curl real.', '16 flag challenges, here or with your real curl.')], ['analyze', 'zap', tx('Analizar comandos', 'Analyse commands'), tx('Suelta tus notas de un CTF y te digo qué falló.', 'Drop your CTF notes and see what went wrong.')], ['audits', 'target', L('auditTitle'), tx('Lectura: 10 auditorías WSTG con comandos y salidas.', 'Reading: 10 WSTG audits with commands and outputs.')], ['cheat', 'list', L('cheat'), tx('Las opciones de curl en una página.', 'curl options on one page.')]].map(function (t) { return '<button class="tile" data-go="' + t[0] + '"><h3 aria-level="2">' + ic(t[1]) + ' ' + t[2] + '</h3><p class="muted">' + t[3] + '</p></button>'; }).join('') + '</div></div>';
  el('main').innerHTML = h; wireGo(el('main'));
}
