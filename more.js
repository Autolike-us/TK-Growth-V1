// TikTok Studio pages: Reply helper, My videos, Never touch, and the list of real actions with its CSV.
(()=>{
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(id,text,cls)=>{const b=el('button',cls,text);b.type='button';if(id)b.id=id;return b;};
const get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
const link=(url,text)=>{const a=el('a',null,text);a.href=url;a.target='_blank';a.rel='noreferrer';return a;};
const css=el('style');css.textContent='.mtable{width:100%;border-collapse:collapse;font-size:13px}.mtable th,.mtable td{text-align:left;padding:8px 8px 8px 0;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}.mtable td.n,.mtable th.n{text-align:right;white-space:nowrap}.mscroll{overflow-x:auto;max-height:520px;overflow-y:auto;margin:10px 0}.cmt{padding:12px 0;border-bottom:1px solid var(--line)}.cmt p{margin:4px 0;overflow-wrap:anywhere}.mbar{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:10px 0}.mbar input[type=number]{width:110px}.mbar button{flex:none!important;width:auto}.mtable a,.cmt a{color:inherit}#actions{margin-bottom:22px}';document.head.append(css);
// Spreadsheet programs run cells that start with = + - @, so such text gets a quote in front.
const cell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
function csv(name,head,rows){const url=URL.createObjectURL(new Blob(['\ufeff'+[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const table=(head,rows,num=[])=>{const t=el('table','mtable'),h=el('tr');head.forEach((x,i)=>h.append(el('th',num.includes(i)?'n':'',x)));t.append(h);for(const r of rows){const tr=el('tr');r.forEach((x,i)=>{const td=el('td',num.includes(i)?'n':'');td.append(x instanceof Node?x:String(x??'—'));tr.append(td);});t.append(tr);}const w=el('div','mscroll');w.append(t);return w;};
const pages={};
function page(id,label,title){const nav=button(id+'Tab',label),box=el('section','card');box.id=id;box.hidden=true;box.append(el('h2',null,title));$('historyTab').before(nav);$('history').before(box);pages[id]={nav,box};nav.onclick=()=>window.tab(id);return box;}
{const base=window.tab;window.tab=function(n){base(n);for(const [k,p] of Object.entries(pages)){p.box.hidden=n!==k;p.nav.classList.toggle('selected',n===k);}};}
const n=v=>v==null?'—':v.toLocaleString('en-US'),day=t=>t?new Date(t).toLocaleDateString():'—';
const run=(kind,count)=>send('own',{kind,count});

// ---- progress of a reading round, shown on both pages ----
const lines=[];
function progress(kind,go){const p=el('p','hint'),stop=button('','Stop');stop.hidden=true;stop.onclick=()=>send('ownStop');lines.push(async()=>{const {own}=await get('own'),on=own?.state==='running'&&Date.now()-own.time<120000;go.disabled=on;stop.hidden=!(on&&own.kind===kind);if(own?.kind===kind)p.textContent=(on?'⏳ ':own.bad?'⚠ ':'✓ ')+(own.state==='running'&&!on?'This did not finish. Try again.':own.text);});return [p,stop];}

// ---- Reply helper ----
{
 const box=page('replies','💬 \u00a0 Reply helper','Reply helper'),go=button('repliesGo','Find new comments','primary'),count=el('input'),bar=el('div','mbar'),w=el('div'),list=el('div');list.id='replyList';
 count.type='number';count.min=1;count.max=20;count.value=5;count.id='repliesCount';const lab=el('label',null,'How many of my newest videos');lab.htmlFor=count.id;w.append(lab,count);bar.append(w,go);const [p,stop]=progress('replies',go);p.id='repliesNote';
 const mine=el('details','sec'),sum=el('summary');sum.append(el('b',null,'My own answers'),el('small',null,' used first'));mine.append(sum);
 const edited=new Map(); // answers the person changed: kept when the list is drawn again
 const KEYS={price:'When somebody asks for the price',shipping:'When somebody asks about shipping',where:'When somebody asks where to buy',question:'For other questions',love:'For compliments'},inputs={};
 for(const [k,t] of Object.entries(KEYS)){const l=el('label',null,t),i=el('input');i.id='ans_'+k;i.maxLength=150;l.htmlFor=i.id;inputs[k]=i;mine.append(l,i);i.onchange=async()=>{await set({myAnswers:Object.fromEntries(Object.entries(inputs).map(([x,e])=>[x,e.value.trim()]))});await paint();};}
 box.append(el('p','hint','Reads the comments on your own newest videos and suggests an answer. You copy it, open the video and send it yourself: Aurora never replies for you. It cannot see whether you already answered, so press Done when you have.'),bar,p,stop,mine,list);
 go.onclick=()=>run('replies',Number(count.value)||5);
 const paint=async()=>{
  const {inbox={},myAnswers={}}=await get(['inbox','myAnswers']);for(const [k,i] of Object.entries(inputs))if(document.activeElement!==i)i.value=myAnswers[k]||'';
  const open=Object.entries(inbox).filter(([,x])=>!x.done).sort((a,b)=>b[1].t-a[1].t).slice(0,100);pages.replies.nav.textContent='💬 \u00a0 Reply helper'+(open.length?' ('+open.length+')':'');
  list.replaceChildren(...(open.length?open.map(([id,x])=>{
   const s=AuroraReplies.suggest(x.text,myAnswers),r=el('div','cmt'),t=el('textarea'),copy=button('','Copy answer'),done=button('','Done'),row=el('div','actions');t.rows=2;t.maxLength=150;t.value=edited.get(id)??s.text;t.oninput=()=>edited.set(id,t.value);t.setAttribute('aria-label','Suggested answer to @'+x.user);
   const head=el('p');head.append(el('b',null,'@'+x.user),' on “'+(x.video||'your video')+'”');const said=el('p',null,'“'+x.text+'”');
   copy.onclick=async()=>{try{await navigator.clipboard.writeText(t.value);copy.textContent='Copied ✓';}catch{t.select();copy.textContent='Press Ctrl+C';}setTimeout(()=>{copy.textContent='Copy answer';},2500);};
   done.onclick=async()=>{const {inbox={}}=await get('inbox');if(inbox[id]){inbox[id].done=Date.now();await set({inbox});}};
   row.append(copy,link(x.url,'Open video'),done);r.append(head,said,t,row);return r;}):[el('p','hint','No open comments.')]));
 };
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.inbox)paint();});paint();
}

// ---- My videos ----
{
 const box=page('myvideos','📈 \u00a0 My videos','My best videos'),go=button('reportGo','Read my videos','primary'),save=button('reportCsv','Download CSV'),sort=el('select'),bar=el('div','mbar'),w=el('div'),out=el('div');out.id='reportOut';sort.id='reportSort';
 for(const [v,t] of [['views','Most views'],['likes','Most likes'],['rate','Most likes per 100 views'],['time','Newest']]){const o=el('option',null,t);o.value=v;sort.append(o);}const lab=el('label',null,'Order');lab.htmlFor=sort.id;w.append(lab,sort);bar.append(w,go,save);const [p,stop]=progress('report',go);p.id='reportNote';
 box.append(el('p','hint','Reads up to 60 of your own videos and opens the 10 with the most views for their likes and comments. It takes about 2 minutes. Nothing is changed.'),bar,p,stop,out);go.onclick=()=>run('report',10);
 const rate=r=>r.likes!=null&&r.views?r.likes/r.views*100:null;let rows=[];
 const paint=async()=>{
  const {report}=await get('report');save.disabled=!report?.rows?.length;if(!report){out.replaceChildren();return;}
  const v=r=>sort.value==='rate'?rate(r):r[sort.value];rows=[...report.rows].sort((a,b)=>(v(b)??-1)-(v(a)??-1));const seen=report.rows.map(r=>r.views).filter(x=>x!=null).sort((a,b)=>a-b);
  const mid=seen.length?seen[Math.floor(seen.length/2)]:null;
  out.replaceChildren(el('p','hint','@'+report.me+' · read '+new Date(report.time).toLocaleString()+(mid!=null?' · a normal video of yours gets about '+n(mid)+' views':'')),table(['#','Video','Date','Views','Likes','Comments','Likes per 100 views'],rows.map((r,i)=>[i+1,link(r.url,r.text||'Open video'),day(r.time),n(r.views),n(r.likes),n(r.comments),rate(r)==null?'—':rate(r).toFixed(1)]),[3,4,5,6]));
 };
 sort.onchange=paint;save.onclick=()=>csv('aurora-tiktok-videos.csv',['date','video','link','views','likes','comments','shares','likes per 100 views'],rows.map(r=>[r.time?new Date(r.time).toISOString().slice(0,10):'',r.text,r.url,r.views??'',r.likes??'',r.comments??'',r.shares??'',rate(r)==null?'':rate(r).toFixed(1)]));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.report)paint();});paint();
}

// ---- Never touch ----
{
 const box=page('never','🛡 \u00a0 Never touch','Never touch'),save=button('neverSave','Save list','primary'),out=el('p','hint'),F={friends:'Friends',customers:'Customers',competitors:'Competitors'},areas={};out.id='neverNote';out.setAttribute('role','status');
 box.append(el('p','hint','Aurora always skips these accounts, in every task: no likes, follows, unfollows or comments. One username per line.'));
 for(const [k,t] of Object.entries(F)){const l=el('label',null,t),a=el('textarea');a.id='never_'+k;a.rows=4;a.placeholder='@username';l.htmlFor=a.id;areas[k]=a;box.append(l,a);}
 box.append(save,out);
 const names=t=>t.split(/[\s,]+/).filter(Boolean),check=()=>{const good=new Set(),bad=[];for(const a of Object.values(areas))for(const x of names(a.value)){try{good.add(AuroraEngine.profile(x));}catch{bad.push(x);}}return{good,bad};};
 save.onclick=async()=>{const {good,bad}=check();if(bad.length){out.textContent='⚠ Not saved. These are not TikTok usernames: '+bad.slice(0,5).join(', ');return;}await set({neverList:Object.fromEntries(Object.entries(areas).map(([k,a])=>[k,names(a.value).map(x=>'@'+AuroraEngine.profile(x)).join('\n')]))});await load();out.textContent='✓ Saved. Aurora leaves '+good.size+' account'+(good.size===1?'':'s')+' alone.';};
 const load=async()=>{const {neverList={}}=await get('neverList');for(const [k,a] of Object.entries(areas))a.value=neverList[k]||'';};load();
}

// ---- Real actions: what, when, on which account ----
{
 const box=el('div'),head=el('div','card-head'),save=button('actionsCsv','Download actions CSV'),wipe=button('actionsClear','Clear'),span=el('span'),out=el('div');box.id='actions';out.id='actionsOut';span.append(save,' ',wipe);head.append(el('h2',null,'What Aurora really did'),span);
 box.append(head,el('p','hint','Every real like, follow, unfollow and comment since version 1.4.0. Previews are not in this list. It stays in this browser.'),out);$('history').prepend(box);
 const WORD={like:'Like',follow:'Follow',unfollow:'Unfollow',comment:'Comment'};let log=[];
 const paint=async()=>{log=(await get('actionLog')).actionLog||[];save.disabled=wipe.disabled=!log.length;out.replaceChildren(log.length?table(['When','What','Account','Comment','Result'],log.slice(-200).reverse().map(x=>[new Date(x.t).toLocaleString(),WORD[x.act]||x.act,x.url?link(x.url,'@'+x.user):'@'+x.user,x.comment||'',x.result])):el('p','hint','No real actions yet.'));};
 save.onclick=()=>csv('aurora-tiktok-actions.csv',['time','action','account','link','comment','result','done from'],log.map(x=>[new Date(x.t).toISOString(),WORD[x.act]||x.act,x.user,x.url,x.comment,x.result,x.me]));
 wipe.onclick=()=>twice(wipe,'Click again to clear',()=>set({actionLog:[]}));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.actionLog)paint();});paint();
}
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.own)for(const f of lines)f();});for(const f of lines)f();
})();
