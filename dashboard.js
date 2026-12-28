const $=id=>document.getElementById(id); const fields=['action','comment','commentMany','scanLimit','mode','target','perUser','limit','delay','maxAge','dailyCap','exclude','dry','videos','words','skipPrivate','skipNoPhoto','skipNoVideos','maxFollowers'];
const hints={users:'Separate usernames with commas or new lines.',followers:'One username. Loads available accounts from the follower dialog up to the discovery limit.',following:'One username. Loads available accounts from the following dialog up to the discovery limit.',commenters:'Paste a TikTok video or photo URL. Reads who commented, without the owner of the video.',explore:'Works down TikTok’s Explore page: opens the first video and moves to the next one. No target needed. (The personal For You page is not used because it cannot be read safely.)',hashtag:'Enter one #hashtag, its TikTok /tag/ URL, or a TikTok discover page link.',posts:'Paste TikTok video or photo URLs, separated by commas or new lines.'};
function settings(){return Object.fromEntries(fields.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value]));}
let licenseOk=true,jobActive=false;const canRun=()=>licenseOk||$('dry').checked,refreshStart=()=>{$('start').disabled=jobActive||!canRun();};
function notice(s){$('notice').textContent=s;}
async function send(action,data={}){try{const r=await chrome.runtime.sendMessage({action,...data});if(!r?.ok)throw Error(r?.error||'No response');notice(r.message||'Saved.');await render();return true;}catch(e){notice(e.message);return false;}}
const DISCOVERY=['followers','following','commenters','likers','hashtag','location','explore'],PROFILE_POSTS=['users','followers','following','commenters','likers'];
function updateForm(){
 const action=$('action').value,unfollow=action==='unfollow',post=['like','comment','followlike'].includes(action);
 for(const option of $('mode').options)option.disabled=unfollow&&option.value!=='users';
 if(unfollow)$('mode').value='users';
 const mode=$('mode').value;
 $('commentGroup').hidden=action!=='comment';$('comment').required=action==='comment';
 {const cm=$('comment'),many=$('commentMany').checked;cm.dataset.max=cm.dataset.max||cm.maxLength;cm.maxLength=many?6000:+cm.dataset.max;cm.placeholder=many?'One comment per line — for example:\nLove this!\nSuch a great shot\nThanks for sharing':'Write the exact comment you want posted';const h=$('commentGroup').querySelector('.hint');h.dataset.one=h.dataset.one||h.textContent;h.textContent=many?'Each post gets one of the comments above (one per line), chosen at random. Aurora still attempts at most one comment per post.':h.dataset.one;}
 $('actionHint').textContent=({like:'Likes eligible videos. Preview first.',follow:'Follows discovered accounts, or the authors of discovered videos.',followlike:'Follows each account and likes its videos. From a list of videos (hashtag or links) it likes each video and follows its author.',unfollow:'Only usernames you explicitly enter will be unfollowed.',comment:'Posts your exact comment on eligible videos. Preview first.'})[action];
 $('hint').textContent=unfollow?'Exact usernames you already follow, separated by commas or new lines.':hints[mode];
 // Hide what this action and source do not use (values are kept, so switching back restores them).
 document.querySelector('label[for="mode"]').hidden=unfollow;$('mode').hidden=unfollow;
 $('perUser').parentElement.hidden=!(post&&PROFILE_POSTS.includes(mode));
 $('scanGroup').hidden=unfollow||!DISCOVERY.includes(mode);
 if($('maxAge').type!=='hidden')$('maxAge').parentElement.hidden=!post;
 if($('videosRow'))$('videosRow').hidden=!post;
 if($('locLink'))$('locLink').hidden=unfollow||mode!=='location';
 document.querySelector('label[for="target"]').textContent=unfollow?'Usernames to unfollow':'Target';
 document.querySelector('label[for="perUser"]').textContent=action==='comment'?'Videos to comment on per profile':'Videos to like per profile';
 $('wordsRow').hidden=unfollow||mode!=='commenters';for(const k of ['skipPrivate','skipNoPhoto','skipNoVideos'])$(k).closest('label').hidden=unfollow;$('maxFollowers').parentElement.hidden=$('filterHint').hidden=unfollow;
 paintMode();
 {const ex=!unfollow&&mode==='explore';$('target').hidden=ex;document.querySelector('label[for="target"]').hidden=ex;$('target').required=!ex;}
 $('target').placeholder=({hashtag:'#travel, a hashtag URL or a discover link',posts:'Video URLs',commenters:'A video URL'})[mode]||'@username, one or more usernames';
}
$('mode').onchange=()=>{disarm();updateForm();};$('commentMany').addEventListener('change',()=>{disarm();updateForm();});$('action').onchange=()=>{disarm();updateForm();rememberForm();};
let armed=null;
const startLabel=()=>$('dry').checked?'✦ Start preview':'✦ Start live task';
function disarm(){clearTimeout(armed);armed=null;$('start').textContent=startLabel();}
// Always-visible reminder of whether the next run is a harmless preview or a real, live run.
let liveTimer=null;
function paintMode(){
 const bar=$('modeBar'),dry=$('dry').checked;bar.className='modebar '+(dry?'mode-preview':'mode-live');bar.textContent='';
 // Preview stays on screen as a standing reminder. The LIVE notice is shown for 2 seconds after switching, then tucks away (the start button keeps saying "Start live task").
 clearTimeout(liveTimer);bar.hidden=false;if(!dry)liveTimer=setTimeout(()=>{if(!$('dry').checked)bar.hidden=true;},2000);
 const msg=document.createElement('span'),b=document.createElement('b');
 if(dry){b.textContent='👁 PREVIEW MODE';msg.append(b,' — Aurora only checks what it could do. Nothing will be liked, commented, followed or unfollowed.');}
 else{b.textContent='⚡ LIVE MODE';msg.append(b,' — Aurora will perform real actions on your account.');}
 const btn=document.createElement('button');btn.type='button';btn.textContent=dry?'Switch to live':'Back to preview';btn.onclick=()=>{$('dry').checked=!$('dry').checked;disarm();paintMode();rememberForm();};
 bar.append(msg,btn);if(!armed)$('start').textContent=startLabel();
}
$('dry').addEventListener('change',()=>{disarm();paintMode();refreshStart();});
$('task').onsubmit=async e=>{e.preventDefault();if(!canRun()){notice('Live tasks need a license key. Preview works without one — or add your key above (free 3-day trial, no card needed).');$('licKey')?.focus();return;}const config=settings();
 if(!config.dry&&!armed){
  $('start').textContent='⚠ Confirm live '+(config.action==='followlike'?'follow + like':config.action)+' task';
  notice('Live mode: this will really '+(config.action==='followlike'?'follow and like':config.action)+' (limit '+config.limit+', target: '+config.target+(config.action==='comment'?', comment: '+(config.commentMany?'a different one of your '+String(config.comment).split(/\r?\n/).filter(x=>x.trim()).length+' comments on each post':config.comment):'')+'). Click the button again within 15 seconds to confirm, or tick Preview only to cancel.');
  armed=setTimeout(()=>{disarm();notice('Live confirmation expired. Nothing was started.');},15000);return;
 }
 disarm();$('start').disabled=true;notice('Starting… opening your TikTok task tab.');const ok=await send('start',{config});await render();
 // The task runs in the site tab, so the small popup is no longer needed: close it.
 if(ok&&document.body.classList.contains('popup'))setTimeout(()=>window.close(),700);};
