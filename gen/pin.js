/* ==========================================================================
   Componentes adaptados de Pin UI (MIT, © Rachit Thakur, github.com/shadcn-labs/Pin-UI),
   reescritos en JavaScript sin dependencias para este laboratorio (Adapted from Pin UI (MIT)):
     · Theme Switch  → una gota del tema nuevo cae sobre el botón y lo inunda todo (View Transitions)
     · Search Card   → la píldora de búsqueda crece hasta ser una tarjeta con recientes y categorías
     · Liquid Tabs   → la pestaña activa es parte de la tarjeta (filtro «goo») y fluye a la siguiente
     · Task Card     → tarea con subtareas colgando de un árbol, píldora de progreso y estado
     · Calendar Card → mes con un cuadrado que se desliza al día elegido y número que rueda
     · Dynamic Drop Zone → al arrastrar un fichero los anillos caen hacia un agujero negro
   Curvas: ease-out (0.23,1,0.32,1) para lo que entra, ease-in-out (0.77,0,0.175,1) para lo que se mueve.
   Con prefers-reduced-motion todo se queda en fundidos cortos o en el estado final.
   ========================================================================== */
var REDUCED = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
var EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)', EASE_IO = 'cubic-bezier(0.77, 0, 0.175, 1)', EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
function tx(es, en) { return lang() === 'es' ? es : en; }
function animDone(a) { return a && a.finished ? a.finished.then(function () {}, function () {}) : Promise.resolve(); }

