importScripts('selectors.js','engine.js','guard.js','license-config.js','license.js');
const base='https://www.tiktok.com/';
let busy=false;
// The tester build (npm run package:tester) carries tester/tester.js and can never run a live task.
const TESTER=(()=>{try{return (chrome.runtime.getManifest().content_scripts||[]).some(c=>(c.js||[]).includes('tester/tester.js'));}catch{return false;}})();
const LIVE_OFF='This is the TEST build: preview only. Live tasks are switched off.';
// Errors raised before any click is sent; safe to retry while TikTok finishes rendering.
// A profile that cannot be read is left out; three in a row mean that something else is wrong, and the task pauses.
const UNREAD=/Cannot verify the rendered profile|Follow control unavailable/;
const RETRYABLE=/did not render this page|Cannot verify the rendered profile|No posts appeared|Cannot identify this post author|Cannot verify the video author|Could not find the|dialog did not open|The first video did not open|Cannot identify a unique video Like control/;
// Pauses that need a person (not a one-click Resume).
const NEEDS_HUMAN=/captcha|verify|verification|restricted|Sign in|Daily cap|interrupted|restarted|unknown/i;
const HISTORY_MAX=5000,RECEIPT_MAX_AGE=90*864e5,LOG_MAX=1500;
const BADGE={running:['ON','#1fae7c'],paused:['!','#f43f5e'],completed:['✓','#7b5cf0']};
function badge(job){const b=BADGE[job?.status];chrome.action.setBadgeText({text:b?b[0]:''});if(b)chrome.action.setBadgeBackgroundColor({color:b[1]});}
const save=job=>{badge(job);return chrome.storage.local.set({job});};
chrome.storage.local.get('job').then(({job})=>badge(job));

// Debug log: a rolling record of what Aurora did and what the page looked like when something went wrong (see report.js).
let logChain=Promise.resolve();
function dlog(level,msg,data){
 const e={t:Date.now(),l:level,m:String(msg).slice(0,600)};if(data!==undefined&&data!=='')e.d=String(typeof data==='string'?data:JSON.stringify(data)).slice(0,2500);
 logChain=logChain.then(async()=>{const {debugLog=[]}=await chrome.storage.local.get('debugLog');debugLog.push(e);await chrome.storage.local.set({debugLog:debugLog.slice(-LOG_MAX)});}).catch(()=>{});
 return logChain;
}
const short=u=>String(u||'').split('?')[0];
function closeStep(job,step,r,note){(job.finished??=[]).push({label:step.label||short(step.url),state:r&&(r.performed||r.preview)?'done':'skipped',n:r?.count||(r&&(r.performed||r.preview)?1:0),note});if(job.finished.length>200)job.finished.shift();}
const ctx=r=>[r?.trace?.length?'page trace: '+r.trace.join(' | '):'',r?.stack?'page error stack:\n'+r.stack:'',r?.diag||''].filter(Boolean).join('\n');
globalThis.addEventListener?.('unhandledrejection',e=>dlog('error','Unhandled error in background',String(e.reason?.stack||e.reason).split('\n').slice(0,5).join('\n')));

// One status notification that is replaced, never stacked.
const NOTE='aurora-status';
async function notify(title,message,{resume=false}={}){
 const o={type:'basic',iconUrl:'icons/icon128.png',title,message:String(message||'').slice(0,250),priority:2,requireInteraction:true};
 try{await chrome.notifications.create(NOTE,resume?{...o,buttons:[{title:'Resume'},{title:'Open studio'}]}:o);}
 catch{try{await chrome.notifications.create(NOTE,o);}catch{}}
}
async function openStudio(){const url=chrome.runtime.getURL('dashboard.html');const [t]=await chrome.tabs.query({url});if(t){await chrome.tabs.update(t.id,{active:true});await chrome.windows.update(t.windowId,{focused:true});}else await chrome.tabs.create({url});}
chrome.notifications.onClicked.addListener(async id=>{chrome.notifications.clear(id);await openStudio();});
chrome.notifications.onButtonClicked.addListener(async(id,index)=>{chrome.notifications.clear(id);if(index===0){try{await resumeTask();}catch{await openStudio();}}else await openStudio();});

