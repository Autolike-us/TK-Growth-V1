(()=>{
 if(globalThis.__auroraContent)return;globalThis.__auroraContent=true;
 const D=AuroraDOM,S=AuroraSelectors,W=AuroraWords,F=AuroraFacts;let locked=false;
 // Short trace of what this step saw; sent back with the result so the background can log it (never includes cookies or tokens).
 let trace=[];const T=(...a)=>{trace.push(a.join(' ').slice(0,160));if(trace.length>40)trace.shift();};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 // ---- Challenges (captcha, verification, "slow down") --------------------------------------------------
 const WARN=/Try Again Later|We restrict certain activity|Action Blocked|Too many attempts|You.re following too fast|You.re tapping too fast|challenge required|Vuelve a intentarlo más tarde|Inténtalo de nuevo más tarde|Demasiados intentos|Vas demasiado rápido|Estás siguiendo (?:a otras personas )?demasiado rápido/i;
 const VERIFY=/Confirm it.s you|Help us confirm|Verify to continue|Verify you are human|Security verification|Confirma que eres tú|Verifica(?:r)? para continuar|Verificación de seguridad/i;
 const CAPTCHA_TEXT=/Drag the slider|fit the puzzle|Select \d objects?|same shape|Slide to complete|Rotate the (image|object)|Click on the (shapes|objects)|Arrastra el (?:control )?deslizante|Arrastra la pieza|completa(?:r)? el rompecabezas|Selecciona \d objetos|la misma forma/i;
 const CAPTCHA_SEL='[class*="captcha" i],[id*="captcha" i],[class*="secsdk" i],[class*="verify-bar" i],[class*="verify_bar" i],[class*="verify-wrap" i],[class*="verify-container" i],[class*="verify_container" i],iframe[src*="captcha" i]';
 const SKIP_TEXT='[data-e2e*="comment"],[data-e2e*="video-desc"],[data-e2e*="user-bio"],[data-e2e*="user-post"]';
 const MSG={
  captcha:'TikTok is showing a captcha. Aurora stopped the task. Solve it yourself in the TikTok tab.',
  verify:'TikTok is asking you to verify it is you. Aurora stopped the task. Complete the check yourself in the TikTok tab.',
  warning:'TikTok restricted this action ("slow down" or "try again later"). Aurora stopped the task. Wait at least a day before you go on.'
 };
 const cls=z=>typeof z.className==='string'?z.className:'';
 const big=z=>{const r=z.getBoundingClientRect();return r.width>150&&r.height>100;};
 const desc=z=>z.tagName.toLowerCase()+(z.id?'#'+z.id:'')+(cls(z)?'.'+cls(z).slice(0,60):'')+' "'+String(z.innerText||z.textContent||'').replace(/\s+/g,' ').slice(0,80)+'"';
 // Looks for a challenge that is really on screen: sized captcha widgets, captcha wording outside comments/captions, and warning dialogs/toasts.
 function detectChallenge(){
  for(const z of document.querySelectorAll(CAPTCHA_SEL))if(D.visible(z)&&big(z)&&(z.tagName==='IFRAME'||z.innerText||z.querySelector('iframe,canvas,img')))return {kind:'captcha',where:desc(z)};
  for(const el of document.querySelectorAll('div,span,p,h1,h2,h3,button')){
   if(el.childElementCount>2)continue;const t=el.textContent;if(!t||t.length>120||!CAPTCHA_TEXT.test(t))continue;
   if(D.visible(el)&&!el.closest(SKIP_TEXT))return {kind:'captcha',where:desc(el)};
  }
  for(const z of document.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="alert"],[class*="Toast" i]')){
   // A long list or an open comment panel is not a notice from TikTok; somebody's comment may say "try again later".
   if(!D.visible(z)||z.querySelector('[data-e2e="comment-item"],[data-e2e="comment-level-1"],[data-e2e="follow-info-popup"]')||z.closest(SKIP_TEXT))continue;const t=z.innerText||'';if(t.length>1500)continue;
   if(CAPTCHA_TEXT.test(t))return {kind:'captcha',where:desc(z)};
   if(VERIFY.test(t))return {kind:'verify',where:desc(z)};
   if(WARN.test(t))return {kind:'warning',where:desc(z)};
  }
  return null;
 }
 globalThis.AuroraChallenge=()=>{try{return detectChallenge();}catch{return null;}};
 let lastCheck=0;
 // Checked at most every 1.5 s so busy pages stay light.
 function blocked(force){
  if(location.pathname.includes('/login')||document.querySelector('input[name="password"]'))throw Error('Sign in to TikTok, then resume.');
  const now=Date.now();if(!force&&now-lastCheck<1500)return;lastCheck=now;
  const c=detectChallenge();
  if(c){T('challenge',c.kind,c.where);throw Error(MSG[c.kind]);}
 }
 // ---- Human-like pacing -------------------------------------------------------------------------------
 const rand=(a,b)=>a+Math.random()*(b-a);
 const think=(a,b)=>wait(rand(a,b));
 // Types one character at a time with a human rhythm: uneven gaps, longer after spaces and punctuation, the odd pause to think.
 // Very long texts are sped up so typing never takes more than about 90 seconds.
 async function typeHuman(text,id,put){
  const chars=[...String(text)];
  const gaps=chars.map((ch,i)=>{let g=rand(70,190);if(ch===' ')g+=rand(30,150);else if(/[.,!?;:]/.test(ch))g+=rand(120,380);if(Math.random()<0.04)g+=rand(450,1300);if(i===0)g+=rand(250,650);return g;});
  const total=gaps.reduce((a,b)=>a+b,0),scale=total>90000?90000/total:1;
  for(let i=0;i<chars.length;i++){if(i%8===0)await active(id);await put(chars[i]);await wait(gaps[i]*scale);}
 }
 async function active(id){blocked();const {job}=await chrome.storage.local.get('job');if(job?.id!==id||job.status!=='running')throw Error('Task stopped or paused.');}
 async function until(fn,id,ms=12000){for(let t=0;t<ms;t+=300){await active(id);const x=fn();if(x)return x;await wait(300);}return null;}
 async function collect(root,read,limit,id){
  const found=new Set();let stale=0;
  for(let i=0;i<20&&found.size<limit&&stale<3;i++){
   await active(id);const before=found.size;read().forEach(x=>found.add(x));stale=found.size===before?stale+1:0;
   if(found.size>=limit)break;
   const scroller=D.scrollContainer(root);
   if(scroller)scroller.scrollTop+=Math.max(300,scroller.clientHeight*0.8);
   else if(root.matches('[role="dialog"]'))break;
   else {const more=D.controls(root).find(b=>/^(Load more comments|View more comments|Cargar más comentarios|Ver más comentarios)$/i.test(b.textContent.trim()));if(more)more.click();else window.scrollBy(0,Math.max(500,innerHeight*0.8));}
   await wait(650);
  }
  return [...found].slice(0,limit);
 }
 async function receipt(key,status){const {receipts={}}=await chrome.storage.local.get('receipts');receipts[key]={status,time:Date.now()};await chrome.storage.local.set({receipts});}
 // Accounts to leave alone: null, or the reason.
 const out=(c,name)=>(c.never||[]).includes(name)?'on your never touch list':c.exclude.includes(name)?'excluded':null;
 // The person's own record of every real action: what, when, on whom, from which account.
 async function record(key,rec,result){if(!rec)return;const {actionLog=[]}=await chrome.storage.local.get('actionLog');actionLog.push({t:Date.now(),me:key.split(':')[0],act:key.split(':')[1],user:rec.user||'',url:rec.url||'',comment:rec.comment||'',result});await chrome.storage.local.set({actionLog:actionLog.slice(-10000)});}
 async function perform(key,id,click,confirm,message,rec){
  const {receipts={}}=await chrome.storage.local.get('receipts');
  if(receipts[key])return {message:`Skipped: this action was already ${receipts[key].status}. Check TikTok before creating another task.`};
  await think(900,2600);
  await active(id);await receipt(key,'attempted');await active(id);await click();T('click sent');
  const ok=await until(confirm,id,9000);T('confirmed',!!ok);
  await record(key,rec,ok?'done':'sent, not confirmed');
  if(!ok)throw Error('Action was sent but could not be confirmed. It will not be automatically repeated. Check TikTok.');
  await receipt(key,'confirmed');return {performed:true,message};
 }
// What the page looks like right now (for error reports): address, any dialog text, and the visible data-e2e names.
 const snapshot=()=>{try{const e2e=[...new Set([...document.querySelectorAll('[data-e2e]')].filter(e=>D.visible(e)).map(e=>e.getAttribute('data-e2e')))].slice(0,22).join(',');const dlg=[...document.querySelectorAll('[role="dialog"]')].filter(e=>D.visible(e)).map(e=>(e.innerText||'').replace(/\s+/g,' ').slice(0,50)).slice(0,2).join(' | ');return `path ${location.pathname}; dialogs: ${dlg||'none'}; visible: ${e2e}`.slice(0,420);}catch{return 'no snapshot';}};
// The Follow button in the author card of the open video (never one from a comment row or a suggestion list).
 const AUTHOR_SEL='[data-e2e="browse-username"],[data-e2e="video-author-uniqueid"],[data-e2e="browse-user-avatar"],[data-e2e="video-author-avatar"],[data-e2e="video-author-nickname"],[data-e2e="browse-user-name"]';
 const followLabel=b=>D.text(b);
 const authorFollow=root=>{const isF=b=>/^(Follow|Follow back|Following|Friends|Requested)$/i.test(followLabel(b));
  for(const a of [...root.querySelectorAll(AUTHOR_SEL)].filter(x=>D.visible(x))){for(let e=a.parentElement,i=0;e&&i<6;e=e.parentElement,i++){if(e.querySelector('[data-e2e="comment-item"],[data-e2e="comment-level-1"]'))break;const b=D.controls(e).find(isF);if(b)return b;}}
  return null;};
 async function postAction(c,id,root,actor){
  const urlAuthor=new URL(S.postURL(location.href)||location.href).pathname.split('/')[1].slice(1).toLowerCase();
  const author=await until(()=>D.author(root)||(D.names(root).includes(urlAuthor)?urlAuthor:null),id);T('author found',!!author);
  // TikTok also accepts the numeric account id in the address; the video id (already matched above) is then the proof of identity.
  if(!author||(!/^\d+$/.test(urlAuthor)&&author!==urlAuthor))throw Error('Cannot verify the video author'+(author?` (page shows @${author}, expected @${urlAuthor})`:' (no author link found on the page)')+'. Nothing submitted.');
  if(actor&&author===actor)return {message:'Skipped: this is your own post.'};
  {const why=out(c,author);if(why)return {message:`Skipped: @${author} is ${why}.`};}
  if(c.action!=='follow'){const old=F.tooOld(S.postURL(location.href),c.maxAge);if(old!==false)return {message:old?`Skipped: older than ${c.maxAge} days.`:'Skipped: the date of this video could not be read.'};}
  if(D.isAd(root))return {message:'Skipped: this is an ad.'};
  if(c.action==='follow'){
   const btn=await until(()=>authorFollow(D.scope()&&D.author(D.scope())===author?D.scope():root)||authorFollow(root),id,10000);
   if(!btn)return {message:'Skipped: no Follow button found next to the author.'};
   if(/^(Following|Friends|Requested)$/i.test(followLabel(btn)))return {message:'Skipped: already following or requested.'};
   if(c.dry)return {preview:true,message:`Preview: follow @${author}. No change made.`,items:[{act:'follow',user:author,url:`https://www.tiktok.com/@${author}`}]};
   if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
   return perform(`${actor}:follow:${author}:${id}`,id,()=>(authorFollow(root)||btn).click(),()=>{const b=authorFollow(root);return !b||/^(Following|Friends|Requested)$/i.test(followLabel(b));},`Followed @${author}.`,{user:author,url:S.postURL(location.href)});
  }
  if(c.action==='like'){
   const button=await until(()=>D.likeButton(root,author),id);if(!button&&/\/photo\//.test(location.pathname))return {message:'Skipped: Like control not found on this photo post (photo layouts can differ). Use Check page if this repeats.'};if(!button)throw Error(`Cannot identify a unique video Like control (found ${D.likeCandidates(root).length}; the page has ${document.querySelectorAll('[data-e2e="browse-like-icon"],[data-e2e="like-icon"]').length} like icons, ${[...document.querySelectorAll('[data-e2e="browse-like-icon"],[data-e2e="like-icon"]')].filter(e=>D.visible(e)).length} visible).`);
   const state=D.likeState(button);T('like candidates',D.likeCandidates(root).length,'state',state);
   if(state===true)return {message:'Skipped: video already liked.'};
   if(state!==false)throw Error('Cannot read whether this video is liked. No click sent.');
   if(c.dry)return {preview:true,message:`Preview: would like ${D.postInfo(root,author)}. No change made.`,about:D.postInfo(root,author),items:[{act:'like',url:S.postURL(location.href),text:D.postInfo(root,author)}]};
   if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
   return perform(`${actor}:like:${S.pageKey(location.href)}:${id}`,id,()=>{
    // Last look before the click: on a video you already like, this same button takes the like away.
    const now=D.likeButton(root.isConnected?root:(videoRoot()||document),author);if(!now||D.likeState(now)!==false)throw Object.assign(Error('Skipped: the video changed right before the click (it may already be liked). No click was sent.'),{noClick:true});
    now.click();},()=>D.likeState(D.likeButton(root,author))===true,'Liked video.',{user:author,url:S.postURL(location.href)}).catch(e=>{if(e.noClick)return {message:e.message};throw e;});
  }
  if(c.action==='comment'){
   // The page can replace the comment box while typing, so always look it up fresh instead of holding on to one element.
   const live=()=>D.scope()||root;let lastField=null;const findField=()=>{const f=D.commentField(live())||D.commentField(document)||(lastField&&lastField.isConnected&&D.visible(lastField)?lastField:null);if(f)lastField=f;return f;};
   // Describes the comment-related parts of the page so a failed run shows what TikTok actually rendered.
   const probe=()=>{const v=[...document.querySelectorAll('[data-e2e*="comment"]')].slice(0,14).map(e=>(e.getAttribute('data-e2e')||'')+(D.visible(e)?'+':'-')+(e.isContentEditable?'E':'')).join(' ');const ed=[...document.querySelectorAll('textarea,[contenteditable="true"],[role="textbox"]')].map(e=>e.tagName.toLowerCase()+(D.visible(e)?'+':'-')).join(' ');return `url=${location.pathname} e2e[${v}] editors[${ed}] fieldNow=${!!findField()}`;};
   // TikTok shows the comment panel by itself once the page has loaded, so give it time before clicking the (toggle) comments icon.
   {const t0=Date.now();while(document.readyState!=='complete'&&Date.now()-t0<15000){await active(id);await wait(300);}
    for(let k=0;k<10&&!findField();k++){await active(id);await wait(400);}}
   // TikTok's side panel can be showing the "You may like" tab; switch it to Comments like a person would.
   const showCommentsTab=()=>{const t=D.commentsTab();if(t){D.press(t);T('switched the side panel to Comments');}return !!t;};
   if(!findField()&&showCommentsTab())await until(findField,id,5000);
   if(!findField()){for(let tries=0;tries<2&&!findField();tries++){const open=D.commentsButton(live());T('comments button found',!!open);if(!open)break;D.press(open);T('clicked the comments icon, attempt',tries+1);await until(findField,id,6000);}}
   if(!findField()&&showCommentsTab())await until(findField,id,3000);
   T('comment dom',probe());
   const field=findField();T('comment box found',!!field);
   if(!field)return {message:'Skipped: comments are disabled or the comment field is unavailable.'};
   if(c.dry){const say=c.commentMany?await AuroraComments.pick(c,'preview:'+S.pageKey(location.href)):c.comment,on=D.postInfo(root,author);return {preview:true,message:`Preview: would comment “${say}” on ${on}. Nothing posted.`,about:on+(c.commentMany?' ← “'+say+'”':''),items:[{act:'comment',url:S.postURL(location.href),text:on,comment:say}]};}
   if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
   const key=`${actor}:comment:${S.pageKey(location.href)}`;
   const {receipts={}}=await chrome.storage.local.get('receipts');if(receipts[key])return {message:'Skipped: Aurora already attempted a comment on this post. No duplicate sent.'};
   if(D.fieldText(field).trim())throw Error('The comment box already contains text. Clear it manually before resuming.');
   const want=(c.commentMany?await AuroraComments.pick(c,key):c.comment).replace(/\s*[\r\n]+\s*/g,' ').trim();
   const ownComment=()=>[...D.commentRows(live()),...D.commentRows(document)].some(row=>D.commentAuthor(row)===actor&&row.textContent.includes(want));
   if(ownComment())return {message:'Skipped: your comment is already visible.'};
   await active(id);await think(500,1400);
   // Let the video page finish loading and re-rendering before typing; TikTok can close or rebuild the comment panel while it hydrates.
   {const t0=Date.now();while(document.readyState!=='complete'&&Date.now()-t0<15000){await active(id);await wait(300);}await think(1500,2800);
    let prev=findField(),still=0;while(still<4&&Date.now()-t0<25000){await active(id);await wait(400);const cur=findField();if(cur&&cur===prev)still++;else{still=0;prev=cur;}}
    if(!findField()){await wait(2000);if(!findField()){const open=D.commentsButton(live());T('panel closed while loading; reopening',!!open,probe());if(open){D.press(open);await until(findField,id,6000);}}}}
   // If TikTok closes the comment panel mid-typing, click the comments icon again to bring it back, then carry on from where we were.
   // Click where a person would: the element actually under the box (TikTok puts a placeholder layer over it), then focus the editor.
   try{const f0=findField(),r0=f0.getBoundingClientRect();D.press(document.elementFromPoint(r0.left+Math.min(r0.width/2,60),r0.top+r0.height/2)||f0);f0.focus();}catch{}await think(300,800);
   let typed='',recoveries=0;
   const recover=async()=>{const btns=D.commentsButtons(live());const open=btns[0];const st=b=>b?`${b.getAttribute('aria-pressed')||b.getAttribute('aria-expanded')||'-'}`:'none';
    for(let a=0;a<5&&open;a++){T('comment box lost; toggling the comments icon, try',a+1,'icons',btns.length,'state',st(open),probe());D.press(open);const f=await until(findField,id,2500);if(f)return f;}return null;};
   await typeHuman(want,id,async ch=>{
    let f=findField();if(!f){for(let k=0;k<8&&!f;k++){await wait(500);f=findField();}}
    if(!f&&recoveries<3){recoveries++;f=await recover();if(f){await wait(600);f=findField()||f;const now=D.fieldText(f).trim();if(now&&now!==typed){f.focus();if('value' in f)f.value='';else{document.execCommand('selectAll');document.execCommand('delete');}}if(D.fieldText(f).trim()!==typed)for(const x of typed)D.typeChar(f,x);T('comment box restored',recoveries);}}
    if(!f){T('comment box gone',probe(),snapshot());throw Error('The comment box disappeared while typing. Nothing was submitted. ['+snapshot()+']');}
    D.typeChar(f,ch);typed+=ch;
    if(typed.length===1){await wait(500);T('after the first character, box present',!!findField(),location.pathname);}
   });
   {const f=findField();T('typed',[...want].length,'characters');if(!f||D.fieldText(f).trim()!==want)throw Error('Typing did not complete as expected. Nothing was submitted.');}
   const submit=await until(()=>D.commentSubmit(live())||D.commentSubmit(document),id,5000);T('post button found',!!submit,'box still attached',field.isConnected);
   if(!submit)throw Error('Comment prepared but Post control is unavailable. Nothing was submitted.');
   return perform(key,id,()=>submit.click(),()=>{const f=findField();return (!f||!D.fieldText(f).trim())&&ownComment();},'Posted your comment.',{user:author,url:S.postURL(location.href),comment:want});
  }
  throw Error('Unsupported post action.');

 }

 // ===== In-place walk: open the first video of a profile or hashtag/discover page, act, press the next-video arrow, repeat (no page loads between videos). =====
 const progress=(id,acted,text,until,n,max)=>chrome.storage.local.set({walk:{id,acted,text,until:until||0,n:n||0,max:max||0,time:Date.now()}}).catch(()=>{});
 async function sleepActive(ms,id){for(let t=0;t<ms;t+=1000){await active(id);await wait(Math.min(1000,ms-t));}}
 const inVideo=()=>!!S.postURL(location.href);
 // The next-video arrow of TikTok's video viewer; the keyboard's Down arrow does the same thing when the button cannot be found.
 const nextArrow=()=>{const b=[...document.querySelectorAll('[data-e2e="arrow-right"],button[aria-label="Go to next video"],button[aria-label*="next video" i],[aria-label="Next video" i]')].find(e=>D.visible(e));return b?(b.closest('button,[role="button"]')||b):null;};
 const pressKey=(key,code)=>{const el=document.activeElement&&document.activeElement!==document.body?document.activeElement:document.body;for(const t of ['keydown','keyup'])el.dispatchEvent(new KeyboardEvent(t,{key,code:key,keyCode:code,which:code,bubbles:true,cancelable:true}));};
 // The part of the page that holds the video that is open now (its author, Like and Comment controls).
 const videoRoot=()=>{const likes=D.inOrder(D.likeCandidates(document)),like=D.loadedHere()?likes[0]:likes.find(e=>D.inView(e))||likes[0];for(let e=like;e&&e!==document.documentElement;e=e.parentElement)if(D.author(e))return e;return D.scope();};
 const tilesOf=s=>{const area=document.querySelector('[data-e2e="explore-item-list"],[data-e2e="user-post-item-list"],[data-e2e="challenge-item-list"],[data-e2e="search_top-item-list"]')||document.querySelector('main')||document.body;return [...area.querySelectorAll('a[href]')].filter(a=>S.postURL(a.href)&&D.visible(a)&&(!s.username||S.postURL(a.href).split('/')[3]==='@'+s.username));};
 const emptyWhy=s=>{const t=document.body.innerText||'';return /This account is private|Esta cuenta es privada/i.test(t)?'the account is private':/No content|No videos yet|hasn.t published any videos|has no videos|Sin contenido|Aún no hay vídeos|Aún no hay videos|no ha publicado ningún/i.test(t)?'it has no videos':/Couldn.t find this account|Account not found|this account (?:doesn.t|does not) exist|No se (?:pudo encontrar|ha encontrado) esta cuenta/i.test(t)?'the profile is unavailable':!s.username&&/No results|Couldn.t find|No videos|No se encontraron resultados|Sin resultados/i.test(t)?'no videos were found':null;};
 async function closeVideo(startKey){
  for(let n=0;n<3&&inVideo();n++){
   const x=[...document.querySelectorAll('[data-e2e="browse-close"],button[aria-label="Close"]')].find(e=>D.visible(e));
   if(x)(x.closest('button,[role="button"]')||x).click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,bubbles:true}));
   await wait(900);
  }
  if(S.pageKey(location.href)!==startKey){history.back();await wait(1200);}
 }
 // Where the facts of a profile stand: normally the main part, else the box with the name.
 const profileRoot=()=>{const r=D.scope()||document.body,h=D.profileHeader(r);return r.contains(h)?r:h;};
 // The account filters: opens nothing, reads the profile that is on screen.
 async function unwanted(c,name,id){
  if(!F.wants(c))return null;const read=()=>F.profile(name,profileRoot(),emptyWhy({username:name}));
  let f=read();for(let t=0;t<8000&&/^could not/.test(F.reject(c,f)||'');t+=500){await active(id);await wait(500);f=read();}
  T('profile facts',JSON.stringify(f));return F.reject(c,f);
 }
 async function walk(s,c,id,actor){
  const name=s.username||null,label=name?'@'+name:s.label;
  if(name){if(S.profileName(location.href)?.toLowerCase()!==name)throw Error('Profile changed; refusing to act on a different account.');const why=out(c,name);if(why)return {message:`Skipped: @${name} is ${why}.`};if(actor===name)return {message:'Skipped: your own profile.'};
   const no=await unwanted(c,name,id);if(no)return {message:`Skipped @${name}: ${no}.`};}
  const startKey=S.pageKey(location.href);
  if(inVideo())await closeVideo(startKey);
  const tile=await until(()=>tilesOf(s)[0]||(emptyWhy(s)?'none':null),id,15000);
  if(!tile||tile==='none')return {message:`Skipped ${label}: ${emptyWhy(s)||'no videos were found'}.`};
  const verb=c.action==='comment'?'commented on':c.action==='follow'?'followed the authors of':'liked';
  const per=name?c.perUser:c.scanLimit;
  const max=Math.max(1,Math.min(per,Math.max(1,(c.limit||1)-(s.done||0)),s.room==null?Infinity:Math.max(1,s.room)));
  T('walk',label,'tiles',tilesOf(s).length,'max',max);await progress(id,0,label+': opening the first video…');
  tile.scrollIntoView({block:'center',behavior:'instant'});await think(700,1500);await active(id);tile.click();
  if(!await until(()=>{if(!inVideo())return false;const r=videoRoot();return r&&D.author(r);},id,15000))throw Error('The first video did not open. Check the task tab and resume.');
  let acted=0,lastSkip='',passed=0;const why={};const about=[],items=[],visited=new Set(),retried=new Set(),seenAuthors=new Set();
  const both=c.action==='followlike',lf={likes:0,follows:0};
  // Follow + like: on each video like it, then follow its author; either half may be skipped (already liked / already following).
  const likeFollow=async root=>{
   const res=[];let err=null;const ok=x=>x&&(x.performed||x.preview);const author=D.author(root);
   try{res[0]=await postAction({...c,action:'like'},id,root,actor);}catch(e){err=e;res[0]={message:'Skipped: like failed ('+e.message+')'};}
   if(author&&!seenAuthors.has(author)){seenAuthors.add(author);
    if(res[0].performed){await think(1500,3000);await active(id);}
    try{res[1]=await postAction({...c,action:'follow'},id,videoRoot()||root,actor);}catch(e){err=err||e;res[1]={message:'Skipped: follow failed ('+e.message+')'};}
   }else res[1]={message:author?'Skipped: this author was already handled.':'Skipped: could not identify the author.'};
   if(ok(res[0]))lf.likes++;if(ok(res[1]))lf.follows++;
   if(!ok(res[0])&&!ok(res[1])&&err)throw err;
   return {performed:!!(res[0].performed||res[1].performed),preview:!!(res[0].preview||res[1].preview),items:res.flatMap(x=>x?.items||[]),about:res[0]?.about||'',message:res.map(x=>x&&x.message).filter(Boolean).join(' ')};
  };
  try{
   for(let i=0;i<max*4+6&&acted<max;i++){
    await active(id);
    const key=S.pageKey(location.href);if(!inVideo()||visited.has(key))break;visited.add(key);
    await until(()=>{const r=videoRoot();return r&&D.author(r)&&(c.action==='like'||c.action==='followlike'?D.likeCandidates(r).length:c.action==='follow'?authorFollow(r):true);},id,12000);
    const root=videoRoot();if(!root)throw Error('Lost the open video. Check the task tab and resume.');
    T('walk video',key);await progress(id,acted,label+': video '+visited.size+' — '+(c.dry?'checking':c.action==='comment'?'commenting':c.action==='follow'?'following':'liking')+'…',0,visited.size,max);
    let r;const who=c.action==='follow'?D.author(root):null;
    if(both)r=await likeFollow(root);else if(who&&seenAuthors.has(who))r={message:'Skipped: this author was already handled.'};else{if(who)seenAuthors.add(who);
    try{r=await postAction(c,id,root,actor);}
    catch(e){
     if(c.action!=='comment'||!/comment box disappeared/.test(String(e.message))||retried.has(key))throw e;
     retried.add(key);T('comment box lost: re-opening this video once');await progress(id,acted,label+': video '+visited.size+' — the comment box closed, re-opening…',0,visited.size,max);
     await think(1500,2500);
     if(!inVideo()||S.pageKey(location.href)!==key){const again=tilesOf(s).find(a=>S.pageKey(a.href)===key);if(!again)throw e;again.scrollIntoView({block:'center',behavior:'instant'});await think(600,1200);await active(id);again.click();if(!await until(()=>inVideo()&&S.pageKey(location.href)===key&&(r=>r&&D.author(r))(videoRoot()),id,15000))throw e;}
     else await wait(2500);
     r=await postAction(c,id,videoRoot()||root,actor);
    }
    }
    if(r.items)items.push(...r.items);
    if(r.performed||r.preview){acted++;if(r.about)about.push(name?r.about.replace(/^@\S+’s (video|photo post),? /,''):r.about);}else{passed++;lastSkip=String(r.message||'').replace(/^Skipped:\s*/,'');{const w=/already liked/i.test(lastSkip)?'already liked':/^older than/i.test(lastSkip)?'older than '+c.maxAge+' day'+(c.maxAge===1?'':'s'):/date of this/i.test(lastSkip)?'with a date that could not be read':/never touch list/i.test(lastSkip)?'on your never touch list':lastSkip.replace(/\.$/,'').slice(0,80)||'other';why[w]=(why[w]||0)+1;}}
    await progress(id,acted,label+': video '+visited.size+' '+(r.performed?'done ✓':r.preview?'checked':'skipped ('+lastSkip+')')+' · '+acted+'/'+max+(name?' on this profile':''),0,visited.size,max);
    if(acted>=max)break;
    // pace only after a real action; skipped videos move on quickly
    if(r.performed){const ms=Math.round(c.delay*1000*(1+Math.random()*0.4));await progress(id,acted,label+': video '+visited.size+' done ✓ · '+acted+'/'+max+(name?' on this profile':''),Date.now()+ms,visited.size,max);await sleepActive(ms,id);}
    await active(id);await think(700,1800);
    const next=nextArrow();T('next arrow',!!next);
    if(next)next.click();else pressKey('ArrowDown',40);
    let moved=await until(()=>S.pageKey(location.href)!==key,id,next?6000:8000);
    if(!moved&&next){T('Next arrow did not advance; trying the Down key');pressKey('ArrowDown',40);moved=await until(()=>S.pageKey(location.href)!==key,id,6000);}
    if(!moved){T('Next did not advance: last video');break;}
    await think(700,1500);
   }
  }finally{try{await closeVideo(startKey);}catch{}}
  if(!acted)return {skipped:passed,message:`Skipped ${label}: ${lastSkip||'nothing eligible'}.`};
  const extra=passed?` (skipped: ${Object.entries(why).map(([w,n])=>n+' '+w).join(', ')})`:'';
  const where=name?'on @'+name:'from '+label;
  if(both)return c.dry?{preview:true,count:acted,skipped:passed,items,message:`Preview: would like ${lf.likes} and follow ${lf.follows} authors from ${acted} video${acted===1?'':'s'} ${where}. Nothing changed.`}:{performed:true,count:acted,skipped:passed,likes:lf.likes,follows:lf.follows,message:`Liked ${lf.likes} video${lf.likes===1?'':'s'} and followed ${lf.follows} author${lf.follows===1?'':'s'} ${where}.`};
  return c.dry?{preview:true,count:acted,skipped:passed,items,message:`Preview: would ${c.action==='comment'?'comment on':c.action==='follow'?'follow the authors of':'like'} ${acted} video${acted===1?'':'s'} ${where}${extra}${about.length?': '+about.join(', '):''}. Nothing changed.`}:{performed:true,count:acted,skipped:passed,message:`${verb[0].toUpperCase()+verb.slice(1)} ${acted} video${acted===1?'':'s'} ${where}${extra}.`};
 }
 // Makes sure the open list shows the wanted tab (Following / Followers).
 async function pickListTab(dialog,source){
  const tab=[...dialog.querySelectorAll('div,span,button,[role="tab"]')].filter(e=>D.visible(e)&&!e.children.length&&new RegExp('^'+W.list(source)+'$','i').test(e.textContent.trim()))[0];
  if(tab){D.press(tab.closest('[class*="TabItem"],[role="tab"]')||tab);await think(900,1500);}
 }
 // ===== Follow from a followers/following list in place: open the list, press Follow on each row, scroll for more (no profile pages are opened). =====
 async function listFollow(s,c,id,actor){
  const owner=s.username,label=s.source+' of @'+owner;
  if(S.profileName(location.href)?.toLowerCase()!==owner)throw Error('Profile changed; refusing to act on a different account.');
  const popup=()=>[...document.querySelectorAll('[data-e2e="follow-info-popup"]')].find(e=>D.visible(e))||D.listDialog(s.source);
  let dialog=popup();
  if(!dialog){const open=await until(()=>S.listControl(document,s.source),id,15000);if(!open)throw Error(`Could not find the ${s.source} control. Open that list on the task tab and resume.`);await think(600,1300);await active(id);D.press(open);dialog=await until(popup,id,10000);}
  if(!dialog)throw Error(`The ${s.source} dialog did not open. Open it manually and resume.`);
  await pickListTab(dialog,s.source);dialog=popup()||dialog;
  const rows=()=>{const d=popup()||dialog;return [...d.querySelectorAll('li')].map(li=>{const a=li.querySelector('a[href*="/@"]'),name=S.profileName(a?.href||'')?.toLowerCase(),btn=li.querySelector('[data-e2e="follow-button"]');return name&&btn&&D.visible(btn)?{li,name,btn}:null;}).filter(Boolean);};
  const state=b=>{const t=W.en(b.textContent);return /^(Following|Friends|Requested)$/i.test(t)?'done':/^Follow( back)?$/i.test(t)?'follow':'other';};
  if(!await until(()=>rows().length,id,12000))throw Error(`The ${s.source} list is empty or TikTok did not expose accounts.`);
  const items=[];
  const max=Math.max(1,Math.min(c.scanLimit,Math.max(1,(c.limit||1)-(s.done||0)),s.room==null?Infinity:Math.max(1,s.room)));
  T('listfollow',label,'rows',rows().length,'max',max);
  const seen=new Set();let acted=0,skipped=0,stale=0;
  try{
   while(acted<max&&seen.size<c.scanLimit&&stale<4){
    await active(id);
    const row=rows().find(r=>!seen.has(r.name));
    if(!row){
     // nothing new in view: scroll the list down so TikTok loads more
     const before=rows().length,box=D.scrollContainer(popup()||dialog);
     if(box)box.scrollTop+=Math.max(300,box.clientHeight*0.85);else window.scrollBy(0,600);
     await wait(1300);stale=rows().length>before?0:stale+1;continue;
    }
    stale=0;seen.add(row.name);
    row.li.scrollIntoView({block:'center',behavior:'instant'});
    if(out(c,row.name)||row.name===actor){skipped++;continue;}
    const st=state(row.btn);
    if(st!=='follow'){skipped++;continue;}   // already following / requested
    await progress(id,acted,label+': @'+row.name+' — '+(c.dry?'checking':'following')+'…',0,seen.size,max);
    if(c.dry){acted++;items.push({act:'follow',user:row.name,url:'https://www.tiktok.com/@'+row.name});await progress(id,acted,label+': @'+row.name+' checked · '+acted+'/'+max,0,seen.size,max);continue;}
    if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
    const r=await perform(`${actor}:follow:${row.name}:${id}`,id,()=>{(rows().find(x=>x.name===row.name)||row).btn.click();},()=>{const now=rows().find(x=>x.name===row.name);return !now||state(now.btn)==='done';},`Followed @${row.name}.`,{user:row.name,url:'https://www.tiktok.com/@'+row.name});
    if(r.performed){
     acted++;
     const ms=Math.round(c.delay*1000*(1+Math.random()*0.4));
     await progress(id,acted,label+': followed @'+row.name+' ✓ · '+acted+'/'+max,Date.now()+ms,seen.size,max);
     if(acted<max)await sleepActive(ms,id);
    }else skipped++;
   }
  }finally{
   try{const x=document.querySelector('[data-e2e="follow-popup-close"]');if(x&&D.visible(x))x.click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,bubbles:true}));await wait(600);}catch{}
  }
  if(!acted)return {message:`Skipped ${label}: nobody to follow in the first ${seen.size} accounts${skipped?` (${skipped} already followed, excluded or yourself)`:''}.`};
  const extra=skipped?` (${skipped} skipped)`:'';
  return c.dry?{preview:true,count:acted,items,message:`Preview: would follow ${acted} account${acted===1?'':'s'} from the ${label}${extra}: ${items.map(x=>'@'+x.user).join(', ')}. Nothing changed.`}:{performed:true,count:acted,message:`Followed ${acted} account${acted===1?'':'s'} from the ${label}${extra}.`};
 }
 // Who wrote what under the open video.
 const commentsOf=root=>D.commentRows(root).map(row=>({user:D.commentAuthor(row),text:D.commentText(row)})).filter(x=>x.user);
 // The page can open on "You may like" or with the comments closed: open them, as a person would. This changes nothing on TikTok.
 async function openComments(root,seen,look){
  if(await look(seen,6000))return true;
  for(const pick of[()=>D.commentsTab(),()=>D.commentsButton(root),()=>D.commentsTab()]){const b=pick();if(!b)continue;D.press(b);T('opening the comments with',D.text(b).slice(0,30)||b.getAttribute('aria-label')||'the comments icon');if(await look(seen,6000))return true;}
  return false;
 }
 async function step(s,c,id){
  await active(id);
  if(!await until(()=>D.scope(),id,15000))throw Error('TikTok did not render this page. Check access and resume.');
  const root=D.scope();T('step',s.kind,c.action||'','container',root.tagName.toLowerCase()+(root.id?'#'+root.id:''));
  if(S.pageKey(location.href)!==S.pageKey(s.url))throw Error('TikTok changed targets. Nothing was submitted.');
  if(s.kind==='posts'){
   // Read only the profile/hashtag video grid (never menus or side panels), and on a profile only that profile's own videos.
   const grid='[data-e2e="user-post-item-list"],[data-e2e="challenge-item-list"],[data-e2e="explore-item-list"]';
   const read=()=>{const r=D.scope()||root,area=r.querySelector(grid)||r;return [...area.querySelectorAll('a[href]')].map(a=>S.postURL(a.href)).filter(Boolean).filter(u=>!s.username||u.split('/')[3]==='@'+s.username);};
   const empty=()=>{if(!s.username)return null;const t=document.body.innerText||'';return /This account is private|Esta cuenta es privada/i.test(t)?'the account is private':/No content|No videos yet|hasn.t published any videos|has no videos|Sin contenido|Aún no hay vídeos|Aún no hay videos|no ha publicado ningún/i.test(t)?'it has no videos':/Couldn.t find this account|Account not found|this account (?:doesn.t|does not) exist|No se (?:pudo encontrar|ha encontrado) esta cuenta/i.test(t)?'the profile is unavailable':null;};
   const ready=await until(()=>read().length||empty(),id,15000);
   if(!ready)throw Error('No posts appeared. Use an accessible hashtag/profile; check the task tab.');
   if(!read().length)T('empty profile:',ready);
   if(!read().length)return {posts:[],note:`Skipped @${s.username}: ${ready}.`};
   T('post links',read().length);
   const posts=await collect(root,read,['hashtag','explore'].includes(c.mode)?c.scanLimit:c.perUser,id);
   return {posts,note:'Collected available posts within your scan limit.'};
  }
  if(s.kind==='users'){
   if(s.source==='commenters'){
    // The page can open on "You may like" or with the comments closed: open them, as a person would. This changes nothing on TikTok.
    const seen=()=>D.commenters(root).length;await openComments(root,seen,(fn,ms)=>until(fn,id,ms));
    if(!seen()&&D.commentRows(root).length)throw Error('The comments are open, but Aurora could not read who wrote them. TikTok may have changed its page. Please send the debug report.');
    if(!seen())throw Error('No comments could be read here. The video may have none, or they are switched off. Open the comments on the task page and resume, or skip this video.');
    // Not the owner of the video, and not yourself: you want their audience.
    const owner=(S.postURL(location.href)||'').split('/')[3]?.slice(1),me=D.actor(),said=new Map();
    const read=()=>{for(const x of commentsOf(root))if(x.user!==owner&&x.user!==me){const l=said.get(x.user)||[];if(!l.includes(x.text))l.push(x.text);said.set(x.user,l);}return [...said.keys()];};
    const all=await collect(root,read,c.scanLimit,id),pick=n=>said.get(n).find(t=>F.says(t,c.words)),users=c.words?.length?all.filter(pick):all;
    return {users,said:Object.fromEntries(users.map(n=>[n,(c.words?.length?pick(n):said.get(n)[0]).slice(0,140)])),note:c.words?.length?`Read the comments of ${all.length} people; ${users.length} used your words.`:all.length?'Comment authors only; hidden comments are not accessible.':'Only the owner of the video has commented.'};
   }
   let dialog=D.listDialog(s.source);
   if(!dialog){const button=await until(()=>S.listControl(root,s.source),id);if(!button)throw Error(`Could not find the ${s.source} control. Open that list on the task tab and resume.`);button.click();dialog=await until(()=>D.listDialog(s.source),id);}
   if(!dialog)throw Error(`The ${s.source} dialog did not open. Open it manually and resume.`);
   await pickListTab(dialog,s.source);dialog=D.listDialog(s.source)||dialog;
   const own=S.profileName(location.href)?.toLowerCase(),listed=()=>D.names(dialog).filter(n=>n!==own);
   if(!await until(()=>listed().length,id))throw Error('The list is empty or TikTok did not expose accounts.');
   return {users:await collect(dialog,listed,c.scanLimit,id),note:'Collected available accounts within your scan limit.'};
  }
  if(s.kind==='author'){const author=await until(()=>D.author(root),id);if(!author)throw Error('Cannot identify this post author.');return {users:[author]};}
  const actor=D.actor();T('signed in',!!actor);
  if(s.kind==='account'){
   const name=S.profileName(location.href)?.toLowerCase();if(name!==s.username)throw Error('Profile changed; refusing to act on a different account.');
   {const why=out(c,name);if(why)return {message:`Skipped: @${name} is ${why}.`};}if(actor===name)return {message:'Skipped: your own profile.'};
   const hdr=()=>D.profileHeader(D.scope()||root);let header=hdr();
   const ids=()=>[...hdr().querySelectorAll('[data-e2e="user-title"],[data-e2e="user-subtitle"]')].map(e=>e.textContent.trim().replace(/^@/,'').toLowerCase());
   const verified=await until(()=>ids().includes(name)||(hdr()!==document.body&&(hdr().innerText||'').toLowerCase().includes(name)&&ids().length),id,15000);
   if(!verified)throw Error('Cannot verify the rendered profile. No account action sent.');header=hdr();
   await until(()=>D.button(hdr(),'Follow')||D.button(hdr(),'Follow back')||D.button(hdr(),'Following')||D.button(hdr(),'Requested')||D.button(hdr(),'Friends')||D.button(hdr(),'Edit profile'),id);
   if(D.button(hdr(),'Edit profile'))return {message:'Skipped: your own profile.'};
   if(c.action==='follow'){
    if(D.button(hdr(),'Following')||D.button(hdr(),'Requested')||D.button(hdr(),'Friends'))return {message:'Skipped: already following or requested.'};
    const button=D.button(hdr(),'Follow')||D.button(hdr(),'Follow back');if(!button)throw Error('Follow control unavailable.');
    const no=await unwanted(c,name,id);if(no)return {message:`Skipped @${name}: ${no}.`};
    if(c.dry){
     const secret=F.profile(name,profileRoot(),emptyWhy({username:name})).priv===true?' (private account: this sends a request)':'',line='@'+name+(s.said?', who wrote “'+s.said+'”':'')+secret;
     return {preview:true,message:`Preview: follow ${line}. No change made.`,items:[{act:'follow',user:name,url:`https://www.tiktok.com/@${name}`,...(s.said||secret?{text:line}:{})}]};
    }
    if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
    return perform(`${actor}:follow:${name}:${id}`,id,()=>button.click(),()=>D.button(hdr(),'Following')||D.button(hdr(),'Requested')||D.button(hdr(),'Friends'),`Followed/requested @${name}.`,{user:name,url:`https://www.tiktok.com/@${name}`});
   }
   if(c.action!=='unfollow'||c.mode!=='users')throw Error('Unfollow requires an explicit username list.');
   const following=D.button(hdr(),'Following')||D.button(hdr(),'Friends');if(!following)return {message:'Skipped: not currently following.'};
   if(c.dry)return {preview:true,message:`Preview: unfollow @${name}. No change made.`,items:[{act:'unfollow',user:name,url:`https://www.tiktok.com/@${name}`}]};
   if(!actor)throw Error('Cannot identify the signed-in account. Refresh TikTok.');
   return perform(`${actor}:unfollow:${name}:${id}`,id,async()=>{following.click();const next=await until(()=>D.button(hdr(),'Follow')||D.button(hdr(),'Follow back')||[...document.querySelectorAll('[role="dialog"]')].map(d=>D.button(d,'Unfollow')).find(Boolean),id);if(!next)throw Error('Unfollow outcome is uncertain. Check TikTok manually.');if(D.text(next)==='Unfollow'){await active(id);next.click();}},()=>D.button(hdr(),'Follow')||D.button(hdr(),'Follow back'),`Unfollowed @${name}.`,{user:name,url:`https://www.tiktok.com/@${name}`});
  }
  if(s.kind==='listfollow')return listFollow(s,c,id,actor);
  if(s.kind==='walk')return walk(s,c,id,actor);
  if(s.kind!=='engage')throw Error('Unknown step. Create a new task.');
  return postAction(c,id,root,actor);
 }
 // Read-only report used by the on-page "Check page" button. Contains counts and yes/no only, no names or tokens.
 globalThis.AuroraDiagnose=()=>{
  const root=D.scope()||document.body,mark=ok=>ok?'✓':'✗';
  const kind=S.postURL(location.href)?'video':S.profileName(location.href)?'profile':/^\/tag\//.test(location.pathname)?'hashtag':'other';
  const likes=D.likeCandidates(root).length,lang=(document.documentElement.lang||'').toLowerCase();
  const rows=[
   ['Page type',kind],
   ['Signed in',mark(!!D.actor())],
   ['English or Spanish interface',mark(/^(en|es)/.test(lang))+(lang?` (${lang})`:'')],
   ['Page container found',mark(!!D.scope())],
   ['Video author found',kind==='video'?mark(!!D.author(root)):'n/a'],
   ['Like buttons found',kind==='video'?`${likes} ${mark(likes>=1)}`:'n/a'],
   ['Like state readable',kind==='video'?mark(D.likeState(D.likeButton(root,D.author(root)))!==null):'n/a'],
   ['Profile name header',kind==='profile'?mark(!!D.profileHeader(root).parentElement?.querySelector('[data-e2e="user-title"],[data-e2e="user-subtitle"]')):'n/a'],
   ['Follow/Following button',kind==='profile'?mark(['Follow','Follow back','Following','Requested','Friends','Edit profile'].some(l=>D.button(D.profileHeader(root),l))):'n/a'],
   ['Comment box found',kind==='video'?mark(!!(D.commentField(root)||D.commentField(document))):'n/a'],
   ['Comments button found',kind==='video'?mark(!!D.commentsButton(root)):'n/a'],
   ['Next-video arrow found',kind==='video'?mark(!!(document.querySelector('[data-e2e="arrow-right"],button[aria-label*="next video" i]'))):'n/a'],
   ['Video links on page',String([...root.querySelectorAll('a[href]')].filter(a=>S.postURL(a.href)).length)],
   ['Comment rows',String(D.commentRows(root).length)],
   ['Followers/following popup',mark(!!D.listDialog('followers')||!!D.listDialog('following'))],
   ['Captcha/warning visible',(()=>{if(location.pathname.includes('/login'))return 'login page';const c=detectChallenge();return c?'YES: '+c.kind+' ('+c.where+')':'no';})()]
  ];
  return 'Aurora page check\n'+rows.map(([k,v])=>`${k}: ${v}`).join('\n');
 };
 chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='step'||s.id!==chrome.runtime.id)return;if(locked){reply({wait:'Waiting for the current step.'});return;}locked=true;trace=[];const diag=()=>{try{return globalThis.AuroraDiagnose();}catch{return '';}};step(m.step,m.config,m.jobId).then(r=>reply({...r,trace}),e=>reply({error:e.message,trace,diag:diag(),stack:String(e.stack||'').split('\n').slice(0,4).join('\n')})).finally(()=>locked=false);return true;});
 // "Check TikTok": looks at the open page and says which parts Aurora can read. It never clicks anything.
 async function health(page){
  const rows=[],add=(name,ok,detail)=>rows.push({name,ok:!!ok,detail:detail||''}),look=async(fn,ms)=>{for(let t=0;t<ms;t+=500){const v=fn();if(v)return v;await wait(500);}return null;};
  try{blocked(true);}catch(e){add('TikTok page',false,e.message);return{rows};}
  if(page==='profile'){
   add('Signed-in account',await look(()=>D.actor(),12000));
   const FOLLOW=['Follow','Follow back','Following','Requested','Friends','Edit profile'],hdr=()=>D.profileHeader(D.scope()||document.body),tiles=()=>tilesOf({username:S.profileName(location.href)?.toLowerCase()});
   await look(()=>FOLLOW.some(l=>D.button(hdr(),l))&&tiles().length,15000);
   add('Follow button',FOLLOW.some(l=>D.button(hdr(),l)));add('Followers list button',S.listControl(document,'followers'));add('Videos of a profile',tiles().length);
   // Read the language last: TikTok first sends an English page and changes its words afterwards.
   {const l=(document.documentElement.lang||'').toLowerCase(),es=/^es/.test(l)||D.controls(document).some(b=>/^(Seguir|Siguiendo|Para ti|Explorar|Perfil)$/.test(b.textContent.trim())),en=!es&&/^en/.test(l);rows.unshift({name:'Language',ok:es||en,detail:es?'Spanish (new: preview first and read the results)':en?'English':'Set TikTok to English'});}
   return{rows,post:tiles().map(a=>S.postURL(a.href)).find(u=>/\/video\//.test(u||''))||null};
  }
  if(page==='post'){
   const who=()=>{const r=videoRoot();return r&&D.author(r);};await look(()=>who()&&D.likeButton(videoRoot(),who()),15000);await look(()=>!/no caption found/.test(D.postInfo(videoRoot()||document.body,who())),6000);const r=videoRoot()||document.body,name=D.author(r),like=D.likeButton(r,name);
   add('Owner of a video',name);add('Caption',!/no caption found/.test(D.postInfo(r,name)));add('Like button of a video',like);add('Tells liked from not liked',D.likeState(like)!==null);add('Comments',D.commentField(document)||D.commentsButton(r));
  }
  return{rows};
 }
 chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='health'||s.id!==chrome.runtime.id||s.tab)return;health(m.page).then(reply,e=>reply({error:e.message}));return true;});
 // ===== Reply helper and video report: read the person's own pages. Apart from opening the comments, nothing is pressed. =====
 async function readOwn(m){
  const look=async(fn,ms)=>{for(let t=0;t<ms;t+=400){blocked();const v=fn();if(v)return v;await wait(400);}return null;};blocked(true);
  if(m.what==='me'){const me=await look(()=>D.actor(),12000);if(!me)throw Error('Cannot identify the signed-in account. Sign in to TikTok and try again.');return{me};}
  const movedOn=()=>({video:{url:m.url,time:F.time(m.url),views:null,likes:null,comments:null,shares:null,text:''},list:[],moved:true});
  if(!await look(()=>S.pageKey(location.href)===S.pageKey(m.url),10000)){if(m.what==='video')return movedOn();throw Error('TikTok opened a different page. Try again.');}
  if(m.what==='grid'){
   // A scheduled video shows its date ("2026 - 12 - 28 19:00") where others show their views: only a number standing alone counts.
   const viewsOf=a=>{const t=String((a.querySelector('[data-e2e="video-views"]')||a.querySelector('strong'))?.textContent||'').trim();return /^[\d.,]+\s*(?:K|M|B|mil|mill\.?|millones)?$/i.test(t)?F.count(t):null;};
   const s={username:m.me},read=()=>tilesOf(s);await look(()=>read().length||emptyWhy(s),15000);const got=new Map(),names=new Map();let stale=0;
   for(let i=0;i<25&&got.size<m.max&&stale<3;i++){
    const before=got.size;for(const a of read()){const url=S.postURL(a.href),alt=String(a.querySelector('img')?.alt||'').replace(/\s+(created by|creado por) .*$/is,'').replace(/\s+/g,' ').trim();if(alt.length>3)names.set(url,alt.slice(0,150));const v=viewsOf(a);if(!got.has(url)||got.get(url)===null)got.set(url,v);}
    stale=got.size===before?stale+1:0;if(got.size>=m.max)break;window.scrollBy(0,innerHeight);await wait(700);blocked();
   }
   return{videos:[...got].slice(0,m.max).map(([url,views])=>({url,views,time:F.time(url),text:names.get(url)||''}))};
  }
  if(m.what==='video'){
   await look(()=>{const r=videoRoot();return r&&D.author(r);},12000);
   // TikTok moves on to other people's videos by itself: hold the player, and believe only what is read while my own video is open.
   const mine=()=>{const who=F.owner(m.url)||D.author(videoRoot()||document.body);return S.pageKey(location.href)===S.pageKey(m.url)&&(!who||who===m.me);};
   if(!mine())return movedOn();
   for(const p of document.querySelectorAll('video'))try{p.pause();}catch{}
   const root=videoRoot()||document.body,f=F.video(m.url),near=q=>F.count([...root.querySelectorAll(q)].find(D.visible)?.textContent),cap=D.caption(root);
   const v={url:m.url,time:F.time(m.url),views:f.views,likes:f.likes??near('[data-e2e="like-count"],[data-e2e="browse-like-count"]'),comments:f.comments??near('[data-e2e="comment-count"],[data-e2e="browse-comment-count"]'),shares:f.shares??near('[data-e2e="share-count"]'),text:(f.text||String(cap?.innerText||'')).replace(/\s+/g,' ').trim().slice(0,150)};
   if(!m.max||v.comments===0)return{video:v,list:[]};
   const all=D.scope()||document.body,rows=()=>mine()?commentsOf(all):[],got=new Map();let moved=false;
   const open=await openComments(all,()=>rows().length,(fn,ms)=>look(fn,Math.min(ms,4000)));
   for(let i=0,stale=0;open&&i<6&&got.size<m.max&&stale<2;i++){
    // Keep a round only when my video is still the open one a moment later.
    const b=got.size,seen=rows();await wait(700);blocked();if(!mine()){moved=true;break;}
    for(const x of seen)if(x.user!==m.me&&x.text)got.set(x.user+' '+x.text,x);stale=got.size===b?stale+1:0;
    if(v.comments!=null&&seen.length>=v.comments)break;
    const row=D.commentRows(all)[0];let box=row?.parentElement;while(box&&!(box.scrollHeight>box.clientHeight+40&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement;
    // The list itself, not the feed of videos around it.
    if(!box||box.querySelector('video'))box=D.scrollContainer(all);if(box)box.scrollTop+=Math.max(300,box.clientHeight*.8);await wait(400);
   }
   if(!mine())moved=true;
   return{video:v,list:[...got.values()].slice(0,m.max),moved,unread:!moved&&!open&&v.comments!==0};
  }
  throw Error('Unknown request.');
 }
 chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='readOwn'||s.id!==chrome.runtime.id||s.tab)return;readOwn(m).then(reply,e=>reply({error:e.message}));return true;});
})();

