// Studio additions shared by the three Aurora Studios: "Start here" guide, "Check <site>", the notice after a warning, slow start, the risk notice and "approve before going live".
(()=>{
const G=AuroraGuard,NAME=G.site.name,TEST=/ TEST$/.test(chrome.runtime.getManifest().name||'');
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(id,text,cls)=>{const b=el('button',cls,text);b.type='button';b.id=id;return b;};
const get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
const css=el('style');css.textContent='#approveCard{margin-bottom:24px}.apRow label{display:inline;margin:0;font-weight:600}#approveList{max-height:420px;overflow:auto;margin:10px 0}.apRow{display:flex;gap:10px;align-items:flex-start;padding:9px 2px;border-bottom:1px solid var(--line)}.apRow input[type=checkbox]{width:auto;margin:3px 0 0;flex:none}.apRow>div{flex:1;min-width:0;font-size:13px;overflow-wrap:anywhere}.apRow input[type=text]{margin-top:6px}.apRow.off{opacity:.55}#riskBox{margin:12px 0}#riskBox p,#guide p,#guide li{font-size:14px;line-height:1.55}#guide li{margin:8px 0}#capLine{margin:0 0 8px}';document.head.append(css);

// ---- pages in the side menu ----
const pages={};
function page(id,label,title,before){const nav=button(id+'Tab',label),box=el('section','card');box.id=id;box.hidden=true;box.append(el('h2',null,title));before.before(nav);$('history').before(box);pages[id]={nav,box};nav.onclick=()=>window.tab(id);return box;}
{const base=window.tab;window.tab=function(n){base(n);for(const [k,p] of Object.entries(pages)){p.box.hidden=n!==k;p.nav.classList.toggle('selected',n===k);}};}

// ---- Start here ----
{
 const box=page('guide','★ \u00a0 Start here','Start here',$('historyTab')),lang=button('guideLang','Español'),body=el('div');box.append(lang,body);
 const T={en:{p:'Aurora works in your own '+NAME+' tab. It takes about 5 minutes to get going.',l:[
  'Open '+NAME+' in this browser and sign in. Set '+NAME+' to English. Spanish is new: preview first and read the results.',
  'Press “Check '+NAME+'” in the menu. Every line should say Working.',
  'In Studio, choose an action, enter one target and leave Preview only on. Press Start preview.',
  'Read the list Aurora shows. Untick what you do not want, then press the button to do the rest for real.',
  'Begin small: 1 or 2 real actions first. Then look at '+NAME+' yourself to see that they are right.',
  'Leave Slow start on. It allows 10 actions a day in week 1 and rises slowly.',
  'If '+NAME+' shows a warning, a captcha or a security check, Aurora stops. Solve it yourself, wait a day, and do less.']},
  es:{p:'Aurora trabaja en tu propia pestaña de '+NAME+'. Empezar toma unos 5 minutos.',l:[
  'Abre '+NAME+' en este navegador e inicia sesión. Pon '+NAME+' en inglés. El español es nuevo: usa primero la vista previa y lee los resultados.',
  'Pulsa “Check '+NAME+'” en el menú. Todas las líneas deben decir Working (funciona).',
  'En Studio elige una acción, escribe un objetivo y deja activado Preview only (vista previa). Pulsa Start preview.',
  'Lee la lista que muestra Aurora. Quita la marca de lo que no quieras y pulsa el botón para hacer el resto de verdad.',
  'Empieza con poco: primero 1 o 2 acciones reales. Después mira tú mismo en '+NAME+' que estén bien.',
  'Deja activado Slow start (inicio lento). Permite 10 acciones al día la primera semana y sube poco a poco.',
  'Si '+NAME+' muestra un aviso, un captcha o una revisión de seguridad, Aurora se detiene. Resuélvelo tú, espera un día y haz menos.']}};
 let l='en';const draw=()=>{const ol=el('ol');for(const t of T[l].l)ol.append(el('li',null,t));body.replaceChildren(el('p',null,T[l].p),ol,el('p','hint',RISK[l]));lang.textContent=l==='en'?'Español':'English';};
 var RISK={en:NAME+' restricts automated activity, and its rules may not allow it. It can limit or suspend an account that uses a tool like this. No setting makes it completely safe. Use an account you can afford to lose, and keep the numbers low.',es:NAME+' restringe la actividad automática y sus reglas pueden no permitirla. Puede limitar o suspender una cuenta que use una herramienta como esta. Ningún ajuste la hace totalmente segura. Usa una cuenta que puedas permitirte perder y mantén los números bajos.'};
 lang.onclick=()=>{l=l==='en'?'es':'en';draw();};draw();
}

// ---- Check <site> ----
{
 const box=page('health','✚ \u00a0 Check '+NAME,'Check '+NAME,$('debugTab')),go=button('healthGo','✚ Run the check'),list=el('div'),end=el('p','hint'),copy=button('healthCopy','Copy report for support');list.id='healthList';end.id='healthEnd';copy.hidden=true;
 box.append(el('p','hint',NAME+' changes its pages now and then. '+G.site.checks+' and tells you whether Aurora still recognises them. It clicks nothing and sends nothing.'),go,list,end,copy);
 copy.onclick=()=>copyReport(copy,'Copy report for support',300);
 go.onclick=async()=>{go.disabled=true;end.textContent='Opening '+NAME+'… this window comes back by itself.';try{const r=await chrome.runtime.sendMessage({action:'health'});if(!r?.ok)throw Error(r?.error||'No answer from Aurora.');}catch(e){end.textContent=e.message;go.disabled=false;}};
 const paint=async()=>{
  const {health:h}=await get('health');if(!h)return;const running=h.state==='running'&&Date.now()-h.time<120000;go.disabled=running;
  list.replaceChildren(...(h.rows||[]).map(r=>el('div','event k-'+(r.ok?'done':'problem'),(r.ok?'✓ Working · ':'⚠ Problem · ')+r.name+(r.detail?' · '+r.detail:''))));
  const bad=(h.rows||[]).filter(r=>!r.ok).length;copy.hidden=running||!bad;
  end.textContent=running?'Checking…':h.state!=='done'?'The check did not finish. Try again.':(bad?'Something was not recognised. Copy the report and send it to us.':'All good: Aurora recognises '+NAME+'.')+' Checked '+new Date(h.time).toLocaleString()+'.';
 };
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.health)paint();});paint();
}