/* ---------------------------------------------------------------- Theme Switch (gota) */
function springLinear(dur, bounce) {
  var zeta = 1 - bounce, w = 2 * Math.PI / dur, wd = w * Math.sqrt(1 - zeta * zeta), pts = [];
  for (var i = 0, n = 40; i <= n; i++) { var t = dur * i / n; pts.push(i === n ? '1' : (1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t))).toFixed(4)); }
  return 'linear(' + pts.join(', ') + ')';
}
var FX_SPRING = window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)') ? springLinear(0.52, 0.3) : EASE_OUT;
var FX_RUN = null;
function switchTheme(next, btn) {
  if (FX_RUN) { try { FX_RUN.vt.skipTransition(); } catch (e) {} FX_RUN.layer.remove(); FX_RUN = null; state.theme = next; save(); applyPrefs(); return; }
  var plain = REDUCED.matches || !document.startViewTransition || !btn || document.visibilityState !== 'visible';
  if (plain) { state.theme = next; save(); applyPrefs(); return; }
  var r = btn.getBoundingClientRect(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
  var layer = document.createElement('div'); layer.className = 'fx-layer'; layer.setAttribute('aria-hidden', 'true');
  var drop = document.createElement('div'); drop.className = 'fx-drop';
  var col = next === 'light' ? '#ffffff' : '#12151b';
  drop.innerHTML = '<svg viewBox="0 0 24 32"><path d="M12 0.5C12 0.5 2 12.6 2 21a10 10 0 0 0 20 0C22 12.6 12 0.5 12 0.5Z" fill="' + col + '" stroke="rgba(127,127,127,.4)" stroke-width=".6"/><ellipse cx="8.2" cy="20" rx="2" ry="3.6" transform="rotate(18 8.2 20)" fill="#fff" opacity=".4"/></svg>';
  drop.style.left = (ox - 11) + 'px'; drop.style.top = (oy - 30) + 'px';
  // caída: s = v0·t + ½·g·t²; se estira con la velocidad conservando el volumen
  var dist = oy + 90, g = 2400, v0 = 160, T = (-v0 + Math.sqrt(v0 * v0 + 2 * g * dist)) / g, frames = [], sy = 1;
  for (var i = 0; i <= 24; i++) { var t = T * i / 24, s = v0 * t + 0.5 * g * t * t; sy = 1 + Math.min(0.2, (v0 + g * t) / 10000); frames.push({ offset: i / 24, transform: 'translateY(' + (s - dist).toFixed(1) + 'px) scale(' + (1 / Math.sqrt(sy)).toFixed(3) + ',' + sy.toFixed(3) + ')' }); }
  drop.style.transform = frames[0].transform;
  layer.appendChild(drop); document.body.appendChild(layer);
  document.documentElement.classList.add('fx-vt');
  var vt = document.startViewTransition(function () { state.theme = next; save(); applyPrefs(); });
  var run = FX_RUN = { vt: vt, layer: layer };
  var W = innerWidth, H = innerHeight, R = Math.ceil(Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy))) + 2, at = 'at ' + ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px';
  var watchdog = setTimeout(function () { try { vt.skipTransition(); } catch (e) {} }, 4000);
  vt.ready.then(function () {
    var flood = document.documentElement.animate({ clipPath: ['circle(0px ' + at + ')', 'circle(' + R + 'px ' + at + ')'] }, { duration: 900, delay: T * 1000 + 30, easing: EASE_DRAWER, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    return animDone(drop.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'forwards' })).then(function () {
      var squash = drop.animate([{ transform: 'scale(' + (1 / Math.sqrt(sy)).toFixed(3) + ',' + sy.toFixed(3) + ')', opacity: 1 }, { transform: 'scale(1.55,.5)', offset: .3, opacity: 1 }, { transform: 'scale(2.4,.12)', opacity: 0 }], { duration: 220, easing: EASE_OUT, fill: 'forwards' });
      var down = btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 560, easing: FX_SPRING });
      var rings = [0, 1].map(function (k) { var rg = document.createElement('div'); rg.className = 'fx-ripple'; rg.style.left = ox + 'px'; rg.style.top = oy + 'px'; layer.appendChild(rg); return animDone(rg.animate([{ transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(' + (5 + k * 2.5) + ')', opacity: 0 }], { duration: 900, delay: k * 120, easing: EASE_OUT, fill: 'both' })); });
      return Promise.all([animDone(squash), animDone(down), animDone(flood)].concat(rings));
    });
  }, function () {});
  Promise.all([vt.finished.catch(function () {})]).then(function () { clearTimeout(watchdog); setTimeout(function () { layer.remove(); document.documentElement.classList.remove('fx-vt'); if (FX_RUN === run) FX_RUN = null; }, 1400); });
}

/* ---------------------------------------------------------------- Search Card */
var SC = null, SC_CATS = [['ex', 'Ejercicios', 'Exercises'], ['mod', 'Módulos', 'Modules'], ['dojo', 'Retos del Dojo', 'Dojo challenges'], ['ref', 'Referencia', 'Reference'], ['opt', 'Opciones de curl', 'curl options'], ['page', 'Páginas', 'Pages']];
var scOn = {}; SC_CATS.forEach(function (c) { scOn[c[0]] = true; });
function searchIndex() {
  var X = window.CurlSimEx, idx = [];
  [['home', 'Inicio', 'Home'], ['practice', 'Práctica', 'Practice'], ['sandbox', 'Terminal libre', 'Free terminal'], ['dojo', 'Dojo', 'Dojo'], ['analyze', 'Analizar comandos', 'Analyse commands'], ['plan', 'Plan de estudio', 'Study plan'], ['about', 'Acerca de', 'About'], ['profile', 'Perfil', 'Profile']].forEach(function (p) { idx.push({ c: 'page', t: tx(p[1], p[2]), s: '', go: [p[0]] }); });
  X.MODULES.forEach(function (m) { idx.push({ c: 'mod', t: tx('Módulo ', 'Module ') + m.id + ' · ' + tx(m.es, m.en), s: '', go: ['practice', m.id] }); });
  X.EX.forEach(function (e) { idx.push({ c: 'ex', t: e.id.toUpperCase() + ' · ' + tx(e.es, e.en), s: (e.goal.es + ' ' + e.sol.join(' ')).slice(0, 400), go: ['px', e.id] }); });
  window.CurlSimServer.RETOS.forEach(function (r) { idx.push({ c: 'dojo', t: tx('Reto ', 'Challenge ') + String(r[0]).padStart(2, '0') + ' · ' + tx(r[1], RETOS_EN[r[0] - 1][0]), s: r[2] + ' ' + r[3], go: ['dojo', r[0]] }); });
  idx.push({ c: 'ref', t: L('fund'), s: 'curl', go: ['ex', D.fundamentos.id] });
  D.guided.forEach(function (e) { idx.push({ c: 'ref', t: 'VULN-' + String(e.num).padStart(2, '0') + ' · ' + tt(e, 'title'), s: e.owasp + ' ' + e.cwe, go: ['ex', e.id] }); });
  D.audits.forEach(function (a) { idx.push({ c: 'ref', t: L('audit') + ' · ' + a.app, s: tt(a, 'sector') + ' ' + a.dom, go: ['audit', a.id] }); });
  idx.push({ c: 'ref', t: L('glossary'), s: '', go: ['glossary'] }, { c: 'ref', t: L('cheat'), s: 'curl', go: ['cheat'] }, { c: 'ref', t: L('wstg'), s: 'owasp', go: ['wstg'] });
  Object.keys(window.CurlExplain.WHERE).forEach(function (k) { var w = window.CurlExplain.WHERE[k]; var sh = Object.keys(window.CurlSim.SHORT).filter(function (c) { return window.CurlSim.SHORT[c] === k; })[0]; idx.push({ c: 'opt', t: (sh ? '-' + sh + ', ' : '') + '--' + k, s: tx(w[1], w[2]), d: tx(w[1], w[2]), go: ['cheat'] }); });
  return idx;
}
function openSearch() {
  if (SC && SC.dlg.open) { closeSearch(); return; }
  var dlg = el('sdlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'sdlg'; dlg.className = 'psearch';
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); if (SC.inp.value) { SC.inp.value = ''; scDraw(); } else closeSearch(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closeSearch(); });
  }
  dlg.innerHTML = '<div class="psearch__card" data-card><div class="psearch__bar" data-bar>' + ic('search') + '<input id="s-q" type="text" role="combobox" aria-expanded="true" aria-controls="s-r" autocomplete="off" spellcheck="false" placeholder="' + esc(tx('Busca un ejercicio, una opción (-b, --json…) o un reto', 'Search an exercise, an option (-b, --json…) or a challenge')) + '"><button class="iconbtn" data-sx aria-label="' + L('close') + '">' + ic('x') + '</button></div>' +
    '<div class="psearch__body" data-body><div class="psearch__head"><span class="psearch__label" id="s-lab"></span><span data-act></span></div><div class="psearch__wrap"><span class="psearch__sheet" aria-hidden="true"></span><ul id="s-r" class="psearch__list" role="listbox" aria-labelledby="s-lab"></ul></div>' +
    '<div class="psearch__chips" data-chips></div><p class="psearch__foot"><kbd>↑</kbd><kbd>↓</kbd> ' + tx('moverte', 'move') + ' · <kbd>Enter</kbd> ' + tx('abrir', 'open') + ' · <kbd>Esc</kbd> ' + tx('cerrar', 'close') + '</p></div></div>';
  SC = { dlg: dlg, card: dlg.querySelector('[data-card]'), inp: dlg.querySelector('#s-q'), list: dlg.querySelector('#s-r'), sheet: dlg.querySelector('.psearch__sheet'), idx: 0, res: [], all: searchIndex() };
  var pill = el('sbtn'), pr = pill && pill.getBoundingClientRect(), W = innerWidth, cw = Math.min(640, W - 24);
  var left = Math.min(Math.max(pr && pr.width ? pr.left - 6 : (W - cw) / 2, 12), W - cw - 12), top = Math.max(8, pr && pr.width ? pr.top - 6 : 70);
  SC.card.style.left = left + 'px'; SC.card.style.top = top + 'px'; SC.card.style.width = cw + 'px';
  SC.inp.addEventListener('input', function () { SC.idx = 0; scDraw(); });
  SC.inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); scMove(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); scMove(-1); } else if (e.key === 'Enter') { e.preventDefault(); scGo(SC.idx); }
  });
  SC.list.addEventListener('pointermove', function (e) { var li = e.target.closest('[data-i]'); if (li && +li.getAttribute('data-i') !== SC.idx) { SC.idx = +li.getAttribute('data-i'); scMark(); } });
  SC.list.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) scGo(+li.getAttribute('data-i')); });
  dlg.querySelector('[data-sx]').onclick = function () { if (SC.inp.value) { SC.inp.value = ''; scDraw(); SC.inp.focus(); } else closeSearch(); };
  scDraw(); dlg.showModal(); SC.inp.focus();
  // morfosis: la tarjeta nace con la forma de la píldora y crece
  if (!REDUCED.matches && pr && pr.width) {
    var cr = SC.card.getBoundingClientRect();
    var from = 'inset(' + (pr.top - cr.top).toFixed(1) + 'px ' + (cr.right - pr.right).toFixed(1) + 'px ' + (cr.bottom - pr.bottom).toFixed(1) + 'px ' + (pr.left - cr.left).toFixed(1) + 'px round ' + (pr.height / 2) + 'px)';
    var a = SC.card.animate({ clipPath: [from, 'inset(0 0 0 0 round 22px)'] }, { duration: 480, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' });
    SC.card.querySelector('[data-body]').animate({ opacity: [0, 1], transform: ['translateY(-6px)', 'none'] }, { duration: 360, delay: 120, easing: EASE_OUT, fill: 'backwards' });
    animDone(a);
  }
}
function closeSearch() {
  if (!SC || !SC.dlg.open) return;
  var dlg = SC.dlg;
  if (REDUCED.matches) { dlg.close(); return; }
  animDone(SC.card.animate({ opacity: [1, 0], transform: ['none', 'scale(.98)'] }, { duration: 140, easing: 'ease' })).then(function () { dlg.close(); });
}
function scResults() {
  var q = SC.inp.value.trim().toLowerCase();
  if (!q) {
    var rec = (state.recent || []).map(function (r) { return SC.all.filter(function (x) { return x.t === r; })[0]; }).filter(Boolean);
    SC.mode = 'recent';
    return rec.length ? rec : SC.all.filter(function (x) { return x.c === 'page' || x.c === 'mod'; }).slice(0, 10);
  }
  SC.mode = 'q';
  var words = q.split(/\s+/);
  return SC.all.filter(function (x) { if (!scOn[x.c]) return false; var hay = (x.t + ' ' + x.s).toLowerCase(); return words.every(function (w) { return hay.indexOf(w) >= 0; }); })
    .sort(function (a, b) { var at = a.t.toLowerCase().indexOf(q) >= 0 ? 0 : 1, bt = b.t.toLowerCase().indexOf(q) >= 0 ? 0 : 1; return at - bt; }).slice(0, 40);
}
function scDraw() {
  SC.res = scResults();
  el('s-lab').textContent = SC.mode === 'recent' ? ((state.recent || []).length ? tx('Recientes', 'Recent') : tx('Sugerencias', 'Suggestions')) : SC.res.length + ' ' + tx('resultados', 'results');
  var act = SC.dlg.querySelector('[data-act]');
  act.innerHTML = SC.mode === 'recent' && (state.recent || []).length ? '<button class="psearch__clear" data-clear>' + tx('Borrar todo', 'Clear all') + '</button>' : '';
  var cb = act.querySelector('[data-clear]'); if (cb) cb.onclick = function () { state.recent = []; save(); scDraw(); SC.inp.focus(); };
  var catIc = { ex: 'terminal', mod: 'list', dojo: 'flag', ref: 'book', opt: 'zap', page: 'arrow' };
  SC.list.innerHTML = SC.res.map(function (x, i) {
    return '<li class="psearch__row" role="option" id="s-o' + i + '" data-i="' + i + '" aria-selected="' + (i === SC.idx) + '"><span class="psearch__tile">' + ic(catIc[x.c]) + '</span><span class="psearch__txt"><b>' + esc(x.t) + '</b>' + (x.d ? '<small>' + esc(x.d) + '</small>' : '') + '</span><span class="psearch__k">' + esc(tx.apply(null, SC_CATS.filter(function (c) { return c[0] === x.c; })[0].slice(1))) + '</span></li>';
  }).join('') || '<li class="psearch__empty">' + tx('Nada con esas palabras. Prueba con la opción: «-b», «json», «webdav»…', 'Nothing matches. Try an option: "-b", "json", "webdav"…') + '</li>';
  var chips = SC.dlg.querySelector('[data-chips]');
  chips.innerHTML = SC_CATS.map(function (c) { var n = SC.all.filter(function (x) { return x.c === c[0]; }).length; return '<button class="psearch__chip' + (scOn[c[0]] ? ' on' : '') + '" data-c="' + c[0] + '" aria-pressed="' + !!scOn[c[0]] + '">' + esc(tx(c[1], c[2])) + ' <span>' + n + '</span></button>'; }).join('');
  chips.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { scOn[b.getAttribute('data-c')] = !scOn[b.getAttribute('data-c')]; scDraw(); SC.inp.focus(); }; });
  scMark(true);
}
function scMark(instant) {
  SC.list.querySelectorAll('[data-i]').forEach(function (li) { li.setAttribute('aria-selected', String(+li.getAttribute('data-i') === SC.idx)); });
  var cur = el('s-o' + SC.idx);
  if (!cur) { SC.sheet.style.opacity = 0; return; }
  SC.inp.setAttribute('aria-activedescendant', 's-o' + SC.idx);
  if (instant) SC.sheet.style.transition = 'none';
  SC.sheet.style.opacity = 1; SC.sheet.style.height = cur.offsetHeight + 'px'; SC.sheet.style.transform = 'translateY(' + (cur.offsetTop - SC.list.scrollTop) + 'px)';
  if (instant) requestAnimationFrame(function () { SC.sheet.style.transition = ''; });
  cur.scrollIntoView({ block: 'nearest' });
}
function scMove(d) { if (!SC.res.length) return; SC.idx = (SC.idx + d + SC.res.length) % SC.res.length; scMark(); }
function scGo(i) {
  var x = SC.res[i]; if (!x) return;
  state.recent = [x.t].concat((state.recent || []).filter(function (r) { return r !== x.t; })).slice(0, 8); save();
  SC.dlg.close(); go(x.go[0], x.go[1]);
}

