// Real clicks on a fake TikTok, in English and in Spanish: preview → tick the list → "Do these". Also what happens when TikTok shows a warning.
// Runs the extension from source with the license check switched off in a temporary copy.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..');let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
const PARTS=['like-en','like-es','comment-en','comment-es','follow-es','warning-en'],part=process.argv[2],[what,lang]=(part||'').split('-');
const ES={Follow:'Seguir',Following:'Siguiendo',Post:'Publicar'};
const L=s=>lang==='es'?(ES[s]||s):s;const A='https://www.tiktok.com/@';
const WARN='<div role="dialog"><h2>Try Again Later</h2><p>Too many attempts.</p><button>OK</button></div>';
const doc=(b,s='')=>`<!doctype html><html lang="${lang}"><body><a data-e2e="profile-icon" href="/@me.test">me</a><main style="min-height:900px">${b}</main><script>const hit=t=>fetch('/hit/'+t);${s}</script></body></html>`;
const post=(who,id)=>doc(`<div data-e2e="browse-video-container"><div><a data-e2e="browse-username" href="/@${who}">${who}</a><button>${L('Follow')}</button></div><div data-e2e="browse-video-desc">Text of ${id}</div><button id="lk" aria-pressed="${id==='222'}"><span data-e2e="browse-like-icon"><svg width="20" height="20"></svg></span></button><div data-e2e="comment-input"><div contenteditable="true" role="textbox" id="cb" style="min-height:20px"></div></div><button data-e2e="comment-post" id="po">${L('Post')}</button><div id="rows"></div></div>${what==='like'?`<div class="next"><a data-e2e="browse-username" href="/@${who}">${who}</a><button aria-pressed="false" onclick="hit('like/WRONG')"><span data-e2e="browse-like-icon"><svg width="20" height="20"></svg></span></button></div>`:''}`,
 `document.getElementById('lk').onclick=e=>{hit('like/${id}');${what==='warning'?`document.body.insertAdjacentHTML('beforeend',${JSON.stringify(WARN)});`:`const b=document.getElementById('lk');b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');`}};
 document.getElementById('po').onclick=()=>{const a=document.getElementById('cb');hit('comment/${id}/'+encodeURIComponent(a.textContent));document.getElementById('rows').insertAdjacentHTML('beforeend','<div><div data-e2e="comment-username-1"><a href="/@me.test">me.test</a></div><span data-e2e="comment-level-1">'+a.textContent+'</span></div>');a.textContent='';};`);
const profile=who=>doc(`<div data-e2e="user-page"><h1 data-e2e="user-title">${who}</h1><button id="fo">${L(who==='friend.one'?'Following':'Follow')}</button></div>`,`document.getElementById('fo').onclick=e=>{hit('follow/${who}');e.target.textContent='${L('Following')}';};`);
const url=id=>A+'owner.one/video/'+id;
if(!part)Promise.all(PARTS.map(n=>new Promise(done=>{let out='';const t0=Date.now(),c=spawn(process.execPath,[__filename,n],{env:process.env});c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('close',code=>{console.log('== '+n+' '+Math.round((Date.now()-t0)/1000)+'s\n'+out);done(code);});}))).then(c=>process.exit(c.some(x=>x!==0)?1:0));
else (async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aurora-live-')),ext=path.join(tmp,'ext');fs.mkdirSync(ext);
 for(const f of fs.readdirSync(ROOT))if(/\.(js|html|css|json)$/.test(f)||f==='icons')fs.cpSync(path.join(ROOT,f),path.join(ext,f),{recursive:true});
 const lic=path.join(ext,'license-config.js');fs.writeFileSync(lic,fs.readFileSync(lic,'utf8').replace(/"enforce":\s*true/,'"enforce": false'));
 const ctx=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:1000},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  const hits=[];await ctx.route('https://www.tiktok.com/**',r=>{const p=decodeURIComponent(new URL(r.request().url()).pathname);if(p.startsWith('/hit/')){hits.push(p.slice(5));return r.fulfill({body:'ok'});}const m=p.match(/^\/@([\w.]+)\/video\/(\d+)/);return r.fulfill({contentType:'text/html; charset=utf-8',body:m?post(m[1],m[2]):p==='/'?doc(''):profile(p.slice(2))});});
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker'),d=await ctx.newPage();await d.goto(`chrome-extension://${sw.url().split('/')[2]}/dashboard.html`);
  const job=()=>d.evaluate(async()=>(await chrome.storage.local.get('job')).job);
  const until=async(s,live)=>{for(let i=0;i<150;i++){const j=await job();if(live&&j?.config.dry){await d.waitForTimeout(300);continue;}if(j&&j.status===s)return j;if(j&&['paused','stopped'].includes(j.status)&&j.status!==s)throw Error(j.status+': '+j.message+await d.evaluate(()=>AuroraReport.build(60)));await d.waitForTimeout(300);}throw Error('no '+s);};
  const form={action:{like:'like',warning:'like',comment:'comment',follow:'follow'}[what],mode:what==='follow'?'users':'posts',target:what==='follow'?'ann.a\nfriend.one\nbob.b':[url('111'),url('222'),url('333')].join('\n')};
  await d.selectOption('#action',form.action);await d.selectOption('#mode',form.mode);await d.fill('#target',form.target);if(what==='comment')await d.fill('#comment','Que bonito');
  await d.evaluate(()=>{document.getElementById('secPace').open=true;});await d.fill('#delay','5');await d.click('#start');
  let j=await until('completed');check('the preview sent nothing',hits.length===0);const lines=await d.locator('#approveList .apRow').count();
  check('the list shows what would be done: '+j.items.length,j.items.length===(what==='comment'?3:2)&&lines===j.items.length);
  if(what!=='follow')check('each line names the post',/@owner.one’s video “Text of 111” \(111\)/.test(await d.innerText('#approveList')));
  if(what!=='warning')await d.locator('#approveList input[type=checkbox]').last().uncheck();if(what==='comment'){await d.locator('#approveList input[type=checkbox]').nth(1).uncheck();await d.locator('#approveList input[type=text]').first().fill('Me encanta');}
  await d.click('#approveGo');check('the risk notice comes first',await d.isVisible('#riskBox')&&!await d.evaluate(async()=>(await chrome.storage.local.get('job')).job.config.dry===false));
  await d.click('#riskOk');check('and the button asks for a second click',/Click again/.test(await d.innerText('#approveGo')));await d.click('#approveGo');
  if(what==='warning'){
   j=await until('stopped',true);check('a warning ends the task after the first click',hits.join()==='like/111'&&/restricted this action/.test(j.message));await d.bringToFront();await d.waitForTimeout(300);
   check('the studio says why and until when',/TikTok restricted this account/.test(await d.innerText('#holdBar'))&&/off until/.test(await d.innerText('#holdText')));
   const r=await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'like',mode:'posts',target:'https://www.tiktok.com/@owner.one/video/333',perUser:1,limit:1,scanLimit:1,delay:5,maxAge:0,dailyCap:0,dry:false}}));check('new live tasks are refused',!r.ok&&/keeps live tasks off/.test(r.error));
  }else{
   j=await until('completed',true);const want={like:'like/111',comment:'comment/111/Me encanta',follow:'follow/ann.a'}[what];check('exactly the ticked line was done, once: '+hits.join(),hits.join()===want);
   const s=await d.evaluate(()=>chrome.storage.local.get(['daily','slowStart']));check('it is confirmed and counted, and slow start began',j.done===1&&j.counts[form.action]===1&&s.daily.count===1&&s.slowStart.start>0);
  }
  console.log(passed+' live checks passed');
 }finally{await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