// ---- After a warning ----
{
 const bar=el('div','banner'),text=el('div'),head=el('strong'),info=el('span'),act=el('div','banner-actions'),clear=button('holdClear','I checked '+NAME+', allow live tasks');bar.id='holdBar';bar.setAttribute('role','alert');bar.hidden=true;info.id='holdText';text.append(head,info);act.append(clear);bar.append(text,act);$('banner').before(bar);
 clear.onclick=()=>twice(clear,'Click again to allow live tasks',()=>send('clearHold'));
 const paint=async()=>{const h=await G.held();bar.hidden=!h;if(!h)return;head.textContent='Aurora stopped: '+G.why(h);info.textContent='Live tasks are off until '+new Date(h.until).toLocaleString()+' to protect your account. Preview still works. Open '+NAME+' and read its message before going on.';};
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c[G.site.hold])paint();});paint();
}

// ---- Slow start ----
{
 const wrap=el('div','checks'),label=el('label'),on=el('input'),note=el('p','hint'),line=el('p','hint');on.type='checkbox';on.id='slowStart';note.id='slowNote';line.id='capLine';
 label.append(on,' Slow start (recommended): at most '+G.RAMP[0]+' live actions a day in week 1, then '+G.RAMP.slice(1,-1).join(', ')+' and '+G.RAMP.at(-1)+'.');wrap.append(label);$('dailyCap').after(wrap,note);$('startSummary').before(line);
 const paint=async()=>{const s=await G.slow(),c=await G.cap($('dailyCap').value),{daily}=await get('daily'),used=daily?.day===new Date().toDateString()?(daily.count||0)-(daily.groups||0):0;on.checked=s.on;
  note.textContent=!s.on?'Slow start is off. New automatic activity is what sites notice most.':s.cap?'Week '+s.week+' of '+G.RAMP.length+'. It counts from your first live action.':'Slow start is finished. Your own daily limit applies.';
  line.textContent=c.cap?'Live actions today: '+used+' of '+c.cap+(c.slow?' (slow start, week '+c.week+')':''):'⚠ No daily limit is set for live actions.';};
 on.onchange=async()=>{const {slowStart}=await get('slowStart');await set({slowStart:{...slowStart,on:on.checked}});paint();};
 $('dailyCap').addEventListener('input',paint);chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.slowStart||c.daily||c.receipts||c.draft))paint();});paint();setTimeout(paint,600);
}