/* ---------------------------------------------------------------- Liquid Tabs */
var GOO_DONE = false;
function gooDefs() {
  if (GOO_DONE) return ''; GOO_DONE = true;
  return '<svg class="pltabs__defs" aria-hidden="true"><filter id="pltabs-goo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter></svg>';
}
/* tabs: [{id, label, html, badge}] · devuelve el HTML; liquidWire(root, onChange) lo activa */
function liquidTabs(id, tabs, active) {
  var h = '<div class="pltabs" id="' + id + '" data-active="' + active + '">' + gooDefs() + '<div class="pltabs__strip"></div><div class="pltabs__surface"><div class="pltabs__goo"><div class="pltabs__body"></div><div class="pltabs__blob"></div></div></div>';
  h += '<div class="pltabs__bar" role="tablist">' + tabs.map(function (t) { return '<button class="pltabs__tab' + (t.id === active ? ' on' : '') + '" role="tab" id="' + id + '-t-' + t.id + '" aria-selected="' + (t.id === active) + '" aria-controls="' + id + '-p-' + t.id + '" tabindex="' + (t.id === active ? 0 : -1) + '" data-tab="' + t.id + '"' + (t.title ? ' title="' + esc(t.title) + '"' : '') + '>' + esc(t.label) + (t.badge ? '<span class="pltabs__badge">' + t.badge + '</span>' : '') + '</button>'; }).join('') + '</div>';
  h += '<div class="pltabs__panels">' + tabs.map(function (t) { return '<div class="pltabs__panel" role="tabpanel" id="' + id + '-p-' + t.id + '" aria-labelledby="' + id + '-t-' + t.id + '"' + (t.id === active ? '' : ' hidden') + '>' + t.html + '</div>'; }).join('') + '</div></div>';
  return h;
}
function liquidWire(root, onChange) {
  if (!root) return;
  var bar = root.querySelector('.pltabs__bar'), blob = root.querySelector('.pltabs__blob'), body = root.querySelector('.pltabs__body'), strip = root.querySelector('.pltabs__strip');
  function place(instant) {
    var on = bar.querySelector('.pltabs__tab.on'); if (!on) return;
    var bh = bar.offsetHeight;
    body.style.top = bh + 'px'; strip.style.height = (bh - 6) + 'px';
    if (instant) blob.style.transition = 'none';
    blob.style.width = on.offsetWidth + 'px'; blob.style.height = (bh + 12) + 'px'; blob.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    if (instant) requestAnimationFrame(function () { blob.style.transition = ''; });
  }
  function select(tid, focus) {
    var cur = root.getAttribute('data-active'); if (cur === tid) return;
    var tabs = [].slice.call(bar.querySelectorAll('[data-tab]')), from = tabs.findIndex(function (t) { return t.getAttribute('data-tab') === cur; }), to = tabs.findIndex(function (t) { return t.getAttribute('data-tab') === tid; });
    tabs.forEach(function (t) { var on = t.getAttribute('data-tab') === tid; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    root.setAttribute('data-active', tid);
    var oldP = root.querySelector('#' + root.id + '-p-' + cur), newP = root.querySelector('#' + root.id + '-p-' + tid);
    if (oldP) oldP.hidden = true;
    if (newP) {
      newP.hidden = false;
      if (!REDUCED.matches) { var dir = to > from ? 1 : -1; newP.animate({ opacity: [0, 1], transform: ['translateX(' + (dir * 14) + 'px)', 'none'], filter: ['blur(3px)', 'blur(0)'] }, { duration: 260, easing: EASE_OUT }); }
    }
    place(false);
    if (onChange) onChange(tid);
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) select(b.getAttribute('data-tab')); });
  bar.addEventListener('keydown', function (e) {
    var tabs = [].slice.call(bar.querySelectorAll('[data-tab]')), i = tabs.indexOf(document.activeElement); if (i < 0) return;
    var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (j == null) return; e.preventDefault(); j = (j + tabs.length) % tabs.length; select(tabs[j].getAttribute('data-tab'), true);
  });
  place(true);
  if (window.ResizeObserver) new ResizeObserver(function () { place(true); }).observe(bar);
  root._select = select;
}

