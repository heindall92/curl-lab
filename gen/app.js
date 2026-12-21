/* Núcleo: estado, i18n, navegación y vistas de lectura. assemble.py lo une con pin.js y practice.js en una sola función. */
var D = window.DATA;
var ICONS = {
 terminal:'<path d="M4 17l6-6-6-6"/><path d="M12 19h8"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/>',
 keyboard:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.3-1.3l-.3-2.5H9.3L9 5.2a7 7 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 4.3 12c0 .4 0 .9.1 1.3l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.3 1.3l.3 2.5h4.4l.3-2.5a7 7 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
 shield:'<path d="M12 3l7 3v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
 check:'<path d="M20 6L9 17l-5-5"/>',
 checkcircle:'<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
 copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
 chevron:'<path d="M9 6l6 6-6 6"/>',
 chevronl:'<path d="M15 6l-6 6 6 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 calendar:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
 home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
 award:'<circle cx="12" cy="9" r="6"/><path d="M8.5 13.5L7 22l5-3 5 3-1.5-8.5"/>',
 trash:'<path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/>',
 x:'<path d="M18 6L6 18M6 6l12 12"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 zap:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
 wifi:'<path d="M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01"/>'
};
function ic(n,cls){return '<svg class="ic '+(cls||'')+'" viewBox="0 0 24 24">'+(ICONS[n]||'')+'</svg>';}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function el(id){return document.getElementById(id);}

// ---------- state ----------
var KEY='curl-lab-ewpt-v1';
var state={solved:{},xp:0,lang:'es',theme:'dark',accent:'cyan'};
var ACCENTS=[['crimson','#d90c20','Carmesí','Crimson'],['cyan','#53bbdd','Cian','Cyan'],['blue','#4c8dff','Azul','Blue'],['violet','#9b7bff','Violeta','Violet'],['teal','#2dd4bf','Turquesa','Teal'],['emerald','#34c759','Esmeralda','Emerald'],['amber','#f0a93b','Ámbar','Amber'],['rose','#ff6f91','Rosa','Rose']];
try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');Object.assign(state,s);}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function applyPrefs(){document.documentElement.setAttribute('data-theme',state.theme);document.documentElement.setAttribute('data-accent',state.accent);document.documentElement.lang=state.lang;var tb=el('btn-theme');if(tb){tb.innerHTML=ic(state.theme==='dark'?'sun':'moon');tb.setAttribute('aria-label',state.theme==='dark'?(lang()==='es'?'Cambiar a tema claro':'Switch to light theme'):(lang()==='es'?'Cambiar a tema oscuro':'Switch to dark theme'));tb.title=tb.getAttribute('aria-label');}}
function lang(){return state.lang;}
applyPrefs();

