# -*- coding: utf-8 -*-
import io
css=open('styles.css',encoding='utf-8').read()
appjs=open('app.js',encoding='utf-8').read()
data=open('data.json',encoding='utf-8').read()

ICON = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 17l6-6-6-6"/><path d="M12 19h8"/></svg>'

shell = '''<!doctype html>
<html lang="es" data-theme="dark" data-accent="blue">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>Lab curl · eWPT · OWASP Top 10 &amp; WSTG</title>
<style>__CSS__</style>
</head>
<body>
<header class="top">
  <button class="iconbtn hamb" id="btn-menu" aria-label="Menú">__MENU__</button>
  <div class="brand"><span class="logo">__LOGO__</span><span>Lab&nbsp;curl <small>eWPT</small></span></div>
  <div class="grow"></div>
  <button class="searchbtn" id="sbtn" aria-label="Buscar">__SEARCH__<span class="lbl" id="sbtn-lbl">Buscar…</span><kbd>Ctrl K</kbd></button>
  <span class="offbadge" title="Funciona sin conexión">__WIFI__<span>Offline</span></span>
  <button class="iconbtn" id="btn-help" aria-label="Ayuda">__HELP__</button>
  <button class="iconbtn" id="btn-keys" aria-label="Atajos">__KEYS__</button>
  <button class="iconbtn" id="btn-set" aria-label="Ajustes">__SET__</button>
</header>
<div class="layout">
  <nav class="side" id="side"></nav>
  <main class="main" id="main"></main>
</div>
<div class="scrim" id="scrim"></div>
<div class="ov" id="ov"><div class="palette"><div class="pin">__SEARCH2__<input id="pin" type="text" placeholder="Buscar ejercicios, auditorías, WSTG…" autocomplete="off"></div><div class="presults" id="pres"></div></div></div>
<div class="modal-bg" id="modalbg"></div>
<div class="toast" id="toast"></div>
<script>window.DATA=__DATA__;</script>
<script>__APP__</script>
</body>
</html>'''

def svg(paths): return '<svg class="ic" viewBox="0 0 24 24">'+paths+'</svg>'
icons={
 'MENU':'<path d="M3 6h18M3 12h18M3 18h18"/>',
 'LOGO':'<path d="M4 17l6-6-6-6"/><path d="M12 19h8"/>',
 'SEARCH':'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
 'SEARCH2':'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
 'WIFI':'<path d="M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01"/>',
 'HELP':'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/>',
 'KEYS':'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
 'SET':'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.3-1.3l-.3-2.5H9.3L9 5.2a7 7 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 4.3 12c0 .4 0 .9.1 1.3l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.3 1.3l.3 2.5h4.4l.3-2.5a7 7 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z"/>',
}
data_safe=data.replace('<','\\u003c').replace('>','\\u003e')
html=shell.replace('__CSS__',css).replace('__APP__',appjs).replace('__DATA__',data_safe)
for k,v in icons.items():
    html=html.replace('__'+k+'__', svg(v))

open('../index.html','w',encoding='utf-8').write(html)
print('index.html bytes:', len(html.encode('utf-8')))
