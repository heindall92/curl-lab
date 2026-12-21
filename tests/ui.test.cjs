// Prueba de la interfaz en Chromium (necesita playwright): abre index.html desde disco, resuelve TODOS los
// ejercicios tecleando en la terminal y recorre las vistas en claro/oscuro, ES/EN, móvil y escritorio.
// Uso: node tests/ui.test.cjs [carpeta-de-capturas]
'use strict';
const path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const EX = require('../gen/sim/exercises.js').EX, S = require('../gen/sim/server.js');
const URL0 = 'file://' + path.join(__dirname, '..', 'index.html'), SHOTS = process.argv[2], KEY = 'curl-lab-ewpt-v1';
const VIEWS = ['home', 'practice', 'px/m4-05', 'sandbox', 'dojo', 'analyze', 'plan', 'profile', 'about', 'cases', 'ex/fund-curl', 'audits', 'cheat', 'glossary', 'wstg'];
(async () => {
  const b = await chromium.launch(), errs = [];
  async function open(opts, st) {
    const cx = await b.newContext(opts), p = await cx.newPage();
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e.stack)));
    p.on('request', r => { if (/^https?:/.test(r.url())) errs.push('petición externa: ' + r.url()); });
    if (st) await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(Object.assign({ welcomed: 1 }, st))]);
    await p.goto(URL0); return p;
  }
  const to = (p, h) => p.evaluate(x => { location.hash = '#/' + x; }, h).then(() => p.waitForTimeout(60));
  const type = async (p, l) => { await p.fill('.tx textarea', l); await p.press('.tx textarea', 'Enter'); };

  // 0 · navegar con la bienvenida abierta no la da por hecha; el enlace de salto no cambia de vista
  let w = await open({ viewport: { width: 1360, height: 860 } });
  await to(w, 'dojo'); assert(!await w.evaluate(k => (JSON.parse(localStorage.getItem(k)) || {}).welcomed, KEY));
  await w.evaluate(() => document.querySelector('.skip').click()); await w.waitForTimeout(60);
  assert.match(await w.textContent('h1'), /Dojo/); assert.equal(await w.evaluate(() => document.activeElement.id), 'main'); 
  await w.click('#btn-set'); await w.locator('#modal button', { hasText: 'Cerrar' }).click();
  assert(await w.evaluate(k => JSON.parse(localStorage.getItem(k)).welcomed, KEY), 'cerrar un diálogo con su botón sí cuenta'); await w.close();

  // 1 · bienvenida, resolver todo, persistencia
  let p = await open({ viewport: { width: 1360, height: 860 } });
  await p.fill('#wf-n', 'Ana'); await p.click('#wf .btn');
  assert.match(await p.textContent('h1'), /Hola, Ana/);
  for (const ex of EX) {
    await to(p, 'px/' + ex.id);
    assert(await p.$('.px'), 'no abre ' + ex.id);
    for (const l of ex.sol) await type(p, l);
    assert(await p.$('.okbox'), 'no se resuelve en la interfaz: ' + ex.id);
  }
  await p.reload();
  assert.equal(await p.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k)).done).length, KEY), EX.length);
  // 2 · Dojo: flag a mano, mala y buena
  await to(p, 'dojo'); const before = await p.$$eval('.dj.done', x => x.length);
  await p.fill('#dj-i', 'FLAG{dojo-01-00000000}'); await p.press('#dj-i', 'Enter');
  assert.equal(await p.$$eval('.dj.done', x => x.length), before);
  for (let i = 1; i <= 16; i++) { await p.fill('#dj-i', S.flag(i)); await p.press('#dj-i', 'Enter'); }
  assert.equal(await p.$$eval('.dj.done', x => x.length), 16);
  // 3 · ayuda: a los dos fallos se abre la pista; el código del usuario no se interpreta como HTML
  p = await open({ viewport: { width: 1360, height: 860 } }, {});
  await to(p, 'px/m1-03');
  await type(p, 'curl $U/eco'); assert(await p.$('.coach')); await type(p, 'curl $U/eco'); assert(await p.$('.hints li'));
  await type(p, "echo '<img src=x onerror=window.PWN=1>'"); assert.equal(await p.evaluate(() => window.PWN), undefined);
  assert.equal(await p.$('.tx-out img'), null);
  // 3b · tocar una pieza enciende la línea que ha puesto en la petición real
  await to(p, 'sandbox'); await type(p, "curl -s -H 'X-Uno: 1' -H 'X-Dos: 2' -b 'a=b' -d 'q=1' $U/eco");
  const lit = async raw => { await p.click(`.an-w:has(code:text-is("${raw}"))`); return p.$$eval('.anat.hit code', x => x.map(e => e.textContent)); };
  assert.deepEqual(await lit("'X-Dos: 2'"), ['X-Dos: 2']);
  assert.deepEqual(await lit('-b'), ['Cookie: a=b']);
  assert.deepEqual(await lit('$U/eco'), ['POST /eco HTTP/1.1', 'Host: 127.0.0.1:8080']);
  assert((await lit("'q=1'")).includes('q=1')); assert.deepEqual(await lit('-s'), []);
  await type(p, 'pwd'); await to(p, 'px/m1-03');
  // 4 · buscador, analizador, plan, idioma, tema
  await p.keyboard.press('Control+k'); await p.fill('#s-q', 'cookie-jar'); await p.keyboard.press('Enter'); await p.waitForTimeout(80);
  assert.match(p.url(), /cheat/);
  await to(p, 'analyze'); await p.click('[data-sample]'); await p.waitForSelector('#an-r .an-issues');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/analyze-report.png', fullPage: true });
  await p.setInputFiles('#dz input', { name: 'n.sh', mimeType: 'text/plain', buffer: Buffer.from('curl -X') }); await p.waitForFunction(() => /1 comando/.test(document.querySelector('#an-r').textContent));
  await to(p, 'plan'); await p.click('[data-plan]'); assert(await p.$('.plan-l li'));
  await p.click('#btn-lang'); assert.match(await p.textContent('h1'), /Study plan/);
  await p.click('#btn-theme'); await p.waitForFunction(() => document.documentElement.dataset.theme === 'light' && !document.querySelector('.fx-layer'), null, { timeout: 6000 });
  await p.goBack(); assert.match(p.url(), /analyze/);
  // 5 · todas las vistas sin errores ni desbordes
  const all = Object.fromEntries(EX.slice(0, 11).map(e => [e.id, { d: '2026-12-20', h: 0, s: 0 }]));
  for (const [n, o, st] of [['esc-osc-es', { viewport: { width: 1360, height: 860 } }, { theme: 'dark', lang: 'es' }], ['mov-osc-es', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, { theme: 'dark', lang: 'es' }], ['esc-cla-en', { viewport: { width: 1360, height: 860 }, reducedMotion: 'reduce' }, { theme: 'light', lang: 'en' }], ['mov-cla-en', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { theme: 'light', lang: 'en', accent: 'cyan' }]]) {
    p = await open(o, Object.assign({ done: all, name: 'Heindall' }, st));
    for (const v of VIEWS) {
      await to(p, v); await p.waitForTimeout(v === 'home' ? 450 : 30);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) errs.push(`desborde ${over}px en ${n} ${v}`);
      assert(await p.textContent('h1'));
      if (v.startsWith('px')) { await type(p, "curl -s -d 'q=router wifi' $U/eco"); await p.waitForTimeout(50); }
      if (SHOTS) { await p.waitForTimeout(420); await p.screenshot({ path: `${SHOTS}/${n}-${v.replace('/', '_')}.png` }); }
    }
    await p.close();
  }
  await b.close();
  if (errs.length) { console.log([...new Set(errs)].join('\n')); process.exit(1); }
  console.log(`Interfaz correcta: ${EX.length} ejercicios resueltos tecleando, ${VIEWS.length} vistas × 4 configuraciones.`);
})().catch(e => { console.error(e); process.exit(1); });
