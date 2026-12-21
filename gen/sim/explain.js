/* Lab de curl · heurística aplicada: «qué falta, qué sobra y dónde va cada pieza».
   explain(línea, env) analiza el comando SIN ejecutarlo y devuelve:
     words:  cada palabra con su papel (método, URL, cabecera, cuerpo, cookie…) y a qué parte de la petición va;
     issues: avisos ordenados por gravedad con su porqué y, si se puede, el comando corregido;
     cmds:   los comandos de la línea (curl y los demás) tal como los partió bash.
   Las reglas salen de errores reales cometidos en CTF (ver docs/Guia_curl.md, «Errores que me costaron flags»).
   analyzeText(texto) aplica lo mismo a un fichero entero (.sh, historial, notas) para la zona de arrastre. */
(function (root) {
  'use strict';
  var E = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.CurlSim;

  // ------------------------------------------------------------ papeles y a dónde va cada opción
  var ROLE = {
    method: { es: 'Método', en: 'Method' }, url: { es: 'URL', en: 'URL' }, header: { es: 'Cabecera', en: 'Header' },
    body: { es: 'Cuerpo', en: 'Body' }, form: { es: 'Formulario multipart', en: 'Multipart form' },
    cookie: { es: 'Cookie que envías', en: 'Cookie you send' }, jar: { es: 'Tarro de cookies', en: 'Cookie jar' },
    auth: { es: 'Autenticación', en: 'Authentication' }, output: { es: 'Salida', en: 'Output' },
    upload: { es: 'Subida', en: 'Upload' }, flow: { es: 'Comportamiento', en: 'Behaviour' },
    value: { es: 'Valor', en: 'Value' }, cmd: { es: 'Comando', en: 'Command' }, bash: { es: 'bash', en: 'bash' }, unknown: { es: '¿?', en: '?' }
  };
  // opción → [papel, va a…(es), goes to…(en)]
  var WHERE = {
    request: ['method', 'Primera línea de la petición: «MÉTODO /ruta HTTP/1.1». Solo cambia la palabra; no añade cuerpo.', 'First request line: "METHOD /path HTTP/1.1". It only changes the word; it adds no body.'],
    header: ['header', 'Una línea de cabecera tal cual «Nombre: valor». «Nombre:» vacío la BORRA; «Nombre;» la manda vacía.', 'A header line "Name: value". An empty "Name:" REMOVES it; "Name;" sends it empty.'],
    data: ['body', 'El cuerpo. Cambia el método a POST y añade Content-Type: application/x-www-form-urlencoded. Con @fichero quita los saltos de línea.', 'The body. Switches to POST and adds Content-Type: application/x-www-form-urlencoded. With @file it strips newlines.'],
    'data-ascii': ['body', 'Igual que -d.', 'Same as -d.'],
    'data-raw': ['body', 'El cuerpo, sin interpretar @ (una @ es una @).', 'The body, without @ meaning a file.'],
    'data-binary': ['body', 'El cuerpo byte a byte (con @fichero respeta los saltos de línea).', 'The body byte for byte (with @file keeps newlines).'],
    'data-urlencode': ['body', 'El cuerpo, pero curl codifica el valor por ti (& → %26, espacio → +). Con -G va a la query.', 'The body, but curl encodes the value for you (& → %26, space → +). With -G it goes to the query.'],
    json: ['body', 'El cuerpo + Content-Type: application/json + Accept: application/json.', 'The body + Content-Type: application/json + Accept: application/json.'],
    form: ['form', 'Un campo de un cuerpo multipart/form-data (boundary). Con @ adjunta un fichero; ;filename= y ;type= cambian su cabecera.', 'A field of a multipart/form-data body. @ attaches a file; ;filename= and ;type= change its part headers.'],
    'form-string': ['form', 'Un campo multipart con el valor literal (sin @, <, ni ;).', 'A multipart field with a literal value (no @, <, or ;).'],
    user: ['auth', 'Cabecera Authorization: Basic base64(usuario:clave).', 'Header Authorization: Basic base64(user:password).'],
    'oauth2-bearer': ['auth', 'Cabecera Authorization: Bearer <token>.', 'Header Authorization: Bearer <token>.'],
    cookie: ['cookie', 'La cabecera `Cookie`. Si el valor no tiene =, es un FICHERO del que leer cookies.', 'The `Cookie` header. If the value has no =, it is a FILE to read cookies from.'],
    'cookie-jar': ['jar', 'No va en la petición: al terminar, curl GUARDA aquí las Set-Cookie recibidas.', 'Not in the request: when done, curl SAVES received Set-Cookie headers here.'],
    'user-agent': ['header', 'Cabecera User-Agent.', 'User-Agent header.'],
    referer: ['header', 'Cabecera Referer.', 'Referer header.'],
    'upload-file': ['upload', 'El cuerpo es el fichero y el método PUT. Si la URL acaba en /, curl le añade el nombre del fichero.', 'The body is the file and the method PUT. If the URL ends in /, curl appends the file name.'],
    output: ['output', 'No va en la petición: guarda el cuerpo de la respuesta en ese fichero.', 'Not in the request: saves the response body to that file.'],
    'remote-name': ['output', 'Guarda la respuesta con el nombre del final de la URL.', 'Saves the response under the URL\'s last path segment.'],
    include: ['output', 'Muestra también las cabeceras de la RESPUESTA (con el cuerpo).', 'Also shows the RESPONSE headers (with the body).'],
    head: ['output', 'Hace una petición HEAD: solo cabeceras de respuesta, sin cuerpo.', 'Makes a HEAD request: response headers only, no body.'],
    verbose: ['output', 'Muestra en stderr la petición (>) y la respuesta (<). Para grep: 2>&1.', 'Shows request (>) and response (<) on stderr. For grep: 2>&1.'],
    silent: ['output', 'Quita el medidor de progreso… y también los errores (añade -S para verlos).', 'Hides the progress meter… and errors too (add -S to see them).'],
    'show-error': ['output', 'Con -s, muestra igualmente los errores.', 'With -s, still shows errors.'],
    'write-out': ['output', 'Imprime variables al final (%{http_code}, %{redirect_url}…).', 'Prints variables at the end (%{http_code}, %{redirect_url}…).'],
    'trace-ascii': ['output', 'Vuelca TODO lo enviado y recibido, byte a byte, al fichero (- = pantalla).', 'Dumps EVERYTHING sent and received to the file (- = screen).'],
    location: ['flow', 'Sigue las redirecciones (Location). Con 301/302/303 cambia POST a GET… salvo que pongas -X POST.', 'Follows redirects. With 301/302/303 POST becomes GET… unless you set -X POST.'],
    get: ['flow', 'Mueve los -d / --data-urlencode a la query (?a=b) y usa GET.', 'Moves -d / --data-urlencode into the query (?a=b) and uses GET.'],
    fail: ['flow', 'Con un 4xx/5xx no imprime el cuerpo y sale con código 22 (útil con &&).', 'On 4xx/5xx prints no body and exits 22 (useful with &&).'],
    'path-as-is': ['flow', 'Manda la ruta tal cual, sin resolver ../ ni ./ (imprescindible para path traversal).', 'Sends the path as is, without resolving ../ (essential for path traversal).'],
    globoff: ['flow', 'Desactiva el globbing: [] y {} son literales.', 'Turns globbing off: [] and {} are literal.'],
    insecure: ['flow', 'No verifica el certificado TLS.', 'Does not verify the TLS certificate.'],
    proxy: ['flow', 'Pasa por un proxy (p. ej. Burp en 127.0.0.1:8080).', 'Goes through a proxy (e.g. Burp on 127.0.0.1:8080).'],
    'max-redirs': ['flow', 'Máximo de redirecciones con -L.', 'Maximum redirects with -L.'],
    url: ['url', 'La URL de destino.', 'The target URL.']
  };

  // ------------------------------------------------------------ análisis estático de palabras (no ejecuta nada)
  function dequote(raw, env) {
    var out = '', i = 0, info = { dq: false, sq: false, dollarInDq: [], dollarBare: [], dollarInSq: [], bangInDq: false, subst: false };
    function v(name) { if (name === '?') return '0'; return env && env[name] != null ? String(env[name]) : ''; }
    while (i < raw.length) {
      var c = raw[i];
      if (c === '$' && raw[i + 1] === "'") {
        var z = i + 2, b = '';
        while (z < raw.length && raw[z] !== "'") { if (raw[z] === '\\' && raw[z + 1] === 'n') { b += '\n'; z += 2; } else if (raw[z] === '\\') { b += raw[z + 1] || ''; z += 2; } else b += raw[z++]; }
        out += b; info.sq = true; i = z + 1; continue;
      }
      if (c === "'") { var k = raw.indexOf("'", i + 1); if (k < 0) k = raw.length; var sqt = raw.slice(i + 1, k); out += sqt; info.sq = true; (sqt.match(/\$\{?[A-Za-z_][A-Za-z0-9_]*/g) || []).forEach(function (x) { var nm = x.replace(/^\$\{?/, ''); info.dollarInSq.push({ name: nm, set: env && env[nm] != null }); }); i = k + 1; continue; }
      if (c === '"') {
        info.dq = true; var j = i + 1;
        while (j < raw.length && raw[j] !== '"') {
          if (raw[j] === '\\' && /[$`"\\]/.test(raw[j + 1])) { out += raw[j + 1]; j += 2; continue; }
          if (raw[j] === '!' && /[^\s="]/.test(raw[j + 1] || ' ')) info.bangInDq = true;
          if (raw[j] === '$') {
            if (raw[j + 1] === '(') { var e = raw.indexOf(')', j); out += '$(…)'; info.subst = true; j = e < 0 ? raw.length : e + 1; continue; }
            var m = /^\$(\{?)([A-Za-z_][A-Za-z0-9_]*|[0-9?#$])\}?/.exec(raw.slice(j));
            if (m) { info.dollarInDq.push({ name: m[2], set: /^[?#$]$/.test(m[2]) || (env && env[m[2]] != null) }); out += v(m[2]); j += m[0].length; continue; }
          }
          out += raw[j++];
        }
        i = j + 1; continue;
      }
      if (c === '\\') { out += raw[i + 1] || ''; i += 2; continue; }
      if (c === '$') {
        if (raw[i + 1] === '(') { var e2 = raw.indexOf(')', i); out += '$(…)'; info.subst = true; i = e2 < 0 ? raw.length : e2 + 1; continue; }
        var m2 = /^\$(\{?)([A-Za-z_][A-Za-z0-9_]*|[0-9?#$])\}?/.exec(raw.slice(i));
        if (m2) { info.dollarBare.push({ name: m2[2], set: /^[?#$]$/.test(m2[2]) || (env && env[m2[2]] != null) }); out += v(m2[2]); i += m2[0].length; continue; }
      }
      out += c; i++;
    }
    return { value: out, info: info };
  }

  function splitCommands(line) {
    var toks;
    try { toks = E.lex(line); } catch (e) { return { error: e, cmds: [] }; }
    var cmds = [], cur = { words: [], opAfter: null }, ops = [];
    toks.forEach(function (t) {
      if (t.t === 'w') cur.words.push(t);
      else if (t.t === 'op' && /^(\||\|\||&&|;|&)$/.test(t.v)) { cur.opAfter = t.v; ops.push(t.v); cmds.push(cur); cur = { words: [], opAfter: null }; }
      else cur.words.push({ t: 'redir', raw: t.v, op: true });
    });
    if (cur.words.length) cmds.push(cur);
    return { cmds: cmds.filter(function (c) { return c.words.length; }), ops: ops };
  }

  function closest(opt) {
    var best = null, bd = 99;
    E.KNOWN_OPTIONS.forEach(function (k) { var d = E.lev(opt, k); if (d < bd) { bd = d; best = k; } });
    return bd <= Math.max(2, Math.floor(opt.length / 4)) ? best : null;
  }
  var SHORT = E.SHORT, LONG_ARG = E.LONG_ARG, LONG_FLAG = E.LONG_FLAG;
  function looksUrl(s) { return /^(https?:\/\/|\$U\b|[\w.-]+:\d+\/|localhost|127\.)/.test(s) || /^https?:/.test(s); }

  // ------------------------------------------------------------ el análisis
  function explain(line, env) {
    env = Object.assign({}, env || {});                     // copia: las asignaciones de la línea se anotan aquí
    var res = { words: [], issues: [], cmds: [] };
    function issue(sev, id, es, en, fix) { if (!res.issues.some(function (x) { return x.id === id; })) res.issues.push({ sev: sev, id: id, es: es, en: en, fix: fix || null }); }
    if (!line || !line.trim()) return res;
    if (/[\u2018\u2019\u201c\u201d]/.test(line)) issue('error', 'smart-quotes', 'Hay comillas tipográficas (‘ ’ “ ”): bash no las entiende como comillas y las manda tal cual. Pasa al copiar de un PDF o por el teclado del móvil. Usa las rectas: \' y ".', 'There are curly quotes (‘ ’ “ ”): bash does not treat them as quotes. Use straight ones: \' and ".', line.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"'));
    var sp = splitCommands(line);
    if (sp.error) {
      var msg = String(sp.error.message || sp.error);
      if (/event not found/.test(msg)) issue('error', 'history', 'bash ha visto un `!` dentro de comillas dobles y ha intentado la expansión de historia («event not found»). Pon ese texto entre comillas SIMPLES: \'P@ss!word\'.', 'bash saw a `!` inside double quotes and tried history expansion ("event not found"). Use SINGLE quotes.', null);
      else issue('error', 'unclosed', 'Hay una comilla o un paréntesis sin cerrar: bash se quedaría esperando (prompt `>`). Cuenta las comillas: cada \' y cada " necesita su pareja.', 'There is an unclosed quote or parenthesis: bash would wait for more input (`>` prompt).', null);
      return res;
    }
    var cmds = sp.cmds;
    cmds.forEach(function (c, ci) {
      var rawWords = c.words.filter(function (w) { return !w.op; });
      while (rawWords.length && /^(do|then|else|elif|\{|!|done|fi|\})$/.test(rawWords[0].raw)) rawWords.shift();   // palabras clave de bucles/if
      if (rawWords.length >= 3 && rawWords[0].raw === 'for' && rawWords[2].raw === 'in') env[rawWords[1].raw] = '1';
      var words = rawWords.map(function (w) { var d = dequote(w.raw, env); return { raw: w.raw, value: d.value, info: d.info }; });
      // asignaciones NOMBRE=valor (también delante de un comando): a partir de aquí la variable existe
      for (var wa = 0; wa < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[wa].raw); wa++) { var an = words[wa].raw.split('=')[0]; env[an] = words[wa].value.slice(an.length + 1) || '…'; }
      // $ en cualquier palabra
      words.forEach(function (w) {
        if (!w.info) return;
        w.info.dollarInDq.forEach(function (d) {
          if (/^[0-9]$/.test(d.name) || !d.set) issue('warn', 'dollar-dq', 'Dentro de comillas DOBLES bash sustituye `$' + d.name + '` por su valor, y aquí esa variable ' + (/^[0-9]$/.test(d.name) ? '(un parámetro posicional) ' : '') + 'está vacía: el texto se pierde. Si el `$` es literal (contraseña, código PHP…), usa comillas SIMPLES o escríbelo `\\$`.', 'Inside DOUBLE quotes bash replaces `$' + d.name + '` with its value, and here it is empty. If the `$` is literal, use SINGLE quotes or write `\\$`.', null);
        });
        w.info.dollarBare.forEach(function (d) {
          if (/^[0-9]$/.test(d.name) || !d.set) issue('warn', 'dollar-bare', 'Sin comillas, bash también sustituye `$' + d.name + '` (aquí está vacía) y además parte el resultado por espacios. Si es literal, comillas SIMPLES: \'' + w.raw.replace(/'/g, '') + '\'.', 'Unquoted, bash also replaces `$' + d.name + '` (empty here). If literal, use SINGLE quotes.', null);
        });
        w.info.dollarInSq.forEach(function (d) {
          if (d.set) issue('warn', 'dollar-sq', 'Entre comillas SIMPLES `$' + d.name + '` NO se sustituye: se envía literalmente «$' + d.name + '». Para usar el valor de la variable, comillas DOBLES: "…$' + d.name + '…".', 'Inside SINGLE quotes `$' + d.name + '` is NOT expanded. Use DOUBLE quotes to use the variable.', null);
        });
      });
      res.cmds.push({ name: words.length ? words[0].value : '', argv: words.map(function (w) { return w.value; }), opAfter: c.opAfter });
      if (!words.length) return;
      // asignación con espacios: U = http…
      if (words.length >= 3 && /^[A-Za-z_]\w*$/.test(words[0].value) && words[1].value === '=') {
        issue('error', 'assign-spaces', 'En bash una asignación va SIN espacios: `' + words[0].value + '=' + words[2].value + '`. Con espacios, bash busca un programa llamado «' + words[0].value + '».', 'In bash an assignment has NO spaces: `' + words[0].value + '=' + words[2].value + '`.', words[0].value + '=' + words.slice(2).map(function (w) { return w.raw; }).join(' '));
      }
      if (words[0].value !== 'curl') {
        words.forEach(function (w, wi) { res.words.push({ raw: w.raw, value: w.value, cmd: ci, role: wi === 0 ? 'cmd' : 'bash', where: null }); });
        // tras ; un trozo que parece continuación de curl
        var prev = cmds[ci - 1];
        if (prev && prev.opAfter === ';' && prev.words.length && prev.words[0].raw === 'curl' && /^(filename|type|headers)=|^[\w-]+=[^\s]*$|^https?:|^\$U/.test(words[0].value)) {
          issue('error', 'semicolon-split', 'Hay un `;` SIN comillas dentro del comando: bash lo usa para separar comandos, así que curl terminó antes del `;` y «' + words[0].value + '» se ejecutó como si fuera otro programa. Mete todo el valor entre comillas: -F "file=@a.txt;filename=x.php" o -b "a=1; b=2".', 'An UNQUOTED `;` split the command: curl ended before it and "' + words[0].value + '" ran as another program. Quote the whole value.', null);
        }
        if (prev && prev.opAfter === '&' && prev.words.length && prev.words[0].raw === 'curl') {
          issue('error', 'amp-split', 'Hay un `&` SIN comillas: bash mandó curl al fondo (como si fuera un trabajo en segundo plano) y ejecutó «' + words[0].value + '» aparte. Pon los datos entre comillas simples: -d \'a=1&b=2\'.', 'An UNQUOTED `&` sent curl to the background and ran "' + words[0].value + '" separately. Single-quote the data.', null);
        }
        return;
      }
      // ---------------------------------------------------- curl
      var info = { urls: [], method: null, data: [], form: [], headers: [], cookies: [], jar: null, user: null, flags: {}, outputs: [], upload: null };
      res.words.push({ raw: words[0].raw, value: 'curl', cmd: ci, role: 'cmd', where: { es: 'El programa: cliente HTTP.', en: 'The program: HTTP client.' } });
      for (var i = 1; i < words.length; i++) {
        var w = words[i], a = w.value, name = null, given = a, val = null, valWord = null;
        if (/^--[^=]+=/.test(a)) {
          var base = a.split('=')[0];
          issue('error', 'long-eq', '`' + a + '`: curl NO admite la forma --opción=valor (eso es de otras herramientas). Separa con un espacio: `' + base + ' ' + a.slice(base.length + 1) + '`.', '`' + a + '`: curl does NOT accept --option=value. Use a space: `' + base + ' ' + a.slice(base.length + 1) + '`.', null);
          res.words.push({ raw: w.raw, value: a, cmd: ci, role: 'unknown', where: { es: 'Opción mal escrita.', en: 'Misspelled option.' } });
          continue;
        }
        if (a.slice(0, 2) === '--' && a.length > 2) {
          name = a.slice(2);
          if (LONG_ARG.indexOf(name) < 0 && LONG_FLAG.indexOf(name) < 0 && !(name.indexOf('no-') === 0 && LONG_FLAG.indexOf(name.slice(3)) >= 0)) {
            var cl = closest(a);
            issue('error', 'unknown-' + a, 'curl no conoce `' + a + '`' + (cl ? '. ¿Querías decir `' + cl + '`?' : '.'), 'curl does not know `' + a + '`' + (cl ? '. Did you mean `' + cl + '`?' : '.'), null);
            res.words.push({ raw: w.raw, value: a, cmd: ci, role: 'unknown', where: { es: 'Opción desconocida.', en: 'Unknown option.' } });
            continue;
          }
        } else if (a[0] === '-' && a.length > 1 && a !== '-') {
          // grupo de cortas: -sv, -sSL, -dX (la última con valor se come el resto)
          var j = 1, consumed = false;
          for (; j < a.length; j++) {
            var ln = SHORT[a[j]];
            if (!ln) {
              var cl2 = closest('-' + a[j]);
              issue('error', 'unknown--' + a[j], 'curl no conoce la opción `-' + a[j] + '`' + (a[j] === 'P' ? ' (¿-p? ¿-X POST?)' : cl2 ? '' : '') + '. Las opciones distinguen mayúsculas: -i ≠ -I, -o ≠ -O.', 'curl does not know `-' + a[j] + '`. Options are case-sensitive: -i ≠ -I, -o ≠ -O.', null);
              break;
            }
            if (LONG_ARG.indexOf(ln) >= 0) {
              name = ln; given = '-' + a[j];
              if (j + 1 < a.length) { val = a.slice(j + 1); valWord = null; consumed = true; }
              break;
            }
            info.flags[ln] = true;
            name = null;
          }
          if (!name) { res.words.push({ raw: w.raw, value: a, cmd: ci, role: a.length > 2 ? 'output' : roleOf(SHORT[a[1]]), where: whereOf(a) }); continue; }
          if (consumed) {
            res.words.push({ raw: w.raw, value: a, cmd: ci, role: roleOf(name), where: whereOf(given) });
            handle(name, given, val, w);
            continue;
          }
        } else {
          // URL u otra cosa suelta
          info.urls.push({ value: a, word: w });
          res.words.push({ raw: w.raw, value: a, cmd: ci, role: 'url', where: { es: 'La URL: de ella salen la línea «GET /ruta?query» y la cabecera Host.', en: 'The URL: it gives the "GET /path?query" line and the Host header.' } });
          continue;
        }
        if (LONG_FLAG.indexOf(name) >= 0 || (name && name.indexOf('no-') === 0)) {
          info.flags[name] = true;
          if (name === 'show-headers') info.flags.include = true;
          res.words.push({ raw: w.raw, value: a, cmd: ci, role: roleOf(name), where: whereOf('--' + name) });
          continue;
        }
        // opción con valor en la palabra siguiente
        res.words.push({ raw: w.raw, value: a, cmd: ci, role: roleOf(name), where: whereOf(given.length === 2 ? given : '--' + name) });
        if (i + 1 >= words.length) {
          issue('error', 'noval-' + name, '`' + given + '` necesita un valor detrás y no hay nada' + (name === 'request' ? ': `-X` va seguido del MÉTODO (PUT, DELETE, MOVE…) y la URL aparte, al final.' : '.'), '`' + given + '` needs a value after it and there is none.', null);
          continue;
        }
        valWord = words[++i]; val = valWord.value;
        res.words.push({ raw: valWord.raw, value: val, cmd: ci, role: 'value', of: name, where: { es: 'Valor de ' + given + '.', en: 'Value of ' + given + '.' } });
        handle(name, given, val, valWord);
      }

      function handle(name, given, val, vw) {
        var vinfo = vw ? vw.info : { dollarInDq: [], bangInDq: false };
        // la opción se comió la URL
        if (looksUrl(val) && name !== 'url' && name !== 'referer' && name !== 'proxy' && name !== 'header' && name !== 'data-urlencode') {
          issue('warn', 'ate-url-' + name, '`' + given + '` se ha tragado «' + val + '» como su VALOR. ¿Faltaba algo entre ' + given + ' y la URL?' + (name === 'request' ? ' Recuerda: `-X MÉTODO` y la URL aparte.' : ''), '`' + given + '` swallowed "' + val + '" as its VALUE. Was something missing between ' + given + ' and the URL?', null);
          info.urls.push({ value: val, eaten: true });
        }
        if (vinfo.bangInDq) issue('warn', 'bang-dq', 'Hay un `!` dentro de comillas dobles: en una terminal interactiva bash intenta la expansión de historia. Usa comillas simples.', 'There is a `!` inside double quotes: interactive bash tries history expansion. Use single quotes.', null);
        switch (name) {
          case 'request':
            info.method = val;
            if (val !== val.toUpperCase() && !looksUrl(val)) issue('warn', 'method-case', 'El método va tal cual: `-X ' + val + '` manda «' + val + '», y HTTP distingue mayúsculas. Escribe `-X ' + val.toUpperCase() + '`.', 'The method is sent as typed: write `-X ' + val.toUpperCase() + '`.', null);
            break;
          case 'header':
            info.headers.push(val);
            if (!/^[^:;]+[:;]/.test(val)) issue('warn', 'hdr-format', '`-H ' + val + '`: una cabecera es «Nombre: valor». Sin `:` curl la ignora.', 'A header is "Name: value". Without `:` curl ignores it.', null);
            else if (/^[^:]+:\s*$/.test(val)) issue('tip', 'hdr-empty', '`-H "' + val + '"` con el valor vacío BORRA esa cabecera de la petición (así quitas el User-Agent, por ejemplo). Si querías mandarla vacía: `-H "' + val.replace(/:\s*$/, ';') + '"`.', 'An empty value REMOVES the header. To send it empty use `Name;`.', null);
            break;
          case 'data': case 'data-ascii': case 'data-raw': case 'data-binary': case 'data-urlencode': case 'json':
            info.data.push({ kind: name, v: val, given: given });
            break;
          case 'form': case 'form-string': info.form.push({ v: val, str: name === 'form-string', raw: vw ? vw.raw : val }); break;
          case 'cookie': info.cookies.push(val); break;
          case 'cookie-jar': info.jar = val; break;
          case 'user': info.user = val; break;
          case 'output': info.outputs.push(val); break;
          case 'upload-file': info.upload = val; break;
          case 'url': info.urls.push({ value: val }); break;
        }
      }

      var F = info.flags, hasData = info.data.length > 0, hasJson = info.data.some(function (d) { return d.kind === 'json'; });
      var urls = info.urls.filter(function (u) { return !u.eaten; });
      // --------------------------- sin URL
      if (!urls.length) issue('error', 'no-url', 'Falta la URL: curl no sabe a dónde ir («curl: (2) no URL specified»).', 'The URL is missing: curl does not know where to go.', null);
      var realUrls = urls.filter(function (u) { return /[\/.:]/.test(u.value) || /^\$/.test(u.word ? u.word.raw : ''); });
      urls.forEach(function (u) {
        if (realUrls.length && realUrls.indexOf(u) < 0 && u.word) issue('warn', 'stray-word', '«' + u.value + '» ha quedado como una URL suelta: seguramente un espacio SIN comillas partió el valor de la opción anterior. Entrecomilla el valor completo: -d \'q=router wifi\'.', '"' + u.value + '" became a stray URL: an unquoted space probably split the previous value. Quote the whole value.', null);
      });
      urls = realUrls.length ? realUrls : urls;
      urls.forEach(function (u) {
        var v = u.value;
        if (/^U\//.test(v) || /^U$/.test(v)) issue('error', 'missing-dollar', '«' + v + '» no es una URL: ¿te falta el `$` de la variable? Escribe `$U' + v.slice(1) + '`.', '"' + v + '" is not a URL: missing the `$`? Write `$U' + v.slice(1) + '`.', null);
        else if (!/^[a-z]+:\/\//i.test(v) && !/^\$/.test(v)) issue('tip', 'no-scheme', 'La URL «' + v + '» no lleva http://: curl lo supone, pero escríbelo para no despistarte (y para https://).', 'The URL "' + v + '" has no http://: curl assumes it, but write it.', null);
        if (/\s/.test(v)) issue('error', 'url-space', 'La URL lleva espacios: curl la rechaza («Malformed input»). Codifica el espacio como %20 o usa -G --data-urlencode.', 'The URL contains spaces: curl rejects it. Encode as %20 or use -G --data-urlencode.', null);
        if (/(^|\/)\.\.?(\/|$)/.test(v.replace(/^[a-z]+:\/\/[^/]*/i, '')) && !F['path-as-is']) issue('warn', 'dotdot', 'La URL lleva `../` o `./` y curl los RESUELVE antes de enviar (manda la ruta ya limpia). Para un path traversal añade `--path-as-is`.', 'The URL has `../` and curl RESOLVES it before sending. For path traversal add `--path-as-is`.', null);
        if (/[\[\]{}]/.test(v) && !F.globoff) issue('tip', 'glob', 'La URL tiene `[ ]` o `{ }`: curl los usa como rango/lista (globbing) y hará VARIAS peticiones. Si son literales, añade `-g`.', 'The URL has `[ ]` or `{ }`: curl treats them as globbing. If literal, add `-g`.', null);
        if (/^https:\/\/(127\.0\.0\.1|localhost):8080/.test(v)) issue('warn', 'https-dojo', 'El Dojo habla HTTP plano en el 8080: con https:// curl falla con el error (35). Usa http://.', 'The Dojo speaks plain HTTP on 8080: use http://.', null);
        var at = v.replace(/^[a-z]+:\/\//i, '').split('/')[0];
        if ((at.match(/@/g) || []).length > 1) issue('error', 'userinfo-email', 'Hay dos `@` en la parte de la máquina: curl corta en la última y el usuario/servidor salen mal. Con un email como usuario usa `-u \'email@dominio:clave\'` y la URL limpia (o codifica la primera @ como %40).', 'Two `@` in the host part: use `-u \'email@domain:password\'` and a clean URL (or encode the first @ as %40).', null);
      });
      // --------------------------- método
      if (info.method) {
        var M = info.method.toUpperCase();
        if (M === 'POST' && (hasData || info.form.length)) issue('tip', 'redundant-post', '`-X POST` sobra: `' + (hasData ? info.data[0].given : '-F') + '` ya hace POST (curl -v avisa: «Unnecessary use of -X»). Y es peligroso con -L: mantiene POST en las redirecciones.', '`-X POST` is redundant: the data option already makes it POST, and it is risky with -L.', null);
        if (M === 'POST' && F.location) issue('warn', 'post-L', 'Con `-X POST` y `-L`, curl repite POST en cada redirección aunque el servidor pida GET (302/303). Quita `-X POST` y deja que -d decida.', 'With `-X POST` and `-L`, curl keeps POST across redirects. Drop `-X POST`.', null);
        if (M === 'GET' && hasData && !F.get) issue('warn', 'get-data', '`-X GET` con `-d` manda un GET CON CUERPO (casi ningún servidor lo lee). Para mandar los datos en la URL usa `-G`.', '`-X GET` with `-d` sends a GET WITH A BODY. To put data in the URL use `-G`.', null);
        if (M === 'HEAD') issue('warn', 'x-head', '`-X HEAD` cambia la palabra pero curl sigue esperando un cuerpo y se queda colgado. Usa `-I`.', '`-X HEAD` makes curl wait for a body. Use `-I`.', null);
        if (M === 'PUT' && info.upload) issue('tip', 'redundant-put', '`-X PUT` sobra: `-T` ya hace PUT.', '`-X PUT` is redundant: `-T` already uses PUT.', null);
        if ((M === 'COPY' || M === 'MOVE') && !info.headers.some(function (h) { return /^destination:/i.test(h); })) issue('warn', 'dav-dest', 'WebDAV ' + M + ' necesita la cabecera Destination: -H "Destination: $U/dav/nuevo.txt".', 'WebDAV ' + M + ' needs a Destination header.', null);
        if ((M === 'OPTIONS' || M === 'DELETE' || M === 'MOVE' || M === 'COPY') && !F.include && !F.verbose && !F.head) issue('tip', 'need-i', M + ' suele responder con lo importante en las CABECERAS o en el código de estado (Allow, 204, 201…), no en el cuerpo. Añade `-i` para verlas.', M + ' usually answers in the HEADERS or status code. Add `-i` to see them.', null);
        if (M === 'PUT' && !info.upload && !hasData) issue('tip', 'put-empty', '`-X PUT` sin `-T fichero` ni `-d`: subes un fichero VACÍO. Para subir uno: `-T fichero URL`.', '`-X PUT` without `-T` or `-d` uploads an EMPTY file. Use `-T file URL`.', null);
        if (M === 'PROPFIND' && !info.headers.some(function (h) { return /^depth:/i.test(h); })) issue('tip', 'dav-depth', 'PROPFIND sin `-H "Depth: 1"`: muchos servidores devuelven solo la carpeta, no su contenido.', 'PROPFIND without `Depth: 1` often lists only the folder itself.', null);
      }
      // --------------------------- conflictos de método
      var kinds = [];
      if (hasData && !F.get) kinds.push('-d');
      if (info.form.length) kinds.push('-F');
      if (F.head) kinds.push('-I');
      if (info.upload) kinds.push('-T');
      if (kinds.length > 1) issue('error', 'conflict', 'No se puede combinar ' + kinds.join(' con ') + ': cada una implica un método distinto (curl: «You can only select one HTTP request method»). Elige una.', 'Cannot combine ' + kinds.join(' with ') + ': each implies a different method.', null);
      // --------------------------- datos
      info.data.forEach(function (d) {
        var v = d.v;
        if (d.kind === 'data' || d.kind === 'data-ascii' || d.kind === 'data-raw') {
          if (v[0] === '@' && d.kind !== 'data-raw') issue('tip', 'd-at', '`-d @fichero` QUITA los saltos de línea del fichero. Si importan (código, JSON bonito, CSV), usa `--data-binary @fichero`.', '`-d @file` STRIPS newlines. If they matter use `--data-binary @file`.', null);
          else if (/^\s*[\[{]/.test(v)) {
            if (!info.headers.some(function (h) { return /^content-type:\s*application\/json/i.test(h); })) issue('warn', 'json-ct', 'Mandas JSON con `-d` pero sin `Content-Type: application/json`: curl pone `application/x-www-form-urlencoded` y la API no lo entiende. Añade `-H \'Content-Type: application/json\'` o usa `--json`.', 'You send JSON with `-d` but no `Content-Type: application/json`. Add the header or use `--json`.', null);
            if (/^\s*\{[^"]*:/.test(v) && /\w\s*:/.test(v)) issue('warn', 'json-quotes', 'El JSON ha llegado SIN comillas dobles (' + v.slice(0, 30) + '…): bash se las comió porque lo pusiste entre comillas dobles. Por fuera, comillas SIMPLES: \'{"a":"b"}\'.', 'The JSON lost its double quotes: bash ate them. Wrap it in SINGLE quotes.', null);
          } else {
            var val = v.split('&').map(function (p) { return p.slice(p.indexOf('=') + 1); }).join('');
            if (/ /.test(val) || /%(?![0-9A-Fa-f]{2})/.test(val) || /[^\x00-\x7f]/.test(val) || /#/.test(val)) issue(/%(?![0-9A-Fa-f]{2})|#/.test(val) ? 'warn' : 'tip', 'd-encode', 'El valor de `-d` lleva espacios, %, # o acentos y `-d` los manda TAL CUAL (un espacio no es válido en un formulario y `+` significa espacio). Usa `--data-urlencode \'campo=valor\'` para que curl lo codifique.', 'The `-d` value has spaces, %, # or accents, sent AS IS. Use `--data-urlencode \'field=value\'`.', null);
            if (/\+/.test(val)) issue('tip', 'd-plus', 'Ojo: en un formulario `+` significa ESPACIO. Si quieres un + de verdad, usa --data-urlencode (lo manda como %2B).', 'In a form `+` means SPACE. For a real + use --data-urlencode (%2B).', null);
          }
        }
        if (d.kind === 'json' && /^\s*\{[^"]*:/.test(v)) issue('warn', 'json-quotes', 'El JSON ha llegado SIN comillas dobles (' + v.slice(0, 30) + '…): bash se las comió porque lo pusiste entre comillas dobles. Por fuera, comillas SIMPLES: \'{"a":"b"}\'.', 'The JSON lost its double quotes. Wrap it in SINGLE quotes.', null);
        if (d.kind === 'data-urlencode' && v.indexOf('=') < 0 && v[0] !== '@' && v.indexOf('@') < 0) issue('tip', 'du-noname', '`--data-urlencode \'' + v + '\'` sin «nombre=»: curl codifica TODO y manda solo el valor, sin nombre de campo. Normalmente quieres `campo=' + v + '`.', 'Without "name=" curl sends only the encoded value. Usually you want `field=' + v + '`.', null);
        if (d.kind === 'json' && info.headers.some(function (h) { return /^content-type:/i.test(h); })) issue('tip', 'json-dup', '`--json` ya pone Content-Type y Accept de JSON: el `-H Content-Type` sobra.', '`--json` already sets the JSON Content-Type.', null);
      });
      if (info.data.some(function (d) { return d.kind === 'data-urlencode'; }) && info.method && info.method.toUpperCase() === 'GET' && !F.get) issue('warn', 'du-get', 'Para que `--data-urlencode` vaya a la URL (?q=…) la opción es `-G`, no `-X GET`.', 'To put `--data-urlencode` in the URL use `-G`, not `-X GET`.', null);
      if (F.get && !hasData) issue('tip', 'G-nodata', '`-G` no hace nada sin `-d` o `--data-urlencode`: sirve para pasarlos a la query.', '`-G` does nothing without data options.', null);
      // --------------------------- formularios
      info.form.forEach(function (f) {
        var p = E.parseForm(f.v, f.str);
        if (p.error) issue('error', 'form-bad', '`-F ' + f.v + '`: ' + p.error + '.', '`-F ' + f.v + '`: ' + p.error + '.', null);
        (p.warnings || []).forEach(function () {
          issue('warn', 'form-semicolon', 'En `-F ' + f.v + '` curl ha leído un `;` como separador de campos (`;filename=`, `;type=`) y lo que sigue no lo entiende («skip unknown form field»). Para meter `;` DENTRO del nombre del fichero, entrecomilla el valor: `-F \'file=@a.txt;filename="x.php;ls"\'`.', 'curl read a `;` as a field separator. To put `;` INSIDE the filename quote it: filename="x.php;ls".', null);
        });
        if (!f.str && /=@[^./;]+$/.test(f.v)) issue('tip', 'form-at-literal', 'En `-F` la `@` significa «adjunta este FICHERO». Si querías mandar el texto «' + f.v.split('=').slice(1).join('=') + '» tal cual, usa `--form-string`.', 'In `-F` `@` means "attach this FILE". For literal text use `--form-string`.', null);
        if (f.v.indexOf('=') < 0) issue('error', 'form-noeq', '`-F` necesita «nombre=valor» o «nombre=@fichero».', '`-F` needs "name=value" or "name=@file".', null);
        if (/=@/.test(f.v) === false && /=\S*\.(php|txt|png|jpg|sh)$/i.test(f.v)) issue('tip', 'form-at', '`-F ' + f.v + '` manda el TEXTO «' + f.v.split('=')[1] + '», no el fichero. Para adjuntarlo: `' + f.v.replace('=', '=@') + '`.', 'This sends the TEXT, not the file. To attach it use `=@`.', null);
      });
      // --------------------------- cookies
      info.cookies.forEach(function (ck) {
        if (ck.indexOf('=') < 0 && !info.jar) issue('tip', 'b-no-c', '`-b ' + ck + '` LEE cookies del fichero, pero no guarda las nuevas que mande el servidor. Si el flujo da cookies nuevas (sesión, paso 2…), añade `-c ' + ck + '`.', '`-b file` READS cookies but does not save new ones. Add `-c ' + ck + '`.', null);
      });
      if (info.jar && !info.cookies.length) issue('tip', 'c-only', '`-c ' + info.jar + '` solo GUARDA las cookies al terminar; en ESTA petición no envía ninguna. En la siguiente usa `-b ' + info.jar + '`.', '`-c` only SAVES cookies at the end; it sends none now. Next time use `-b ' + info.jar + '`.', null);
      if (info.headers.some(function (h) { return /^cookie:/i.test(h); }) && info.cookies.length) issue('tip', 'cookie-dup', 'Usas a la vez `-H "Cookie: …"` y `-b`: acabarás con dos cabeceras Cookie. Elige una.', 'Both `-H "Cookie: …"` and `-b`: you get two Cookie headers.', null);
      // --------------------------- autenticación
      if (info.user != null) {
        if (info.user.indexOf(':') < 0) issue('tip', 'u-nopass', '`-u ' + info.user + '` sin «:clave»: curl te PEDIRÁ la contraseña por teclado (y no se verá al escribirla).', '`-u user` without ":password": curl will PROMPT for it.', null);
        if (/@/.test(info.user.split(':')[0])) issue('tip', 'u-email', 'El usuario es un email: con `-u` no pasa nada (curl lo pone en base64 tal cual). El problema es meterlo en la URL (usuario@dominio@host). Comprueba en la pista si el usuario es el email o solo el nombre.', 'The user is an email: fine with `-u`. The problem is putting it in the URL.', null);
      }
      // --------------------------- salida
      if (F.verbose && F.include) issue('tip', 'v-i', '`-v` ya enseña las cabeceras de la respuesta (líneas `<`): con `-v` el `-i` sobra.', '`-v` already shows response headers: `-i` is redundant.', null);
      if (F.head && F.include) issue('tip', 'I-i', '`-I` ya imprime las cabeceras: el `-i` sobra.', '`-I` already prints the headers.', null);
      if (F.silent && F.fail && !F['show-error']) issue('tip', 'sf', 'Con `-sf` un error queda en silencio total: añade `-S` (`-sSf`) para ver por qué falló.', 'With `-sf` errors are silent: add `-S`.', null);
      if (info.flags['remote-name'] && urls.some(function (u) { return /\/$/.test(u.value); })) issue('error', 'O-slash', '`-O` usa el final de la URL como nombre de fichero y tu URL acaba en `/`: no hay nombre («Remote file name has no length»). Usa `-o nombre`.', '`-O` needs a file name at the end of the URL. Use `-o name`.', null);
      // --------------------------- tuberías
      var next = cmds[ci + 1], piped = c.opAfter === '|';
      if (piped && !F.silent && !info.outputs.length) issue('tip', 'pipe-s', 'Encadenas curl con `|` sin `-s`: verás la tabla de progreso mezclada con la salida. Añade `-s`.', 'Piping curl without `-s` shows the progress meter. Add `-s`.', null);
      if (piped && F.verbose && !/2>&1/.test(line)) issue('warn', 'v-pipe', '`-v` escribe en stderr, y `|` solo pasa stdout: grep no verá las líneas `>` y `<`. Añade `2>&1` antes de la tubería.', '`-v` writes to stderr and `|` only passes stdout. Add `2>&1` before the pipe.', null);
      if (next && c.opAfter === '|' && next.words.length && /^(sh|bash)$/.test(next.words[0].raw)) issue('warn', 'pipe-sh', 'Ejecutas en TU máquina lo que devuelve el servidor (`| sh`). Revísalo antes.', 'You are running on YOUR machine what the server returns (`| sh`).', null);
    });
    var order = { error: 0, warn: 1, tip: 2 };
    res.issues.sort(function (a, b) { return order[a.sev] - order[b.sev]; });
    return res;
  }

  function roleOf(name) { return name && WHERE[name] ? WHERE[name][0] : 'flow'; }
  function whereOf(opt) {
    var name = null;
    if (/^--/.test(opt)) name = opt.slice(2);
    else if (/^-./.test(opt)) {
      if (opt.length > 2) {
        var parts = opt.slice(1).split('').map(function (ch) { var n = SHORT[ch]; return n && WHERE[n] ? '-' + ch + ': ' + WHERE[n][1] : null; }).filter(Boolean);
        var partsEn = opt.slice(1).split('').map(function (ch) { var n = SHORT[ch]; return n && WHERE[n] ? '-' + ch + ': ' + WHERE[n][2] : null; }).filter(Boolean);
        return { es: parts.join(' · '), en: partsEn.join(' · ') };
      }
      name = SHORT[opt[1]];
    }
    var w = name && WHERE[name];
    return w ? { es: w[1], en: w[2] } : { es: 'Opción de curl.', en: 'curl option.' };
  }

  // ------------------------------------------------------------ ficheros enteros (zona de arrastre)
  function analyzeText(text, env) {
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n'), out = [], joined = '', startNo = 0;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      l = l.replace(/^\s*(\d+\s+|\$\s+|[#>]\s*(?=curl)|┌.*|└─+\$\s*)/, '');   // historial numerado, prompts copiados
      if (!joined) startNo = i + 1;
      if (/\\$/.test(l)) { joined += l.slice(0, -1) + ' '; continue; }
      joined += l;
      if (/\bcurl\b/.test(joined) && !/^\s*#/.test(joined)) {
        var cmd = joined.slice(joined.search(/\bcurl\b/)).trim();
        if (/^curl\b/.test(cmd) || /=/.test(joined.split('curl')[0])) cmd = joined.trim();
        var r = explain(cmd, env);
        out.push({ line: startNo, cmd: cmd, issues: r.issues });
      }
      joined = '';
    }
    var counts = { error: 0, warn: 0, tip: 0 };
    out.forEach(function (o) { o.issues.forEach(function (x) { counts[x.sev]++; }); });
    var freq = {};
    out.forEach(function (o) { o.issues.forEach(function (x) { freq[x.id.replace(/-.*$/, '')] = (freq[x.id.replace(/-.*$/, '')] || 0) + 1; }); });
    return { commands: out, counts: counts, total: out.length, frequent: Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 5).map(function (k) { return { id: k, n: freq[k] }; }) };
  }

  var api = { explain: explain, analyzeText: analyzeText, ROLE: ROLE, WHERE: WHERE, dequote: dequote };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CurlExplain = api;
})(typeof window !== 'undefined' ? window : this);
