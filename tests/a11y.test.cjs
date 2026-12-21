// Accesibilidad: axe-core en todas las vistas, claro/oscuro, móvil/escritorio.
// Uso: node tests/a11y.test.cjs   (necesita playwright y axe-core)
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const AXE = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');
const URL0 = 'file://' + path.join(__dirname, '..', 'index.html');
const VIEWS = ['home', 'practice', 'px/m4-05', 'sandbox', 'dojo', 'analyze', 'plan', 'profile', 'about', 'cases', 'ex/fund-curl', 'audits', 'cheat', 'glossary', 'wstg'];
(async () => {
  const b = await chromium.launch(), seen = {};
  const cfg = [['dark', 1360], ['light', 1360], ['dark', 390], ['light', 390]];
  await Promise.all(cfg.map(async ([theme, width]) => {
    const p = await b.newPage({ viewport: { width, height: 860 }, reducedMotion: 'reduce' });
    await p.addInitScript(t => localStorage.setItem('curl-lab-ewpt-v1', JSON.stringify({ welcomed: 1, name: 'Ana', theme: t })), theme);
    await p.goto(URL0); await p.addScriptTag({ path: AXE });
    for (const v of VIEWS) {
      await p.evaluate(x => { location.hash = '#/' + x; }, v); await p.waitForTimeout(350);
      if (v.startsWith('px')) { await p.fill('.tx textarea', "curl -s -d 'q=a b' $U/eco"); await p.press('.tx textarea', 'Enter'); await p.waitForTimeout(250); }
      const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      for (const x of r.violations) for (const n of x.nodes) { const k = x.id + ' | ' + n.target.join(' '); (seen[k] = seen[k] || []).push(`${theme}-${width}-${v}`); }
    }
  }));
  await b.close();
  const ks = Object.keys(seen);
  ks.forEach(k => console.log(k + '  <<  ' + seen[k].slice(0, 3).join(', ')));
  console.log(ks.length ? ks.length + ' violaciones' : `axe-core: 0 violaciones en ${VIEWS.length} vistas × ${cfg.length} configuraciones.`);
  process.exit(ks.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