$('save').onclick=()=>send('save',{config:settings()});
for(const action of ['pause','resume','stop'])$(action).onclick=()=>send(action);$('bannerResume').onclick=()=>send('resume');$('bannerStop').onclick=()=>send('stop');
$('theme').onclick=async()=>{document.body.classList.toggle('dark');await chrome.storage.local.set({dark:document.body.classList.contains('dark')});};
function tab(name){for(const k of ['studio','history','debug']){$(k).hidden=k!==name;$(k+'Tab').classList.toggle('selected',k===name);}if(name==='debug'){renderDebug();ui.debugSeen=Date.now();saveUi();$('debugDot').hidden=true;}}
$('historyTab').onclick=()=>tab('history');$('studioTab').onclick=()=>tab('studio');$('debugTab').onclick=()=>tab('debug');
async function renderDebug(){$('debugText').textContent=await AuroraReport.build(300);}
async function copyReport(button,label,lines){const text=await AuroraReport.build(lines);try{await navigator.clipboard.writeText(text);notice('Report copied. Paste it into your message.');button.textContent='Copied ✓';}catch{notice('Could not copy automatically: open the Debug log tab, select the text and copy it.');}setTimeout(()=>{button.textContent=label;},2500);}
$('debugCopy').onclick=()=>copyReport($('debugCopy'),'Copy report',300);
$('bannerCopy').onclick=()=>copyReport($('bannerCopy'),'Copy error report',120);
$('debugSave').onclick=async()=>{const url=URL.createObjectURL(new Blob([await AuroraReport.build(1500)],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='aurora-debug-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('debugClear').onclick=async()=>{const b=$('debugClear');if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Click again to clear';setTimeout(()=>{b.dataset.sure='';b.textContent='Clear';},4000);return;}b.dataset.sure='';b.textContent='Clear';await chrome.storage.local.set({debugLog:[]});await renderDebug();};
const walkOf=()=>null;
const doneNow=job=>job?.done??job?.liked??0;
let wasActive=false;
// Live stays selected across action changes; it returns to Preview only once the live task has finished or been stopped.
function backToPreviewIfDone(st,job){
 const active=['running','paused'].includes(st);
 if(wasActive&&['completed','stopped'].includes(st)&&job?.config?.dry===false&&!$('dry').checked){$('dry').checked=true;disarm();paintMode();rememberForm();notice('Task finished — back to Preview mode.');}
 wasActive=active;
}
async function render(){if(!$('debug').hidden)renderDebug();const {job,history=[],debugLog=[],daily}=await chrome.storage.local.get(['job','history','debugLog','daily']);const st=job?.status||'ready';backToPreviewIfDone(st,job);document.body.dataset.status=st;document.title=(st==='paused'?'🔔 Needs you · ':st==='running'?'● Running · ':st==='completed'?'✓ Done · ':'')+'Aurora';
 const banner=$('banner'),bad=st==='paused',good=st==='completed';banner.hidden=!(bad||good);banner.classList.toggle('ok',good);
 if(bad||good){$('bannerTitle').textContent=bad?'🔔 Aurora paused — it needs you':(job.config?.dry?'👁 Preview complete — nothing was sent':'✓ Session complete');$('bannerText').textContent=(good&&job.config?.dry?'This was only a preview: nothing was sent. '+(job.items?.length?'Check the list below and press its button to do only what you ticked. ':'To run it for real, untick “Preview only” and start again. '):'')+(job.message||'');$('bannerResume').hidden=!bad;$('bannerStop').hidden=!bad;$('bannerCopy').hidden=!bad;}
 $('liked').textContent=job?.done??job?.liked??0;$('skipped').textContent=job?.skipped||0;$('todayN').textContent=daily?.day===new Date().toDateString()?(daily.count||0):0;$('status').textContent=job?.status||'Ready';$('message').textContent=(job?.config?.dry&&job?.status&&job.status!=='ready'?'👁 Preview run — nothing was sent. ':'')+(job?.message||'Your next session starts here.');$('progress').max=Number(job?.config?.limit)||10;{const left=job?.queue?.length||0,secs=left*(Number(job?.config?.delay)||20)*1.2,active=['running','paused'].includes(job?.status);$('eta').textContent=active&&left?`${left} step${left===1?'':'s'} left · about ${secs<90?'1':Math.round(secs/60)} min`:'';}$('progress').value=job?.done??job?.liked??0;paintLive(job);jobActive=['running','paused'].includes(job?.status);refreshStart();$('pause').disabled=job?.status!=='running';$('resume').disabled=job?.status!=='paused';$('stop').disabled=!['running','paused'].includes(job?.status);renderEvents(history);paintNav(job,history,debugLog);}
$('clearHistory').onclick=async()=>{if($('clearHistory').dataset.sure!=='1'){$('clearHistory').dataset.sure='1';$('clearHistory').textContent='Click again to clear';setTimeout(()=>{$('clearHistory').dataset.sure='';$('clearHistory').textContent='Clear history';},4000);return;}$('clearHistory').dataset.sure='';$('clearHistory').textContent='Clear history';await chrome.storage.local.set({history:[]});await render();};$('export').onclick=async()=>{const {history=[]}=await chrome.storage.local.get('history');const cell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};const csv=['time,event,url',...history.map(e=>[new Date(e.time).toISOString(),e.message,e.url].map(cell).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='aurora-tiktok-history.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
(async()=>{const {config:saved,draft,dark,ui:savedUi}=await chrome.storage.local.get(['config','draft','dark','ui']);Object.assign(ui,savedUi||{});
 // 1.3.0: the daily limit is on by default. A 0 remembered from before was the old default, so it becomes 30 once; after that 0 is respected.
 if(!ui.capOn){ui.capOn=true;saveUi();for(const [k,v] of [['draft',draft],['config',saved]])if(v&&Number(v.dailyCap||0)===0){v.dailyCap=30;await chrome.storage.local.set({[k]:v});}}
 if(ui.debugSeen===undefined){ui.debugSeen=Date.now();saveUi();}$('secPace').open=!!ui.secPace;$('secAdv').open=!!ui.secAdv;initFirstRun();const config=draft||saved;if(config)for(const k of fields){if(config[k]!==undefined){if($(k).type==='checkbox')$(k).checked=config[k];else $(k).value=config[k];}}$('dry').checked=draft?.dry!==false;$('dry').disabled=false;document.body.classList.toggle('dark',dark===true);$('mode').onchange();await render();})();chrome.storage.onChanged.addListener(async changes=>{await render();if(changes?.job?.newValue?.message)notice(changes.job.newValue.message);});window.addEventListener('unhandledrejection',e=>notice('Extension error: '+(e.reason?.message||e.reason)));document.querySelectorAll('input,textarea,select').forEach(el=>el.addEventListener('input',()=>{if(armed)disarm();}));document.querySelectorAll('input,textarea,select').forEach(el=>el.addEventListener('invalid',()=>notice('Check the highlighted field: '+el.id),true));
// ---- Remembered form, reset and named setups ---------------------------------------------------------------
const DEFAULTS=settings();
function applyFields(c){for(const k of fields){if(c?.[k]===undefined)continue;if($(k).type==='checkbox')$(k).checked=!!c[k];else $(k).value=c[k];}$('dry').checked=true;updateForm();}
let draftTimer=null;
function rememberForm(){clearTimeout(draftTimer);draftTimer=setTimeout(()=>chrome.storage.local.set({draft:settings()}).catch(()=>{}),250);}
document.querySelectorAll('#task input,#task textarea,#task select').forEach(el=>{el.addEventListener('input',rememberForm);el.addEventListener('change',rememberForm);});
const sure={};
function twice(btn,label,run){if(sure[btn.id]){clearTimeout(sure[btn.id].t);btn.textContent=sure[btn.id].text;delete sure[btn.id];return run();}sure[btn.id]={text:btn.textContent,t:setTimeout(()=>{btn.textContent=sure[btn.id]?.text||btn.textContent;delete sure[btn.id];},5000)};btn.textContent=label;}
async function getPresets(){return (await chrome.storage.local.get('presets')).presets||{};}
async function renderPresets(keep){const p=await getPresets(),sel=$('presetList'),names=Object.keys(p).sort((a,b)=>a.localeCompare(b));sel.textContent='';const first=document.createElement('option');first.value='';first.textContent=names.length?'— choose a saved setup —':'— no saved setups yet —';sel.append(first);for(const n of names){const o=document.createElement('option');o.value=n;o.textContent=n;sel.append(o);}if(keep&&p[keep])sel.value=keep;}
$('presetSave').onclick=async()=>{const name=$('presetName').value.trim();if(!name){notice('Type a name for this setup first.');return;}const p=await getPresets();const run=async()=>{p[name]=settings();await chrome.storage.local.set({presets:p});await renderPresets(name);$('presetName').value='';notice('Saved setup “'+name+'”.');};if(p[name])twice($('presetSave'),'Click again to overwrite “'+name+'”',run);else await run();};
$('presetLoad').onclick=async()=>{const n=$('presetList').value;if(!n){notice('Choose a saved setup first.');return;}const p=await getPresets();if(!p[n]){notice('That setup no longer exists.');await renderPresets();return;}applyFields(p[n]);rememberForm();notice('Loaded “'+n+'”. Preview only is on — untick it to run live.');};
$('presetDelete').onclick=async()=>{const n=$('presetList').value;if(!n){notice('Choose a saved setup first.');return;}twice($('presetDelete'),'Click again to delete',async()=>{const p=await getPresets();delete p[n];await chrome.storage.local.set({presets:p});await renderPresets();notice('Deleted “'+n+'”.');});};
$('presetRename').onclick=async()=>{const n=$('presetList').value,to=$('presetName').value.trim();if(!n){notice('Choose a saved setup first.');return;}if(!to){notice('Type the new name in the name box.');return;}const p=await getPresets();if(p[to]&&to!==n){notice('A setup named “'+to+'” already exists.');return;}p[to]=p[n];if(to!==n)delete p[n];await chrome.storage.local.set({presets:p});await renderPresets(to);$('presetName').value='';notice('Renamed to “'+to+'”.');};
// Factory reset of the form: every field back to its default (Preview only on, target/comment/exclude empty), and the remembered draft AND the last-started config forgotten so nothing comes back on reopen. Saved setups and history are kept.
$('reset').onclick=()=>twice($('reset'),'Click again to erase all fields',async()=>{
 clearTimeout(draftTimer);disarm();
 applyFields(DEFAULTS);$('dry').checked=true;$('presetName').value='';$('presetList').value='';
 updateForm();paintMode();
 await chrome.storage.local.remove(['draft','config']);
 notice('Form reset to factory defaults: Preview only is on and the target, comment and other fields are cleared. Saved setups and history were kept.');
});
try{document.querySelectorAll('header .badge').forEach(b=>{b.textContent='✦ v'+chrome.runtime.getManifest().version+' · Preview + live actions';});}catch{}

// ================= Navigation upgrades =================
const ui={};
function saveUi(){try{chrome.storage.local.set({ui}).catch(()=>{});}catch{}}
const ACTION_NAMES={like:'Like',follow:'Follow',followlike:'Follow + like',unfollow:'Unfollow',comment:'Comment on'};
const targetList=()=>[...new Set($('target').value.split(/[,\n]+/).map(s=>s.trim()).filter(Boolean))];

// ---- one-line summary above Start, plus the collapsed-section captions ----
function paintSummary(){
 const dry=$('dry').checked,action=$('action').value,mode=$('mode').value,n=mode==='explore'&&action!=='unfollow'?1:targetList().length;
 const perUser=Number($('perUser').value)||1,limit=Number($('limit').value)||1,delay=Number($('delay').value)||20,cap=Number($('dailyCap').value)||0;
 const post=['like','comment','followlike'].includes(action),perTarget=post&&PROFILE_POSTS.includes(mode),discover=action!=='unfollow'&&DISCOVERY.includes(mode);
 const steps=n?Math.min(limit,perTarget&&!discover?n*perUser:discover?limit:n):0,secs=Math.round(steps*delay*1.2+n*6);
 const eta=!steps?'':secs<100?'about 1–2 min':'about '+Math.round(secs/60)+' min';
 const el=$('startSummary');el.className='summary '+(dry?'is-preview':'is-live');el.textContent='';
 const tag=document.createElement('b');tag.textContent=dry?'PREVIEW':'LIVE';
 el.append(tag,' · '+ACTION_NAMES[action]+' '+(n?n+' target'+(n===1?'':'s'):'—  add a target to begin')+(n&&perTarget&&!discover?' · up to '+perUser+' each':'')+(n&&discover?' · up to '+limit+' actions':'')+' · every ~'+delay+'s'+(eta?' · '+eta:''));
 $('paceSum').textContent=(perTarget&&!discover?perUser+' per target · ':'')+'limit '+limit+' · every '+delay+'s · cap '+(cap>0?cap:'off');
 const ex=$('exclude').value.split(/[,\n]+/).map(s=>s.trim()).filter(Boolean).length;{const on=['skipPrivate','skipNoPhoto','skipNoVideos'].filter(k=>$(k).checked).length+(Number($('maxFollowers').value)>0)+(Number($('maxAge').value)>0);$('advSum').textContent=[on?on+' filter'+(on===1?'':'s'):'',ex?'excluding '+ex:''].filter(Boolean).join(' · ')||'none set';}
}
{const base=updateForm;updateForm=function(){base();paintSummary();};}
{const base=paintMode;paintMode=function(){base();paintSummary();};}
$('task').addEventListener('input',paintSummary);$('task').addEventListener('change',paintSummary);
// Ctrl/Cmd + Enter starts the task from anywhere in the form.
$('task').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();$('start').click();}});
// remembered open/closed state of the collapsible sections
for(const [id,key] of [['secPace','secPace'],['secAdv','secAdv']])$(id).addEventListener('toggle',()=>{ui[key]=$(id).open;saveUi();});

