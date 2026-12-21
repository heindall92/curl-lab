# -*- coding: utf-8 -*-
import base64
css=open('styles.css',encoding='utf-8').read()
css+=open('practice.css',encoding='utf-8').read()
def src(*names): return '\n'.join(open(n,encoding='utf-8').read() for n in names)
sim=src('sim/engine.js','sim/server.js','sim/exercises.js','sim/explain.js')
appjs='(function(){\n"use strict";\n'+src('app.js','pin.js','practice.js')+'\ninit();\n})();'
data=open('data.json',encoding='utf-8').read()

# las imágenes van dentro del HTML: el lab es un solo fichero y funciona sin conexión
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
for n in ('oscuro','claro'): css=css.replace('__HEROE_'+n.upper()+'__','data:image/webp;base64,'+b64('img/heroe-'+n+'.webp'))
LOGO=''.join('<img class="logo-'+n+'" src="data:image/svg+xml;base64,'+b64('img/logo-'+n+'.svg')+'" alt="" width="34" height="34">' for n in ('oscuro','claro'))

shell = '''<!doctype html>
<html lang="es" data-theme="dark" data-accent="cyan">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>Lab curl · aprende curl tecleándolo</title>
<meta name="description" content="Laboratorio sin conexión para aprender curl: terminal simulada, ejercicios corregidos y un Dojo con flags.">
<script>/* tema, idioma y acento antes de pintar */try{var s=JSON.parse(localStorage.getItem('curl-lab-ewpt-v1')||'{}'),r=document.documentElement;if(s.theme)r.setAttribute('data-theme',s.theme);if(s.accent)r.setAttribute('data-accent',s.accent);if(s.lang)r.lang=s.lang}catch(e){}</script>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,__FAVICON__">
<meta property="og:title" content="Lab curl · aprende curl tecleándolo">
<meta property="og:description" content="98 ejercicios en una terminal simulada, 16 retos para tu curl real y una guía. Sin instalar nada.">
<meta property="og:image" content="https://curl-lab-heindall92.vercel.app/docs/assets/social.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>__CSS__</style>
</head>
<body>
<a class="skip" href="#main">Saltar al contenido</a>
<header class="top">
  <button class="iconbtn hamb" id="btn-menu">__MENU__</button>
  <a class="brand" href="#/home" aria-label="Lab curl"><span class="logo">__LOGO__</span><span class="brand-t">Lab&nbsp;curl</span></a>
  <div class="grow"></div>
  <button class="searchbtn" id="sbtn">__SEARCH__<span class="lbl" id="sbtn-lbl"></span> <kbd>Ctrl K</kbd></button>
  <button class="iconbtn txt" id="btn-lang"></button>
  <button class="iconbtn" id="btn-theme"></button>
  <button class="iconbtn" id="btn-help">__HELP__</button>
  <button class="iconbtn" id="btn-set">__SET__</button>
  <button class="avatar" id="btn-prof"></button>
</header>
<div class="layout">
  <nav class="side" id="side"></nav>
  <main class="main" id="main" tabindex="-1"></main>
</div>
<div class="scrim" id="scrim"></div>
<div class="modal-bg" id="modalbg"></div>
<div class="toast" id="toast"></div>
<script>window.DATA=__DATA__;</script>
<script>__SIM__</script>
<script>__APP__</script>
</body>
</html>'''

def svg(paths): return '<svg class="ic" viewBox="0 0 24 24">'+paths+'</svg>'
icons={
 'MENU':'<path d="M3 6h18M3 12h18M3 18h18"/>',
 'SEARCH':'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
 'SEARCH2':'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
 'WIFI':'<path d="M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01"/>',
 'HELP':'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/>',
 'KEYS':'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
 'SET':'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.3-1.3l-.3-2.5H9.3L9 5.2a7 7 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 4.3 12c0 .4 0 .9.1 1.3l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.3 1.3l.3 2.5h4.4l.3-2.5a7 7 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z"/>',
}
data_safe=data.replace('<','\\u003c').replace('>','\\u003e')
html=shell
for k,v in icons.items():
    html=html.replace('__'+k+'__', svg(v))
html=html.replace('__LOGO__',LOGO).replace('__FAVICON__',b64('img/favicon.svg'))
# un </script> dentro del código cerraría la etiqueta antes de tiempo
js=lambda t: t.replace('</script','<\\/script')
for k,v in (('CSS',css),('DATA',data_safe),('SIM',js(sim)),('APP',js(appjs))):
    html=html.replace('__'+k+'__', v)

open('../index.html','w',encoding='utf-8').write(html)
print('index.html bytes:', len(html.encode('utf-8')))
