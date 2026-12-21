/* Lab de curl · servidor objetivo simulado: gemelo exacto de dojo/server.py dentro del navegador.
   Mismas rutas, mismos códigos, mismas cabeceras y los mismos mensajes byte a byte, para que el comando que
   practicas aquí dé la misma salida en tu terminal contra el Dojo real (tests/diff_real_curl.mjs lo comprueba).
   Los helpers py* imitan lo justo de Python (repr, json.dumps, json.loads con sus errores, parse_qs, normpath). */
(function (root) {
  'use strict';
  var SALT = 'ewpt-curl-lab-2026';

  // ---------------------------------------------------------------- md5 (para derivar las flags como build.py)
  function md5(str) {
    function rh(n) { var s = '', j; for (j = 0; j <= 3; j++) s += ((n >> (j * 8 + 4)) & 0x0F).toString(16) + ((n >> (j * 8)) & 0x0F).toString(16); return s; }
    function ad(x, y) { var l = (x & 0xFFFF) + (y & 0xFFFF), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xFFFF); }
    function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
    function cm(q, a, b, x, s, t) { return ad(rl(ad(ad(a, q), ad(x, t)), s), b); }
    function ff(a, b, c, d, x, s, t) { return cm((b & c) | ((~b) & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cm((b & d) | (c & (~d)), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cm(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cm(c ^ (b | (~d)), a, b, x, s, t); }
    str = unescape(encodeURIComponent(str));
    var nb = ((str.length + 8) >> 6) + 1, blks = new Array(nb * 16), i;
    for (i = 0; i < nb * 16; i++) blks[i] = 0;
    for (i = 0; i < str.length; i++) blks[i >> 2] |= str.charCodeAt(i) << ((i % 4) * 8);
    blks[i >> 2] |= 0x80 << ((i % 4) * 8); blks[nb * 16 - 2] = str.length * 8;
    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (i = 0; i < blks.length; i += 16) {
      var oa = a, ob = b, oc = c, od = d, x = blks;
      a = ff(a, b, c, d, x[i], 7, -680876936); d = ff(d, a, b, c, x[i + 1], 12, -389564586); c = ff(c, d, a, b, x[i + 2], 17, 606105819); b = ff(b, c, d, a, x[i + 3], 22, -1044525330);
      a = ff(a, b, c, d, x[i + 4], 7, -176418897); d = ff(d, a, b, c, x[i + 5], 12, 1200080426); c = ff(c, d, a, b, x[i + 6], 17, -1473231341); b = ff(b, c, d, a, x[i + 7], 22, -45705983);
      a = ff(a, b, c, d, x[i + 8], 7, 1770035416); d = ff(d, a, b, c, x[i + 9], 12, -1958414417); c = ff(c, d, a, b, x[i + 10], 17, -42063); b = ff(b, c, d, a, x[i + 11], 22, -1990404162);
      a = ff(a, b, c, d, x[i + 12], 7, 1804603682); d = ff(d, a, b, c, x[i + 13], 12, -40341101); c = ff(c, d, a, b, x[i + 14], 17, -1502002290); b = ff(b, c, d, a, x[i + 15], 22, 1236535329);
      a = gg(a, b, c, d, x[i + 1], 5, -165796510); d = gg(d, a, b, c, x[i + 6], 9, -1069501632); c = gg(c, d, a, b, x[i + 11], 14, 643717713); b = gg(b, c, d, a, x[i], 20, -373897302);
      a = gg(a, b, c, d, x[i + 5], 5, -701558691); d = gg(d, a, b, c, x[i + 10], 9, 38016083); c = gg(c, d, a, b, x[i + 15], 14, -660478335); b = gg(b, c, d, a, x[i + 4], 20, -405537848);
      a = gg(a, b, c, d, x[i + 9], 5, 568446438); d = gg(d, a, b, c, x[i + 14], 9, -1019803690); c = gg(c, d, a, b, x[i + 3], 14, -187363961); b = gg(b, c, d, a, x[i + 8], 20, 1163531501);
      a = gg(a, b, c, d, x[i + 13], 5, -1444681467); d = gg(d, a, b, c, x[i + 2], 9, -51403784); c = gg(c, d, a, b, x[i + 7], 14, 1735328473); b = gg(b, c, d, a, x[i + 12], 20, -1926607734);
      a = hh(a, b, c, d, x[i + 5], 4, -378558); d = hh(d, a, b, c, x[i + 8], 11, -2022574463); c = hh(c, d, a, b, x[i + 11], 16, 1839030562); b = hh(b, c, d, a, x[i + 14], 23, -35309556);
      a = hh(a, b, c, d, x[i + 1], 4, -1530992060); d = hh(d, a, b, c, x[i + 4], 11, 1272893353); c = hh(c, d, a, b, x[i + 7], 16, -155497632); b = hh(b, c, d, a, x[i + 10], 23, -1094730640);
      a = hh(a, b, c, d, x[i + 13], 4, 681279174); d = hh(d, a, b, c, x[i], 11, -358537222); c = hh(c, d, a, b, x[i + 3], 16, -722521979); b = hh(b, c, d, a, x[i + 6], 23, 76029189);
      a = hh(a, b, c, d, x[i + 9], 4, -640364487); d = hh(d, a, b, c, x[i + 12], 11, -421815835); c = hh(c, d, a, b, x[i + 15], 16, 530742520); b = hh(b, c, d, a, x[i + 2], 23, -995338651);
      a = ii(a, b, c, d, x[i], 6, -198630844); d = ii(d, a, b, c, x[i + 7], 10, 1126891415); c = ii(c, d, a, b, x[i + 14], 15, -1416354905); b = ii(b, c, d, a, x[i + 5], 21, -57434055);
      a = ii(a, b, c, d, x[i + 12], 6, 1700485571); d = ii(d, a, b, c, x[i + 3], 10, -1894986606); c = ii(c, d, a, b, x[i + 10], 15, -1051523); b = ii(b, c, d, a, x[i + 1], 21, -2054922799);
      a = ii(a, b, c, d, x[i + 8], 6, 1873313359); d = ii(d, a, b, c, x[i + 15], 10, -30611744); c = ii(c, d, a, b, x[i + 6], 15, -1560198380); b = ii(b, c, d, a, x[i + 13], 21, 1309151649);
      a = ii(a, b, c, d, x[i + 4], 6, -145523070); d = ii(d, a, b, c, x[i + 11], 10, -1120210379); c = ii(c, d, a, b, x[i + 2], 15, 718787259); b = ii(b, c, d, a, x[i + 9], 21, -343485551);
      a = ad(a, oa); b = ad(b, ob); c = ad(c, oc); d = ad(d, od);
    }
    return rh(a) + rh(b) + rh(c) + rh(d);
  }
  function flagId(rid) { return 'FLAG{' + rid + '-' + md5(SALT + rid + '|user').slice(0, 8) + '}'; }
  function flag(n) { return flagId('dojo-' + (n < 10 ? '0' : '') + n); }
  function fnv(t) { var b = unescape(encodeURIComponent(t)), h = 0x811C9DC5; for (var i = 0; i < b.length; i++) { h ^= b.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function csrfToken(sid) { return fnv('a' + sid) + fnv('b' + sid) + fnv('c' + sid) + fnv('d' + sid); }
  function rndHex(n) { var s = ''; for (var i = 0; i < n * 2; i++) s += Math.floor(Math.random() * 16).toString(16); return s; }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function b64decStrict(s) {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error('b64');
    var bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    return decodeURIComponent(escape(bin));
  }

  // ---------------------------------------------------------------- imitaciones de Python
  function pyRepr(s) {
    var q = s.indexOf("'") >= 0 && s.indexOf('"') < 0 ? '"' : "'", out = q;
    for (var i = 0; i < s.length; i++) {
      var c = s[i], code = c.charCodeAt(0);
      if (c === '\\') out += '\\\\';
      else if (c === q) out += '\\' + q;
      else if (c === '\n') out += '\\n'; else if (c === '\r') out += '\\r'; else if (c === '\t') out += '\\t';
      else if (code < 32 || code === 127) out += '\\x' + ('0' + code.toString(16)).slice(-2);
      else out += c;
    }
    return out + q;
  }
  function pyBytesRepr(s) {                                 // s = texto UTF-8 → b'...'
    var b = unescape(encodeURIComponent(s)), q = b.indexOf("'") >= 0 && b.indexOf('"') < 0 ? '"' : "'", out = 'b' + q;
    for (var i = 0; i < b.length; i++) {
      var c = b[i], code = c.charCodeAt(0);
      if (c === '\\') out += '\\\\'; else if (c === q) out += '\\' + q;
      else if (c === '\n') out += '\\n'; else if (c === '\r') out += '\\r'; else if (c === '\t') out += '\\t';
      else if (code < 32 || code >= 127) out += '\\x' + ('0' + code.toString(16)).slice(-2);
      else out += c;
    }
    return out + q;
  }
  function pyList(arr) { return '[' + arr.map(function (x) { return x === null ? 'None' : pyRepr(String(x)); }).join(', ') + ']'; }
  function pyStr(s) {                                       // json.dumps de un texto con ensure_ascii=False
    var out = '"';
    for (var i = 0; i < s.length; i++) {
      var c = s[i], code = c.charCodeAt(0);
      if (c === '"') out += '\\"'; else if (c === '\\') out += '\\\\';
      else if (c === '\n') out += '\\n'; else if (c === '\r') out += '\\r'; else if (c === '\t') out += '\\t';
      else if (c === '\b') out += '\\b'; else if (c === '\f') out += '\\f';
      else if (code < 32) out += '\\u' + ('000' + code.toString(16)).slice(-4);
      else out += c;
    }
    return out + '"';
  }
  function pyDumps(v, compact) {
    var sep = compact ? [',', ':'] : [', ', ': '];
    if (v === null) return 'null';
    if (v === true) return 'true'; if (v === false) return 'false';
    if (typeof v === 'number') return v.__raw || String(v);
    if (typeof v === 'string') return pyStr(v);
    if (v instanceof PyNum) return v.raw;
    if (Array.isArray(v)) return '[' + v.map(function (x) { return pyDumps(x, compact); }).join(sep[0]) + ']';
    return '{' + v.__keys.map(function (k) { return pyStr(k) + sep[1] + pyDumps(v[k], compact); }).join(sep[0]) + '}';
  }
  function obj(pairs) { var o = { __keys: [] }; pairs.forEach(function (p) { if (o.__keys.indexOf(p[0]) < 0) o.__keys.push(p[0]); o[p[0]] = p[1]; }); return o; }
  function PyNum(raw) { this.raw = raw; this.value = Number(raw); }

  // json.loads con los mensajes de error de Python 3.13
  function JErr(msg, pos) { this.msg = msg; this.pos = pos; }
  function pyLoads(s) {
    var i = 0;
    function ws() { while (i < s.length && ' \t\n\r'.indexOf(s[i]) >= 0) i++; }
    function value() {
      ws();
      var c = s[i];
      if (c === '{') return object();
      if (c === '[') return array();
      if (c === '"') return string();
      if (s.substr(i, 4) === 'true') { i += 4; return true; }
      if (s.substr(i, 5) === 'false') { i += 5; return false; }
      if (s.substr(i, 4) === 'null') { i += 4; return null; }
      var m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?/.exec(s.slice(i));
      if (m) { i += m[0].length; return new PyNum(m[0]); }
      throw new JErr('Expecting value', i);
    }
    function string() {
      var start = i; i++; var out = '';
      while (true) {
        if (i >= s.length) throw new JErr('Unterminated string starting at', start);
        var c = s[i];
        if (c === '"') { i++; return out; }
        if (c === '\\') {
          var e = s[i + 1], map = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
          if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(s.substr(i + 2, 4))) { out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16)); i += 6; continue; }
          if (map[e] === undefined) throw new JErr('Invalid \\escape', i);
          out += map[e]; i += 2; continue;
        }
        if (c.charCodeAt(0) < 32) throw new JErr('Invalid control character at', i);
        out += c; i++;
      }
    }
    function object() {
      i++; var pairs = []; ws();
      if (s[i] === '}') { i++; return obj(pairs); }
      while (true) {
        ws();
        if (s[i] !== '"') throw new JErr('Expecting property name enclosed in double quotes', i);
        var k = string(); ws();
        if (s[i] !== ':') throw new JErr("Expecting ':' delimiter", i);
        i++;
        var v = value(); pairs.push([k, v]); ws();
        if (s[i] === '}') { i++; return obj(pairs); }
        if (s[i] !== ',') throw new JErr("Expecting ',' delimiter", i);
        var commaAt = i; i++; ws();
        if (s[i] === '}') throw new JErr('Illegal trailing comma before end of object', commaAt);
      }
    }
    function array() {
      i++; var out = []; ws();
      if (s[i] === ']') { i++; return out; }
      while (true) {
        out.push(value()); ws();
        if (s[i] === ']') { i++; return out; }
        if (s[i] !== ',') throw new JErr("Expecting ',' delimiter", i);
        var commaAt = i; i++; ws();
        if (s[i] === ']') throw new JErr('Illegal trailing comma before end of array', commaAt);
      }
    }
    var v = value(); ws();
    if (i < s.length) throw new JErr('Extra data', i);
    return v;
  }
  function isObj(v) { return v && typeof v === 'object' && v.__keys; }

  function unquote(s) {
    return s.replace(/(%[0-9a-fA-F]{2})+/g, function (m) {
      var bytes = m.match(/%[0-9a-fA-F]{2}/g).map(function (x) { return String.fromCharCode(parseInt(x.slice(1), 16)); }).join('');
      try { return decodeURIComponent(escape(bytes)); } catch (e) { return bytes.split('').map(function (ch) { return ch.charCodeAt(0) < 128 ? ch : '\ufffd'; }).join(''); }
    });
  }
  function parseQs(s) {                                     // parse_qs(..., keep_blank_values=True) → {__keys, k:[v]}
    var o = { __keys: [] };
    s.split('&').forEach(function (f) {
      if (!f) return;
      var eq = f.indexOf('='), k = eq < 0 ? f : f.slice(0, eq), v = eq < 0 ? '' : f.slice(eq + 1);
      k = unquote(k.replace(/\+/g, ' ')); v = unquote(v.replace(/\+/g, ' '));
      if (!o[k]) { o[k] = []; o.__keys.push(k); }
      o[k].push(v);
    });
    return o;
  }
  function normpath(p) {
    var abs = p[0] === '/', out = [];
    p.split('/').forEach(function (seg) {
      if (!seg || seg === '.') return;
      if (seg === '..') { if (out.length && out[out.length - 1] !== '..') out.pop(); else if (!abs) out.push('..'); }
      else out.push(seg);
    });
    var r = (abs ? '/' : '') + out.join('/');
    return r || (abs ? '/' : '.');
  }
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function two(n) { return (n < 10 ? '0' : '') + n; }

  // ---------------------------------------------------------------- datos (idénticos al servidor Python)
  var RETOS = [
    [1, 'Cabeceras: -i frente a -I', '/r01', 'La flag de este reto viaja en una CABECERA de la respuesta a un GET.\nPrueba primero `curl -s URL` (solo cuerpo) y luego `curl -sI URL`.\n¿Por qué con -I no sale? ¿Qué opción te enseña cabeceras Y hace un GET?'],
    [2, 'Redirecciones: -L y -v', '/r02', 'Este recurso te redirige. La flag va en una cabecera del SALTO intermedio,\nno en la página final. Con -L llegas al final... pero ¿ves el camino?\nUsa -v (o -i junto con -L) para ver cada respuesta.'],
    [3, 'Basic Auth con -u (usuario, no email; y cuidado con $)', '/r03/', 'El área /r03/private está protegida con HTTP Basic Auth. Hay un directorio\nde copias de seguridad listable en /r03/backup/. Consigue las credenciales\ny entra con -u. Ojo a QUÉ usuario usa Basic Auth y a las comillas de bash.'],
    [4, 'Comillas de bash y el $', '/r04', 'Envía por POST el campo `payload` con EXACTAMENTE este valor (una webshell):\n    <?php system($_GET["c"]); ?>\nEl servidor te dirá qué le ha llegado. Si falta algo, culpa a tu shell.'],
    [5, '-d frente a --data-urlencode', '/r05', 'Envía por POST el campo `q` con EXACTAMENTE este valor:\n    a&b=c d+e%41\nCon -d verás que el servidor recibe otra cosa. Descubre por qué.'],
    [6, '--get / -G con --data-urlencode', '/r06', "Este buscador SOLO acepta GET. Envía el parámetro `filtro` con el valor:\n    ' OR '1'='1' -- -\nSin escribir tú los %27 ni los + a mano."],
    [7, 'WebDAV: OPTIONS', '/dav/', 'Pregunta al servidor qué métodos acepta en /dav/ (y fíjate en TODAS las\ncabeceras de la respuesta). Recuerda: lo que dice Allow es informativo.'],
    [8, 'WebDAV: PUT con -T', '/dav/', 'Sube a /dav/prueba.txt un fichero cuyo contenido sea `hola`.\nFíjate en que Allow (reto 7) no listaba PUT... pruébalo igualmente.'],
    [9, 'WebDAV: PROPFIND y Depth', '/dav/', 'El listado normal de /dav/ oculta los ficheros que empiezan por punto.\nLista el directorio con PROPFIND (cabecera Depth: 1) y busca la flag.'],
    [10, 'WebDAV: COPY (y el error de -X sin URL)', '/dav/', 'Hay un fichero oculto /dav/.flag. Un GET devuelve 403 (regla del servidor\npara ficheros que empiezan por punto). Cópialo en el servidor a un nombre\nsin punto con COPY + cabecera Destination, y léelo. COPY lleva DOS URL.'],
    [11, 'WebDAV: MOVE y DELETE', '/dav/', 'Mueve /dav/borrador.txt a /dav/final.txt con MOVE y después borra\n/dav/final.txt con DELETE. La respuesta a DELETE es 204 (sin cuerpo):\nla flag va en una cabecera. Si rompes algo: curl -X POST URL/reset'],
    [12, 'Cookies: -c y -b (cookie jar)', '/r12/login', 'Inicia sesión por POST en /r12/login con usuario=james y clave=password1,\nvisita /r12/panel y luego /r12/flag. Cada paso te da una cookie nueva:\nsi no las GUARDAS y las REENVÍAS todas, no llegas.'],
    [13, 'JSON con -H y -d', '/r13/api', 'Envía por POST a /r13/api el JSON {"usuario":"james","admin":true}\n(admin es un booleano, no un texto). El servidor exige el Content-Type\ncorrecto y un JSON válido.'],
    [14, '-F con ; dentro de filename=', '/r14/upload', 'Sube cualquier fichero en el campo `file` (multipart) pero declarando al\nservidor este nombre exacto:\n    a.txt;id;#\ncurl usa ; para separar opciones dentro de -F. ¿Cómo lo proteges?'],
    [15, 'Path traversal y --path-as-is', '/r15/static/logo.txt', '/r15/static/ sirve ficheros sin validar la ruta. La flag está en\n/r15/privado/flag.txt, pero esa carpeta está prohibida si la pides\ndirectamente. Sal de static/ con ../ ... y asegúrate de que el ../ LLEGA.'],
    [16, 'Lo que envías: --trace-ascii y -d @fichero', '/r16', "Crea nota.txt con tres líneas: printf 'linea1\\nlinea2\\nlinea3\\n' > nota.txt\ny envíalo por POST a /r16 con Content-Type: text/plain, intacto.\nSi el servidor dice que no llegó igual, mira con --trace-ascii - qué mandas."]
  ];
  var EXTRAS = [
    ['/eco', 'te devuelve EXACTAMENTE la petición que le llega (método, ruta, cabeceras, cuerpo)'],
    ['/estado/NNN', 'responde con el código de estado NNN'],
    ['/redirige/N', 'N redirecciones encadenadas'],
    ['/descarga/informe.txt', 'un fichero para -o / -O'],
    ['/ua  /referer', 'solo aceptan cierto User-Agent / Referer'],
    ['/cookies/pon?k=v  /cookies/ver', 'pone cookies / te enseña las que envías'],
    ['/api/login  /api/perfil', 'API JSON con token Bearer'],
    ['/json/eco', 'analiza tu JSON y te dice el tipo de cada campo'],
    ['/galleta/login  /galleta/admin', 'cookie de sesión sin firmar (base64)'],
    ['/csrf/form  /csrf/perfil', 'formulario con _token CSRF'],
    ['/subir', 'te describe cada parte del multipart que envías con -F'],
    ['/idor/factura/N  /otp?codigo=NN', 'enumeración y fuerza bruta'],
    ['/leer?f=  /leer2?f=', 'lectura de ficheros con traversal en parámetro'],
    ['/vuln/mensaje  /vuln/upload  /uploads/', 'eval() y la inyección por nombre de fichero']
  ];
  var APP_SQL = "-- dump de la aplicación (tabla users)\nINSERT INTO users (id,email,password) VALUES (1,'admin@dojo.test','Tr0pic@l$un');\nINSERT INTO users (id,email,password) VALUES (2,'james@dojo.test','password1');\n";
  var HTPASSWD = '# /etc/apache2/.htpasswd (copia)  — migrado: misma clave que en la app\nadmin:$apr1$dj0c0rl$Qx0m3u7m1nGq1rS8v2lFh.\n';
  var BASIC_USER = 'admin', BASIC_PASS = 'Tr0pic@l$un', PAYLOAD_04 = '<?php system($_GET["c"]); ?>', Q_05 = 'a&b=c d+e%41', FILTRO_06 = "' OR '1'='1' -- -", FILENAME_14 = 'a.txt;id;#', NOTA_16 = 'linea1\nlinea2\nlinea3\n';
  var API_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJ1c3VhcmlvIjoiamFtZXMifQ.dojo-firma';
  var GALLETA_NORMAL = b64('{"logged_in": true, "admin": false}');
  var CLIENTES = { 1: 'Marta Ortega Ruiz', 2: 'Luis Pardo Gil', 3: 'Ana Ferrer Soto', 4: 'James (tú)', 5: 'Irene Vidal Cano' };
  var VFS15 = { '/r15/static/logo.txt': '[logo del dojo]', '/r15/static/ayuda.txt': 'Ficheros estáticos.' };

  function initialState() {
    return {
      dav: { '/dav/leeme.txt': 'Directorio WebDAV del dojo. Nada que ver aqui... o si.\n', '/dav/borrador.txt': 'borrador del informe\n', '/dav/.flag': flag(10) + '\n', '/dav/.oculto-09': 'Este fichero solo se ve con PROPFIND.\n' },
      movedFinal: false, sessions: {}, csrf: {},
      vfs: {
        '/etc/passwd': 'root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\njames:x:1000:1000:James:/home/james:/bin/bash\n',
        '/etc/hostname': 'dojo\n', '/etc/flag.txt': flagId('lab-leer') + '\n', '/opt/flag2.txt': flagId('lab-leer2') + '\n',
        '/root/cmd_flag.txt': flagId('lab-inyeccion') + '\n', '/var/www/html/flag_webshell.txt': flagId('lab-webshell') + '\n',
        '/var/www/html/index.php': "<?php echo 'Dojo'; ?>\n", '/var/www/html/docs/manual.txt': 'Manual del dojo: pide ?f=manual.txt\n',
        '/var/www/html/v2/ayuda.txt': "Version 2: ahora filtramos '../' (o eso creemos).\n"
      }
    };
  }

  // ---------------------------------------------------------------- servidor
  function DojoServer() { this.state = initialState(); this.hosts = ['127.0.0.1:8080', 'localhost:8080']; }
  DojoServer.prototype.reset = function () { this.state = initialState(); };
  DojoServer.prototype.resolve = function (host, port) {
    if (host === '127.0.0.1' || host === 'localhost' || host === '[::1]') return port === 8080 ? 'ok' : 'refused';
    return 'nohost';
  };

  DojoServer.prototype.handle = function (req) {
    var self = this, R = { status: 200, headers: [['Server', 'DojoCurl/1.0 (simulacion-local)'], ['Date', new Date().toUTCString()]], body: '' };
    var hdr = function (n) { for (var i = 0; i < req.headers.length; i++) if (req.headers[i].n.toLowerCase() === n.toLowerCase()) return req.headers[i].v; return null; };
    var q = req.path.indexOf('?'), route = q < 0 ? req.path : req.path.slice(0, q), rawQuery = q < 0 ? '' : req.path.slice(q + 1);
    var query = parseQs(rawQuery), method = req.method, body = req.body || '';
    var host = hdr('Host') || '127.0.0.1:8080';
    function send(code, text, headers, ctype, raw) {      // raw: contenido de un fichero, sin añadirle \n
      ctype = ctype || 'text/plain; charset=utf-8';
      text = text || '';
      if (text && !raw && text[text.length - 1] !== '\n' && ctype.indexOf('text/plain') === 0) text += '\n';
      R.status = code;
      (headers || []).forEach(function (h) { R.headers.push(h); });
      if (code !== 204) { R.headers.push(['Content-Type', ctype]); R.headers.push(['Content-Length', String(unescape(encodeURIComponent(text)).length)]); }
      R.body = method === 'HEAD' || code === 204 ? '' : text;
      return R;
    }
    function form() {
      var ct = (hdr('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (ct !== 'application/x-www-form-urlencoded') return null;
      return parseQs(body);
    }
    function f0(f, k) { return f && f[k] ? f[k][0] : ''; }
    function cookies() {
      var out = { __keys: [] };
      (hdr('Cookie') || '').split(';').forEach(function (part) { var e = part.indexOf('='); if (e < 0) return; var kv = part.trim(), e2 = kv.indexOf('='); var k = kv.slice(0, e2); if (!(k in out)) out.__keys.push(k); out[k] = kv.slice(e2 + 1); });
      return out;
    }
    function multipart() {
      var ct = hdr('Content-Type') || '';
      if (ct.toLowerCase().indexOf('multipart/form-data') !== 0) return null;
      var m = /boundary=("?)([^";]+)\1/.exec(ct); if (!m) return [];
      var parts = [], chunks = body.split('--' + m[2]);
      for (var i = 1; i < chunks.length; i++) {
        var c = chunks[i]; if (c.indexOf('--') === 0) break;
        c = c.replace(/^\r\n/, '');
        var sep = c.indexOf('\r\n\r\n'); if (sep < 0) continue;
        var head = c.slice(0, sep), data = c.slice(sep + 4).replace(/\r\n$/, '');
        var cd = /content-disposition:([^\r\n]*)/i.exec(head), ctp = /content-type:\s*([^\r\n;]*)/i.exec(head);
        function param(name) {
          if (!cd) return null;
          var re = new RegExp(';\\s*' + name + '=("((?:[^"\\\\]|\\\\.)*)"|([^;\\s]*))', 'i'), mm = re.exec(cd[1]);
          if (!mm) return null;
          return mm[2] !== undefined ? mm[2].replace(/\\(.)/g, '$1') : mm[3];
        }
        parts.push({ name: param('name'), filename: param('filename'), type: ctp ? ctp[1].trim().toLowerCase() : null, data: data });
      }
      return parts;
    }
    try {
      if (route === '/' && (method === 'GET' || method === 'HEAD')) return send(200, menu(host));
      if (route.indexOf('/retos/') === 0) {
        var n = route.split('/').pop();
        if (!/^\d+$/.test(n)) return send(404, 'Usa /retos/1 … /retos/' + RETOS.length);
        for (var r = 0; r < RETOS.length; r++) if (RETOS[r][0] === parseInt(n, 10)) return send(200, 'Reto ' + two(RETOS[r][0]) + ' — ' + RETOS[r][1] + '\nEndpoint: http://' + host + RETOS[r][2] + '\n\n' + RETOS[r][3]);
        return send(404, 'Usa /retos/1 … /retos/' + RETOS.length);
      }
      if (route === '/reset') {
        if (method !== 'POST') return send(405, 'Usa POST: curl -s -X POST URL/reset', [['Allow', 'POST']]);
        this.reset(); return send(200, 'Estado del dojo reiniciado (WebDAV y sesiones).');
      }
      if (route.indexOf('/r01') === 0) {
        if (method === 'HEAD') return send(200, '', [['X-Pista', 'Has hecho HEAD (-I). La flag solo se envia en GET. Usa -i (minuscula).']]);
        if (method !== 'GET') return send(405, 'Solo GET.', [['Allow', 'GET, HEAD']]);
        return send(200, 'La flag no está en el cuerpo. Mira las cabeceras de esta respuesta.', [['X-Flag', flag(1)]]);
      }
      if (route.indexOf('/r02') === 0) {
        if (route === '/r02/destino') return send(200, 'Has llegado al destino. La flag viajaba en el SALTO anterior (302).\nRepite con -v o con -iL para ver todas las respuestas.');
        return send(302, 'Redirigiendo a /r02/destino', [['Location', '/r02/destino'], ['X-Flag', flag(2)]]);
      }
      if (route.indexOf('/r03') === 0) {
        if (route === '/r03' || route === '/r03/') return send(200, 'Índice de /r03/\n  backup/\n  private/   (protegido con Basic Auth)');
        if (route === '/r03/backup/') return send(200, 'Índice de /r03/backup/\n  app.sql\n  htpasswd.bak');
        if (route === '/r03/backup/app.sql') return send(200, APP_SQL);
        if (route === '/r03/backup/htpasswd.bak') return send(200, HTPASSWD);
        if (route.replace(/\/+$/, '') === '/r03/private') {
          var auth = hdr('Authorization') || '', realm = [['WWW-Authenticate', 'Basic realm="Zona privada del dojo"']];
          if (auth.toLowerCase().indexOf('basic ') !== 0) return send(401, "401: falta autenticación. Basic Auth con curl: -u 'usuario:clave'", realm);
          var dec;
          try { dec = b64decStrict(auth.split(' ').slice(1).join(' ')); } catch (e) { return send(400, '400: cabecera Authorization mal formada.'); }
          var c = dec.indexOf(':'), user = c < 0 ? dec : dec.slice(0, c), pwd = c < 0 ? '' : dec.slice(c + 1);
          if (user === BASIC_USER && pwd === BASIC_PASS) return send(200, 'Bienvenido a la zona privada.\n' + flag(3));
          var p = ["401: credenciales incorrectas. Recibí usuario '" + user + "' y una clave de " + pwd.length + ' caracteres.'];
          if (user.indexOf('@') >= 0) p.push("Pista: Basic Auth usa el usuario del .htpasswd (la parte antes de ':'), NO el email de la app.");
          if (pwd === BASIC_PASS.split('$')[0] || (pwd.indexOf('Tr0pic@l') === 0 && pwd.indexOf('$') < 0)) p.push("Pista: tu clave llegó cortada justo donde había un '$'. Bash expandió $un (vacía) porque usaste comillas dobles o ninguna. Usa comillas SIMPLES: -u 'admin:...'.");
          return send(401, p.join('\n'), realm);
        }
        return send(404, '404: no existe ' + route);
      }
      if (route === '/r04') {
        if (method !== 'POST') return send(405, 'Este endpoint espera POST (p. ej. con -d o --data-urlencode).', [['Allow', 'POST']]);
        var f4 = form();
        if (!f4) return send(415, '415: espero un formulario (application/x-www-form-urlencoded). -d ya lo pone.');
        var v4 = f0(f4, 'payload');
        if (v4 === PAYLOAD_04) return send(200, 'Payload intacto. ' + flag(4));
        var m4 = ['No coincide. Me llegó payload = ' + pyRepr(v4)];
        if (v4.indexOf('system(') >= 0 && v4.indexOf('$_GET') < 0) m4.push("Pista: falta '$_GET'. Tu shell lo sustituyó por una variable vacía: estabas dentro de comillas DOBLES. Envuelve el argumento en comillas SIMPLES.");
        else if (v4.indexOf('"c"') < 0 && v4.indexOf('c') >= 0) m4.push('Pista: se perdieron las comillas dobles de "c". ¿Las cerró tu shell?');
        if (!('payload' in f4) || f4.__keys.indexOf('payload') < 0) m4.push("Pista: no veo el campo 'payload'. Campos recibidos: " + pyList(f4.__keys));
        return send(400, m4.join('\n'));
      }
      if (route === '/r05') {
        if (method !== 'POST') return send(405, 'Espero POST.', [['Allow', 'POST']]);
        var f5 = form();
        if (!f5) return send(415, '415: espero application/x-www-form-urlencoded.');
        var v5 = f0(f5, 'q');
        if (v5 === Q_05 && f5.__keys.length === 1 && f5.__keys[0] === 'q') return send(200, 'Valor exacto recibido. ' + flag(5));
        var o5 = obj(f5.__keys.map(function (k) { return [k, f5[k][0]]; }));
        var l5 = ['No coincide.', 'Cuerpo en bruto recibido: ' + body, 'Campos que entendí: ' + pyDumps(o5)];
        if (f5.__keys.length > 1) l5.push("Pista: el '&' de tu valor se interpretó como separador de campos.");
        if (v5.indexOf('+') < 0 && v5.indexOf('e') >= 0) l5.push("Pista: el '+' se decodifica como espacio y '%41' como 'A'. -d envía tal cual: tú eres responsable de codificar. ¿Qué opción codifica por ti?");
        return send(400, l5.join('\n'));
      }
      if (route === '/r06') {
        if (method !== 'GET') return send(405, '405: este buscador solo acepta GET. Has enviado ' + method + ': -d/--data-urlencode implican POST salvo que añadas -G (--get).', [['Allow', 'GET']]);
        if (!query.__keys.length) return send(200, 'Buscador. Uso: ?filtro=...');
        var v6 = f0(query, 'filtro');
        if (v6 === FILTRO_06) return send(200, "SQL: SELECT * FROM productos WHERE nombre = '' OR '1'='1' -- -'\nResultados: 42 filas (todas).\n" + flag(6));
        return send(400, 'No coincide. Me llegó filtro = ' + pyRepr(v6) + '\nQuery en bruto: ' + rawQuery);
      }
      if (route.indexOf('/dav') === 0) return this.dav(req, route, method, body, hdr, query, send);
      if (route.indexOf('/r12') === 0) {
        var ck = cookies();
        if (route === '/r12/login') {
          if (method !== 'POST') return send(405, "El login es POST: -d 'usuario=...&clave=...'", [['Allow', 'POST']]);
          var f12 = form() || { __keys: [] };
          if (f0(f12, 'usuario') === 'james' && f0(f12, 'clave') === 'password1') {
            var sid = rndHex(8); this.state.sessions[sid] = 1;
            return send(200, "Login correcto. Te he dado la cookie 'session'. Ahora visita /r12/panel ENVIÁNDOMELA (y guarda lo que te dé después).", [['Set-Cookie', 'session=' + sid + '; Path=/r12; HttpOnly']]);
          }
          return send(401, 'Credenciales incorrectas. Campos recibidos: ' + pyList(f12.__keys));
        }
        if (!ck.__keys.length) return send(401, "401: no me has enviado NINGUNA cookie. -b envía cookies (fichero o 'k=v').");
        if (!this.state.sessions[ck.session]) return send(401, '401: la cookie session no es válida. ¿Hiciste login y la guardaste con -c?');
        if (route === '/r12/panel') return send(200, "Panel. Te doy una segunda cookie 'paso'. Ve a /r12/flag con AMBAS.", [['Set-Cookie', 'paso=2; Path=/r12']]);
        if (route === '/r12/flag') {
          if (ck.paso !== '2') return send(403, "403: tengo tu session pero falta la cookie 'paso' que te di en /r12/panel.\nSi usas -b fichero, añade también -c fichero para que curl GUARDE las nuevas.");
          return send(200, 'Sesión completa. ' + flag(12));
        }
        return send(404, '404');
      }
      if (route === '/r13/api') {
        if (method !== 'POST') return send(405, 'Espero POST.', [['Allow', 'POST']]);
        var ct13 = (hdr('Content-Type') || '(ninguno)').split(';')[0].trim();
        if (ct13.toLowerCase() !== 'application/json') return send(415, "415: Content-Type recibido: " + ct13 + ". Para JSON añade -H 'Content-Type: application/json' (-d por defecto declara application/x-www-form-urlencoded).");
        var o13;
        try { o13 = pyLoads(body); } catch (e) { if (!(e instanceof JErr)) throw e; return send(400, '400: JSON inválido (' + e.msg + ', posición ' + e.pos + ').\nCuerpo recibido: ' + body + '\nPista: JSON exige comillas DOBLES en claves y textos; envuelve todo en comillas SIMPLES de bash.'); }
        if (!isObj(o13)) return send(400, '400: espero un objeto {...}');
        if (o13.usuario === 'james' && o13.admin === true) return send(200, pyDumps(obj([['ok', true], ['rol', 'admin'], ['flag', flag(13)]])), null, 'application/json');
        var msg13 = 'JSON válido pero no autorizado: ' + pyDumps(o13);
        if (o13.admin === 'true') msg13 += '\nPista: admin llegó como TEXTO "true". Tiene que ser el booleano true (sin comillas).';
        return send(403, msg13);
      }
      if (route === '/r14/upload') {
        if (method !== 'POST') return send(405, 'Espero POST multipart (-F).', [['Allow', 'POST']]);
        var ct14 = hdr('Content-Type') || '';
        var parts14 = multipart();
        if (!parts14) return send(415, '415: espero multipart/form-data (lo que genera -F). Recibí: ' + ct14);
        var files14 = parts14.filter(function (x) { return x.name === 'file'; });
        if (!files14.length) return send(400, "No veo el campo 'file'. Campos recibidos: " + pyList(parts14.map(function (x) { return x.name; })));
        var fn = files14[0].filename;
        if (fn === FILENAME_14) return send(200, 'Nombre recibido intacto: ' + fn + '\n' + flag(14));
        var hint = '';
        if (fn === 'a.txt' || fn === 'a.txt"' || fn === '"a.txt') hint = "\nPista: tu nombre se cortó en el primer ';'. Dentro de -F, ';' separa opciones (;type=, ;filename=). Pon el nombre entre comillas DOBLES y todo el argumento entre SIMPLES:\n  -F 'file=@t.txt;filename=\"...\"'";
        return send(400, 'No coincide. filename recibido: ' + (fn === null ? 'None' : pyRepr(fn)) + hint);
      }
      if (route.indexOf('/r15') === 0) {
        if (method !== 'GET' && method !== 'HEAD') return send(405, 'Solo GET.', [['Allow', 'GET']]);
        if (route.indexOf('/r15/static/') === 0) {
          var res15 = normpath(unquote(route));
          if (res15 === '/r15/privado/flag.txt') return send(200, 'Leído vía static/ (traversal): ' + flag(15));
          if (VFS15[res15] != null) return send(200, VFS15[res15]);
          return send(404, '404: ' + route + ' (resuelto a ' + res15 + ')');
        }
        if (route.indexOf('/r15/privado') === 0) return send(403, "403: /r15/privado/ está prohibido si lo pides directamente.\nLa ruta me ha llegado así: " + route + "  (sin '../'). Si tú escribiste '../', curl lo 'limpió' antes de enviarlo: usa --path-as-is.");
        return send(404, '404');
      }
      if (route === '/r16') {
        if (method !== 'POST') return send(405, 'Espero POST.', [['Allow', 'POST']]);
        var ct16 = (hdr('Content-Type') || '').split(';')[0].trim().toLowerCase();
        if (body === NOTA_16 && ct16 === 'text/plain') return send(200, 'Nota recibida byte a byte. ' + flag(16));
        var m16 = ['No llegó igual.', 'Bytes recibidos: ' + pyBytesRepr(body), 'Content-Type recibido: ' + (ct16 || '(ninguno)')];
        if (body.replace(/\n/g, '') === NOTA_16.replace(/\n/g, '') && body !== NOTA_16) m16.push("Pista: han desaparecido los saltos de línea. '-d @fichero' los ELIMINA; '--data-binary @fichero' envía el fichero tal cual. Compruébalo con --trace-ascii -");
        if (ct16 !== 'text/plain') m16.push("Pista: falta -H 'Content-Type: text/plain'.");
        return send(400, m16.join('\n'));
      }
      return this.extras(req, route, method, body, hdr, query, send, form, f0, cookies, multipart, host);
    } catch (e) {
      if (typeof process !== 'undefined' && process.env && process.env.SIM_DEBUG) throw e;
      R.headers = R.headers.slice(0, 2);
      return send(500, '500: el dojo no pudo procesar la petición (' + (e && e.name || 'Error') + ')');
    }
  };

  function menu(host) {
    var base = 'http://' + host, out = ['Dojo de curl — retos reales en tu terminal (servidor local, simulación)', new Array(73).join('='), 'Enunciado de cada reto:  curl -s ' + base + '/retos/N', 'Reiniciar el WebDAV:     curl -s -X POST ' + base + '/reset', ''];
    RETOS.forEach(function (r) { out.push('  ' + two(r[0]) + '  ' + pad(r[1], 55) + ' ' + r[2]); });
    out.push('', 'Endpoints de práctica:');
    EXTRAS.forEach(function (e) { out.push('  ' + pad(e[0], 38) + ' ' + e[1]); });
    out.push('', 'Pega cada FLAG{...} en la sección Dojo de la web del lab.', '');
    return out.join('\n');
  }

  DojoServer.prototype.davPath = function (p) { p = normpath(unquote(p)); return p.indexOf('/dav') === 0 ? p : null; };
  DojoServer.prototype.dav = function (req, route, method, body, hdr, query, send) {
    var st = this.state, store = st.dav, davH = [['DAV', '1,2'], ['MS-Author-Via', 'DAV']], self = this;
    if (method === 'OPTIONS') return send(200, '', davH.concat([['Allow', 'OPTIONS,GET,HEAD,DELETE,PROPFIND,COPY,MOVE'], ['X-Flag', flag(7)]]));
    if (method === 'GET' || method === 'HEAD') {
      if (route === '/dav' || route === '/dav/') {
        var vis = Object.keys(store).map(function (k) { return k.split('/').pop(); }).filter(function (n) { return n[0] !== '.'; }).sort();
        return send(200, 'Índice de /dav/\n' + vis.map(function (v) { return '  ' + v; }).join('\n'));
      }
      var p = this.davPath(route);
      if (p && p.split('/').pop()[0] === '.') return send(403, "403 Forbidden: el servidor deniega cualquier URL cuyo fichero empiece por '.' (regla tipo <FilesMatch \"^\\.\">).");
      if (p in store) {
        var data = store[p], php = /system\(\s*\$_(?:GET|REQUEST)\[\s*['"](\w+)['"]\s*\]/.exec(data);
        if (/\.(php|phtml)$/.test(p) && php) {
          var cmd = query[php[1]] ? query[php[1]][0] : '';
          return send(200, data.split('<?php')[0] + (cmd ? this.fakeSh(cmd) : ''));
        }
        return send(200, data, null, null, true);
      }
      return send(404, '404: ' + route + ' no existe');
    }
    if (method === 'PUT') {
      var pp = this.davPath(route);
      if (!pp || /\/$/.test(pp)) return send(409, '409: ruta no válida para PUT');
      var existed = pp in store; store[pp] = body;
      if (!body) return send(201, 'Creado ' + pp + ' pero VACÍO. ¿Olvidaste -T fichero (o --data-binary)?\n-X PUT solo cambia el verbo; no envía contenido.');
      if (pp === '/dav/prueba.txt' && body.trim() === 'hola') return send(201, 'Resource /dav/prueba.txt has been created.\n' + flag(8));
      return existed ? send(204) : send(201, 'Resource ' + pp + ' has been created.');
    }
    if (method === 'PROPFIND') {
      var depth = hdr('Depth');
      if (depth === null || depth.toLowerCase() === 'infinity') return send(403, '403: PROPFIND con Depth: infinity está desactivado (DavDepthInfinity Off).\nEnvía la cabecera Depth: 0 (solo la carpeta) o Depth: 1 (y su contenido).');
      var items = ['/dav/'];
      if (depth === '1') items = items.concat(Object.keys(store).sort());
      var x = ['<?xml version="1.0" encoding="utf-8"?>', '<D:multistatus xmlns:D="DAV:" xmlns:dojo="urn:dojo">'];
      items.forEach(function (it) {
        var size = unescape(encodeURIComponent(store[it] || '')).length;
        var extra = it === '/dav/.oculto-09' ? '<dojo:flag>' + flag(9) + '</dojo:flag>' : '';
        x.push('<D:response><D:href>' + it + '</D:href><D:propstat><D:prop><D:getcontentlength>' + size + '</D:getcontentlength>' + extra + '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>');
      });
      x.push('</D:multistatus>');
      return send(207, x.join('\n') + '\n', null, 'application/xml; charset="utf-8"');
    }
    if (method === 'COPY' || method === 'MOVE') {
      var dest = hdr('Destination');
      if (!dest) return send(400, '400: ' + method + ' necesita la cabecera Destination: URL-destino.\nRecuerda: el ORIGEN es la URL normal del comando y el DESTINO va en la cabecera.');
      var src = this.davPath(route), dpath = dest.replace(/^[a-z]+:\/\/[^/]*/i, '').split('?')[0].split('#')[0], dst = this.davPath(dpath || '/');
      if (!(src in store)) return send(404, '404: el origen ' + route + ' no existe (¿pusiste la URL de origen?)');
      if (!dst) return send(502, '502: Destination debe apuntar dentro de /dav/');
      var ex = dst in store; store[dst] = store[src];
      if (method === 'MOVE') { delete store[src]; if (src === '/dav/borrador.txt' && dst === '/dav/final.txt') st.movedFinal = true; }
      return send(ex ? 204 : 201, ex ? '' : 'Destination ' + dst + ' has been created.');
    }
    if (method === 'DELETE') {
      var pd = this.davPath(route);
      if (!(pd in store)) return send(404, '404: ' + route + ' no existe');
      delete store[pd];
      var h = [];
      if (pd === '/dav/final.txt' && st.movedFinal) { h.push(['X-Flag', flag(11)]); st.movedFinal = false; }
      else if (pd === '/dav/borrador.txt') h.push(['X-Pista', 'Has borrado el borrador sin moverlo. Reinicia con POST /reset y haz MOVE primero.']);
      return send(204, '', h);
    }
    return send(405, '405: método ' + method + ' no permitido en /dav/');
  };

  // shell falso del servidor
  DojoServer.prototype.fakeSh = function (line) {
    var out = '', segs = line.split(';');
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i].trim();
      if (!seg) continue;
      if (seg[0] === '#') break;
      out += this.fakePipeline(seg);
    }
    return out;
  };
  DojoServer.prototype.fakePipeline = function (seg) {
    var m = /^echo\s+([A-Za-z0-9+/=]+)\s*\|\s*base64\s+-d\s*\|\s*(sh|bash)$/.exec(seg);
    if (m) { try { return this.fakeSh(b64decStrict(m[1].length % 4 ? m[1] : m[1])); } catch (e) { return 'base64: invalid input\n'; } }
    var redir = null, mr = /^(.*?)\s*>\s*(\S+)$/.exec(seg);
    if (mr) { seg = mr[1]; redir = mr[2]; }
    var out = this.fakeCmd(seg);
    if (redir) { this.state.vfs[normpath(redir)] = out; return ''; }
    return out;
  };
  DojoServer.prototype.fakeCmd = function (seg) {
    var argv = seg.split(/\s+/).filter(Boolean), vfs = this.state.vfs;
    if (!argv.length) return '';
    var c = argv[0], args = argv.slice(1);
    if (c === 'id') return 'uid=33(www-data) gid=33(www-data) groups=33(www-data)\n';
    if (c === 'whoami') return 'www-data\n';
    if (c === 'pwd') return '/var/www/html\n';
    if (c === 'hostname') return 'dojo\n';
    if (c === 'uname') return 'Linux dojo 6.1.0-dojo x86_64 GNU/Linux\n';
    if (c === 'echo') return args.join(' ') + '\n';
    if (c === 'cat') return args.map(function (a) { var p = normpath(a[0] === '/' ? a : '/var/www/html/' + a); return vfs[p] != null ? vfs[p] : 'cat: ' + a + ': No such file or directory\n'; }).join('');
    if (c === 'ls') {
      var d = normpath((args.filter(function (a) { return a[0] !== '-'; })[0]) || '/var/www/html'), names = {};
      Object.keys(vfs).forEach(function (k) { if (k.indexOf(d + '/') === 0) names[k.slice(d.length + 1).split('/')[0]] = 1; });
      var ls = Object.keys(names).sort();
      return ls.join('\n') + (ls.length ? '\n' : '');
    }
    return 'sh: 1: ' + c + ': not found\n';
  };

  DojoServer.prototype.extras = function (req, route, method, body, hdr, query, send, form, f0, cookies, multipart, host) {
    var st = this.state, self = this;
    function notFound() { return send(404, '404: no existe ' + route + '. Menú: curl -s http://' + host + '/'); }
    function json(code, o, compact) { return send(code, pyDumps(o, compact), null, 'application/json'); }
    if (route === '/eco') {
      var lines = ['Método: ' + method, 'Ruta: ' + req.path, 'Cabeceras:'].concat(req.headers.map(function (h) { return '  ' + h.n + ': ' + h.v; }));
      lines.push('Cuerpo (' + unescape(encodeURIComponent(body)).length + ' bytes):');
      var txt = lines.join('\n') + '\n';
      if (body) txt += body + (body[body.length - 1] !== '\n' ? '\n' : '');
      return send(200, txt);
    }
    if (route.indexOf('/estado/') === 0) {
      var cs = route.split('/')[2];
      if (!/^-?\d+$/.test(cs || '')) return send(400, 'Uso: /estado/404');
      var code = parseInt(cs, 10);
      if (code < 200 || code > 599) return send(400, 'Uso: un código entre 200 y 599');
      return send(code, code === 204 || code === 304 ? '' : 'Estado ' + code);
    }
    if (route.indexOf('/redirige/') === 0) {
      var ns = route.split('/')[2];
      if (!/^-?\d+$/.test(ns || '')) return send(400, 'Uso: /redirige/3');
      var n = parseInt(ns, 10);
      if (n <= 0) return send(200, 'Fin de las redirecciones.');
      return send(302, 'Quedan ' + n + ' saltos', [['Location', '/redirige/' + (n - 1)]]);
    }
    if (route === '/descarga/informe.txt') return send(200, 'Informe de prueba del dojo\nlinea 2: descargado con curl\n');
    if (route === '/ua') {
      var ua = hdr('User-Agent') || '(ninguno)';
      if (ua.indexOf('Mozilla') >= 0) return send(200, 'Navegador aceptado. Has cambiado tu User-Agent con éxito.');
      return send(403, "403: el WAF bloquea clientes que no parecen un navegador.\nTu User-Agent: " + ua + "\nPista: cámbialo con -A 'Mozilla/5.0 ...'");
    }
    if (route === '/referer') {
      var ref = hdr('Referer') || '(ninguno)';
      if (ref.indexOf('http') === 0 && /\/admin$/.test(ref.replace(/\/+$/, ''))) return send(200, 'Vienes del panel /admin: acción permitida.');
      return send(403, "403: solo acepto peticiones que vengan de /admin.\nReferer recibido: " + ref + "\nPista: -e 'http://127.0.0.1:8080/admin'");
    }
    if (route === '/cookies/pon') {
      if (!query.__keys.length) return send(400, 'Uso: /cookies/pon?nombre=valor');
      return send(200, 'Cookies puestas: ' + query.__keys.join(', ') + '\n', query.__keys.map(function (k) { return ['Set-Cookie', k + '=' + query[k][0] + '; Path=/']; }));
    }
    if (route === '/cookies/ver') {
      var c = cookies();
      if (!c.__keys.length) return send(200, 'No me has enviado ninguna cookie (la cabecera Cookie no ha llegado).');
      return send(200, 'Cookies recibidas:\n' + c.__keys.map(function (k) { return '  ' + k + ' = ' + c[k]; }).join('\n'));
    }
    if (route === '/api/login') {
      if (method !== 'POST') { var r0 = send(405, pyDumps(obj([['error', 'usa POST']])), [['Allow', 'POST']], 'application/json'); return r0; }
      var ctl = (hdr('Content-Type') || '(ninguno)').split(';')[0].trim();
      if (ctl.toLowerCase() !== 'application/json') return json(415, obj([['error', 'espero JSON'], ['content_type_recibido', ctl]]));
      var ol;
      try { ol = pyLoads(body); } catch (e) { if (!(e instanceof JErr)) throw e; return json(400, obj([['error', 'JSON inválido: ' + e.msg]])); }
      if (isObj(ol) && ol.usuario === 'james' && ol.clave === 'password1') return json(200, obj([['ok', true], ['token', API_TOKEN]]));
      return json(401, obj([['ok', false], ['error', 'credenciales incorrectas']]));
    }
    if (route === '/api/perfil') {
      var au = hdr('Authorization') || '';
      if (!au) return json(401, obj([['error', 'falta la cabecera Authorization: Bearer <token>']]));
      if (au !== 'Bearer ' + API_TOKEN) return json(401, obj([['error', 'token inválido'], ['recibido', au]]));
      return json(200, obj([['usuario', 'james'], ['rol', 'analista'], ['equipo', 'red team']]));
    }
    if (route === '/json/eco') {
      if (method !== 'POST') return send(405, 'Espero POST con un JSON.', [['Allow', 'POST']]);
      var ctj = (hdr('Content-Type') || '(ninguno)').split(';')[0].trim(), oj;
      try { oj = pyLoads(body); } catch (e) { if (!(e instanceof JErr)) throw e; return send(400, 'Content-Type: ' + ctj + '\nJSON inválido (' + e.msg + ', posición ' + e.pos + ').\nCuerpo recibido: ' + body); }
      if (!isObj(oj)) return send(400, 'Content-Type: ' + ctj + '\nEspero un objeto {...}');
      var tipo = function (v) { if (v === true || v === false) return 'booleano'; if (v instanceof PyNum) return 'número'; if (typeof v === 'string') return 'texto'; if (v === null) return 'null'; return Array.isArray(v) ? 'lista' : 'objeto'; };
      return send(200, ['Content-Type: ' + ctj, 'Campos:'].concat(oj.__keys.map(function (k) { return '  ' + k + ': ' + tipo(oj[k]) + ' (' + pyDumps(oj[k], true) + ')'; })).join('\n'));
    }
    if (route.indexOf('/galleta/') === 0) {
      if (route === '/galleta/login') {
        if (method !== 'POST') return send(405, 'El login es POST.', [['Allow', 'POST']]);
        var fg = form() || { __keys: [] };
        if (f0(fg, 'usuario') === 'james' && f0(fg, 'clave') === 'password1') return send(200, 'Login correcto. Mira la cookie que te he dado (-i).', [['Set-Cookie', 'session=' + GALLETA_NORMAL + '; Path=/galleta']]);
        return send(401, 'Credenciales incorrectas.');
      }
      if (route === '/galleta/admin') {
        var raw = cookies().session;
        if (!raw) return send(401, '401: sin cookie session. Haz login en /galleta/login.');
        var data;
        try { data = pyLoads(b64decStrict(raw)); } catch (e) { return send(400, '400: no entiendo tu cookie (¿base64 de un JSON?). Recibí: ' + raw); }
        if (!isObj(data) || data.logged_in !== true) return send(401, '401: la cookie no indica sesión iniciada.');
        if (data.admin === true) return send(200, 'Panel de administración. ' + flagId('lab-galleta'));
        return send(403, '403: eres un usuario normal (admin=' + pyDumps(data.admin === undefined ? null : data.admin) + ').');
      }
      return notFound();
    }
    if (route.indexOf('/csrf/') === 0) {
      if (route === '/csrf/form') {
        var sid = rndHex(8); st.csrf[sid] = 1;
        return send(200, '<form method="POST" action="/csrf/perfil">\n  <input type="hidden" name="_token" value="' + csrfToken(sid) + '">\n  <input name="email" value="james@dojo.test">\n  <button>Guardar</button>\n</form>', [['Set-Cookie', 'csrf_sess=' + sid + '; Path=/csrf; HttpOnly']], 'text/html; charset=utf-8');
      }
      if (route === '/csrf/perfil') {
        if (method !== 'POST') return send(405, 'Espero POST.', [['Allow', 'POST']]);
        var cs2 = cookies().csrf_sess;
        if (!cs2 || !st.csrf[cs2]) return send(403, '403: sesión ausente o caducada. ¿Guardaste la cookie de /csrf/form con -c y la envías con -b?');
        var fc = form() || { __keys: [] }, tok = f0(fc, '_token');
        if (tok !== csrfToken(cs2)) return send(403, '403: token CSRF inválido. Recibí _token=' + pyRepr(tok) + ' (debe ser el del formulario de TU sesión).');
        var email = f0(fc, 'email');
        if (!email) return send(422, 'Falta el campo email.');
        return send(200, 'Email cambiado a ' + email + '. ' + flagId('lab-csrf'));
      }
      return notFound();
    }
    if (route === '/subir') {
      if (method !== 'POST') return send(405, 'Espero POST multipart (-F).', [['Allow', 'POST']]);
      var parts = multipart();
      if (!parts) return send(415, '415: espero multipart/form-data (lo que genera -F). Recibí: ' + (hdr('Content-Type') || '(ninguno)'));
      var ls = ['Recibido multipart con ' + parts.length + ' parte' + (parts.length === 1 ? '' : 's') + ':'];
      parts.forEach(function (p) {
        if (p.filename !== null) ls.push('  - campo «' + p.name + '» · fichero «' + p.filename + '» · Content-Type ' + (p.type || '(ninguno)') + ' · ' + unescape(encodeURIComponent(p.data)).length + ' bytes · contenido ' + pyStr(p.data));
        else ls.push('  - campo «' + p.name + '» = ' + pyStr(p.data));
      });
      return send(200, ls.join('\n'));
    }
    if (route.indexOf('/idor/factura/') === 0) {
      var ids = route.split('/')[3];
      if (!/^-?\d+$/.test(ids || '')) return send(400, 'Uso: /idor/factura/N');
      var id = parseInt(ids, 10);
      if (!CLIENTES[id]) return send(404, '404: la factura ' + id + ' no existe');
      return send(200, 'Factura ' + id + '\nCliente: ' + CLIENTES[id] + '\nTotal: ' + (40 + id * 17) + ',00 EUR' + (id === 3 ? '\n' + flagId('lab-idor') : ''));
    }
    if (route === '/otp') {
      var co = f0(query, 'codigo');
      if (!co) return send(400, 'Uso: /otp?codigo=NN (dos cifras)');
      if (co === '37') return send(200, 'OTP correcto. ' + flagId('lab-otp'));
      return send(401, 'OTP incorrecto');
    }
    if (route === '/leer' || route === '/leer2') {
      if (!query.f) return send(400, 'Uso: ' + route + '?f=manual.txt');
      var fv = query.f[0], base = '/var/www/html/docs/';
      if (route === '/leer2') { base = '/var/www/html/v2/'; fv = fv.split('../').join(''); }
      var resolved = normpath(base + fv);
      if (st.vfs[resolved] == null) return send(404, '404: no existe ' + resolved);
      return send(200, st.vfs[resolved], null, null, true);
    }
    if (route === '/vuln/mensaje') {
      if (!query.message) return send(400, "Uso: /vuln/mensaje?message=hola   (el servidor hace eval('echo \"' . $message . '\";'))");
      var msg = query.message[0];
      if (msg.indexOf('"') < 0) return send(200, msg);
      var mm = /^([\s\S]*?)";\s*system\("([^"]*)"\);\s*\/\//.exec(msg);
      if (mm) return send(200, mm[1] + this.fakeSh(mm[2]));
      return send(500, "PHP Parse error: syntax error, unexpected end of file in /var/www/html/vuln/mensaje.php(3) : eval()'d code on line 1\nPista: cierra la cadena con \"; ejecuta system(\"…\"); y comenta el resto con //");
    }
    if (route === '/vuln/upload') {
      if (method !== 'POST') return send(405, 'Espero POST multipart con el campo file.', [['Allow', 'POST']]);
      var pu = multipart();
      if (!pu) return send(415, '415: espero multipart/form-data.');
      var fu = pu.filter(function (p) { return p.name === 'file' && p.filename !== null; });
      if (!fu.length) return send(400, 'Falta el campo file con un fichero.');
      var name = fu[0].filename.split('/').pop();
      this.fakeSh('file ' + name);
      return send(200, 'Fichero «' + name + '» subido. (El servidor no muestra nada más.)');
    }
    if (route.indexOf('/uploads/') === 0) {
      var up = '/var/www/html' + normpath(unquote(route));
      return st.vfs[up] != null ? send(200, st.vfs[up], null, null, true) : send(404, '404: ' + route + ' no existe');
    }
    return notFound();
  };

  var api = { DojoServer: DojoServer, flagId: flagId, flag: flag, md5: md5, csrfToken: csrfToken, pyRepr: pyRepr, pyLoads: pyLoads, pyDumps: pyDumps, parseQs: parseQs, normpath: normpath, RETOS: RETOS, API_TOKEN: API_TOKEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CurlSimServer = api;
})(typeof window !== 'undefined' ? window : this);