// ---- sidebar badges ----
function paintNav(job,history,debugLog){
 const st=job?.status,dot=$('studioDot');dot.hidden=!['running','paused'].includes(st);dot.className='tabdot '+(st==='paused'?'warn':'pulse');dot.title=st==='paused'?'Task paused — needs you':'Task running';
 const n=history.length;$('historyCount').hidden=!n;$('historyCount').textContent=n>999?'999+':String(n);
 const errs=debugLog.filter(e=>e.l==='error'&&e.t>(ui.debugSeen||0)).length;$('debugDot').hidden=!errs||!$('debug').hidden;$('debugDot').title=errs+' new error'+(errs===1?'':'s');
}

// ---- activity history: filters + search ----
let histFilter='all',histQuery='',lastHistory=[];
function classify(msg){const m=String(msg||'');if(/^Skipped/i.test(m))return'skipped';if(/paused|failed|error|cannot|could not|unavailable|interrupted|restricted|stopped|captcha|challenge/i.test(m))return'problem';return'done';}
const ICON={done:'✓',skipped:'↷',problem:'⚠'};
function renderEvents(history){
 lastHistory=history;const q=histQuery.trim().toLowerCase();
 const rows=history.slice(-400).reverse().filter(e=>(histFilter==='all'||classify(e.message)===histFilter)&&(!q||String(e.message).toLowerCase().includes(q)||String(e.url||'').toLowerCase().includes(q))).slice(0,200);
 $('events').replaceChildren(...(rows.length?rows:[Object.assign(document.createElement('div'),{className:'hint',textContent:history.length?'Nothing matches this filter.':'No activity yet.'})]).map(e=>{
  if(!e.time)return e;
  const k=classify(e.message),d=document.createElement('div');d.className='event k-'+k;
  const ic=document.createElement('span');ic.className='ic';ic.textContent=ICON[k];d.append(ic,new Date(e.time).toLocaleString()+' · '+e.message);
  if(e.url){const a=document.createElement('a');a.href=e.url;a.target='_blank';a.rel='noreferrer';a.textContent=' Open post';d.append(a);}return d;}));
}
document.querySelectorAll('#histTools .chip').forEach(b=>b.onclick=()=>{histFilter=b.dataset.f;document.querySelectorAll('#histTools .chip').forEach(x=>x.classList.toggle('on',x===b));renderEvents(lastHistory);});
$('histSearch').addEventListener('input',()=>{histQuery=$('histSearch').value;renderEvents(lastHistory);});