function tt(o,f){return o[f+(lang()==='es'?'Es':'En')];}
var T={
 es:{search:'Buscar…',offline:'Offline',home:'Inicio',fund:'Fundamentos',audit:'Auditoría',glossary:'Glosario',cheat:'Chuleta curl',wstg:'Metodología WSTG',content:'Contenido',reference:'Referencia',reset:'Reiniciar progreso',settings:'Ajustes',theme:'Tema',accent:'Color de acento',language:'Idioma',light:'Claro',dark:'Oscuro',help:'Ayuda',shortcuts:'Atajos',scenario:'Escenario',objective:'Objetivo',steps:'Cadena de comandos',terminal:'Salida simulada',flagsT:'Entrega de flags',userFlag:'flag de usuario',rootFlag:'flag de root',submit:'Comprobar',solvedTxt:'Resuelto',remediation:'Cómo se arregla',copy:'Copiar',copied:'Copiado',brief:'Alcance',tasks:'ejercicios',task:'Ejercicio',hint:'Pista',solution:'Mostrar solución',close:'Cerrar',correct:'¡Correcto! +',wrong:'Esa flag no es. Revisa la salida.',resetAsk:'¿Seguro que quieres borrar todo el progreso, flags y XP?',yes:'Sí, borrar',no:'Cancelar',level:'Nivel',overview:'Material de estudio para el eWPT: aprende a lanzar curl paso a paso contra vulnerabilidades web (OWASP Top 10) y practica la metodología WSTG en modo Auditoría. Todo es una simulación local; no se ataca ningún sistema real.',guidedTitle:'Ejercicios guiados',guidedSub:'16 vulnerabilidades, cadena de curl explicada paso a paso y dos flags por ejercicio.',auditTitle:'Modo Auditoría',auditSub:'10 auditorías independientes de 10 ejercicios cada una, sin pistas paso a paso. Aplica la metodología WSTG tú solo.',progress:'Progreso',disc:'Material de estudio / simulación. Todo ocurre dentro de tu navegador: ningún comando sale a Internet ni ataca ningún sistema real.',start:'Empezar',noflags:'Módulo teórico: no hay flags que entregar.',category:'Categoría',all:'Completado',keyshort:'Atajos de teclado',ksSearch:'Abrir búsqueda',ksEsc:'Cerrar diálogos',helpBody:'Este lab funciona sin conexión. Cada ejercicio guiado te enseña la cadena de curl y te muestra una salida simulada con la flag; cópiala en el recuadro. En Auditoría practicas sin pistas: piensa la cadena, y si te atascas abre «Mostrar solución». Tu progreso se guarda en este navegador.'},
 en:{search:'Search…',offline:'Offline',home:'Home',fund:'Fundamentals',audit:'Audit',glossary:'Glossary',cheat:'curl cheat-sheet',wstg:'WSTG methodology',content:'Content',reference:'Reference',reset:'Reset progress',settings:'Settings',theme:'Theme',accent:'Accent color',language:'Language',light:'Light',dark:'Dark',help:'Help',shortcuts:'Shortcuts',scenario:'Scenario',objective:'Objective',steps:'Command chain',terminal:'Simulated output',flagsT:'Flag submission',userFlag:'user flag',rootFlag:'root flag',submit:'Check',solvedTxt:'Solved',remediation:'How to fix it',copy:'Copy',copied:'Copied',brief:'Scope',tasks:'exercises',task:'Exercise',hint:'Hint',solution:'Show solution',close:'Close',correct:'Correct! +',wrong:'Wrong flag. Check the output.',resetAsk:'Erase all progress, flags and XP?',yes:'Yes, erase',no:'Cancel',level:'Level',overview:'eWPT study material: learn to launch curl step by step against web vulnerabilities (OWASP Top 10) and practise the WSTG methodology in Audit mode. Everything is a local simulation; no real system is attacked.',guidedTitle:'Guided exercises',guidedSub:'16 vulnerabilities, the curl chain explained step by step and two flags each.',auditTitle:'Audit mode',auditSub:'10 independent audits of 10 exercises each, with no step-by-step hints. Apply the WSTG methodology yourself.',progress:'Progress',disc:'Study material / simulation. Everything runs inside your browser: no command leaves the network or attacks any real system.',start:'Start',noflags:'Theory module: no flags to submit.',category:'Category',all:'Completed',keyshort:'Keyboard shortcuts',ksSearch:'Open search',ksEsc:'Close dialogs',helpBody:'This lab works offline. Each guided exercise teaches the curl chain and shows a simulated output with the flag; copy it into the box. In Audit mode you practise without hints: think up the chain, and if stuck open "Show solution". Your progress is saved in this browser.'}
};
function L(k){return (T[lang()]||T.es)[k];}

// ---------- levels / xp ----------
function levelInfo(){var lv=D.levels,i=0;for(var j=0;j<lv.length;j++){if(state.xp>=lv[j].xp)i=j;}var cur=lv[i],next=lv[i+1];var pct=next?Math.min(100,Math.round((state.xp-cur.xp)/(next.xp-cur.xp)*100)):100;return{idx:i,cur:cur,next:next,pct:pct};}
function flagState(id){return state.solved[id]||{};}
function isSolved(id){var f=flagState(id);return f.user&&f.root;}
function award(id,kind,xp){var f=state.solved[id]||{};if(f[kind])return false;f[kind]=true;state.solved[id]=f;state.xp+=xp;save();return true;}

