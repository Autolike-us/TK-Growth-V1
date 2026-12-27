// Safety rules shared by the background and the studio: slow start for new users, a full stop when the site shows a warning, and "approve before going live".
// The three Aurora Studios use this same file; only the `site` line differs.
globalThis.AuroraGuard={
 site:{name:'TikTok',hold:'tkHold',maxComment:150,checks:'This opens one profile and one video,',account:x=>{try{return{username:AuroraEngine.profile(x.user),url:'https://www.tiktok.com/@'+AuroraEngine.profile(x.user)};}catch{return null;}}},
 // ---- Slow start: the most live actions a day in week 1, 2, 3 and 4. After that only the person's own daily limit counts.
 RAMP:[10,15,20,25],
 async slow(){
  const {slowStart,receipts={}}=await chrome.storage.local.get(['slowStart','receipts']);if(slowStart?.on===false)return{on:false,week:0,cap:0,start:slowStart.start||0};
  let start=slowStart?.start||0;
  // People who already worked with Aurora before this version are not sent back to week 1.
  if(!start){const t=Object.values(receipts).filter(r=>r?.status==='confirmed'&&r.time>0).map(r=>r.time);start=t.length?t.reduce((a,b)=>Math.min(a,b)):0;}
  const week=start?Math.max(0,Math.floor((Date.now()-start)/6048e5)):0;return{on:true,start,week:week+1,cap:this.RAMP[week]||0};
 },
 async mark(){const s=await this.slow();const {slowStart}=await chrome.storage.local.get('slowStart');if(!slowStart?.start)await chrome.storage.local.set({slowStart:{on:s.on,start:s.start||Date.now()}});},
 // Today's ceiling: the lower of the person's own limit (0 = off) and slow start.
 async cap(own){const s=await this.slow(),n=Number(own)||0,cap=n&&s.cap?Math.min(n,s.cap):n||s.cap;return{cap,slow:!!s.cap&&cap===s.cap&&cap!==n,week:s.week};},
 full(c){return c.slow?`Daily cap reached: ${c.cap} actions today, because slow start is on (week ${c.week}). Resume tomorrow. You can turn slow start off in the studio, but it is there to protect your account.`:`Daily cap reached (${c.cap} actions today). Resume tomorrow or raise the cap in the studio.`;},
 // ---- Full stop. The site itself asked for a check or restricted the account: end the task and keep live tasks off until the person has looked.
 alarm(message){const m=String(message||'');return /showing a captcha/i.test(m)?'captcha':/asking you to verify|requested a security check/i.test(m)?'verify':/restricted this action|this account is limited/i.test(m)?'warning':null;},
 async hold(kind){await chrome.storage.local.set({[this.site.hold]:{until:Date.now()+864e5,time:Date.now(),kind}});},
 async held(){const h=(await chrome.storage.local.get(this.site.hold))[this.site.hold];return h?.until>Date.now()?h:null;},
 why(h){const n=this.site.name;return h.kind==='captcha'?n+' showed a captcha':h.kind==='verify'?n+' asked for a security check':n+' restricted this account';},
 async check(){const h=await this.held();if(h)throw Error(this.why(h)+', so Aurora keeps live tasks off until '+new Date(h.until).toLocaleString()+'. Preview still works. If you checked '+this.site.name+' and all is well, press “I checked '+this.site.name+'” in the studio.');},
 // ---- Approve before going live: a preview remembers exactly what it would do, and the person ticks what may really be done.
 collect(job,r){
  if(!job.config?.dry||!r?.preview||!Array.isArray(r.items))return;job.items??=[];
  for(const x of r.items){if(job.items.length>=200)return;if(!x?.act||!(x.user||x.url||x.text))continue;const id=y=>y.act+' '+(y.user||y.url||y.text);if(job.items.some(y=>id(y)===id(x)))continue;job.items.push({act:x.act,url:x.url||'',user:x.user||'',text:String(x.text||'').slice(0,200),...(x.comment?{comment:String(x.comment)}:{})});}
 },
 // Turns the ticked lines into a live task. Only lines from the finished preview itself are accepted, never an address from outside.
 approve(job,picks){
  if(!job||job.status!=='completed'||!job.config?.dry||!job.items?.length)throw Error('Run a preview first, then approve its list.');
  const S=AuroraSelectors,queue=[],used=new Set();
  for(const p of Array.isArray(picks)?picks:[]){
   const x=job.items[p?.i];if(!x||used.has(p.i))continue;used.add(p.i);const label=String(x.user||x.text||'').slice(0,80)||'post';
   if(['like','comment','share'].includes(x.act)){
    const url=S.postURL(x.url);if(!url)throw Error('One of the chosen posts has no direct link. Untick it.');
    const step={kind:'engage',act:x.act,url,label};
    if(x.act==='comment'){const t=String(p.comment??x.comment??'').replace(/\s+/g,' ').trim();if(!t||[...t].length>this.site.maxComment)throw Error('Each comment must be 1–'+this.site.maxComment+' characters.');step.comment=t;}
    if(this.site.expect)step.expect=x.text;queue.push(step);
   }else{const step=this.site.account(x);if(!step)throw Error('One of the chosen accounts is not valid. Untick it.');queue.push({kind:'account',act:x.act,label,...step});}
  }
  if(!queue.length)throw Error('Tick at least one line.');
  const config={...job.config,dry:false,limit:queue.length,approved:true,commentMany:false};delete config.commentList;delete config.commentSeed;
  if(['follow','unfollow'].includes(config.action))config.mode='users';if(queue[0].comment)config.comment=queue[0].comment;
  return{config,queue};
 }
};