// ---- Live session card: where we are, countdown, per-target list, skip ----
let lastJob=null;
function paintLive(job){
 lastJob=job;const list=$('targetList');list.textContent='';
 const canSkip=job?.status==='paused'&&(job.queue?.length||0)>0;$('skipTarget').hidden=!canSkip;$('bannerSkip').hidden=!canSkip;
 if(!job||!job.total){$('nowline').textContent='';tickNow();return;}
 const row=(sym,cls,text)=>{const d=document.createElement('div'),s=document.createElement('span'),t=document.createElement('span');s.className='st';s.textContent=sym;t.textContent=text;if(cls)d.className=cls;d.append(s,t);list.append(d);};
 for(const f of (job.finished||[]).slice(-5))row(f.state==='done'?'✓':'↷',f.state==='done'?'':'skp',f.label+(f.n?' · '+f.n+' done':'')+(f.note?' · '+f.note:''));
 const q=[...new Set((job.queue||[]).map(s=>s.label).filter(Boolean))],active=['running','paused'].includes(job.status);
 if(active&&q[0])row(job.status==='paused'?'⏸':'▶','cur',q[0]);
 for(const l of q.slice(1,4))row('○','upc',l);
 if(q.length>4)row('…','more','+'+(q.length-4)+' more');
 tickNow();
}
function tickNow(){
 const job=lastJob,el=$('nowline');if(!job||!['running','paused','completed'].includes(job.status)){el.textContent='';return;}
 const total=job.total||0,idx=total?Math.min((job.finished?.length||0)+1,total):0,label=job.queue?.[0]?.label,left=job.queue?.length||0,w=walkOf(job);
 const lead=(idx?'Target '+idx+' of '+total+' · ':'')+(label?label+' · ':''),part=doneNow(job)+'/'+(job.config?.limit||'?')+' done'+(left?' · '+left+' step'+(left===1?'':'s')+' left':'');
 if(job.status==='running'){const s=Math.max(0,Math.round((Math.max(job.nextAt||0,w?.until||0)-Date.now())/1000));el.textContent='▶ '+lead+(w?.n?'post '+w.n+'/'+w.max+' · ':'')+(s?(w?.until>Date.now()?'next post in ':'next in ')+s+'s · ':'working… · ')+part;}
 else if(job.status==='paused')el.textContent='⏸ Paused · '+lead+part;
 else el.textContent='Finished '+(job.finished?.length||0)+' of '+(job.total||0)+' targets';
}
setInterval(tickNow,1000);
$('skipTarget').onclick=()=>send('skipTarget');$('bannerSkip').onclick=()=>send('skipTarget');