// counts
function guidedSolvedCount(){return D.guided.filter(function(e){return isSolved(e.id);}).length;}
function auditTaskSolved(aid){var a=D.audits.find(function(x){return x.id===aid;});return a.tasks.filter(function(t){return isSolved(t.id);}).length;}
function totalAuditSolved(){var n=0;D.audits.forEach(function(a){n+=auditTaskSolved(a.id);});return n;}

// ---------- routing ----------
var view={name:'home',arg:null};
function go(name,arg){var h='#/'+name+(arg!=null?'/'+encodeURIComponent(arg):'');if(location.hash===h)route();else location.hash=h;}
function route(){if(/^#(?!\/)./.test(location.hash)&&el('main').firstChild)return; // «Saltar al contenido» usa #main: no es una vista
 var p=location.hash.replace(/^#\/?/,'').split('/');view={name:p[0]||'home',arg:p[1]?decodeURIComponent(p[1]):null};closeSide();closeModal(true);window.scrollTo(0,0);renderMain();renderSide();}

// ---------- rendering: sidebar ----------
function navItem(icon,label,active,badge){return '<button class="nav'+(active?' active':'')+'" data-nav="1">'+ic(icon)+'<span>'+label+'</span>'+(badge||'')+'</button>';}
function renderSide(){
 var li=levelInfo();
 var h='';
 h+='<div class="xpcard"><div class="xprow"><div class="rank">'+ic('award')+'<span>'+li.cur[lang()]+'</span></div><div class="xpnum">'+state.xp+' XP</div></div>';
 h+='<div class="bar"><i style="width:'+li.pct+'%"></i></div>';
 h+='<div class="xprow" style="margin-top:7px;margin-bottom:0"><span class="lv" style="font-size:11px;color:var(--faint)">'+L('level')+' '+(li.idx+1)+'</span>'+(li.next?'<span class="lv" style="font-size:11px;color:var(--faint)">'+(li.next.xp-state.xp)+' → '+li.next[lang()]+'</span>':'')+'</div></div>';


 var nd=PX.EX.filter(function(e){return state.done[e.id];}).length;
 function item(v,icon,label,badge,on){h+='<div data-go="'+v+'">'+navItem(icon,label,on===undefined?view.name===v:on,badge?'<span class="num">'+badge+'</span>':'')+'</div>';}
 h+='<div class="navsec">'+tx('Aprender','Learn')+'</div>';
 item('home','home',L('home'));
 item('practice','terminal',tx('Práctica','Practice'),nd+'/'+PX.EX.length,view.name==='practice'||view.name==='px');
 item('dojo','flag','Dojo',Object.keys(state.dojo).length+'/16');
 item('sandbox','zap',tx('Terminal libre','Free terminal'));
 item('analyze','target',tx('Analizar comandos','Analyse commands'));
 item('plan','calendar',tx('Plan de estudio','Study plan'));
 h+='<div class="navsec">'+tx('Lectura eWPT','eWPT reading')+'</div>';
 item('ex:'+D.fundamentos.id,'book',L('fund'),'',view.name==='ex'&&view.arg===D.fundamentos.id);
 item('cases','shield',tx('16 casos guiados','16 guided cases'),guidedSolvedCount()+'/16',view.name==='cases'||(view.name==='ex'&&view.arg!==D.fundamentos.id));
 item('audits','target',L('audit'),totalAuditSolved()+'/100',view.name==='audits'||view.name==='audit');
 h+='<div class="navsec">'+L('reference')+'</div>';
 h+='<div data-go="glossary">'+navItem('book',L('glossary'),view.name==='glossary')+'</div>';
 h+='<div data-go="cheat">'+navItem('list',L('cheat'),view.name==='cheat')+'</div>';
 h+='<div data-go="wstg">'+navItem('list',L('wstg'),view.name==='wstg')+'</div>';
 h+='<div class="navsec">'+tx('Tú','You')+'</div>';
 item('profile','award',tx('Perfil e insignias','Profile and badges'));
 item('about','info',tx('Acerca de','About'));
 h+='<div data-reset="1">'+navItem('trash',L('reset'),false)+'</div>';

 el('side').setAttribute('aria-label',tx('Menú','Menu'));el('side').innerHTML=h;
 el('side').querySelectorAll('[data-go]').forEach(function(n){n.onclick=function(){var v=n.getAttribute('data-go');if(v.indexOf('ex:')===0)go('ex',v.slice(3));else if(v==='audits')go('audits');else go(v);};});
 var rb=el('side').querySelector('[data-reset]');if(rb)rb.onclick=openReset;
}

// ---------- code + terminal blocks ----------
function codeBlock(cmd){return '<div class="code"><button class="copy" data-copy="'+encodeURIComponent(cmd)+'" title="'+L('copy')+'">'+ic('copy')+'</button><pre tabindex="0">'+esc(cmd)+'</pre></div>';}
function termBlock(txt){
 var lines=esc(txt).split('\n').map(function(l){return l.replace(/(FLAG\{[^}]+\})/g,'<span class="fl">$1</span>');}).join('\n');
 return '<div class="term"><div class="tbar"><i></i><i></i><i></i><span>bash — curl</span></div><pre>'+lines+'</pre></div>';
}
function flagInputs(id,uf,rf){
 var f=flagState(id);
 function box(kind,labelTxt,tagcls,flag){
  if(f[kind])return '<div class="flagbox"><label>'+ic('flag')+labelTxt+'<span class="tag '+tagcls+'">'+kind+'</span></label><div class="solved">'+ic('checkcircle')+' '+L('solvedTxt')+'</div></div>';
  return '<div class="flagbox"><label>'+ic('flag')+labelTxt+'<span class="tag '+tagcls+'">'+kind+'</span></label><div class="finp"><input type="text" placeholder="FLAG{…}" data-fin="'+id+'|'+kind+'|'+encodeURIComponent(flag)+'"><button class="btn pri" data-fsub="'+id+'|'+kind+'|'+encodeURIComponent(flag)+'">'+L('submit')+'</button></div></div>';
 }
 return '<div class="flags">'+box('user',L('userFlag'),'',uf)+box('root',L('rootFlag'),'root',rf)+'</div>';
}

// ---------- main views ----------
function pill(txt,cls){return '<span class="pill '+(cls||'')+'">'+txt+'</span>';}
function renderCases(){
 var h='<div class="fade"><h1 class="title">'+L('guidedTitle')+'</h1><p class="lead">'+tx('Dieciséis vulnerabilidades con su cadena de curl comentada. Son para leer: las salidas están escritas de antemano. Para teclear, ve a Práctica.','Sixteen vulnerabilities with their curl chain explained. They are for reading: outputs are prewritten. To type, go to Practice.')+'</p>';
 D.owaspGroups.forEach(function(g){var exs=D.guided.filter(function(e){return e.owasp.indexOf(g[0])===0;});if(!exs.length)return;
  h+='<h2 class="sec">'+g[0]+' · '+(lang()==='es'?g[1]:g[2])+'</h2><div class="mods">'+exs.map(function(e){return '<button class="modrow" data-go="ex:'+e.id+'"><span class="modrow-n">'+String(e.num).padStart(2,'0')+'</span><span class="modrow-t">'+esc(tt(e,'title'))+'</span><span class="faint">'+(isSolved(e.id)?ic('checkcircle'):esc(e.cwe))+'</span></button>';}).join('')+'</div>';});
 el('main').innerHTML=h+'</div>';wireGo(el('main'));
}
function renderExercise(id){
 var ex = id===D.fundamentos.id?D.fundamentos:D.guided.find(function(e){return e.id===id;});
 if(!ex){renderHome();return;}
 var isFund=!!ex.noFlags;
 var h='<div class="fade">';
 h+='<div class="crumb">'+(isFund?L('fund'):('VULN-'+String(ex.num).padStart(2,'0')+' · '+ex.owasp))+'</div>';
 h+='<h1 class="title">'+esc(tt(ex,'title'))+'</h1>';
 if(!isFund){
  var sev=tt(ex,'sev');
  h+='<div class="metarow">'+pill(tt(ex,'sev'),'sev-'+sev.toLowerCase())+pill(ex.owasp)+pill(ex.cwe)+pill('CVSS '+ex.cvss)+pill('<span class="mono">'+esc(ex.endpoint)+'</span>')+'</div>';
 }
 h+='<div class="card soft"><h3 aria-level="2">'+ic('info')+' '+L('scenario')+'</h3><p class="muted">'+esc(tt(ex,'escenario'))+'</p>';
 h+='<h3 aria-level="2" style="margin-top:14px">'+ic('target')+' '+L('objective')+'</h3><p class="muted">'+esc(tt(ex,'objetivo'))+'</p></div>';
 h+='<h2 class="sec">'+ic('terminal')+' '+L('steps')+'</h2>';
 ex.steps.forEach(function(s,i){
  h+='<div class="step"><div><span class="n">'+(i+1)+'</span></div>'+codeBlock(s.cmd)+'<div class="ex">'+esc(lang()==='es'?s.exEs:s.exEn)+'</div></div>';
 });
 h+='<h2 class="sec">'+ic('zap')+' '+L('terminal')+'</h2>'+termBlock(ex.terminal);
 if(isFund){
  h+='<div class="card soft" style="margin-top:18px"><p class="muted">'+ic('info')+' '+L('noflags')+'</p><p class="muted" style="margin-top:8px">'+esc(tt(ex,'nota'))+'</p></div>';
 }else{
  h+='<h2 class="sec">'+ic('flag')+' '+L('flagsT')+'</h2>'+flagInputs(ex.id,ex.userFlag,ex.rootFlag);
  h+='<details class="disc"><summary>'+ic('chevron','chev')+L('remediation')+'</summary><div class="card soft" style="margin-top:8px"><p class="muted">'+esc(tt(ex,'nota'))+'</p></div></details>';
 }
 h+='</div>';
 el('main').innerHTML=h;
 wireMain();
}
function renderAudits(){
 var h='<div class="fade"><div class="crumb">'+L('audit')+' · WSTG</div><h1 class="title">'+L('auditTitle')+'</h1>';
 h+='<p class="lead">'+L('auditSub')+'</p>';
 h+='<div class="disclaimer" style="margin-top:14px">'+ic('shield')+'<span>'+L('disc')+'</span></div>';
 h+='<div class="grid g2" style="margin-top:18px">';
 D.audits.forEach(function(a,i){
  var n=auditTaskSolved(a.id);
  h+='<button class="tile fade" style="animation-delay:'+(i*35)+'ms" data-aud="'+a.id+'"><h3 aria-level="2">'+ic('target')+' '+esc(a.app)+'</h3><p class="muted">'+esc(tt(a,'sector'))+'</p><div class="meta">'+ic('wifi')+'<span class="mono">'+esc(a.dom)+'</span></div><div class="progwrap"><div class="bar"><i style="width:'+(n/10*100)+'%"></i></div><span>'+n+'/10</span></div></button>';
 });
 h+='</div></div>';
 el('main').innerHTML=h;
 el('main').querySelectorAll('[data-aud]').forEach(function(b){b.onclick=function(){go('audit',b.getAttribute('data-aud'));};});
}
function renderAudit(id){
 var a=D.audits.find(function(x){return x.id===id;});
 if(!a){renderAudits();return;}
 var n=auditTaskSolved(a.id);
 var h='<div class="fade"><div class="crumb"><span data-back="1" style="cursor:pointer;color:var(--accent)">← '+L('audit')+'</span> · '+esc(a.dom)+'</div>';
 h+='<h1 class="title">'+ic('target')+' '+esc(a.app)+'</h1>';
 h+='<div class="metarow">'+pill('<span class="mono">'+esc(a.dom)+'</span>')+pill(esc(tt(a,'sector')))+pill(n+'/10 '+L('all').toLowerCase())+'</div>';
 h+='<div class="card soft"><h3 aria-level="2">'+ic('info')+' '+L('brief')+'</h3><p class="muted">'+esc(tt(a,'brief'))+'</p></div>';
 a.tasks.forEach(function(tk,i){
  var done=isSolved(tk.id);
  h+='<div class="card'+(done?'':' ')+'"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+pill(L('task')+' '+(i+1))+pill(tk.code)+pill(lang()==='es'?tk.catEs:tk.catEn)+(done?'<span class="solved" style="margin-left:auto">'+ic('checkcircle')+' '+L('solvedTxt')+'</span>':'')+'</div>';
  h+='<h3 aria-level="2" style="margin-top:12px">'+esc(lang()==='es'?tk.titleEs:tk.titleEn)+'</h3>';
  h+='<p class="muted">'+esc(lang()==='es'?tk.taskEs:tk.taskEn)+'</p>';
  h+='<details class="disc"><summary>'+ic('chevron','chev')+L('hint')+'</summary><p class="muted" style="margin:4px 0 0 26px">'+esc(lang()==='es'?tk.hintEs:tk.hintEn)+'</p></details>';
  h+='<details class="disc"><summary>'+ic('chevron','chev')+L('solution')+'</summary><div style="margin-top:6px">'+tk.cmd.split('\n').map(function(c){return codeBlock(c);}).join('')+termBlock(tk.out)+'</div></details>';
  h+=flagInputs(tk.id,tk.userFlag,tk.rootFlag);
  h+='</div>';
 });
 h+='</div>';
 el('main').innerHTML=h;
 var bk=el('main').querySelector('[data-back]');if(bk)bk.onclick=function(){go('audits');};
 wireMain();
}
function renderGlossary(){
 var h='<div class="fade"><div class="crumb">'+L('reference')+'</div><h1 class="title">'+L('glossary')+'</h1><div class="card"><table class="tbl">';
 D.glossary.forEach(function(g){h+='<tr><td>'+esc(g[0])+'</td><td class="muted">'+esc(lang()==='es'?g[1]:g[2])+'</td></tr>';});
 h+='</table></div></div>';el('main').innerHTML=h;
}
function renderCheat(){
 var h='<div class="fade"><div class="crumb">'+L('reference')+'</div><h1 class="title">'+L('cheat')+'</h1><div class="card"><table class="tbl">';
 D.cheatsheet.forEach(function(c){h+='<tr><td><code>'+esc(c[0])+'</code></td><td class="muted">'+esc(lang()==='es'?c[1]:c[2])+'</td></tr>';});
 h+='</table></div></div>';el('main').innerHTML=h;
}
function renderWstg(){
 var h='<div class="fade"><div class="crumb">OWASP</div><h1 class="title">'+L('wstg')+'</h1><p class="lead">'+(lang()==='es'?'Las 10 familias de pruebas de la Web Security Testing Guide. En modo Auditoría cada objetivo cubre las 10.':'The 10 test families of the Web Security Testing Guide. In Audit mode each target covers all 10.')+'</p><div class="card" style="margin-top:14px"><table class="tbl">';
 D.wstg.forEach(function(w){h+='<tr><td>'+esc(w[0])+'</td><td><b>'+esc(lang()==='es'?w[1]:w[3])+'</b><br><span class="muted">'+esc(lang()==='es'?w[2]:w[4])+'</span></td></tr>';});
 h+='</table></div></div>';el('main').innerHTML=h;
}
function renderMain(){
 var n=view.name,R={home:renderHome,practice:function(){renderPractice(view.arg);},px:function(){renderPx(view.arg);},sandbox:renderSandbox,dojo:function(){renderDojo(view.arg);},analyze:renderAnalyze,plan:renderPlan,profile:renderProfile,about:renderAbout,cases:renderCases,ex:function(){renderExercise(view.arg);},audits:renderAudits,audit:function(){renderAudit(view.arg);},glossary:renderGlossary,cheat:renderCheat,wstg:renderWstg};
 (Object.prototype.hasOwnProperty.call(R,n)?R[n]:renderHome)();
 var h1=el('main').querySelector('h1');document.title=(h1?h1.textContent.trim()+' · ':'')+'Lab curl';
}

// ---------- wire main (copy + flags) ----------
function wireMain(){
 el('main').querySelectorAll('[data-copy]').forEach(function(b){b.onclick=function(){var txt=decodeURIComponent(b.getAttribute('data-copy'));doCopy(txt,b);};});
 el('main').querySelectorAll('[data-fsub]').forEach(function(b){b.onclick=function(){submitFlag(b.getAttribute('data-fsub'),b);};});
 el('main').querySelectorAll('[data-fin]').forEach(function(inp){inp.addEventListener('keydown',function(e){if(e.key==='Enter'){var sib=inp.parentNode.querySelector('[data-fsub]');if(sib)sib.click();}});});
}
function doCopy(txt,btn){
 var done=function(){btn.classList.add('done');btn.innerHTML=ic('check');setTimeout(function(){btn.classList.remove('done');btn.innerHTML=ic('copy');},1200);};
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(done,function(){fallbackCopy(txt);done();});}
 else{fallbackCopy(txt);done();}
}
function fallbackCopy(txt){var ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');}catch(e){}document.body.removeChild(ta);}
function norm(s){return String(s||'').trim();}
function submitFlag(spec,btn){
 var p=spec.split('|');var id=p[0],kind=p[1],flag=decodeURIComponent(p[2]);
 var input=btn.parentNode.querySelector('input');
 var val=norm(input.value);
 if(val.toLowerCase()===flag.toLowerCase()){
  var isAudit=/-t\d\d$/.test(id);
  var xp=isAudit?(kind==='user'?D.xpAuditUser:D.xpAuditRoot):(kind==='user'?D.xpGuidedUser:D.xpGuidedRoot);
  var fresh=award(id,kind,xp);
  input.classList.add('ok');input.disabled=true;
  if(fresh)toast(L('correct')+xp+' XP',true);
  renderSide();
  // re-render current view to reflect solved states
  renderMain();
 }else{
  input.classList.remove('ok');input.focus();toast(L('wrong'),false);
 }
}

// ---------- toast ----------
var toastT;
function toast(msg,ok){var t=el('toast');t.className='toast'+(ok?' ok':'');t.innerHTML=(ok?ic('checkcircle'):ic('info'))+'<span>'+esc(msg)+'</span>';requestAnimationFrame(function(){t.classList.add('show');});clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show');t.classList.add('hide0');setTimeout(function(){t.classList.remove('hide0');},300);},2000);}

// ---------- settings modal ----------
function openSettings(){
 var h='<div class="modal"><h3 aria-level="2">'+ic('settings')+' '+L('settings')+'</h3>';
 h+='<div class="row"><span>'+L('theme')+'</span><div class="seg"><button data-th="light" class="'+(state.theme==='light'?'on':'')+'">'+ic('sun')+' '+L('light')+'</button><button data-th="dark" class="'+(state.theme==='dark'?'on':'')+'">'+ic('moon')+' '+L('dark')+'</button></div></div>';
 h+='<div class="row"><span>'+L('language')+'</span><div class="seg"><button data-lg="es" class="'+(lang()==='es'?'on':'')+'">ES</button><button data-lg="en" class="'+(lang()==='en'?'on':'')+'">EN</button></div></div>';
 h+='<div class="row"><span>'+L('accent')+'</span>'+accentsHTML()+'</div>';
 h+='<div class="row"><button class="btn ter" data-about>'+tx('Acerca de','About')+'</button><button class="btn sec" data-close="1">'+L('close')+'</button></div></div>';
 openModal(h);
 wireAccents(el('modal'),openSettings);
 el('modal').querySelectorAll('[data-th]').forEach(function(b){b.onclick=function(){state.theme=b.getAttribute('data-th');save();applyPrefs();openSettings();};});
 el('modal').querySelectorAll('[data-lg]').forEach(function(b){b.onclick=function(){setLang(b.getAttribute('data-lg'));openSettings();};});
 el('modal').querySelector('[data-close]').onclick=closeModal;
 el('modal').querySelector('[data-about]').onclick=function(){closeModal();go('about');};
}
function setLang(l){state.lang=l;save();applyPrefs();paintTop();renderAll();}
function openHelp(){
 var k=[['Enter',tx('Ejecutar el comando','Run the command')],['Shift + Enter',tx('Otra línea','New line')],['↑ ↓',tx('Comandos anteriores','Previous commands')],['Tab',tx('Completar una --opción','Complete an --option')],['Ctrl + C',tx('Cancelar la línea','Cancel the line')],['Ctrl + L',tx('Limpiar la pantalla','Clear the screen')],['Ctrl / ⌘ + K',L('ksSearch')],['Esc',L('ksEsc')]];
 openModal('<div class="modal"><h3 aria-level="2">'+ic('help')+' '+L('help')+'</h3><p class="muted">'+tx('Teclea el comando en la terminal. Debajo, cada pieza se explica mientras escribes. Si fallas, te digo qué falta o qué sobra; a la segunda se abre una pista.','Type the command in the terminal. Below it, each piece is explained as you type. If you miss, you are told what is missing or extra; on the second miss a hint opens.')+'</p>'+k.map(function(x){return '<div class="row tight"><span>'+x[1]+'</span><kbd>'+x[0]+'</kbd></div>';}).join('')+'<div class="row"><span></span><button class="btn sec" data-close="1">'+L('close')+'</button></div></div>');
 el('modal').querySelector('[data-close]').onclick=closeModal;
}
function openReset(){
 openModal('<div class="modal"><h3 aria-level="2">'+ic('trash')+' '+L('reset')+'</h3><p class="muted">'+L('resetAsk')+'</p><div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px"><button class="btn ter" data-close="1">'+L('no')+'</button><button class="btn pri" data-doreset="1" style="background:#d9534f">'+L('yes')+'</button></div></div>');
 el('modal').querySelector('[data-close]').onclick=closeModal;
 el('modal').querySelector('[data-doreset]').onclick=function(){state.solved={};state.xp=0;['done','tries','hints','activity','dojo','plan','seenSol'].forEach(function(k){state[k]={};});save();closeModal();renderAll();toast(lang()==='es'?'Progreso reiniciado':'Progress reset',true);};
}
var modalBack=null;
function openModal(html){var m=el('modalbg');if(!m.classList.contains('show'))modalBack=document.activeElement;m.innerHTML=html;m.classList.add('show');var d=m.firstChild;d.id='modal';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');var t=d.querySelector('h3');if(t){t.id='modal-t';d.setAttribute('aria-labelledby','modal-t');}
 var f=d.querySelectorAll('button,input,a[href]');if(f.length)f[f.length-1].focus();
 d.onkeydown=function(e){if(e.key!=='Tab')return;var f=d.querySelectorAll('button,input,a[href]'),a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}};}
function closeModal(byRoute){var m=el('modalbg');if(!m.classList.contains('show'))return;m.classList.remove('show');if(!state.welcomed&&byRoute!==true){state.welcomed=1;save();}if(modalBack&&modalBack.focus)modalBack.focus();}

function renderAll(){renderSide();renderMain();}

// ---------- side toggle (mobile) ----------
function openSide(){el('side').classList.add('open');el('scrim').classList.add('show');}
function closeSide(){el('side').classList.remove('open');el('scrim').classList.remove('show');}

// ---------- init ----------
function paintTop(){
 el('sbtn-lbl').textContent=L('search');el('btn-lang').textContent=lang()==='es'?'EN':'ES';
 var t={'btn-lang':tx('EN · Switch to English','ES · Cambiar a español'),'btn-help':L('help'),'btn-set':L('settings'),'btn-menu':tx('Menú','Menu'),'sbtn':L('search')+' Ctrl K'};
 Object.keys(t).forEach(function(k){el(k).setAttribute('aria-label',t[k]);el(k).title=t[k];});paintProfile();
}
function init(){
 applyPrefs();paintTop();route();
 window.addEventListener('hashchange',route);
 el('sbtn').onclick=openSearch;
 el('btn-help').onclick=openHelp;
 el('btn-set').onclick=openSettings;
 el('btn-lang').onclick=function(){setLang(lang()==='es'?'en':'es');};
 el('btn-theme').onclick=function(){switchTheme(state.theme==='dark'?'light':'dark',el('btn-theme'));};
 el('btn-prof').onclick=function(){go('profile');};
 el('btn-menu').onclick=function(){if(el('side').classList.contains('open'))closeSide();else openSide();};
 el('scrim').onclick=closeSide;
 el('modalbg').onclick=function(e){if(e.target===el('modalbg'))closeModal();};
 document.addEventListener('keydown',function(e){
  if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();openSearch();}
  else if(e.key==='Escape'){closeModal();closeSide();}
 });
 if(!state.welcomed)welcome();
}