/* ---------------------------------------------------------------- Task Card */
/* t = {id, title, sub, status:'todo'|'doing'|'done', tasks:[{label, done, active, go}], icon, prio} */
function taskCard(t) {
  var n = t.tasks.length, d = t.tasks.filter(function (x) { return x.done; }).length, pct = n ? Math.round(d / n * 100) : 0;
  var st = { todo: [tx('Sin empezar', 'Not started'), 'todo'], doing: [tx('En curso', 'In progress'), 'doing'], done: [tx('Hecho', 'Done'), 'done'] }[t.status];
  var rowH = 38;
  var h = '<article class="ptask" data-task="' + t.id + '"><header class="ptask__head"><span class="ptask__ic">' + ic(t.icon || 'list') + '</span><div class="ptask__ttl"><h3>' + esc(t.title) + '</h3>' + (t.sub ? '<p>' + esc(t.sub) + '</p>' : '') + '</div></header>';
  h += '<div class="ptask__meta"><span class="ptask__pill ptask__pill--' + st[1] + '" title="' + esc(tx('Estado del módulo', 'Module status')) + '"><i></i>' + st[0] + '</span>' + (t.prio ? '<span class="ptask__pill ptask__pill--prio" title="' + esc(tx('Tiempo estimado', 'Estimated time')) + '">' + ic('clock') + esc(t.prio) + '</span>' : '') +
    '<span class="ptask__prog' + (d === n && n ? ' full' : '') + '" title="' + esc(tx('Ejercicios resueltos', 'Exercises solved')) + '">' + ic('checkcircle') + '<b data-count="' + d + '">' + d + '</b>/' + n + '<span class="ptask__bar"><i style="width:' + pct + '%"></i></span></span></div>';
  // árbol: tronco que baja y se curva hacia la última fila, una rama por casilla
  var H = n * rowH, path = 'M10.5 0 V' + (H - rowH / 2 - 8) + ' Q10.5 ' + (H - rowH / 2) + ' 18.5 ' + (H - rowH / 2);
  for (var i = 0; i < n - 1; i++) path += ' M10.5 ' + (i * rowH + rowH / 2) + ' H18.5';
  h += '<div class="ptask__tree"><svg class="ptask__lines" width="22" height="' + H + '" viewBox="0 0 22 ' + H + '" aria-hidden="true"><path d="' + path + '"/></svg><ul>';
  t.tasks.forEach(function (x, i) {
    h += '<li><button class="ptask__row' + (x.done ? ' done' : '') + (x.active ? ' active' : '') + '" data-go="' + esc(x.go) + '" title="' + esc(x.title || x.label) + '"><span class="ptask__check" aria-hidden="true"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/><path d="M6.5 10.5l2.3 2.3 4.7-5"/></svg></span><span class="ptask__lbl">' + esc(x.label) + '</span>' + (x.tag ? '<span class="ptask__tag">' + esc(x.tag) + '</span>' : '') + '<span class="vh">' + (x.done ? tx('(resuelto)', '(solved)') : '') + '</span></button></li>';
  });
  return h + '</ul></div></article>';
}