// ---- saved setups: summary line + update in place ----
function describePreset(c){if(!c)return'';const act=ACTION_NAMES[c.action]||c.action,t=String(c.target||'').split(/[,\n]+/).map(s=>s.trim()).filter(Boolean);return act+' · '+t.length+' target'+(t.length===1?'':'s')+(t.length?' ('+t.slice(0,2).join(', ')+(t.length>2?'…':'')+')':'')+' · limit '+c.limit+' · every '+c.delay+'s';}
async function paintPresetInfo(){const n=$('presetList').value,p=await getPresets();$('presetInfo').textContent=n&&p[n]?describePreset(p[n]):'';$('presetUpdate').disabled=!n;}
$('presetList').addEventListener('change',paintPresetInfo);
{const base=renderPresets;renderPresets=async function(keep){await base(keep);await paintPresetInfo();};}
renderPresets($('presetList').value);
$('presetUpdate').onclick=async()=>{const n=$('presetList').value;if(!n){notice('Choose a saved setup first.');return;}twice($('presetUpdate'),'Click again to overwrite “'+n+'”',async()=>{const p=await getPresets();p[n]=settings();await chrome.storage.local.set({presets:p});await renderPresets(n);notice('Updated setup “'+n+'” with the current form.');});};

// ---- first-run checklist ----
async function initFirstRun(){
 if(ui.firstRunDone)return;$('firstRun').hidden=false;
 try{if(chrome.tabs?.query){const tabs=await chrome.tabs.query({url:'https://www.tiktok.com/*'}),ok=tabs.length>0,s=$('frTabState');s.textContent=ok?'✓ found':'✗ none open yet — Aurora will open one';s.className=ok?'okmark':'nomark';}}catch{}
}
$('firstRunOk').onclick=()=>{ui.firstRunDone=true;saveUi();$('firstRun').hidden=true;};
paintSummary();

