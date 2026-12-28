/* Aurora TikTok Studio — TESTER BUILD ONLY (added by `npm run package:tester`, never in the store or customer zip).
   A panel on tiktok.com itself, so a browser agent that cannot open the dashboard or the toolbar popup can still run previews and read the results.
   It is preview only: background.js refuses every live task while this file is in the manifest. */
(async()=>{
if(window.top!==window||document.getElementById('aurora-tester'))return;
const get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host=document.createElement('div');host.id='aurora-tester';host.style.cssText='all:initial;position:fixed;left:12px;top:70px;z-index:2147483646';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
.p{font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#17152a;background:#fff;border:2px solid #7b3fe4;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.25);width:350px;max-height:calc(100vh - 100px);overflow:auto;padding:10px;box-sizing:border-box}
h1{font-size:14px;margin:0 0 4px}h2{font-size:13px;margin:12px 0 4px;border-top:1px solid #ddd;padding-top:8px}label{display:block;font-weight:600;margin:6px 0 2px}label.c{font-weight:400}
select,input,textarea{width:100%;box-sizing:border-box;font:inherit;padding:4px;color:inherit;background:#fff;border:1px solid #999}input[type=checkbox]{width:auto}
button{font:inherit;cursor:pointer;border:1px solid #999;background:#f4f4f4;color:inherit;border-radius:8px;padding:5px 9px;margin:6px 4px 0 0}button.go{background:#7b3fe4;color:#fff;border-color:#7b3fe4}button:disabled{opacity:.45}
.s{margin-top:8px;padding:6px;background:#eef4ff;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}.list{max-height:150px;overflow:auto;border:1px solid #ccc;padding:4px;margin-top:6px}[hidden]{display:none!important}.min{float:right;margin:0;padding:0 7px}
</style><div class="p"><button class="min" id="min" title="Make the panel small">–</button><h1>Aurora TikTok — TEST PANEL</h1><div id="body">
<div>Version <b id="ver"></b>. Preview only: this build cannot like, follow, unfollow or comment.</div>
<div class="s" id="status">Ready.</div>
<button id="pause">Pause</button><button id="resume">Resume</button><button id="skip">Skip this target</button><button id="stop">Stop</button>
<h2>A · Task preview</h2>
<label for="action">Action</label><select id="action"><option value="like">Like videos</option><option value="follow">Follow accounts</option><option value="followlike">Follow + like</option><option value="unfollow">Unfollow my explicit user list</option><option value="comment">Comment on videos</option></select>
<label for="mode">Find targets from</label><select id="mode"><option value="users">Profiles / custom user list</option><option value="followers">A profile’s followers</option><option value="following">A profile’s following</option><option value="commenters">A video’s commenters</option><option value="hashtag">A hashtag</option><option value="posts">Direct video links</option><option value="explore">The Explore page</option></select>
<label for="target">Target (one per line)</label><textarea id="target" rows="2"></textarea>
<label for="comment">Comment text (only for Comment)</label><textarea id="comment" rows="2"></textarea>
<label class="c"><input type="checkbox" id="commentMany"> Different comment on each video (one per line)</label>
<label for="words">Only commenters who used these words (commas)</label><input id="words">
<label class="c"><input type="checkbox" id="skipPrivate"> Skip private accounts</label><label class="c"><input type="checkbox" id="skipNoPhoto"> Skip accounts without a photo</label><label class="c"><input type="checkbox" id="skipNoVideos"> Skip accounts without videos</label>
<label for="maxFollowers">Skip accounts with more followers than (0 = off)</label><input id="maxFollowers" type="number" min="0" value="0">
<label for="maxAge">Skip videos older than … days (0 = off)</label><input id="maxAge" type="number" min="0" value="0">
<label for="never">Never touch these accounts (one per line)</label><textarea id="never" rows="2"></textarea>
<label for="perUser">Videos per profile</label><input id="perUser" type="number" min="1" max="10" value="3">
<label for="scanLimit">Look at up to this many videos / accounts</label><input id="scanLimit" type="number" min="1" max="50" value="10">
<label for="limit">Task action limit</label><input id="limit" type="number" min="1" max="20" value="3">
<button class="go" id="startTask">▶ Start task preview</button>
<h2>B · Results</h2>
<div class="s" id="results">No run yet.</div>
<button id="health">Check TikTok</button><button id="replies">Reply helper: read my comments</button><button id="videos">Read my best videos</button><button id="ownStop">Stop reading</button><button id="check">Check this page</button><button id="labels">List button names on this page</button><button id="showBtn">Show the Aurora button again</button><button id="refresh">Update debug report</button>
<label for="report">Debug report (copy this into your report)</label><textarea id="report" rows="6" readonly></textarea>
</div></div>`;
document.documentElement.append(host);
const $=id=>root.getElementById(id);
// TikTok changes page during a run, so the form is remembered and put back on the next page.
const FIELDS=['action','mode','target','comment','commentMany','perUser','scanLimit','limit','words','skipPrivate','skipNoPhoto','skipNoVideos','maxFollowers','maxAge','never'];
const T={...{form:{},min:false},...((await get('testerState')).testerState||{})};
for(const k of FIELDS)if(k in T.form){if($(k).type==='checkbox')$(k).checked=T.form[k];else $(k).value=T.form[k];}
const keep=()=>{for(const k of FIELDS)T.form[k]=$(k).type==='checkbox'?$(k).checked:$(k).value;return set({testerState:T});};
root.addEventListener('input',keep);root.addEventListener('change',keep);
for(const t of ['keydown','keyup','keypress'])host.addEventListener(t,e=>e.stopPropagation()); // TikTok's keyboard shortcuts must not react to typing here
$('ver').textContent=chrome.runtime.getManifest().version;
let note='';
async function send(m){note='';try{const r=await chrome.runtime.sendMessage(m);if(!r?.ok)note='REFUSED: '+(r?.error||'no answer');}catch(e){note='ERROR: '+e.message+' (refresh the page)';}paint();}
const start=config=>keep().then(()=>set({neverList:{friends:$('never').value}})).then(()=>send({action:'tester:start',config:{...config,dry:true}}));
$('min').onclick=()=>{T.min=!T.min;keep();size();};const size=()=>{$('body').hidden=T.min;$('min').textContent=T.min?'+':'–';};size();
$('startTask').onclick=()=>start({action:$('action').value,mode:$('mode').value,target:$('target').value,comment:$('comment').value,commentMany:$('commentMany').checked,perUser:+$('perUser').value,scanLimit:+$('scanLimit').value,limit:+$('limit').value,maxAge:+$('maxAge').value||0,maxFollowers:+$('maxFollowers').value||0,words:$('words').value,skipPrivate:$('skipPrivate').checked,skipNoPhoto:$('skipNoPhoto').checked,skipNoVideos:$('skipNoVideos').checked,delay:5,dailyCap:0,exclude:''});
const wrote=()=>{note='Done: the text is in the "Debug report" box at the bottom.';paint();};
$('health').onclick=()=>send({action:'tester:health'});$('replies').onclick=()=>send({action:'tester:own',kind:'replies',count:3});$('videos').onclick=()=>send({action:'tester:own',kind:'report',count:5});$('ownStop').onclick=()=>send({action:'tester:ownStop'});
$('check').onclick=()=>{$('report').value=globalThis.AuroraDiagnose();wrote();};
$('labels').onclick=()=>{const D=globalThis.AuroraDOM,out=new Set();for(const e of document.querySelectorAll('button,[role="button"],svg[aria-label],textarea,[role="heading"],h1,h2')){if(!D.visible(e))continue;const t=String(e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.innerText||'').replace(/\s+/g,' ').trim();if(t&&t.length<80)out.add(e.tagName.toLowerCase()+': '+t);}$('report').value='PAGE '+location.pathname+'\nLANGUAGE '+document.documentElement.lang+'\n'+[...out].slice(0,120).join('\n');wrote();};
for(const [id,a] of [['pause','pause'],['resume','resume'],['stop','stop'],['skip','skipTarget']])$(id).onclick=()=>send({action:'tester:'+a});
$('showBtn').onclick=()=>set({panelHidden:false});
const report=async()=>{$('report').value=await globalThis.AuroraReport.build(120);};$('refresh').onclick=report;
async function paint(){
 const x=await get(['job','history','walk','health','own','inbox','report']),job=x.job,st=job?.status,c=job?.config||{};
 $('status').textContent=(note?note+'\n':'')+(job?`STATUS: ${st.toUpperCase()}\nTASK: ${c.action} · ${c.mode} · preview\nDONE: ${job.done||0}/${c.limit}   SKIPPED: ${job.skipped||0}   LEFT: ${st==='completed'?0:job.queue?.length||0}\nMESSAGE: ${job.message}`:'Ready. No task has run yet.');
 const h=x.health;if(h&&Date.now()-h.time<36e5&&!(h.time<(job?.startedAt||0)))$('status').textContent=`CHECK TIKTOK: ${h.state==='running'?'RUNNING':'DONE'}\n`+(h.rows||[]).map(r=>(r.ok?'OK · ':'PROBLEM · ')+r.name+(r.detail?' · '+r.detail:'')).join('\n')+'\n\n'+$('status').textContent;
 if(job?.items?.length&&st==='completed')$('status').textContent+='\nLIST TO APPROVE: '+job.items.length+(job.items.length===1?' line':' lines');
 $('pause').disabled=st!=='running';$('resume').disabled=$('skip').disabled=st!=='paused';$('stop').disabled=!['running','paused'].includes(st);
 const o=x.own;if(o&&Date.now()-o.time<36e5&&!(o.time<(job?.startedAt||0))){$('status').textContent=`${o.kind==='replies'?'REPLY HELPER':'MY VIDEOS'}: ${o.state==='running'?'RUNNING':o.bad||o.text==='Stopped.'?'STOPPED':'DONE'}\n${o.text}\n\n`+$('status').textContent;if(o.state==='done'&&!o.bad){$('results').textContent=o.kind==='replies'?Object.values(x.inbox||{}).slice(-60).map((c,n)=>`${n+1}. @${c.user} on “${c.video}”: “${c.text}”\n   → ${AuroraReplies.suggest(c.text).text}`).join('\n')||'No comments.':(x.report?.rows||[]).map((r,n)=>`${n+1}. ${r.text||r.url} · ${r.time?AuroraFacts.day(r.time):'no date'} · views ${r.views??'?'} · likes ${r.likes??'?'} · comments ${r.comments??'?'}`).join('\n')||'No videos.';return;}}
 if(job){const since=(x.history||[]).filter(h=>h.time>=(job.startedAt||0)).slice(-25);$('results').textContent=since.map((h,n)=>`${n+1}. ${h.message}`).join('\n')+(st==='running'&&x.walk?.id===job.id?'\nNOW: '+x.walk.text:'')||'Working…';}
}
chrome.storage.onChanged.addListener((ch,a)=>{if(a!=='local')return;if(ch.job||ch.history||ch.walk||ch.health||ch.own)paint();if(ch.job&&['paused','completed','stopped'].includes(ch.job.newValue?.status))report();});
paint();report();
})();