async function log(message,url){const {history=[]}=await chrome.storage.local.get('history');history.push({time:Date.now(),message,url});await chrome.storage.local.set({history:history.slice(-HISTORY_MAX)});}
async function schedule(job){await chrome.alarms.create('step',{when:Date.now()+Math.max(1000,(job.nextAt||0)-Date.now())});}
// Wait after each counted action (like/follow/comment, or a preview of one): never shorter than the user's setting, plus 0-40% random extra so the rhythm is not mechanical.
const pause=job=>Math.round(job.config.delay*1000*(1+Math.random()*0.4));
// Short, natural pause used after reading a profile or skipping a post (nothing was sent), so the first action starts quickly.
const quick=()=>Math.round((4+Math.random()*5)*1000);

// Optional daily cap on live actions (0 = off).
const today=()=>new Date().toDateString();
async function dailyCount(){const {daily}=await chrome.storage.local.get('daily');return daily?.day===today()?daily.count:0;}
async function bumpDaily(){await chrome.storage.local.set({daily:{day:today(),count:(await dailyCount())+1}});}

// Bring the task tab to the front so a captcha can be solved right away.
async function focusTab(job){try{await chrome.tabs.update(job.tabId,{active:true});const t=await chrome.tabs.get(job.tabId);await chrome.windows.update(t.windowId,{focused:true,drawAttention:true});}catch{}}
async function draftToPreview(){try{const {draft}=await chrome.storage.local.get('draft');if(draft&&draft.dry===false)await chrome.storage.local.set({draft:{...draft,dry:true}});}catch{}}
async function finish(job){
 job.status='completed';if(!job.config.dry)await draftToPreview();job.message=`Session complete: ${job.done||0} ${job.config.dry?'previewed':'actions confirmed'}, ${job.skipped||0} skipped.`;
 await save(job);await log(job.message);await dlog('info','Task finished: '+job.message);await chrome.alarms.clear('step');await notify('Aurora finished ✓',job.message);
}
// Send a step to the task tab; if the content script is missing (extension reloaded, tab opened earlier), attach it once and retry.
const PAGE_FILES=['words.js','selectors.js','dom.js','comments.js','facts.js','content.js'];
async function sendStep(job,step){
 const msg={action:'step',step,config:step.act?{...job.config,action:step.act,...(step.comment?{comment:step.comment,commentMany:false}:{})}:job.config,jobId:job.id};
 try{return await chrome.tabs.sendMessage(job.tabId,msg);}
 catch(err){
  await dlog('warn','Page script not reachable, re-attaching it',String(err?.message||err));
  try{await chrome.scripting.executeScript({target:{tabId:job.tabId},files:PAGE_FILES});return await chrome.tabs.sendMessage(job.tabId,msg);}
  catch(err2){throw Error('TikTok content script is unavailable. Refresh the task tab and resume.'+(err2?.message?' ('+String(err2.message).slice(0,120)+')':''));}
 }
}
// The never touch list: friends, customers and competitors. Read fresh for every step, so a name added now counts at once.
async function neverNames(){const {neverList={}}=await chrome.storage.local.get('neverList'),names=new Set();for(const t of Object.values(neverList))for(const x of String(t||'').split(/[\s,]+/).filter(Boolean)){try{names.add(AuroraEngine.profile(x));}catch{}}return [...names];}
async function tick(){
 if(busy)return;busy=true;
 try{
  const {job}=await chrome.storage.local.get('job');if(job?.status!=='running')return;
  if(!job.queue.length||(job.done||0)>=job.config.limit){await finish(job);return;}
  if(TESTER&&job.config.dry===false)throw Error(LIVE_OFF);
  if(job.config.dry===false){const lic=await AuroraLicense.check();if(!lic.allowed)throw Error('License: '+lic.message);}
  if(job.inFlight)throw Error('The last action was interrupted and its outcome is unknown. Check TikTok manually, stop this task, and create a new task for remaining targets.');
  if(Date.now()<(job.nextAt||0)){await schedule(job);return;}
  job.config.never=await neverNames();const step=job.queue[0];let tab;try{tab=await chrome.tabs.get(job.tabId);}catch{throw Error('The task tab was closed. Resume to open a new tab.');}
  if(tab.status!=='complete'){job.nextAt=Date.now()+2000;await save(job);await schedule(job);return;}
  if(AuroraSelectors.pageKey(tab.url)!==AuroraSelectors.pageKey(step.url)){
   if(job.navigation?.target===step.url&&job.navigation.attempts>=2)throw Error('TikTok redirected away from this target. Check the task tab and resume; Aurora stopped retrying the URL.');
   job.navigation={target:step.url,attempts:job.navigation?.target===step.url?job.navigation.attempts+1:1};job.message='Opening '+step.url;job.nextAt=Date.now()+2000;await save(job);await dlog('info','Opening '+short(step.url)+(job.navigation.attempts>1?` (attempt ${job.navigation.attempts})`:''));await chrome.tabs.update(job.tabId,{url:step.url,active:true});await schedule(job);return;
  }
  const action=['account','engage','walk','listfollow'].includes(step.kind)&&!job.config.dry;let room=null;
  if(action){const c=await AuroraGuard.cap(job.config.dailyCap);if(c.cap){const used=await dailyCount();if(used>=c.cap)throw Error(AuroraGuard.full(c));room=c.cap-used;}}
  job.navigation=null;job.message='Reading TikTok: '+step.kind;await save(job);
  if(action){job.inFlight=true;await save(job);}
  await dlog('info',`Step ${step.kind} ${short(step.url)}${job.config.dry?' [preview]':''}`);
  let r=await sendStep(job,['walk','listfollow'].includes(step.kind)?{...step,done:job.done||0,room}:step);
  // A profile walk that broke off half-way still did some real actions: count them, so the daily limit stays true.
  if(action&&['walk','listfollow'].includes(step.kind)&&!r?.performed){const {walk}=await chrome.storage.local.get('walk'),j=(await chrome.storage.local.get('job')).job;if(walk?.id===job.id&&walk.acted>0&&j?.id===job.id){await chrome.storage.local.remove('walk');for(let i=0;i<walk.acted;i++)await bumpDaily();await AuroraGuard.mark();const act=step.act||job.config.action;for(const x of [job,j]){x.done=(x.done||0)+walk.acted;if(act in (x.counts||{}))x.counts[act]+=walk.acted;}await chrome.storage.local.set({job:j});}}
  const latest=(await chrome.storage.local.get('job')).job;if(latest?.id!==job.id||latest.status!=='running')return;
  job.inFlight=false;await save(job);
  if(r?.error&&RETRYABLE.test(r.error)&&(job.retries||0)<(UNREAD.test(r.error)?1:3)){job.retries=(job.retries||0)+1;job.message=`TikTok was still loading (${r.error}) Retrying ${job.retries}/3…`;job.nextAt=Date.now()+8000;await save(job);await dlog('warn',`Retry ${job.retries}/3 after: ${r.error}`,ctx(r));await schedule(job);return;}
  if(r?.error&&UNREAD.test(r.error)&&step.kind==='account'&&(job.unread=(job.unread||0)+1)<3){await dlog('warn','Left out: '+r.error,ctx(r));r={message:`Skipped @${step.username}: this profile could not be read.`};}else if(r&&!r.error&&step.kind==='account')job.unread=0;
  if(r?.error){await dlog('error','Step failed: '+r.error,ctx(r));throw Error(r.error);}if(!r)throw Error('TikTok returned no result.');
  job.retries=0;
  if(r.wait){job.message=r.wait;job.nextAt=Date.now()+3000;await save(job);await schedule(job);return;}
  try{await chrome.storage.local.remove('walk');}catch{}job.queue.shift();const left=step.kind==='users'?new Set((r.users||[]).filter(x=>(job.config.never||[]).includes(String(x).replace(/^@/,'').toLowerCase()))).size:0,more=AuroraEngine.expand(job,step,r);job.queue.unshift(...more);
  // Targets finished so far (for "Target 2 of 5"); a discovery step is replaced by the targets it found.
  if(['walk','account','engage','listfollow'].includes(step.kind))closeStep(job,step,r);else job.total=Math.max((job.finished?.length||0),(job.total||0)-1+more.length);
  let gap=quick();
  if(['users','posts','author'].includes(step.kind))job.message=`Discovered ${more.length} ${step.kind==='posts'?'posts':'profiles'}. ${r.note||''}${left?` ${left} on your never touch list.`:''}`;
  else{if(r.performed||r.preview){const n=['walk','listfollow'].includes(step.kind)?Math.max(1,r.count||1):1;gap=pause(job);job.done=(job.done||0)+n;if(r.performed){if(r.likes!==undefined){job.counts.like+=r.likes;job.counts.follow+=r.follows||0;}else job.counts[step.act||job.config.action]+=n;for(let i=0;i<n;i++)await bumpDaily();await AuroraGuard.mark();}else{job.previewed+=n;AuroraGuard.collect(job,r);}job.skipped=(job.skipped||0)+(r.skipped||0);}else job.skipped+=Math.max(1,r.skipped||0);job.liked=job.counts.like;job.message=r.message;}
  await log(job.message,step.url);await dlog('info','→ '+job.message,/^Skipped/.test(job.message||'')?ctx(r):undefined);
  if(!job.queue.length||(job.done||0)>=job.config.limit){await finish(job);return;}
  job.nextAt=Date.now()+gap;await save(job);await schedule(job);
 }catch(e){
  const {job}=await chrome.storage.local.get('job'),kind=AuroraGuard.alarm(e.message);if(kind)await AuroraGuard.hold(kind);
  if(job?.status==='running'){
   // A captcha, a security check or a restriction ends the task for good; anything else pauses it.
   job.status=kind?'stopped':'paused';job.message=e.message;await save(job);await chrome.alarms.clear('step');await log(e.message);if(kind){if(!job.config.dry)await draftToPreview();await focusTab(job);}
   await dlog('error',(kind?'Stopped: ':'Paused: ')+e.message,String(e.stack||'').split('\n').slice(0,4).join('\n'));
   if(kind)await notify('Aurora stopped to protect your account',e.message+' Live tasks stay off for 24 hours.');
   else await notify('Aurora paused — needs you',e.message+(NEEDS_HUMAN.test(e.message)?' Open Aurora to review.':' Press Resume to continue.'),{resume:!NEEDS_HUMAN.test(e.message)});
  }}
 finally{busy=false;}
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='step')tick();});
// Reuses the site tab you already have open (most recently used first) so no extra tab appears; opens a new one only when there is none.
async function taskTab(url,own){
 if(own!=null)return chrome.tabs.update(own,{url,active:true});
 try{const tabs=(await chrome.tabs.query({url:base+'*'})).filter(t=>t.id!=null).sort((a,b)=>(b.active?1:0)-(a.active?1:0)||(b.lastAccessed||0)-(a.lastAccessed||0));
  if(tabs[0]){const t=await chrome.tabs.update(tabs[0].id,{url,active:true});await dlog('info','Using your open tab');return t||tabs[0];}}catch{}
 return chrome.tabs.create({url});
}
// Opens a page in the task tab, waits for it and asks the page script something (attaching the script once if it is missing).
async function askPage(url,msg,own){
 const tab=await taskTab(url,own);
 for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,500));const t=await chrome.tabs.get(tab.id);if(t.status==='complete'&&t.url?.startsWith(base))break;}
 await new Promise(r=>setTimeout(r,1500));const ask=()=>chrome.tabs.sendMessage(tab.id,msg);
 try{return await ask();}catch{await chrome.scripting.executeScript({target:{tabId:tab.id},files:PAGE_FILES});return ask();}
}
// "Check TikTok": opens a few pages, reads them and saves a list of what works. Clicks nothing.
async function healthCheck(dash){
 const put=o=>chrome.storage.local.set({health:{time:Date.now(),...o}}),rows=[],own=TESTER&&dash?.url?.startsWith(base)?dash.id:null;
 try{
  await put({state:'running',rows});let post=null;
  for(const [page,url] of [['profile',base+'@tiktok'],['post',null]]){
   if(!url&&!post)continue;const r=await askPage(url||post,{action:'health',page},own);if(!r||r.error)throw Error(r?.error||'No answer from the page.');
   post=r.post||post;rows.push(...(r.rows||[]));await put({state:'running',rows});if(rows.some(x=>x.name==='TikTok page'))break;
  }
  await dlog(rows.every(r=>r.ok)?'info':'warn','TikTok check: '+rows.map(r=>r.name+' '+(r.ok?'OK':'PROBLEM')).join(', '),rows.filter(r=>!r.ok).map(r=>r.name+': '+r.detail).join('\n'));
  await put({state:'done',rows});
 }catch(e){await dlog('error','TikTok check failed: '+e.message);await put({state:'done',rows:[...rows,{name:'TikTok page',ok:false,detail:e.message}]});}
 finally{try{if(dash?.id){await chrome.tabs.update(dash.id,{active:true});await chrome.windows.update(dash.windowId,{focused:true});}}catch{}}
}
// Reply helper and video report: open the person's own profile and videos one by one, and read them. Nothing is liked, written or sent.
let reading=false,stopReading=false;
async function ownVideos(kind,count,dash){
 reading=true;stopReading=false;const own=TESTER&&dash?.url?.startsWith(base)?dash.id:null,put=o=>chrome.storage.local.set({own:{kind,time:Date.now(),...o}});
 try{
  const ask=async(url,what,x={})=>{if(stopReading)throw Error('Stopped.');const r=await askPage(url,{action:'readOwn',what,url,...x},own);if(stopReading)throw Error('Stopped.');if(!r||r.error)throw Error(r?.error||'No answer from the page.');return r;};
  await put({state:'running',text:'Looking up your account…'});const {me}=await ask(base,'me');
  await put({state:'running',text:'Reading your videos…'});const {videos}=await ask(base+'@'+me,'grid',{me,max:kind==='report'?60:Math.max(12,count)});
  if(!videos.length){await put({state:'done',text:'No videos were found on your profile.'});if(kind==='report')await chrome.storage.local.set({report:{time:Date.now(),me,rows:[]}});return;}
  // A tile without a number of views is not public yet (scheduled) or private: nobody can comment on it.
  const shown=kind==='replies'&&videos.some(v=>v.views!=null)?videos.filter(v=>v.views!=null):videos,newest=[...shown].sort((a,b)=>(b.time||0)-(a.time||0)),pick=(kind==='report'?[...newest].sort((a,b)=>(b.views??-1)-(a.views??-1)):newest).slice(0,count),rows=[];let fresh=0,unread=0,moved=0;const hidden=videos.filter(v=>!shown.includes(v)&&v.time>(pick.at(-1)?.time||0)).length;
  for(const [i,v] of pick.entries()){
   await put({state:'running',text:`Video ${i+1} of ${pick.length}…`});if(i)await new Promise(r=>setTimeout(r,1500+Math.random()*2000));
   const r=await ask(v.url,'video',{me,max:kind==='replies'?40:0});rows.push({...r.video,views:r.video.views??v.views,text:r.video.text||v.text||''});if(r.unread)unread++;if(r.moved)moved++;
   if(kind==='replies'){
    const {inbox={}}=await chrome.storage.local.get('inbox');
    for(const x of r.list){const id=v.url.split('/').pop()+'|'+x.user+'|'+x.text.slice(0,200);if(inbox[id])continue;inbox[id]={user:x.user,text:x.text.slice(0,500),url:v.url,video:r.video.text.slice(0,70),t:Date.now()};fresh++;}
    await chrome.storage.local.set({inbox:Object.fromEntries(Object.entries(inbox).sort((a,b)=>a[1].t-b[1].t).slice(-1500))});
   }
  }
  // Videos that were not opened still count in the report with the views shown on the profile.
  if(kind==='report'){const opened=new Set(rows.map(r=>r.url));await chrome.storage.local.set({report:{time:Date.now(),me,rows:[...rows,...videos.filter(v=>!opened.has(v.url)).map(v=>({url:v.url,time:v.time,views:v.views,likes:null,comments:null,shares:null,text:v.text||''}))].sort((a,b)=>(b.views??-1)-(a.views??-1))}});}
  const text=kind==='replies'?`${fresh} new comment${fresh===1?'':'s'} on ${pick.length} video${pick.length===1?'':'s'}.${unread?` The comments of ${unread} could not be opened.`:''}${moved?` TikTok moved on to another video during ${moved}: run it again for the rest.`:''}${hidden?` Left out ${hidden} without a view count (scheduled or private).`:''}`:`${videos.length} videos read, ${pick.length} of them in detail.`;
  await put({state:'done',text});await dlog('info',(kind==='replies'?'Reply helper: ':'Video report: ')+text);
 }catch(e){const k=AuroraGuard.alarm(e.message);if(k)await AuroraGuard.hold(k);await dlog(e.message==='Stopped.'?'info':'error','Reading your videos ended: '+e.message);await put({state:'done',text:e.message,bad:e.message!=='Stopped.'});}
 finally{reading=false;try{if(dash?.id){await chrome.tabs.update(dash.id,{active:true});await chrome.windows.update(dash.windowId,{focused:true});}}catch{}}
}
async function resumeTask(){
 const {job}=await chrome.storage.local.get('job');if(!job)throw Error('Create a task first.');
 if(job.config?.dry===false){await AuroraGuard.check();const lic=await AuroraLicense.check();if(!lic.allowed)throw Error(lic.message);}
 if(job.inFlight)throw Error('Interrupted action: check TikTok manually, then stop this task and create a new task for remaining targets.');
 if(job.version!==2)throw Error('Stop the old-version task and create a new task.');if(job.status!=='paused')throw Error('Only paused tasks can resume.');
 try{await chrome.tabs.get(job.tabId);}catch{job.tabId=(await chrome.tabs.create({url:job.queue[0]?.url||base})).id;}
 job.status='running';job.navigation=null;job.retries=0;job.nextAt=Date.now()+1000;job.message='Resumed.';
 await save(job);await schedule(job);await dlog('info','Resumed');return{ok:true,message:job.message};
}
async function skipTarget(){
 if(busy)throw Error('A step is still finishing. Wait for its result before skipping.');
 const {job}=await chrome.storage.local.get('job');if(job?.status!=='paused')throw Error('Only a paused task can skip its current target.');
 const step=job.queue.shift();if(!step)throw Error('There is no target left to skip.');
 closeStep(job,step,null,'skipped by you');job.skipped=(job.skipped||0)+1;job.inFlight=false;job.retries=0;job.navigation=null;
 await dlog('info','You skipped '+short(step.url));
 if(!job.queue.length){await save(job);await finish(job);return{ok:true,message:job.message};}
 job.message='Skipped '+(step.label||'that target')+'. Continuing with the next one.';await save(job);await log(job.message);
 return resumeTask();
}
chrome.runtime.onMessage.addListener((m,s,respond)=>{
 const ownPage=[chrome.runtime.getURL('dashboard.html'),chrome.runtime.getURL('popup.html')].includes(s.url?.split(/[?#]/)[0]);
 const panel=s.tab&&s.url?.startsWith(base)&&['openStudio','previewProfile','pause','resume','stop','skipTarget'].includes(m.action);
 const tester=TESTER&&s.id===chrome.runtime.id&&!!s.tab&&!!s.url?.startsWith(base)&&/^tester:(start|health|own|ownStop|pause|resume|stop|skipTarget)$/.test(m.action);if(tester)m={...m,action:m.action.slice(7)};
 if(s.id!==chrome.runtime.id||(!ownPage&&!panel&&!tester)){respond({ok:false,error:'Dashboard commands only.'});return;}
 (async()=>{
  if(m.action==='openStudio'){await chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')});return{ok:true};}
  if(m.action==='previewProfile')m={action:'start',config:{action:'like',mode:'users',target:m.target,perUser:3,limit:3,scanLimit:3,delay:20,maxAge:0,dailyCap:0,exclude:'',dry:true,videos:false}};
  if(m.action==='health'){const {job}=await chrome.storage.local.get('job');if(['running','paused'].includes(job?.status))throw Error('Stop or finish the current task first: this uses the TikTok tab.');if(busy||reading)throw Error('Aurora is still using the TikTok tab. Try again shortly.');healthCheck(s.tab);return{ok:true,started:true};}
  if(m.action==='own'){const {job}=await chrome.storage.local.get('job');if(['running','paused'].includes(job?.status))throw Error('Stop or finish the current task first: this uses the TikTok tab.');if(busy||reading)throw Error('Aurora is still using the TikTok tab. Try again shortly.');if(!['replies','report'].includes(m.kind))throw Error('Unknown request.');ownVideos(m.kind,Math.max(1,Math.min(20,Math.round(Number(m.count))||5)),s.tab);return{ok:true,message:'Started. Aurora only reads.'};}
  if(m.action==='ownStop'){stopReading=true;return{ok:true,message:'Stopping…'};}
  if(m.action==='save'){await chrome.storage.local.set({config:m.config});return{ok:true};}
  if(m.action==='start'||m.action==='approve'){
   const live=m.action==='approve'||m.config?.dry===false;
   if(TESTER&&live)throw Error(LIVE_OFF);
   if(live){await AuroraGuard.check();const lic=await AuroraLicense.check();if(!lic.allowed)throw Error(lic.message);}
   if(busy)throw Error('A step is finishing. Try again shortly.');if(reading)throw Error('Aurora is reading your own videos. Wait until it is done, or stop it first.');const old=(await chrome.storage.local.get('job')).job;if(['running','paused'].includes(old?.status))throw Error('Stop the current task first.');
   let config,queue;
   if(m.action==='approve'){if(old?.id!==m.jobId)throw Error('This list is from an older preview. Run the preview again.');({config,queue}=AuroraGuard.approve(old,m.picks));const never=await neverNames();queue=queue.filter(q=>!never.includes(q.username||AuroraSelectors.postURL(q.url)?.split('/')[3].slice(1)));if(!queue.length)throw Error('Every ticked line is on your never touch list.');config.never=never;config.limit=queue.length;}
   else{config=AuroraEngine.config({...m.config,never:await neverNames()});queue=AuroraEngine.initial(config);if(!queue.length)throw Error('All targets are excluded or on your never touch list.');await chrome.storage.local.set({config:m.config});}
   const tab=await taskTab(queue[0].url,tester?s.tab.id:null);
   const job={version:2,id:crypto.randomUUID(),config,queue,total:queue.length,finished:[],tabId:tab.id,status:'running',startedAt:Date.now(),counts:{like:0,follow:0,unfollow:0,comment:0},done:0,liked:0,previewed:0,skipped:0,seen:[],seenUsers:[],nextAt:Date.now()+2000,message:`${config.dry?'Preview':'Live'} ${config.action==='followlike'?'follow + like':config.action} task started. Waiting for TikTok.`};
   await save(job);await log(job.message);await dlog('info',job.message,{action:config.action,mode:config.mode,target:String(config.target||'').slice(0,200),limit:config.limit,perUser:config.perUser,scanLimit:config.scanLimit,delay:config.delay,dailyCap:config.dailyCap,preview:config.dry,steps:queue.length});await schedule(job);return{ok:true,message:job.message};
  }
  if(panel&&m.action==='skipTarget'){const {job}=await chrome.storage.local.get('job');if(job?.tabId!==s.tab.id)throw Error('Open the task tab to control this session.');}
  if(m.action==='skipTarget')return skipTarget();
  if(m.action==='resume'){await dlog('info','Resume pressed '+(s.tab&&s.url?.startsWith(base)?'on the TikTok page':'in the studio'));return resumeTask();}
  if(m.action==='clearHold'){await chrome.storage.local.remove(AuroraGuard.site.hold);await dlog('warn','You said you checked TikTok: live tasks are allowed again');return{ok:true,message:'Live tasks are allowed again. Go slowly.'};}
  const {job}=await chrome.storage.local.get('job');if(!job)throw Error('Create a task first.');
  if(m.action!=='pause'&&m.action!=='stop')throw Error('Unknown action.');
  job.status=m.action==='pause'?'paused':'stopped';if(m.action==='stop'&&!job.config.dry)await draftToPreview();job.message=job.status+'. A click already sent may finish.';await chrome.alarms.clear('step');
  await save(job);await dlog('info','You pressed '+m.action);return{ok:true,message:job.message};
 })().then(respond,e=>respond({ok:false,error:e.message}));return true;
});
// Housekeeping: drop old like/follow/unfollow receipts. Comment receipts are kept forever (they prevent duplicate comments).
async function pruneReceipts(){
 const {receipts={}}=await chrome.storage.local.get('receipts');const cut=Date.now()-RECEIPT_MAX_AGE;let changed=false;
 for(const [k,v] of Object.entries(receipts))if(!k.includes(':comment:')&&(v.time||0)<cut){delete receipts[k];changed=true;}
 if(changed)await chrome.storage.local.set({receipts});
}
async function pauseOnRestart(details){await pruneReceipts();await dlog('info','Extension '+(details?.reason||'started')+(chrome.runtime.getManifest?' v'+chrome.runtime.getManifest().version:''));const {job}=await chrome.storage.local.get('job');if(job&&['running','paused'].includes(job.status)){job.status='paused';job.message=job.version===2?'Browser or extension restarted. Check the task before resuming.':'Updated extension: stop the previous task and create a new one.';await save(job);await chrome.alarms.clear('step');await notify('Aurora paused — needs you',job.message);}}
chrome.runtime.onStartup.addListener(pauseOnRestart);
chrome.runtime.onInstalled.addListener(pauseOnRestart);