// ================= License =================
async function paintLicense(){
 const bar=$('licenseBar');if(!bar||typeof AuroraLicense==='undefined'||!AuroraLicenseConfig.enforce){licenseOk=true;if(bar)bar.hidden=true;return;}
 let st;try{st=await AuroraLicense.check();}catch(e){st={allowed:false,status:'error',message:e.message};}
 licenseOk=!!st.allowed;bar.hidden=false;
 const cls={active:'active',trial:'trial'}[st.status]||'expired',label={active:'Subscribed',trial:'Free trial',none:'No license',expired:'Trial ended',invalid:'Invalid key',device_limit:'Device limit',wrong_plan:'Not in your plan',error:'Error'}[st.status]||'License';
 $('licChip').className='status '+cls;$('licChip').textContent=label;
 let text=st.message||'';if(st.allowed&&st.status==='trial'&&st.trialEndsAt)text='Free trial — ends '+new Date(st.trialEndsAt).toLocaleDateString()+'. Subscribe on your account page to keep going.';
 if(st.allowed&&st.status==='active')text='Thank you for subscribing.';
 $('licText').textContent=text;
 $('licForm').hidden=licenseOk&&!licChanging;$('licChange').hidden=!licenseOk||licChanging;
 const site=AuroraLicenseConfig.siteUrl||'';$('licGet').href=site+'/signup';$('licGet').hidden=licenseOk;
 refreshStart();$('licNote')&&($('licNote').hidden=licenseOk);
}
let licChanging=false;
$('licChange')?.addEventListener('click',()=>{licChanging=true;paintLicense();$('licKey').focus();});
$('licForm')?.addEventListener('submit',async e=>{e.preventDefault();const b=$('licGo');b.disabled=true;b.textContent='Checking…';
 try{const r=await AuroraLicense.activate($('licKey').value);licChanging=!r.ok&&licChanging;$('licText').textContent=r.message||'';if(r.ok){$('licKey').value='';licChanging=false;notice('License accepted.');}else notice(r.message||'License not valid.');}catch(err){notice('License check failed: '+err.message);}
 b.disabled=false;b.textContent='Activate';await paintLicense();await render();});