/* ---------------------------------------------------------------- Calendar Card */
/* opts: {id, sel:Date, marks:{'YYYY-MM-DD':n}, onPick(dateStr)} */
var MONTHS = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
var DOW = { es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function calendarCard(opts) {
  var sel = opts.sel, y = sel.getFullYear(), m = sel.getMonth(), first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  var lead = (first.getDay() + 6) % 7, today = ymd(new Date()), pct = Math.round(sel.getDate() / days * 100);
  var h = '<div class="pcal" id="' + opts.id + '"><div class="pcal__top"><div><div class="pcal__num" aria-hidden="true">' + String(sel.getDate()).split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>' +
    '<div class="pcal__month"><button class="pcal__nav" data-mv="-1" aria-label="' + tx('Mes anterior', 'Previous month') + '">' + ic('chevronl') + '</button><span>' + MONTHS[lang()][m] + ' ' + y + '</span><button class="pcal__nav" data-mv="1" aria-label="' + tx('Mes siguiente', 'Next month') + '">' + ic('chevron') + '</button></div></div>' +
    '<div class="pcal__bar" title="' + esc(tx('Cuánto del mes ha pasado', 'How far through the month')) + '"><i style="width:' + pct + '%"></i></div></div>';
  h += '<div class="pcal__grid" role="grid" aria-label="' + esc(MONTHS[lang()][m] + ' ' + y) + '">' + DOW[lang()].map(function (d) { return '<span class="pcal__dow" aria-hidden="true">' + d + '</span>'; }).join('');
  for (var i = 0; i < lead; i++) h += '<span></span>';
  for (var dd = 1; dd <= days; dd++) {
    var ds = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0'), n = (opts.marks || {})[ds] || 0;
    h += '<button class="pcal__day' + (ds === today ? ' today' : '') + (dd === sel.getDate() ? ' sel' : '') + (n ? ' has' : '') + '" data-d="' + ds + '" role="gridcell" aria-selected="' + (dd === sel.getDate()) + '" aria-label="' + dd + ' ' + MONTHS[lang()][m] + (n ? ' · ' + n + ' ' + tx('ejercicios', 'exercises') : '') + '"' + (n ? ' style="--heat:' + Math.min(1, .25 + n / 8) + '"' : '') + '>' + dd + '</button>';
  }
  return h + '<span class="pcal__square" aria-hidden="true"></span></div></div>';
}
function calendarWire(root, opts) {
  if (!root) return;
  var grid = root.querySelector('.pcal__grid'), sq = root.querySelector('.pcal__square');
  function placeSq(instant) { var s = grid.querySelector('.pcal__day.sel'); if (!s) { sq.style.opacity = 0; return; } if (instant) sq.style.transition = 'none'; sq.style.opacity = 1; sq.style.width = s.offsetWidth + 'px'; sq.style.height = s.offsetHeight + 'px'; sq.style.transform = 'translate(' + s.offsetLeft + 'px,' + s.offsetTop + 'px)'; if (instant) requestAnimationFrame(function () { sq.style.transition = ''; }); }
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b) return;
    grid.querySelectorAll('.pcal__day').forEach(function (x) { x.classList.toggle('sel', x === b); x.setAttribute('aria-selected', String(x === b)); });
    placeSq(false);
    var num = root.querySelector('.pcal__num'), d = b.getAttribute('data-d').split('-')[2].replace(/^0/, '');
    num.innerHTML = d.split('').map(function (c) { return '<span>' + c + '</span>'; }).join('');
    if (!REDUCED.matches) num.querySelectorAll('span').forEach(function (s, i) { s.animate({ transform: ['translateY(60%)', 'none'], opacity: [0, 1] }, { duration: 320, delay: i * 40, easing: EASE_OUT, fill: 'backwards' }); });
    var days = grid.querySelectorAll('.pcal__day').length; root.querySelector('.pcal__bar i').style.width = Math.round(+d / days * 100) + '%';
    if (opts.onPick) opts.onPick(b.getAttribute('data-d'));
  });
  grid.addEventListener('keydown', function (e) {
    var b = document.activeElement; if (!b || !b.getAttribute('data-d')) return;
    var all = [].slice.call(grid.querySelectorAll('.pcal__day')), i = all.indexOf(b);
    var j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 7, ArrowUp: i - 7, Home: 0, End: all.length - 1 }[e.key];
    if (j == null) return; e.preventDefault(); j = Math.max(0, Math.min(all.length - 1, j)); all[j].focus(); all[j].click();
  });
  root.querySelectorAll('[data-mv]').forEach(function (b) { b.onclick = function () { if (opts.onMonth) opts.onMonth(+b.getAttribute('data-mv')); }; });
  placeSq(true);
}