// ---- Risk notice, once, before the first live task ----
let after=null;const risk=el('div','banner');risk.id='riskBox';risk.hidden=true;
{
 const text=el('div'),ok=button('riskOk','I understand, continue','primary'),no=button('riskNo','Stay in Preview');text.append(el('strong',null,'Before your first live task'),el('p',null,RISK.en),el('p',null,RISK.es));const act=el('div','banner-actions');act.append(ok,no);risk.append(text,act);$('studio').prepend(risk);
 ok.onclick=async()=>{await set({riskOk:Date.now()});risk.hidden=true;const f=after;after=null;f?.();};no.onclick=()=>{risk.hidden=true;after=null;notice('Nothing was started.');};
}
async function careful(run){if((await get('riskOk')).riskOk)return run();after=run;risk.hidden=false;risk.scrollIntoView({block:'center'});}
{const base=$('task').onsubmit;$('task').onsubmit=e=>{e.preventDefault();if($('dry').checked||!canRun())return base(e);return careful(()=>base({preventDefault(){}}));};}

// ---- Approve before going live ----
{
 const WORD={like:'Like',follow:'Follow',unfollow:'Unfollow',comment:'Comment on',share:'Share',friend:'Send a friend request to',join:'Join'};
 const card=el('article','card');card.id='approveCard';card.hidden=true;const list=el('div');list.id='approveList';
 const all=button('approveAll','Untick all'),go=button('approveGo','','primary'),out=el('p','hint');out.id='approveOut';const row=el('div','actions');row.append(go,all);
 card.append(el('h2',null,'Do these for real?'),el('p','hint','This is what the preview found. Untick what you do not want. Nothing happens until you press the button twice.'),list,row,out);$('studio').querySelector('.grid').before(card);
 let shown='',job=null;
 const boxes=()=>[...list.querySelectorAll('input[type=checkbox]')],picks=()=>boxes().filter(b=>b.checked).map(b=>({i:+b.dataset.i,comment:b.closest('.apRow').querySelector('input[type=text]')?.value}));
 const label=()=>{const n=picks().length;delete sure[go.id];go.textContent=n?'Do these '+n+' for real':'Nothing is ticked';go.disabled=!n||TEST;all.textContent=n?'Untick all':'Tick all';out.textContent=TEST?'This is the test build: live actions are switched off.':'';};
 const paint=async()=>{
  job=(await get('job')).job;const show=job?.status==='completed'&&job.config?.dry&&job.items?.length>0;card.hidden=!show;if(!show){shown='';return;}if(shown===job.id)return;shown=job.id;
  list.replaceChildren(...job.items.map((x,i)=>{
   const r=el('div','apRow'),b=el('input'),d=el('div'),can=!!(x.user||x.url);b.type='checkbox';b.checked=can;b.disabled=!can;b.dataset.i=i;b.id='ap'+i;const l=el('label',null,(WORD[x.act]||x.act)+' '+(x.text||(x.user?'@'+x.user:x.url)));l.htmlFor=b.id;d.append(l);if(!can){r.classList.add('off');d.append(el('span',null,' (no direct link was found, so it cannot be done from this list)'));}
   if(x.url){const a=el('a',null,' Open');a.href=x.url;a.target='_blank';a.rel='noreferrer';d.append(a);}
   if(x.comment){const t=el('input');t.type='text';t.value=x.comment;t.maxLength=G.site.maxComment;t.setAttribute('aria-label','Comment for this post');d.append(t);}
   r.append(b,d);return r;}));label();
 };
 list.addEventListener('change',e=>{if(e.target.type==='checkbox')e.target.closest('.apRow').classList.toggle('off',!e.target.checked);label();});
 all.onclick=()=>{const on=!picks().length;for(const b of boxes()){if(b.disabled)continue;b.checked=on;b.closest('.apRow').classList.toggle('off',!on);}label();};
 go.onclick=()=>careful(()=>twice(go,'Click again: do '+picks().length+' for real',async()=>{go.disabled=true;try{const r=await chrome.runtime.sendMessage({action:'approve',jobId:job.id,picks:picks()});if(!r?.ok)throw Error(r?.error||'No answer from Aurora.');notice(r.message);await render();}catch(e){label();out.textContent=e.message;}}));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.job)paint();});paint();
}
})();