paintLicense();
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.license)paintLicense();});

// ================= Support =================
(function(){
 const email=(typeof AuroraLicenseConfig!=='undefined'&&AuroraLicenseConfig.supportEmail)||'support@getaurorastudios.com',m=chrome.runtime.getManifest(),prod=(typeof AuroraLicenseConfig!=='undefined'&&AuroraLicenseConfig.product)||'studio',name=({tiktok:'TikTok'})[prod]||prod.charAt(0).toUpperCase()+prod.slice(1);
 const head=()=>'Aurora '+name+' '+m.version+' · '+navigator.userAgent.replace(/^Mozilla\/5\.0 /,'').slice(0,110)+' · license: '+(($('licChip')&&$('licChip').textContent)||'n/a');
 const link=(subject,body)=>'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 const issue=$('reportIssue'),contact=$('contactUs');
 if(issue){
  const paint=()=>{issue.href=link('['+'Aurora '+name+' '+m.version+'] Issue report','What happened?\n\n\nWhat did you expect?\n\n\nSteps to reproduce:\n\n\n--- Details (please keep) ---\n'+head()+'\n\nThe diagnostic report was copied to your clipboard when you clicked "Report an issue" — paste it below (Ctrl+V):\n\n');};
  paint();
  issue.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(await AuroraReport.build(300));notice('Diagnostic report copied. Paste it into the email that opens (Ctrl+V), or post it in our Telegram channel (Aurora Studios Report — link below). If no email app opens, write to '+email+'.');}catch{notice('If no email app opens, write to '+email+' and describe what happened.');}paint();});
 }
 if(contact)contact.href=link('['+'Aurora '+name+'] Question','Hello Aurora team,\n\n\n\n--- Details ---\n'+head()+'\n');
})();
