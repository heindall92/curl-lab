/* Lab de curl · motor de simulación: una mini-bash y un curl que se comportan como los de verdad.
   - La bash entiende comillas simples y dobles, \, $VAR, ${VAR}, $(…), `…`, $?, ~, |, >, >>, 2>&1, 2>/dev/null,
     ;, &&, ||, X=valor, export, for … in …; do …; done y la expansión de historia con ! (el error clásico).
   - curl construye la petición HTTP byte a byte como curl 8.x (cabeceras por defecto y su orden, -d, --data-urlencode,
     -G, -F con ;type= ;filename= y comillas, -T, -u, -b/-c con tarro Netscape, -L, -I, -i, -v, --trace-ascii, -w, -o, -O,
     -f, --path-as-is, globbing [1-5] y {a,b}) y reproduce sus errores y avisos reales.
   - Cada línea de la petición guarda de qué opción viene (para la anatomía «dónde va cada cosa»).
   Sin dependencias; funciona en el navegador y en Node (pruebas). */
(function (root) {
  'use strict';

  var CURL_VERSION = 'curl/8.5.0';
  var TRY = "curl: try 'curl --help' or 'curl --manual' for more information";
  var HOME = '/home/kali';

  // ---------------------------------------------------------------- utilidades
  function utf8len(s) { return unescape(encodeURIComponent(s)).length; }
  function utf8bytes(s) { return unescape(encodeURIComponent(s)); }       // cadena "binaria" (1 char = 1 byte)
  function b64enc(s) { return typeof btoa === 'function' ? btoa(utf8bytes(s)) : Buffer.from(s, 'utf8').toString('base64'); }
  function b64dec(s) {
    var clean = String(s).replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) return null;
    try {
      var bin = typeof atob === 'function' ? atob(clean) : Buffer.from(clean, 'base64').toString('binary');
      try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; }
    } catch (e) { return null; }
  }
  function pctEncode(s) {                                   // como --data-urlencode: todo salvo A-Za-z0-9-._~
    var b = utf8bytes(s), out = '';
    for (var i = 0; i < b.length; i++) {
      var c = b[i];
      if (/[A-Za-z0-9\-._~]/.test(c)) out += c;
      else if (c === ' ') out += '+';                       // curl 8 codifica el espacio como + en --data-urlencode
      else out += '%' + ('0' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-2);
    }
    return out;
  }
  function hex(n, w) { var h = n.toString(16); while (h.length < w) h = '0' + h; return h; }
  function lev(a, b) {
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) { m[i] = [i]; }
    for (j = 0; j <= b.length; j++) { m[0][j] = j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }

  // ---------------------------------------------------------------- sistema de ficheros virtual
  function FS(init) { this.files = Object.assign({}, init || {}); }
  FS.prototype.abs = function (p, cwd) {
    if (!p) return p;
    if (p === '~' || p.indexOf('~/') === 0) p = HOME + p.slice(1);
    if (p[0] !== '/') p = (cwd || HOME) + '/' + p;
    var parts = [], segs = p.split('/');
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (!s || s === '.') continue;
      if (s === '..') parts.pop(); else parts.push(s);
    }
    return '/' + parts.join('/');
  };
  FS.prototype.read = function (p, cwd) { var a = this.abs(p, cwd); return Object.prototype.hasOwnProperty.call(this.files, a) ? this.files[a] : null; };
  FS.prototype.write = function (p, data, cwd, append) {
    var a = this.abs(p, cwd);
    if (a === '/dev/null') return;
    this.files[a] = (append && this.files[a] != null ? this.files[a] : '') + data;
  };
  FS.prototype.remove = function (p, cwd) { var a = this.abs(p, cwd); var had = a in this.files; delete this.files[a]; return had; };
  FS.prototype.list = function (dir) {
    var d = this.abs(dir || HOME), out = [];
    Object.keys(this.files).forEach(function (k) { if (k.indexOf(d + '/') === 0 && k.slice(d.length + 1).indexOf('/') < 0) out.push(k.slice(d.length + 1)); });
    return out.sort();
  };

  // ---------------------------------------------------------------- lexer de bash
  // Devuelve tokens {t:'w', raw, start, end} o {t:'op', v}. Lanza {bash:'mensaje'} en error.
  function bashError(msg, kind) { var e = new Error(msg); e.bash = msg; e.kind = kind || 'syntax'; return e; }

  function readSubst(s, i) {                                // s[i] es el '(' de $( … ); devuelve índice del ')' de cierre
    var depth = 1, j = i + 1;
    while (j < s.length) {
      var c = s[j];
      if (c === "'") { var k = s.indexOf("'", j + 1); if (k < 0) throw bashError('comilla', 'unclosed'); j = k + 1; continue; }
      if (c === '"') { j = readDq(s, j) + 1; continue; }
      if (c === '\\') { j += 2; continue; }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (!depth) return j; }
      j++;
    }
    throw bashError('paréntesis', 'unclosed');
  }
  function readDq(s, i) {                                   // s[i] es '"'; devuelve índice de la comilla de cierre
    var j = i + 1;
    while (j < s.length) {
      var c = s[j];
      if (c === '\\') { j += 2; continue; }
      if (c === '"') return j;
      if (c === '$' && s[j + 1] === '(') { j = readSubst(s, j + 1) + 1; continue; }
      if (c === '`') { var k = s.indexOf('`', j + 1); if (k < 0) throw bashError('`', 'unclosed'); j = k + 1; continue; }
      j++;
    }
    throw bashError('"', 'unclosed');
  }
  function historyCheck(s, j, inDq) {                       // ¿dispara ! la expansión de historia?
    var n = s[j + 1];
    if (n === undefined || /[\s=(]/.test(n)) return null;
    if (inDq && n === '"') return null;
    var m = /^![^\s"';|&<>()]*/.exec(s.slice(j));
    return m ? m[0] : null;
  }

  function lex(src) {
    var toks = [], i = 0, cur = null, s = src;
    function push() { if (cur) { cur.end = i; toks.push(cur); cur = null; } }
    function word() { if (!cur) cur = { t: 'w', raw: '', start: i }; return cur; }
    while (i < s.length) {
      var c = s[i];
      if (c === '\\' && s[i + 1] === '\n') { i += 2; continue; }                // continuación de línea
      if (c === ' ' || c === '\t') { push(); i++; continue; }
      if (c === '\n') { push(); toks.push({ t: 'op', v: ';' }); i++; continue; }
      if (c === '#' && !cur) { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (c === '$' && s[i + 1] === "'") {                  // $'…' admite \' dentro
        var z = i + 2; while (z < s.length && s[z] !== "'") z += s[z] === '\\' ? 2 : 1;
        if (z >= s.length) throw bashError("'", 'unclosed');
        word().raw += s.slice(i, z + 1); i = z + 1; continue;
      }
      if (c === "'") { var k = s.indexOf("'", i + 1); if (k < 0) throw bashError("'", 'unclosed'); word().raw += s.slice(i, k + 1); i = k + 1; continue; }
      if (c === '"') {
        var e = readDq(s, i), seg = s.slice(i, e + 1);
        for (var q = 1; q < seg.length - 1; q++) if (seg[q] === '!' && seg[q - 1] !== '\\') { var h = historyCheck(seg, q, true); if (h) throw bashError(h + ': event not found', 'history'); }
        word().raw += seg; i = e + 1; continue;
      }
      if (c === '\\') { word().raw += s.slice(i, i + 2); i += 2; continue; }
      if (c === '$' && s[i + 1] === '(') { var e2 = readSubst(s, i + 1); word().raw += s.slice(i, e2 + 1); i = e2 + 1; continue; }
      if (c === '`') { var e3 = s.indexOf('`', i + 1); if (e3 < 0) throw bashError('`', 'unclosed'); word().raw += s.slice(i, e3 + 1); i = e3 + 1; continue; }
      if (c === '!') { var hh = historyCheck(s, i, false); if (hh) throw bashError(hh + ': event not found', 'history'); }
      // operadores
      if (c === '2' && (!cur) && s[i + 1] === '>') {
        if (s.slice(i, i + 4) === '2>&1') { toks.push({ t: 'op', v: '2>&1' }); i += 4; continue; }
        toks.push({ t: 'op', v: s[i + 2] === '>' ? '2>>' : '2>' }); i += s[i + 2] === '>' ? 3 : 2; continue;
      }
      if (c === '&' && s[i + 1] === '>') { push(); toks.push({ t: 'op', v: '&>' }); i += 2; continue; }
      if (c === '|' || c === '&' || c === ';' || c === '>' || c === '<') {
        push();
        var two = s.slice(i, i + 2);
        if (two === '||' || two === '&&' || two === '>>' || two === ';;') { toks.push({ t: 'op', v: two }); i += 2; continue; }
        toks.push({ t: 'op', v: c }); i++; continue;
      }
      word().raw += c; i++;
    }
    push();
    return toks;
  }

  // ---------------------------------------------------------------- parser
  // lista := item ((; | && | || | &) item)*   item := for | pipeline   pipeline := cmd (| cmd)*
  function parse(toks) {
    var p = 0;
    function peek() { return toks[p]; }
    function isWord(t, v) { return t && t.t === 'w' && (v === undefined || t.raw === v); }
    function parseList(stops) {
      var items = [];
      while (p < toks.length) {
        var t = peek();
        if (t.t === 'op' && (t.v === ';' || t.v === '&')) { p++; continue; }
        if (isWord(t) && stops.indexOf(t.raw) >= 0) break;
        var node = parseItem(stops);
        var op = peek();
        if (op && op.t === 'op' && (op.v === '&&' || op.v === '||')) { p++; node.next = op.v; }
        else node.next = ';';
        items.push(node);
      }
      return items;
    }
    function parseItem(stops) {
      var t = peek();
      if (isWord(t, 'for')) {
        p++;
        var name = peek(); if (!isWord(name)) throw bashError("syntax error near unexpected token `for'");
        p++;
        var words = [];
        if (isWord(peek(), 'in')) { p++; while (isWord(peek()) && peek().raw !== 'do') { words.push(peek()); p++; } }
        while (peek() && peek().t === 'op' && peek().v === ';') p++;
        if (!isWord(peek(), 'do')) throw bashError("syntax error: falta 'do' en el bucle for", 'syntax');
        p++;
        var body = parseList(['done']);
        if (!isWord(peek(), 'done')) throw bashError("syntax error: falta 'done' (fin inesperado del fichero)", 'syntax');
        p++;
        return { type: 'for', name: name.raw, words: words, body: body };
      }
      var cmds = [parseCmd(stops)];
      while (peek() && peek().t === 'op' && peek().v === '|') { p++; cmds.push(parseCmd(stops)); }
      return { type: 'pipe', cmds: cmds };
    }
    function parseCmd(stops) {
      var c = { words: [], redir: [] };
      while (p < toks.length) {
        var t = peek();
        if (t.t === 'op') {
          if (t.v === '>' || t.v === '>>' || t.v === '2>' || t.v === '2>>' || t.v === '<' || t.v === '&>') {
            p++; var target = peek();
            if (!isWord(target)) throw bashError("syntax error near unexpected token `newline'");
            p++; c.redir.push({ op: t.v, target: target }); continue;
          }
          if (t.v === '2>&1') { p++; c.redir.push({ op: '2>&1' }); continue; }
          break;
        }
        if (!c.words.length && stops.indexOf(t.raw) >= 0) break;
        c.words.push(t); p++;
      }
      if (!c.words.length && !c.redir.length) {
        var bad = peek();
        throw bashError("syntax error near unexpected token `" + (bad ? (bad.v || bad.raw) : 'newline') + "'");
      }
      return c;
    }
    var list = parseList([]);
    if (p < toks.length) throw bashError("syntax error near unexpected token `" + (toks[p].v || toks[p].raw) + "'");
    return list;
  }

  // ---------------------------------------------------------------- expansión de palabras
  // Devuelve una lista de campos (bash hace word splitting en lo expandido sin comillas).
  function Shell(opts) {
    opts = opts || {};
    this.env = Object.assign({ HOME: HOME, USER: 'kali', PWD: HOME, SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin' }, opts.env || {});
    this.fs = opts.fs || new FS({});
    this.server = opts.server;                              // function(req) -> res
    this.last = 0;                                          // $?
    this.history = [];
    this.transfers = [];                                    // transferencias de la última línea
    this.steps = [];                                        // comandos ejecutados en la última línea
  }

  Shell.prototype.expandVar = function (name) {
    if (name === '?') return String(this.last);
    if (name === '$') return '4242';
    if (name === '#') return '0';
    if (/^\d$/.test(name)) return '';
    return this.env[name] != null ? String(this.env[name]) : '';
  };

  Shell.prototype.expand = function (raw) {
    var self = this, fields = [], curField = '', hasQuoted = false, started = false, i = 0, s = raw;
    function addLiteral(t) { curField += t; started = true; }
    function addSplit(t) {                                  // resultado de expansión sin comillas: se parte por espacios
      var parts = t.split(/[ \t\n]+/);
      for (var k = 0; k < parts.length; k++) {
        if (k > 0) { if (started) fields.push(curField); curField = ''; started = false; }
        if (parts[k] !== '') { curField += parts[k]; started = true; }
      }
    }
    function readName(j) { var m = /^([A-Za-z_][A-Za-z0-9_]*|[?$#0-9])/.exec(s.slice(j)); return m ? m[1] : null; }
    function dollar(j, quoted) {                            // s[j]==='$'; devuelve [texto, nuevo j]
      if (s[j + 1] === '(') {
        var e = readSubst(s, j + 1);
        var out = self.capture(s.slice(j + 2, e)).replace(/\n+$/, '');
        return [out, e + 1];
      }
      if (s[j + 1] === '{') {
        var k = s.indexOf('}', j + 2);
        if (k < 0) throw bashError('${: bad substitution');
        var nm = s.slice(j + 2, k), mm = /^([A-Za-z_][A-Za-z0-9_]*)(:-(.*))?$/.exec(nm);
        if (!mm) throw bashError('${' + nm + '}: bad substitution');
        var v = self.expandVar(mm[1]);
        if (mm[2] && !v) v = mm[3];
        return [v, k + 1];
      }
      var name = readName(j + 1);
      if (!name) return ['$', j + 1];
      return [self.expandVar(name), j + 1 + name.length];
    }
    if (s[0] === '~' && (s.length === 1 || s[1] === '/')) { addLiteral(HOME); i = 1; }
    while (i < s.length) {
      var c = s[i];
      if (c === "'") { var k = s.indexOf("'", i + 1); addLiteral(s.slice(i + 1, k)); hasQuoted = true; i = k + 1; continue; }
      if (c === '"') {
        var end = readDq(s, i), j = i + 1, buf = '';
        while (j < end) {
          var d = s[j];
          if (d === '\\' && /[$`"\\\n]/.test(s[j + 1])) { if (s[j + 1] !== '\n') buf += s[j + 1]; j += 2; continue; }
          if (d === '$') { var r = dollar(j, true); buf += r[0]; j = r[1]; continue; }
          if (d === '`') { var kk = s.indexOf('`', j + 1); buf += self.capture(s.slice(j + 1, kk)).replace(/\n+$/, ''); j = kk + 1; continue; }
          buf += d; j++;
        }
        addLiteral(buf); hasQuoted = true; i = end + 1; continue;
      }
      if (c === '\\') { addLiteral(s[i + 1] || ''); i += 2; continue; }
      if (c === '$' && s[i + 1] === "'") {                  // $'…': comillas ANSI-C (\n, \t, \xHH, \')
        var q = i + 2, abuf = '';
        while (q < s.length && s[q] !== "'") {
          if (s[q] === '\\' && q + 1 < s.length) {
            var e1 = s[q + 1], map = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', a: '\x07', e: '\x1b', '0': '\0' };
            if (e1 === 'x' && /^[0-9a-fA-F]{1,2}/.test(s.slice(q + 2))) { var hx = /^[0-9a-fA-F]{1,2}/.exec(s.slice(q + 2))[0]; abuf += String.fromCharCode(parseInt(hx, 16)); q += 2 + hx.length; continue; }
            if (map[e1] != null) { abuf += map[e1]; q += 2; continue; }
            abuf += '\\' + e1; q += 2; continue;
          }
          abuf += s[q]; q++;
        }
        addLiteral(abuf); hasQuoted = true; i = q + 1; continue;
      }
      if (c === '$') { var r2 = dollar(i, false); if (r2[0] === '$') addLiteral('$'); else addSplit(r2[0]); i = r2[1]; continue; }
      if (c === '`') { var k3 = s.indexOf('`', i + 1); addSplit(self.capture(s.slice(i + 1, k3)).replace(/\n+$/, '')); i = k3 + 1; continue; }
      addLiteral(c); i++;
    }
    if (started || hasQuoted) fields.push(curField);
    return fields;
  };

  // ---------------------------------------------------------------- ejecución
  // Salida: lista de segmentos {fd:1|2, text, kind?} en el orden en que aparecerían en la terminal.
  Shell.prototype.run = function (line) {
    this.transfers = []; this.steps = []; this.out = [];
    var trimmed = line.replace(/\s+$/, '');
    if (trimmed.trim()) this.history.push(trimmed);
    var list;
    try { list = parse(lex(line)); }
    catch (e) {
      if (!e.bash) throw e;
      var msg = e.kind === 'unclosed'
        ? 'bash: comilla o paréntesis sin cerrar (' + e.bash + '). En una terminal real verías el prompt «>» esperando a que la cierres; pulsa Ctrl+C y corrige el comando.'
        : 'bash: ' + e.bash;
      this.out.push({ fd: 2, text: msg + '\n', kind: e.kind === 'history' ? 'history' : 'bash' });
      this.last = e.kind === 'history' ? 1 : 2;
      this.lastError = e.kind;
      return { out: this.out, exit: this.last, transfers: this.transfers, steps: this.steps, error: e.kind };
    }
    this.lastError = null;
    this.execList(list, null);
    return { out: this.out, exit: this.last, transfers: this.transfers, steps: this.steps };
  };

  Shell.prototype.capture = function (src) {               // $( … ): ejecuta y devuelve stdout; stderr va a la terminal
    var saveOut = this.out, cap = [];
    this.out = cap;
    try { this.execList(parse(lex(src)), null); }
    catch (e) { if (!e.bash) throw e; cap.push({ fd: 2, text: 'bash: ' + e.bash + '\n' }); }
    this.out = saveOut;
    var so = '';
    for (var i = 0; i < cap.length; i++) { if (cap[i].fd === 1) so += cap[i].text; else this.out.push(cap[i]); }
    return so;
  };

  Shell.prototype.execList = function (items, stdinOverride) {
    var skip = false, prevNext = ';';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (prevNext === '&&' && this.last !== 0) skip = true;
      else if (prevNext === '||' && this.last === 0) skip = true;
      else skip = false;
      prevNext = it.next;
      if (skip) continue;
      if (it.type === 'for') {
        var vals = [];
        for (var w = 0; w < it.words.length; w++) vals = vals.concat(this.expand(it.words[w].raw));
        var guard = 0;
        for (var v = 0; v < vals.length && guard < 2000; v++, guard++) { this.env[it.name] = vals[v]; this.execList(it.body, null); }
        continue;
      }
      this.execPipe(it);
    }
  };

  Shell.prototype.execPipe = function (pipe) {
    var stdin = '', n = pipe.cmds.length;
    for (var i = 0; i < n; i++) {
      var c = pipe.cmds[i], last = i === n - 1;
      var res = this.execCmd(c, stdin, last);
      stdin = res.stdout;
      if (last && res.stdout) this.out.push({ fd: 1, text: res.stdout });
      if (res.late) for (var q = 0; q < res.late.length; q++) this.out.push({ fd: 2, text: res.late[q].text, kind: res.late[q].kind });
      this.last = res.exit;
    }
  };

  Shell.prototype.execCmd = function (c, stdin, isLast) {
    var self = this, args = [], assigns = [];
    try {
      for (var i = 0; i < c.words.length; i++) {
        var raw = c.words[i].raw;
        if (!args.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(raw)) {
          var eq = raw.indexOf('='), val = this.expand(raw.slice(eq + 1)).join(' ');
          assigns.push([raw.slice(0, eq), val]); continue;
        }
        args = args.concat(this.expand(raw));
      }
    } catch (e) {
      if (!e.bash) throw e;
      return { stdout: '', exit: 1, err: this.out.push({ fd: 2, text: 'bash: ' + e.bash + '\n', kind: 'bash' }) };
    }
    var red = { out: null, append: false, err: 'tty', errMerge: false, inFile: null };
    for (var r = 0; r < c.redir.length; r++) {
      var rd = c.redir[r];
      if (rd.op === '2>&1') { red.errMerge = true; continue; }
      var tgt = this.expand(rd.target.raw).join(' ');
      if (rd.op === '>' || rd.op === '>>') { red.out = tgt; red.append = rd.op === '>>'; }
      else if (rd.op === '&>') { red.out = tgt; red.errMerge = true; }
      else if (rd.op === '2>' || rd.op === '2>>') red.err = tgt;
      else if (rd.op === '<') red.inFile = tgt;
    }
    if (red.inFile) {
      var content = this.fs.read(red.inFile, this.env.PWD);
      if (content == null) { this.out.push({ fd: 2, text: 'bash: ' + red.inFile + ': No such file or directory\n' }); return { stdout: '', exit: 1 }; }
      stdin = content;
    }
    if (!args.length) {                                     // solo asignaciones
      assigns.forEach(function (a) { self.env[a[0]] = a[1]; });
      if (red.out) this.fs.write(red.out, '', this.env.PWD, red.append);
      return { stdout: '', exit: 0 };
    }
    var saved = {};
    assigns.forEach(function (a) { saved[a[0]] = self.env[a[0]]; self.env[a[0]] = a[1]; });
    var ctx = { stdin: stdin, tty: isLast && !red.out, shell: this };
    var r2 = this.builtin(args, ctx);
    assigns.forEach(function (a) { if (saved[a[0]] === undefined) delete self.env[a[0]]; else self.env[a[0]] = saved[a[0]]; });
    this.steps.push({ argv: args, exit: r2.exit, words: c.words.map(function (w) { return w.raw; }) });
    var out = r2.stdout || '', errSegs = r2.stderr || [];
    if (red.errMerge) { var pre = '', post = ''; errSegs.forEach(function (e) { if (e.after) post += e.text; else pre += e.text; }); out = pre + out + post; errSegs = []; }
    else if (red.err !== 'tty') { var t = ''; errSegs.forEach(function (e) { t += e.text; }); this.fs.write(red.err, t, this.env.PWD); errSegs = []; }
    var late = [];
    for (var k = 0; k < errSegs.length; k++) { if (errSegs[k].after) late.push(errSegs[k]); else this.out.push({ fd: 2, text: errSegs[k].text, kind: errSegs[k].kind }); }
    if (red.out) { this.fs.write(red.out, out, this.env.PWD, red.append); out = ''; }
    return { stdout: out, exit: r2.exit, late: late };
  };

  // ---------------------------------------------------------------- órdenes
  function ok(stdout) { return { stdout: stdout || '', stderr: [], exit: 0 }; }
  function fail(msg, code) { return { stdout: '', stderr: [{ text: msg + '\n' }], exit: code == null ? 1 : code }; }

  // grep: BRE (por defecto), ERE (-E) y PCRE (-P, con \K y \d)
  function toJsRegex(pat, mode, icase) {
    var src = pat;
    if (mode === 'B') {                                     // BRE: \( \) \{ \} \| \+ \? son especiales; ( ) { } | + ? literales
      var out = '';
      for (var i = 0; i < src.length; i++) {
        var ch = src[i];
        if (ch === '\\' && i + 1 < src.length) {
          var n = src[i + 1];
          if ('(){}|+?'.indexOf(n) >= 0) out += n; else out += '\\' + n;
          i++; continue;
        }
        if ('(){}|+?'.indexOf(ch) >= 0) out += '\\' + ch; else out += ch;
      }
      src = out;
    }
    if (mode === 'P' && src.indexOf('\\K') >= 0) {
      var parts = src.split('\\K');
      src = '(?<=' + parts[0] + ')' + parts.slice(1).join('');
    }
    src = src.replace(/\[\[:digit:\]\]/g, '0-9').replace(/\[:digit:\]/g, '0-9').replace(/\[:alpha:\]/g, 'A-Za-z').replace(/\[:alnum:\]/g, 'A-Za-z0-9').replace(/\[:space:\]/g, '\\s').replace(/\[:xdigit:\]/g, '0-9A-Fa-f');
    return new RegExp(src, 'g' + (icase ? 'i' : ''));
  }
  function grep(args, ctx) {
    var o = { o: false, i: false, v: false, c: false, n: false, q: false, mode: 'B', F: false, w: false, m: 0 }, pats = [], files = [];
    for (var i = 1; i < args.length; i++) {
      var a = args[i];
      if (a === '-e') { pats.push(args[++i]); continue; }
      if (a[0] === '-' && a.length > 1 && !pats.length) {
        for (var j = 1; j < a.length; j++) {
          var f = a[j];
          if (f === 'o') o.o = true; else if (f === 'i') o.i = true; else if (f === 'v') o.v = true;
          else if (f === 'c') o.c = true; else if (f === 'n') o.n = true; else if (f === 'q') o.q = true;
          else if (f === 'E') o.mode = 'E'; else if (f === 'P') o.mode = 'P'; else if (f === 'F') o.F = true;
          else if (f === 'w') o.w = true; else if (f === 'a' || f === 's' || f === 'h') { /* sin efecto */ }
          else if (f === 'm') { o.m = parseInt(a.slice(j + 1) || args[++i], 10); break; }
          else return fail("grep: invalid option -- '" + f + "'\nUsage: grep [OPTION]... PATTERNS [FILE]...", 2);
        }
        continue;
      }
      if (!pats.length) pats.push(a); else files.push(a);
    }
    if (!pats.length) return fail('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
    var text = ctx.stdin;
    if (files.length) {
      text = '';
      for (var k = 0; k < files.length; k++) {
        var c = ctx.shell.fs.read(files[k], ctx.shell.env.PWD);
        if (c == null) return fail('grep: ' + files[k] + ': No such file or directory', 2);
        text += c;
      }
    }
    var re;
    try {
      var p = pats.map(function (x) { return o.F ? x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : x; }).join('|');
      if (o.w) p = '\\b(?:' + p + ')\\b';
      re = toJsRegex(p, o.F ? 'E' : o.mode, o.i);
    } catch (e) { return fail('grep: expresión regular no válida: ' + pats[0], 2); }
    var lines = text.split('\n'); if (lines[lines.length - 1] === '') lines.pop();
    var out = [], count = 0;
    for (var L = 0; L < lines.length; L++) {
      re.lastIndex = 0;
      var hit = re.test(lines[L]); re.lastIndex = 0;
      if (o.v) hit = !hit;
      if (!hit) continue;
      count++;
      if (o.o && !o.v) { var m; while ((m = re.exec(lines[L])) !== null) { if (m[0] === '') { re.lastIndex++; continue; } out.push((o.n ? (L + 1) + ':' : '') + m[0]); } }
      else out.push((o.n ? (L + 1) + ':' : '') + lines[L]);
      if (o.m && count >= o.m) break;
    }
    if (o.q) return { stdout: '', stderr: [], exit: count ? 0 : 1 };
    if (o.c) return { stdout: count + '\n', stderr: [], exit: count ? 0 : 1 };
    return { stdout: out.length ? out.join('\n') + '\n' : '', stderr: [], exit: count ? 0 : 1 };
  }

  function echoEsc(s) { return s.replace(/\\(n|t|r|\\|e|0|x[0-9a-fA-F]{2})/g, function (m, g) { return g === 'n' ? '\n' : g === 't' ? '\t' : g === 'r' ? '\r' : g === '\\' ? '\\' : g === 'e' ? '\x1b' : g === '0' ? '' : String.fromCharCode(parseInt(g.slice(1), 16)); }); }

  function printfCmd(args) {
    if (args.length < 2) return fail('printf: usage: printf format [arguments]', 2);
    var fmt = args[1], rest = args.slice(2), out = '', idx = 0;
    do {
      out += fmt.replace(/%(%|s|d|b)|\\(n|t|r|\\|"|x[0-9a-fA-F]{2})/g, function (m, f, e) {
        if (f === '%') return '%';
        if (f) { var v = rest[idx++]; v = v == null ? '' : v; return f === 'd' ? String(parseInt(v, 10) || 0) : f === 'b' ? echoEsc(v) : v; }
        return e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e === '\\' ? '\\' : e === '"' ? '"' : String.fromCharCode(parseInt(e.slice(1), 16));
      });
    } while (idx > 0 && idx < rest.length);
    return ok(out);
  }

  function jqCmd(args, ctx) {
    var raw = false, filter = '.';
    for (var i = 1; i < args.length; i++) { if (args[i] === '-r') raw = true; else filter = args[i]; }
    var data;
    try { data = JSON.parse(ctx.stdin); } catch (e) { return fail('jq: error (at <stdin>:1): no es JSON válido', 5); }
    var v = data;
    if (filter !== '.') {
      var path = filter.replace(/^\./, '').split('.').filter(Boolean);
      for (var k = 0; k < path.length; k++) { v = v == null ? null : v[path[k].replace(/\[\]$/, '')]; }
    }
    if (v === undefined) v = null;
    var s = raw && typeof v === 'string' ? v : JSON.stringify(v, null, 2);
    return ok(s + '\n');
  }

  Shell.prototype.builtin = function (args, ctx) {
    var cmd = args[0], fs = this.fs, env = this.env, self = this;
    switch (cmd) {
      case 'curl': return runCurl(args.slice(1), ctx, this);
      case 'echo': {
        var nl = true, esc = false, i = 1;
        while (i < args.length && /^-[neE]+$/.test(args[i])) { if (args[i].indexOf('n') >= 0) nl = false; if (args[i].indexOf('e') >= 0) esc = true; i++; }
        var t = args.slice(i).join(' ');
        return ok((esc ? echoEsc(t) : t) + (nl ? '\n' : ''));
      }
      case 'printf': return printfCmd(args);
      case 'cat': {
        if (args.length === 1) return ok(ctx.stdin);
        var o = '';
        for (var k = 1; k < args.length; k++) {
          if (args[k] === '-') { o += ctx.stdin; continue; }
          var c = fs.read(args[k], env.PWD);
          if (c == null) return { stdout: o, stderr: [{ text: 'cat: ' + args[k] + ': No such file or directory\n' }], exit: 1 };
          o += c;
        }
        return ok(o);
      }
      case 'grep': return grep(args, ctx);
      case 'base64': {
        var dec = args.indexOf('-d') > 0 || args.indexOf('--decode') > 0;
        var file = args.slice(1).filter(function (a) { return a[0] !== '-'; })[0];
        var input = file ? fs.read(file, env.PWD) : ctx.stdin;
        if (input == null) return fail('base64: ' + file + ': No such file or directory');
        if (dec) { var d = b64dec(input); return d == null ? fail('base64: invalid input') : ok(d); }
        var enc = b64enc(input), wrap = args.indexOf('-w0') > 0 || args.indexOf('-w') > 0 ? 0 : 76;
        if (wrap) enc = enc.replace(new RegExp('(.{' + wrap + '})', 'g'), '$1\n').replace(/\n$/, '');
        return ok(enc + '\n');
      }
      case 'head': case 'tail': {
        var n = 10, src = null;
        for (var h = 1; h < args.length; h++) {
          if (args[h] === '-n') n = parseInt(args[++h], 10);
          else if (/^-n?\d+$/.test(args[h])) n = parseInt(args[h].replace(/^-n?/, ''), 10);
          else if (args[h] === '-c') { var cc = parseInt(args[++h], 10), txt = ctx.stdin; return ok(cmd === 'head' ? txt.slice(0, cc) : txt.slice(-cc)); }
          else src = args[h];
        }
        var tx = src ? fs.read(src, env.PWD) : ctx.stdin;
        if (tx == null) return fail(cmd + ": cannot open '" + src + "' for reading: No such file or directory");
        var ls = tx.split('\n'); var trail = ls[ls.length - 1] === ''; if (trail) ls.pop();
        var sel = cmd === 'head' ? ls.slice(0, n) : ls.slice(Math.max(0, ls.length - n));
        return ok(sel.length ? sel.join('\n') + '\n' : '');
      }
      case 'wc': {
        var txt2 = args[args.length - 1] && args[args.length - 1][0] !== '-' ? fs.read(args[args.length - 1], env.PWD) : ctx.stdin;
        txt2 = txt2 || '';
        if (args.indexOf('-l') > 0) return ok((txt2.match(/\n/g) || []).length + '\n');
        if (args.indexOf('-c') > 0) return ok(utf8len(txt2) + '\n');
        if (args.indexOf('-w') > 0) return ok(txt2.split(/\s+/).filter(Boolean).length + '\n');
        return ok(((txt2.match(/\n/g) || []).length) + ' ' + txt2.split(/\s+/).filter(Boolean).length + ' ' + utf8len(txt2) + '\n');
      }
      case 'sort': { var sl = ctx.stdin.split('\n').filter(function (x, i, a) { return !(i === a.length - 1 && x === ''); }); sl.sort(); if (args.indexOf('-u') > 0) sl = sl.filter(function (x, i) { return sl.indexOf(x) === i; }); return ok(sl.length ? sl.join('\n') + '\n' : ''); }
      case 'uniq': { var ul = ctx.stdin.split('\n'); if (ul[ul.length - 1] === '') ul.pop(); ul = ul.filter(function (x, i) { return i === 0 || ul[i - 1] !== x; }); return ok(ul.length ? ul.join('\n') + '\n' : ''); }
      case 'tr': {
        if (args[1] === '-d') { var set = args[2] || ''; return ok(ctx.stdin.split('').filter(function (ch) { return set.indexOf(ch) < 0 && !(set === '\\n' && ch === '\n'); }).join('')); }
        var a1 = echoEsc(args[1] || ''), a2 = echoEsc(args[2] || '');
        return ok(ctx.stdin.split('').map(function (ch) { var ix = a1.indexOf(ch); return ix >= 0 ? (a2[Math.min(ix, a2.length - 1)] || '') : ch; }).join(''));
      }
      case 'cut': {
        var dl = '\t', fl = 1;
        for (var q = 1; q < args.length; q++) { if (args[q].indexOf('-d') === 0) dl = args[q].length > 2 ? args[q].slice(2) : args[++q]; else if (args[q].indexOf('-f') === 0) fl = parseInt(args[q].length > 2 ? args[q].slice(2) : args[++q], 10); }
        var cl = ctx.stdin.split('\n'); if (cl[cl.length - 1] === '') cl.pop();
        return ok(cl.map(function (l) { var pp = l.split(dl); return pp.length > 1 ? (pp[fl - 1] || '') : l; }).join('\n') + (cl.length ? '\n' : ''));
      }
      case 'seq': {
        var nums = args.slice(1).filter(function (x) { return x !== '-w'; }).map(Number), wpad = args.indexOf('-w') > 0;
        var from = nums.length > 1 ? nums[0] : 1, to = nums[nums.length - 1], step = nums.length > 2 ? nums[1] : 1, outS = [];
        if (nums.length === 3) { to = nums[2]; }
        var width = String(to).length;
        for (var x = from; step > 0 ? x <= to : x >= to; x += step) { var sx = String(x); if (wpad) while (sx.length < width) sx = '0' + sx; outS.push(sx); if (outS.length > 10000) break; }
        return ok(outS.length ? outS.join('\n') + '\n' : '');
      }
      case 'jq': return jqCmd(args, ctx);
      case 'ls': {
        var dir = args.slice(1).filter(function (a) { return a[0] !== '-'; })[0];
        var all = args.indexOf('-a') > 0 || args.indexOf('-la') > 0 || args.indexOf('-al') > 0;
        var names = fs.list(dir ? fs.abs(dir, env.PWD) : env.PWD).filter(function (n2) { return all || n2[0] !== '.'; });
        if (/-[a-z]*l/.test(args.join(' '))) return ok(names.map(function (n2) { var sz = utf8len(fs.read(n2, env.PWD) || ''); return '-rw-r--r-- 1 kali kali ' + ('     ' + sz).slice(-5) + ' dic 21 18:00 ' + n2; }).join('\n') + (names.length ? '\n' : ''));
        return ok(names.length ? names.join('  ') + '\n' : '');
      }
      case 'rm': { var errs = []; args.slice(1).filter(function (a) { return a[0] !== '-'; }).forEach(function (f) { if (!fs.remove(f, env.PWD) && args.indexOf('-f') < 0) errs.push({ text: "rm: cannot remove '" + f + "': No such file or directory\n" }); }); return { stdout: '', stderr: errs, exit: errs.length ? 1 : 0 }; }
      case 'touch': args.slice(1).forEach(function (f) { if (fs.read(f, env.PWD) == null) fs.write(f, '', env.PWD); }); return ok('');
      case 'pwd': return ok(env.PWD + '\n');
      case 'cd': return ok('');
      case 'whoami': return ok('kali\n');
      case 'id': return ok('uid=1000(kali) gid=1000(kali) groups=1000(kali)\n');
      case 'date': return ok('lun 21 dic 2026 18:00:00 CET\n');
      case 'true': case ':': return ok('');
      case 'false': return { stdout: '', stderr: [], exit: 1 };
      case 'export': args.slice(1).forEach(function (a) { var e = a.indexOf('='); if (e > 0) env[a.slice(0, e)] = a.slice(e + 1); }); return ok('');
      case 'unset': args.slice(1).forEach(function (a) { delete env[a]; }); return ok('');
      case 'env': case 'printenv': return ok(Object.keys(env).sort().map(function (k2) { return k2 + '=' + env[k2]; }).join('\n') + '\n');
      case 'history': return ok(this.history.map(function (h2, ix) { return '  ' + (ix + 1) + '  ' + h2; }).join('\n') + '\n');
      case 'sh': case 'bash': return ok(this.capture(ctx.stdin));
      case 'sleep': return ok('');
      case 'clear': return { stdout: '', stderr: [], exit: 0, clear: true };
      case 'nc': case 'wget': case 'python3': case 'nmap': case 'john': case 'hashcat':
        return fail(cmd + ': en este lab solo están curl y utilidades de texto (echo, grep, base64, jq…). Úsalo en tu Kali.', 127);
      default:
        if (cmd.indexOf('/') >= 0) return fail('bash: ' + cmd + ': No such file or directory', 127);   // con / bash no busca en el PATH
        return fail(cmd + ': command not found', 127);
    }
  };

  // ---------------------------------------------------------------- curl: opciones
  var SHORT = { s: 'silent', S: 'show-error', i: 'include', I: 'head', v: 'verbose', L: 'location', k: 'insecure', G: 'get', f: 'fail', O: 'remote-name', g: 'globoff', X: 'request', H: 'header', d: 'data', F: 'form', u: 'user', b: 'cookie', c: 'cookie-jar', o: 'output', T: 'upload-file', A: 'user-agent', e: 'referer', w: 'write-out', x: 'proxy', m: 'max-time', '#': 'progress-bar', N: 'no-buffer', j: 'junk-session-cookies' };
  var LONG_ARG = ['request', 'header', 'data', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'json', 'form', 'form-string', 'user', 'cookie', 'cookie-jar', 'output', 'upload-file', 'user-agent', 'referer', 'write-out', 'proxy', 'max-time', 'connect-timeout', 'trace-ascii', 'trace', 'url', 'max-redirs', 'oauth2-bearer', 'retry', 'resolve', 'cacert', 'cert', 'key'];
  var LONG_FLAG = ['silent', 'show-error', 'include', 'show-headers', 'head', 'verbose', 'location', 'location-trusted', 'insecure', 'get', 'fail', 'fail-with-body', 'remote-name', 'globoff', 'path-as-is', 'compressed', 'http1.1', 'http1.0', 'http2', 'basic', 'digest', 'ntlm', 'anyauth', 'progress-bar', 'no-buffer', 'junk-session-cookies', 'remote-header-name', 'post301', 'post302', 'post303', 'no-progress-meter', 'raw', 'ipv4', 'ipv6', 'tcp-nodelay'];
  var KNOWN = Object.keys(SHORT).map(function (k) { return '-' + k; }).concat(LONG_ARG.concat(LONG_FLAG).map(function (k) { return '--' + k; }));
  function takesArg(name) { return LONG_ARG.indexOf(name) >= 0; }

  function curlUsage(msg) { return { usage: true, stderr: msg + '\n' + TRY + '\n', exit: 2 }; }

  function parseCurlArgs(argv) {
    var o = { urls: [], headers: [], data: [], form: [], cookies: [], flags: {}, order: [], outputs: [] };
    function set(name, val, given) {
      o.order.push({ name: name, val: val, given: given });
      switch (name) {
        case 'request': o.method = val; break;
        case 'header': o.headers.push({ v: val, given: given }); break;
        case 'data': case 'data-ascii': o.data.push({ kind: 'd', v: val, given: given }); break;
        case 'data-raw': o.data.push({ kind: 'raw', v: val, given: given }); break;
        case 'data-binary': o.data.push({ kind: 'bin', v: val, given: given }); break;
        case 'data-urlencode': o.data.push({ kind: 'url', v: val, given: given }); break;
        case 'json': o.data.push({ kind: 'json', v: val, given: given }); o.json = true; break;
        case 'form': o.form.push({ v: val, str: false, given: given }); break;
        case 'form-string': o.form.push({ v: val, str: true, given: given }); break;
        case 'user': o.user = val; break;
        case 'cookie': o.cookies.push(val); break;
        case 'cookie-jar': o.jar = val; break;
        case 'output': o.outputs.push(val); if (o.output == null) o.output = val; break;
        case 'upload-file': o.upload = val; break;
        case 'user-agent': o.ua = val; break;
        case 'referer': o.referer = val; break;
        case 'write-out': o.writeOut = val; break;
        case 'trace-ascii': o.trace = val; o.traceAscii = true; break;
        case 'trace': o.trace = val; o.traceAscii = false; break;
        case 'url': o.urls.push(val); break;
        case 'oauth2-bearer': o.bearer = val; break;
        case 'max-redirs': o.maxRedirs = parseInt(val, 10); break;
        case 'show-headers': o.flags.include = true; break;
        case 'no-progress-meter': o.flags.noProgress = true; break;
        default: if (!takesArg(name)) o.flags[name] = true;
      }
    }
    for (var i = 0; i < argv.length; i++) {
      var a = argv[i];
      if (a.length > 2 && a.slice(0, 2) === '--') {
        var name = a.slice(2);
        if (LONG_ARG.indexOf(name) < 0 && LONG_FLAG.indexOf(name) < 0) {
          var nm = name.replace(/^no-/, '');
          if (name.indexOf('no-') === 0 && LONG_FLAG.indexOf(nm) >= 0) { o.flags[nm] = false; continue; }
          return curlUsage('curl: option ' + a + ': is unknown');
        }
        if (takesArg(name)) { if (i + 1 >= argv.length) return curlUsage('curl: option ' + a + ': requires parameter'); set(name, argv[++i], a); }
        else set(name, true, a);
        continue;
      }
      if (a.length > 1 && a[0] === '-' && a !== '-') {
        for (var j = 1; j < a.length; j++) {
          var ch = a[j], ln = SHORT[ch];
          if (!ln) return curlUsage('curl: option -' + a.slice(j) + ': is unknown');
          if (takesArg(ln)) {
            var val = a.slice(j + 1);
            if (!val) { if (i + 1 >= argv.length) return curlUsage('curl: option -' + ch + ': requires parameter'); val = argv[++i]; }
            set(ln, val, '-' + ch);
            break;
          }
          set(ln, true, '-' + ch);
        }
        continue;
      }
      o.urls.push(a);
    }
    return o;
  }

  // ---------------------------------------------------------------- curl: URL
  function parseUrl(u) {
    var m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/(.*)$/.exec(u), scheme = 'http', rest = u;
    if (m) { scheme = m[1].toLowerCase(); rest = m[2]; }
    var cut = rest.search(/[/?#]/), hostport = cut < 0 ? rest : rest.slice(0, cut), tail = cut < 0 ? '/' : rest.slice(cut);
    var userinfo = null;
    if (hostport.indexOf('@') >= 0) { userinfo = hostport.slice(0, hostport.lastIndexOf('@')); hostport = hostport.slice(hostport.lastIndexOf('@') + 1); }
    var hp = /^(\[[^\]]+\]|[^:]*)(?::(\d*))?$/.exec(hostport);
    var host = hp ? hp[1] : hostport, port = hp && hp[2] ? parseInt(hp[2], 10) : (scheme === 'https' ? 443 : 80);
    if (tail[0] === '?') tail = '/' + tail;
    tail = tail.split('#')[0];
    var q = tail.indexOf('?'), path = q < 0 ? tail : tail.slice(0, q), query = q < 0 ? null : tail.slice(q + 1);
    return { scheme: scheme, host: host, port: port, path: path || '/', query: query, userinfo: userinfo, hasScheme: !!m, explicitPort: !!(hp && hp[2]) };
  }
  function removeDotSegments(path) {
    var out = [], segs = path.split('/');
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (s === '..') { if (out.length > 1) out.pop(); if (i === segs.length - 1) out.push(''); }
      else if (s === '.') { if (i === segs.length - 1) out.push(''); }
      else out.push(s);
    }
    var r = out.join('/');
    return r[0] === '/' ? r : '/' + r;
  }
  function expandGlob(url) {                                // [1-5], [01-10], {a,b}
    var m = /\[(\d+)-(\d+)\]|\{([^{}]*)\}/.exec(url);
    if (!m) {
      var ub = url.indexOf('{');
      if (ub >= 0) return { error: 'unmatched brace in URL position ' + (ub + 1) + ':', pos: ub };
      return { list: [{ url: url, vars: [] }] };
    }
    var vals = [];
    if (m[1] !== undefined) {
      var a = parseInt(m[1], 10), b = parseInt(m[2], 10), w = m[1].length;
      for (var i = a; i <= b && vals.length < 1000; i++) { var s = String(i); while (s.length < w) s = '0' + s; vals.push(s); }
    } else vals = m[3].split(',');
    var out = [];
    vals.forEach(function (v) {
      var sub = expandGlob(url.slice(0, m.index) + v + url.slice(m.index + m[0].length));
      if (sub.error) return;
      sub.list.forEach(function (x) { out.push({ url: x.url, vars: [v].concat(x.vars) }); });
    });
    return { list: out };
  }

  // ---------------------------------------------------------------- curl: cookies (tarro Netscape)
  function parseJar(text) {
    var out = [];
    (text || '').split('\n').forEach(function (l) {
      var http = false;
      if (l.indexOf('#HttpOnly_') === 0) { l = l.slice(10); http = true; }
      else if (!l || l[0] === '#') return;
      var p = l.split('\t');
      if (p.length < 7) return;
      out.push({ domain: p[0], path: p[2], secure: p[3] === 'TRUE', name: p[5], value: p[6], httpOnly: http });
    });
    return out;
  }
  function writeJar(cookies) {
    var t = '# Netscape HTTP Cookie File\n# https://curl.se/docs/http-cookies.html\n# This file was generated by libcurl! Edit at your own risk.\n\n';
    cookies.slice().reverse().forEach(function (c) { t += (c.httpOnly ? '#HttpOnly_' : '') + c.domain + '\tFALSE\t' + c.path + '\t' + (c.secure ? 'TRUE' : 'FALSE') + '\t0\t' + c.name + '\t' + c.value + '\n'; });
    return t;
  }
  function parseSetCookie(v, host, reqPath) {
    var parts = v.split(';'), first = parts[0], eq = first.indexOf('=');
    if (eq < 0) return null;
    var c = { name: first.slice(0, eq).trim(), value: first.slice(eq + 1).trim(), domain: host, path: reqPath.replace(/\/[^/]*$/, '') || '/', httpOnly: false, secure: false };
    for (var i = 1; i < parts.length; i++) {
      var kv = parts[i].trim(), k = kv.split('=')[0].toLowerCase(), val = kv.slice(kv.indexOf('=') + 1);
      if (k === 'path') c.path = val; else if (k === 'httponly') c.httpOnly = true; else if (k === 'secure') c.secure = true;
    }
    return c;
  }
  function pathMatch(cpath, rpath) { return rpath === cpath || rpath.indexOf(cpath.replace(/\/$/, '') + '/') === 0 || cpath === '/'; }

  // ---------------------------------------------------------------- curl: -F
  // name=valor | name=@fichero[;type=x][;filename=y] | name=<fichero ; comillas dobles protegen ; y ,
  function parseForm(spec, isString) {
    var eq = spec.indexOf('=');
    if (eq < 0) return { error: 'Illegally formatted input field' };
    var name = spec.slice(0, eq), rest = spec.slice(eq + 1), part = { name: name, warnings: [] };
    if (isString) { part.value = rest; return part; }
    function readValue(s, i) {                             // lee un valor (posiblemente entre comillas) hasta ';'
      if (s[i] === '"') {
        var j = i + 1, v = '';
        while (j < s.length && s[j] !== '"') { if (s[j] === '\\' && j + 1 < s.length) { v += s[j + 1]; j += 2; continue; } v += s[j]; j++; }
        return [v, j + 1];
      }
      var k = s.indexOf(';', i); if (k < 0) k = s.length;
      return [s.slice(i, k), k];
    }
    var kind = rest[0] === '@' ? 'file' : rest[0] === '<' ? 'content' : 'value';
    var r = readValue(rest, kind === 'value' ? 0 : 1);
    if (kind === 'value') part.value = r[0]; else part.file = r[0];
    part.kind = kind;
    var i = r[1];
    while (i < rest.length) {
      if (rest[i] !== ';') { i++; continue; }
      i++;
      var m = /^\s*(type|filename|headers|encoder)=/.exec(rest.slice(i));
      if (m) { var r2 = readValue(rest, i + m[0].length); part[m[1]] = r2[0]; i = r2[1]; continue; }
      var k2 = rest.indexOf(';', i); if (k2 < 0) k2 = rest.length;
      var field = rest.slice(i, k2);
      if (kind === 'value') { part.value += ';' + field; }   // en valores normales el ; se queda en el valor
      else part.warnings.push('Warning: skip unknown form field: ' + field);
      i = k2;
    }
    return part;
  }
  function mimeFor(fname) {
    var ext = (fname.split('.').pop() || '').toLowerCase();
    return { txt: 'text/plain', html: 'text/html', htm: 'text/html', json: 'application/json', xml: 'application/xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', pdf: 'application/pdf', svg: 'image/svg+xml', css: 'text/css', js: 'application/javascript' }[ext] || 'application/octet-stream';
  }
  var BOUNDARY_N = 0;
  function boundary() { BOUNDARY_N++; var b = '', abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < 22; i++) b += abc[(i * 7 + BOUNDARY_N * 13 + i * i) % abc.length]; return '------------------------' + b; }

  // ---------------------------------------------------------------- curl: construir petición
  var REASONS = { 200: 'OK', 201: 'Created', 204: 'No Content', 207: 'Multi-Status', 301: 'Moved Permanently', 302: 'Found', 303: 'See Other', 304: 'Not Modified', 307: 'Temporary Redirect', 308: 'Permanent Redirect', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 415: 'Unsupported Media Type', 418: "I'm a Teapot", 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable' };

  function readLocal(sh, name) {
    if (name === '-') return sh._stdin != null ? sh._stdin : '';
    return sh.fs.read(name, sh.env.PWD);
  }

  // Construye cuerpo de datos (-d y familia). Devuelve {body, err, src:[...]}
  function buildData(o, sh, silent) {
    var parts = [];
    for (var i = 0; i < o.data.length; i++) {
      var d = o.data[i], v = d.v;
      if (d.kind === 'd' || d.kind === 'bin' || d.kind === 'json') {
        if (v[0] === '@') {
          var f = readLocal(sh, v.slice(1));
          if (f == null) return { err: (silent ? '' : 'curl: Failed to open ' + v.slice(1) + '\n') + 'curl: option ' + d.given + ': error encountered when reading a file\n' + TRY, code: 26 };
          v = d.kind === 'bin' ? f : f.replace(/[\r\n]/g, '');
        }
        parts.push(v);
      } else if (d.kind === 'raw') parts.push(v);
      else if (d.kind === 'url') {
        var eq = v.indexOf('='), at = v.indexOf('@');
        if (eq === 0) parts.push(pctEncode(v.slice(1)));
        else if (eq > 0 && (at < 0 || eq < at)) parts.push(v.slice(0, eq) + '=' + pctEncode(v.slice(eq + 1)));
        else if (at >= 0) {
          var fc = readLocal(sh, v.slice(at + 1));
          if (fc == null) return { err: (silent ? '' : 'curl: Failed to open ' + v.slice(at + 1) + '\n') + 'curl: option ' + d.given + ': error encountered when reading a file\n' + TRY, code: 26 };
          parts.push((at > 0 ? v.slice(0, at) + '=' : '') + pctEncode(fc));
        } else parts.push(pctEncode(v));
      }
    }
    return { body: parts.join(o.json && !o.data.some(function (x) { return x.kind !== 'json'; }) ? '' : '&') };
  }

  function runCurl(argv, ctx, sh) {
    var o = parseCurlArgs(argv), errs = [], stdout = '', F = o.flags || {};
    function E(t, kind, after) { errs.push({ text: t, kind: kind || 'curlerr', after: !!after }); }
    if (o.usage) { E(o.stderr); return { stdout: '', stderr: errs, exit: o.exit }; }
    var silent = !!F.silent, showErr = !!F['show-error'];
    function curlFail(code, msg) { if (!silent || showErr) E('curl: (' + code + ') ' + msg + '\n', 'curlerr', true); return { stdout: stdout, stderr: errs, exit: code }; }

    // conflictos de método (curl los detecta al leer las opciones)
    var kinds = [];
    if (o.data.length) kinds.push(['POST', '(-d, --data)']);
    if (o.form.length) kinds.push(['multipart formpost', '(-F, --form)']);
    if (F.head) kinds.push(['HEAD', '(-I, --head)']);
    if (o.upload) kinds.push(['PUT', '(-T, --upload-file)']);
    if (F.get && o.data.length) kinds = kinds.filter(function (k) { return k[0] !== 'POST'; });
    if (kinds.length > 1) {
      var A = kinds[0], B = kinds[1];
      if (A[0] === 'multipart formpost' && B[0] === 'HEAD') { A = kinds[1]; B = kinds[0]; }
      if (!silent) E('Warning: You can only select one HTTP request method! You asked for both ' + A[0] + ' \nWarning: ' + A[1] + ' and ' + B[0] + ' ' + B[1] + '.\n', 'warn');
      if (A[0] === 'HEAD' && B[0] === 'multipart formpost') E("curl: option -I: is badly used here\n" + TRY + '\n');
      return { stdout: '', stderr: errs, exit: 2 };
    }
    if (!argv.length || (argv.length === 1 && argv[0] === 'curl')) { E(TRY + '\n'); return { stdout: '', stderr: errs, exit: 2 }; }   // curl a secas
    if (!o.urls.length) { E('curl: (2) no URL specified\n' + TRY + '\n'); return { stdout: '', stderr: errs, exit: 2 }; }

    var pre = buildData(o, sh, !!o.flags.silent);
    if (pre.err) { E(pre.err + '\n'); return { stdout: '', stderr: errs, exit: pre.code }; }

    // cookies de entrada
    var jar = [], literalCookies = [];
    o.cookies.forEach(function (c) {
      if (c.indexOf('=') >= 0) literalCookies.push(c);
      else { var t = sh.fs.read(c, sh.env.PWD); if (t != null) jar = jar.concat(parseJar(t)); }
    });
    if (o.jar && !o.cookies.length) { /* el motor de cookies se activa: guarda lo que llegue */ }
    var cookieEngine = !!(o.jar || o.cookies.some(function (c) { return c.indexOf('=') < 0; }));

    // salida por petición
    var verbose = !!F.verbose, include = !!F.include, head = !!F.head;
    var outFile = o.output, remoteName = !!F['remote-name'];
    var toTty = ctx.tty && !outFile && !remoteName;
    var progress = !silent && !verbose && !F.noProgress && !toTty;
    var traceTxt = '';
    function T(t) { if (o.trace === '-') stdout += t; else traceTxt += t; }
    var notes = [];
    if (o.method && verbose && !silent) {
      var inferred = o.upload ? 'PUT' : o.data.length && !F.get ? 'POST' : F.head ? 'HEAD' : 'GET';
      if (o.method === inferred && (inferred === 'POST' || inferred === 'PUT' || inferred === 'GET')) notes.push('Note: Unnecessary use of -X or --request, ' + inferred + ' is already inferred.\n');
    }
    notes.forEach(function (n) { E(n, 'note'); });

    var urlList = [];
    for (var u = 0; u < o.urls.length; u++) {
      if (F.globoff) { urlList.push({ url: o.urls[u], vars: [], ui: u }); continue; }
      var g = expandGlob(o.urls[u]);
      if (g.error) return curlFail(3, g.error);
      urlList = urlList.concat(g.list.map(function (x) { x.ui = u; return x; }));
    }

    var exit = 0, sawTransfer = false;
    function urlFail(code, msg) { exit = code; if (!silent || showErr) E('curl: (' + code + ') ' + msg + '\n', 'curlerr', true); }
    urlLoop:
    for (var ui = 0; ui < urlList.length; ui++) {
      var item = urlList[ui], url = item.url;
      exit = 0;                                             // curl devuelve el resultado de la ÚLTIMA transferencia
      outFile = o.outputs[item.ui];                         // cada -o se empareja con una URL, en orden
      if (urlList.length > 1 && !silent && toTty) E('\n[' + (ui + 1) + '/' + urlList.length + ']: ' + url + ' --> <stdout>\n--_curl_--' + url + '\n', 'glob');
      var U = parseUrl(url);
      if (U.scheme !== 'http' && U.scheme !== 'https') { urlFail(1, 'Protocol "' + U.scheme + '" not supported'); continue urlLoop; }
      if (!U.host) { urlFail(3, 'URL rejected: No host part in the URL'); continue urlLoop; }
      if (/\s/.test(url)) { urlFail(3, 'URL rejected: Malformed input to a URL function'); continue urlLoop; }

      var method = o.method, body = null, ctype = null, bodySrc = null;
      var path = U.path, query = U.query;
      if (!F['path-as-is']) path = removeDotSegments(path);

      if (o.upload) {
        var up = readLocal(sh, o.upload);
        if (up == null) { E("curl: Can't open '" + o.upload + "'\n" + TRY + '\n'); urlFail(26, 'Failed to open/read local data from file/application'); continue urlLoop; }
        if (/\/$/.test(path)) path += o.upload.split('/').pop();
        body = up; bodySrc = '-T'; method = method || 'PUT';
      } else if (o.form.length) {
        var bnd = boundary(), mb = '', warns = [];
        for (var fi = 0; fi < o.form.length; fi++) {
          var pf = parseForm(o.form[fi].v, o.form[fi].str);
          if (pf.error) { E('Warning: ' + pf.error + '\n', 'warn'); E('curl: option ' + o.form[fi].given + ': is badly used here\n' + TRY + '\n'); return { stdout: '', stderr: errs, exit: 2 }; }
          warns = warns.concat(pf.warnings || []);
          mb += '--' + bnd + '\r\nContent-Disposition: form-data; name="' + pf.name + '"';
          if (pf.kind === 'file') {
            var fc = readLocal(sh, pf.file);
            if (fc == null) { urlFail(26, 'Failed to open/read local data from file/application'); continue urlLoop; }
            var fname = pf.filename != null ? pf.filename : pf.file.split('/').pop();
            mb += '; filename="' + fname.replace(/"/g, '\\"') + '"\r\nContent-Type: ' + (pf.type || mimeFor(pf.file)) + '\r\n\r\n' + fc + '\r\n';
          } else if (pf.kind === 'content') {
            var cc = readLocal(sh, pf.file);
            if (cc == null) { urlFail(26, 'Failed to open/read local data from file/application'); continue urlLoop; }
            mb += (pf.type ? '\r\nContent-Type: ' + pf.type : '') + '\r\n\r\n' + cc + '\r\n';
          } else mb += (pf.type ? '\r\nContent-Type: ' + pf.type : '') + '\r\n\r\n' + pf.value + '\r\n';
        }
        mb += '--' + bnd + '--\r\n';
        if (!silent) warns.forEach(function (w) { E(w + '\n', 'warn'); });
        body = mb; ctype = 'multipart/form-data; boundary=' + bnd; bodySrc = '-F'; method = method || 'POST';
      } else if (o.data.length) {
        if (F.get) { query = (query ? query + '&' : '') + pre.body; method = method || (head ? 'HEAD' : 'GET'); }
        else {
          body = pre.body; bodySrc = o.data[0].given; method = method || 'POST';
          ctype = o.json ? 'application/json' : 'application/x-www-form-urlencoded';
        }
      }
      method = method || (head ? 'HEAD' : 'GET');

      // cabeceras en el orden de curl: Host, Authorization, User-Agent, Accept, Referer, Cookie, -H, Content-Length, Content-Type
      var hdrs = [];
      function add(n, v, src) { hdrs.push({ n: n, v: v, src: src }); }
      add('Host', U.host + (U.explicitPort && !((U.scheme === 'http' && U.port === 80) || (U.scheme === 'https' && U.port === 443)) ? ':' + U.port : ''), 'url');
      var authUser = o.user != null ? o.user : U.userinfo;
      if (authUser != null) {
        if (authUser.indexOf(':') < 0) {
          E("Enter host password for user '" + authUser + "':\n", 'prompt');
          E('(En tu terminal curl esperaría aquí a que escribas la contraseña sin mostrarla. En el lab se envía vacía.)\n', 'labnote');
          authUser += ':';
        }
        add('Authorization', 'Basic ' + b64enc(authUser), o.user != null ? '-u' : 'url');
      } else if (o.bearer) add('Authorization', 'Bearer ' + o.bearer, '--oauth2-bearer');
      add('User-Agent', o.ua != null ? o.ua : CURL_VERSION, o.ua != null ? '-A' : 'default');
      if (o.json) add('Content-Type', 'application/json', '--json');
      add('Accept', o.json ? 'application/json' : '*/*', o.json ? '--json' : 'default');
      if (o.referer) add('Referer', o.referer, '-e');
      var cookieParts = literalCookies.slice();
      var sendJar = jar.filter(function (c) { return (c.domain === U.host || c.domain === '.' + U.host) && pathMatch(c.path, path); });
      if (sendJar.length) cookieParts.unshift(sendJar.map(function (c) { return c.name + '=' + c.value; }).join('; '));
      if (cookieParts.length) add('Cookie', cookieParts.join('; '), '-b');
      // -H: reemplaza, elimina (Nombre:) o vacía (Nombre;)
      o.headers.forEach(function (h) {
        var hv = h.v, m = /^([^:;]+)([:;])\s*(.*)$/.exec(hv);
        if (!m) return;
        var name = m[1].trim(), sep = m[2], val = m[3];
        var idx = -1; hdrs.forEach(function (x, ix) { if (x.n.toLowerCase() === name.toLowerCase()) idx = ix; });
        if (sep === ';') { if (val === '') { if (idx >= 0) hdrs.splice(idx, 1); add(name, '', '-H'); } return; }
        if (val === '') { if (idx >= 0) hdrs.splice(idx, 1); return; }
        if (idx >= 0 && name.toLowerCase() !== 'cookie') { hdrs[idx] = { n: name, v: val, src: '-H' }; return; }
        add(name, val, '-H');
      });
      var hasCT = hdrs.some(function (x) { return x.n.toLowerCase() === 'content-type'; });
      if (body != null && method !== 'HEAD') {
        if (!hdrs.some(function (x) { return x.n.toLowerCase() === 'content-length'; })) add('Content-Length', String(utf8len(body)), bodySrc);
        if (ctype && !hasCT) add('Content-Type', ctype, bodySrc);
        else if (ctype && hasCT && ctype.indexOf('multipart') === 0) { hdrs.forEach(function (x) { if (x.n.toLowerCase() === 'content-type' && x.v.indexOf('boundary') < 0) x.v += '; boundary=' + ctype.split('boundary=')[1]; }); }
      }

      var req = { method: method, path: path + (query != null ? '?' + query : ''), rawPath: path, query: query, host: U.host, port: U.port, scheme: U.scheme, headers: hdrs, body: body, url: url };

      // conexión
      if (U.scheme === 'https') { urlFail(35, 'OpenSSL/3.0.13: error:0A00010B:SSL routines::wrong version number'); continue urlLoop; }
      var target = sh.server && sh.server.resolve ? sh.server.resolve(U.host, U.port) : null;
      if (target === 'nohost') { urlFail(6, 'Could not resolve host: ' + U.host); continue urlLoop; }
      if (target === 'refused') { urlFail(7, 'Failed to connect to ' + U.host + ' port ' + U.port + ' after 0 ms: Couldn\'t connect to server'); continue urlLoop; }

      // bucle de redirecciones
      var hops = 0, maxR = o.maxRedirs != null ? o.maxRedirs : 50, res, curReq = req;
      while (true) {
        var reqLines = [curReq.method + ' ' + curReq.path + ' HTTP/1.1'].concat(curReq.headers.map(function (x) { return x.n + ': ' + x.v; }));
        if (verbose) {
          if (hops === 0) { E('*   Trying ' + U.host + ':' + U.port + '...\n', 'vinfo'); E('* Connected to ' + U.host + ' (' + U.host + ') port ' + U.port + '\n', 'vinfo'); }
          reqLines.forEach(function (l) { E('> ' + l + '\r\n', 'vreq'); });
          E('> \r\n', 'vreq');
          if (curReq.body != null && curReq.method !== 'HEAD') {
            if (!toTty) E('} [' + utf8len(curReq.body) + ' bytes data]\n', 'vinfo');   // con la salida redirigida curl marca los datos
            if (bodySrc === '-T' || bodySrc === '-F') E('* We are completely uploaded and fine\n', 'vinfo');
          }
        }
        if (o.trace) {
          var hb = reqLines.join('\r\n') + '\r\n\r\n';
          if (hops === 0) T('== Info:   Trying ' + U.host + ':' + U.port + '...\n== Info: Connected to ' + U.host + ' (' + U.host + ') port ' + U.port + '\n');
          T(traceBlock('=> Send header', hb, true));
          if (curReq.body != null && curReq.method !== 'HEAD') T(traceBlock('=> Send data', curReq.body, false));
        }
        res = sh.server.handle(curReq);
        sh.transfers.push({ req: curReq, res: res });
        sawTransfer = true;
        var statusLine = 'HTTP/1.1 ' + res.status + ' ' + (REASONS[res.status] || '');
        var resHdrLines = res.headers.map(function (x) { return x[0] + ': ' + x[1]; });
        if (verbose) { E('< ' + statusLine + '\r\n', 'vres'); resHdrLines.forEach(function (l) { E('< ' + l + '\r\n', 'vres'); }); E('< \r\n', 'vres'); if (!toTty && res.body && curReq.method !== 'HEAD' && !head) E('{ [' + utf8len(res.body) + ' bytes data]\n', 'vinfo'); }
        if (o.trace) {
          T(traceBlock('<= Recv header', statusLine + '\r\n', true));
          resHdrLines.forEach(function (l) { T(traceBlock('<= Recv header', l + '\r\n', true)); });
          T(traceBlock('<= Recv header', '\r\n', true));
          if (res.body && curReq.method !== 'HEAD') T(traceBlock('<= Recv data', res.body, false));
        }
        // cookies recibidas
        res.headers.forEach(function (h) {
          if (h[0].toLowerCase() !== 'set-cookie') return;
          var c = parseSetCookie(h[1], U.host, curReq.rawPath);
          if (!c) return;
          if (verbose) E('* Added cookie ' + c.name + '="' + c.value + '" for domain ' + U.host + ', path ' + c.path + ', expire 0\n', 'vinfo');
          jar = jar.filter(function (x) { return !(x.name === c.name && x.path === c.path); });
          jar.push(c);
        });
        var loc = null; res.headers.forEach(function (h) { if (h[0].toLowerCase() === 'location') loc = h[1]; });
        var isRedirect = res.status >= 300 && res.status < 400 && loc;
        var showHeaders = include || head;
        var chunk = '';
        if (showHeaders) chunk += statusLine + '\r\n' + resHdrLines.join('\r\n') + (resHdrLines.length ? '\r\n' : '') + '\r\n';
        var failNow = F.fail && res.status >= 400;
        if (!head && curReq.method !== 'HEAD' && !failNow) chunk += res.body || '';
        if (failNow) { chunk = showHeaders ? chunk : ''; }
        // con -L e -i se imprimen las cabeceras de cada salto; el cuerpo del salto intermedio no
        if (isRedirect && F.location && hops < maxR) {
          if (showHeaders) stdout += statusLine + '\r\n' + resHdrLines.join('\r\n') + '\r\n\r\n';
          if (verbose) E('* Ignoring the response-body\n* Connection #0 to host ' + U.host + ' left intact\n* Issue another request to this URL: \'' + absUrl(U, loc) + '\'\n', 'vinfo');
          var NU = parseUrl(absUrl(U, loc));
          var newMethod = curReq.method, newBody = curReq.body, nh = curReq.headers.slice();
          if ((res.status === 301 || res.status === 302 || res.status === 303) && curReq.method === 'POST' && !o.method) { newMethod = 'GET'; newBody = null; nh = nh.filter(function (x) { return !/^content-(length|type)$/i.test(x.n); }); }
          nh = nh.map(function (x) {
            if (x.n === 'Host') return { n: 'Host', v: NU.host + (NU.explicitPort ? ':' + NU.port : ''), src: 'url' };
            return x;
          }).filter(function (x) { return x.n !== 'Cookie' || x.src === '-H'; });
          var cookieP = literalCookies.slice();
          var sj = jar.filter(function (c) { return pathMatch(c.path, NU.path); });
          if (sj.length) cookieP.unshift(sj.map(function (c) { return c.name + '=' + c.value; }).join('; '));
          if (cookieP.length) { var ci = -1; nh.forEach(function (x, ix) { if (x.n === 'Referer' || x.n === 'Accept') ci = ix; }); nh.splice(ci + 1, 0, { n: 'Cookie', v: cookieP.join('; '), src: '-b' }); }
          var p2 = F['path-as-is'] ? NU.path : removeDotSegments(NU.path);
          curReq = { method: newMethod, path: p2 + (NU.query != null ? '?' + NU.query : ''), rawPath: p2, query: NU.query, host: NU.host, port: NU.port, scheme: NU.scheme, headers: nh, body: newBody, url: absUrl(U, loc) };
          hops++;
          continue;
        }
        if (isRedirect && F.location && hops >= maxR) { stdout += chunk; { urlFail(47, 'Maximum (' + maxR + ') redirects followed'); continue urlLoop; } }
        // destino de la salida
        var target2 = outFile;
        if (remoteName) { target2 = (curReq.rawPath.split('/').pop() || ''); if (!target2) { urlFail(23, 'Remote file name has no length'); continue urlLoop; } }
        if (target2 && item.vars.length) target2 = target2.replace(/#(\d)/g, function (m2, n2) { return item.vars[parseInt(n2, 10) - 1] || ''; });
        if (target2) { if (target2 === '-') stdout += chunk; else sh.fs.write(target2, (ui > 0 && target2 === outFile && !/#\d/.test(outFile) ? (sh.fs.read(target2, sh.env.PWD) || '') : '') + chunk, sh.env.PWD); }
        else stdout += chunk;
        if (verbose) E('* Connection #0 to host ' + U.host + ' left intact\n', 'vinfo', true);
        if (o.trace) T('== Info: Connection #0 to host ' + U.host + ' left intact\n');
        if (o.writeOut) stdout += writeOut(o.writeOut, res, curReq, U, loc);
        if (failNow) { exit = 22; if (!silent || showErr) E('curl: (22) The requested URL returned error: ' + res.status + '\n', 'curlerr', true); }
        break;
      }
    }
    if (progress && sawTransfer) {
      var total = sh.transfers.length ? utf8len(sh.transfers[sh.transfers.length - 1].res.body || '') : 0;
      errs.unshift({ text: '  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current\n                                 Dload  Upload   Total   Spent    Left  Speed\n100 ' + ('     ' + total).slice(-5) + '  100 ' + ('     ' + total).slice(-5) + '    0     0   245k      0 --:--:-- --:--:-- --:--:--  245k\n', kind: 'progress' });
    }
    if (o.trace) {
      if (o.trace !== '-') sh.fs.write(o.trace, traceTxt, sh.env.PWD);
    }
    if (cookieEngine && o.jar) sh.fs.write(o.jar, writeJar(jar), sh.env.PWD);
    return { stdout: stdout, stderr: errs, exit: exit };
  }

  function absUrl(U, loc) {
    if (/^https?:\/\//i.test(loc)) return loc;
    var base = U.scheme + '://' + U.host + (U.explicitPort ? ':' + U.port : '');
    if (loc[0] === '/') return base + loc;
    return base + U.path.replace(/[^/]*$/, '') + loc;
  }
  function traceBlock(label, data, isHeader) {
    var bytes = utf8bytes(data), n = bytes.length, out = label + ', ' + n + ' bytes (0x' + n.toString(16) + ')\n';
    if (isHeader) {
      var off = 0, lines = bytes.split('\r\n');
      for (var i = 0; i < lines.length - (bytes.slice(-2) === '\r\n' ? 1 : 0); i++) {
        out += hex(off, 4) + ': ' + lines[i].replace(/[^\x20-\x7e]/g, '.') + '\n';
        off += lines[i].length + 2;
      }
      return out;
    }
    for (var o = 0; o < n; o += 64) out += hex(o, 4) + ': ' + bytes.slice(o, o + 64).replace(/[^\x20-\x7e]/g, '.') + '\n';
    return out;
  }
  function writeOut(fmt, res, req, U, loc) {
    var ct = ''; res.headers.forEach(function (h) { if (h[0].toLowerCase() === 'content-type') ct = h[1]; });
    var map = {
      http_code: String(res.status), response_code: String(res.status), url_effective: req.url, size_download: String(utf8len(res.body || '')),
      content_type: ct, redirect_url: loc ? absUrl(U, loc) : '', method: req.method, num_redirects: '0', time_total: '0.004123', remote_ip: U.host, remote_port: String(U.port)
    };
    return fmt.replace(/%\{([a-z_]+)\}|\\n|\\t|%header\{([^}]+)\}/g, function (m, k, h) {
      if (m === '\\n') return '\n'; if (m === '\\t') return '\t';
      if (h) { var v = ''; res.headers.forEach(function (x) { if (x[0].toLowerCase() === h.toLowerCase()) v = x[1]; }); return v; }
      return map[k] != null ? map[k] : '';
    });
  }

  // ---------------------------------------------------------------- export
  var api = {
    Shell: Shell, FS: FS, lex: lex, parse: parse, parseCurlArgs: parseCurlArgs, parseUrl: parseUrl, removeDotSegments: removeDotSegments,
    pctEncode: pctEncode, b64enc: b64enc, b64dec: b64dec, parseForm: parseForm, expandGlob: expandGlob, parseJar: parseJar,
    REASONS: REASONS, KNOWN_OPTIONS: KNOWN, SHORT: SHORT, LONG_ARG: LONG_ARG, LONG_FLAG: LONG_FLAG, lev: lev, utf8len: utf8len, HOME: HOME, CURL_VERSION: CURL_VERSION
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CurlSim = api;
})(typeof window !== 'undefined' ? window : this);