/* ---------------------------------------------------------------- Dynamic Drop Zone */
/* dropZone(id, label) → HTML; dropWire(root, onFile(text, name)) */
function dropZone(id, label, hint) {
  var rings = ''; for (var i = 0; i < 8; i++) rings += '<span class="pdz__ring" style="--i:' + i + '"></span>';
  return '<div class="pdz" id="' + id + '" tabindex="0" role="button" aria-label="' + esc(label) + '"><div class="pdz__hole">' + rings + '<span class="pdz__core"></span></div>' +
    '<div class="pdz__txt"><b>' + esc(label) + '</b><span>' + esc(hint) + '</span></div><div class="pdz__pill" aria-live="polite"><span class="pdz__spin"></span><svg class="pdz__ok" viewBox="0 0 20 20"><path d="M5.5 10.5l3 3 6-6.5"/></svg><span class="pdz__name"></span></div><input type="file" accept=".sh,.txt,.md,.log,.bash_history,.zsh_history,text/*" hidden></div>';
}
function dropWire(root, onFile) {
  if (!root) return;
  var input = root.querySelector('input'), hole = root.querySelector('.pdz__hole'), pill = root.querySelector('.pdz__pill');
  function lean(e) { var r = root.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5; root.style.setProperty('--lx', (dx * 26).toFixed(1) + 'px'); root.style.setProperty('--ly', (dy * 18).toFixed(1) + 'px'); }
  var depth = 0;
  root.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; root.classList.add('over'); });
  root.addEventListener('dragover', function (e) { e.preventDefault(); lean(e); });
  root.addEventListener('dragleave', function () { if (--depth <= 0) { depth = 0; root.classList.remove('over'); } });
  root.addEventListener('drop', function (e) { e.preventDefault(); depth = 0; var f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) take(f); else root.classList.remove('over'); });
  root.addEventListener('click', function () { input.click(); });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', function () { if (input.files[0]) take(input.files[0]); input.value = ''; });
  function take(f) {
    if (f.size > 2 * 1024 * 1024) { root.classList.remove('over'); toast(tx('Demasiado grande: máximo 2 MB de texto.', 'Too big: 2 MB of text at most.'), false); return; }
    root.classList.add('swallow'); root.classList.remove('over');
    pill.querySelector('.pdz__name').textContent = f.name;
    var rd = new FileReader();
    rd.onload = function () {
      setTimeout(function () { root.classList.remove('swallow'); root.classList.add('busy'); }, REDUCED.matches ? 0 : 420);
      setTimeout(function () { root.classList.remove('busy'); root.classList.add('done'); onFile(String(rd.result), f.name); }, REDUCED.matches ? 0 : 1100);
      setTimeout(function () { root.classList.remove('done'); }, REDUCED.matches ? 1200 : 3200);
    };
    rd.onerror = function () { root.classList.remove('swallow'); toast(tx('No he podido leer el fichero.', 'Could not read the file.'), false); };
    rd.readAsText(f);
  }
  root._take = function (text, name) { pill.querySelector('.pdz__name').textContent = name; root.classList.add('busy'); setTimeout(function () { root.classList.remove('busy'); root.classList.add('done'); onFile(text, name); }, REDUCED.matches ? 0 : 700); setTimeout(function () { root.classList.remove('done'); }, 2600); };
}
