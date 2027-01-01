// Chrome Web Store pictures from the store build with made-up sample data: 5 screenshots 1280x800, small tile 440x280, marquee 1400x560.  npm run package:store && node store/make-assets.cjs
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const ROOT='/home/user/tk-growth-v1',OUT='/tmp/claude-0/s/487748076275/scratchpad/aurora-tiktok-promo/assets',v=require(path.join(ROOT,'manifest.json')).version;fs.mkdirSync(OUT,{recursive:true});
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pic-')),ext=path.join(tmp,'ext');execFileSync('unzip',['-q',path.join(ROOT,'dist',`aurora-tiktok-studio-${v}-store.zip`),'-d',ext]);
fs.appendFileSync(path.join(ext,'license.js'),"\n{const t=()=>({allowed:true,status:'trial',trialEndsAt:new Date(Date.now()+1.9*864e5).toISOString(),message:''});AuroraLicense.check=AuroraLicense.peek=async()=>t();}");
const c=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:1500},deviceScaleFactor:2,args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker'),base=`chrome-extension://${sw.url().split('/')[2]}/`,d=await c.newPage();await c.route(/^https:/,r=>r.abort());d.on('pageerror',e=>console.log('PAGEERR',e.message));
const now=Date.now(),D=864e5,F='https://www.tiktok.com/',set=o=>d.evaluate(o=>chrome.storage.local.set(o),o);await d.goto(base+'dashboard.html');
const names=[['sunrise.bakery','Fresh cinnamon rolls every Friday','@sunrise.bakery/video/7300000000000000001'],['greenleaf.flowers','Our new spring bouquets are here','@greenleaf.flowers/video/7300000000000000002'],['oakstreet.books','Story hour for kids this Saturday','@oakstreet.books/video/7300000000000000003']],target=names.map(x=>'@'+x[0]).join('\n');
await set({ui:{capOn:true,firstRun:true,firstRunDone:true,debugSeen:now},riskOk:1,license:{status:'trial',trialEndsAt:new Date(now+1.9*D).toISOString(),checkedAt:now,key:'x'},daily:{day:new Date().toDateString(),count:4},
 job:{id:'demo',status:'completed',done:3,liked:3,skipped:2,total:3,config:{action:'like',mode:'users',target,limit:3,delay:60,dry:true,dailyCap:30,perUser:1},queue:[],items:names.map(([w,t,u])=>({act:'like',text:'@'+w+' · “'+t+'”',user:w,url:F+u})),message:'Preview finished: 3 found, 2 skipped.'},
 inbox:Object.fromEntries([['maya.bakes','How much is the lemon cake?','Lemon cake is back this week'],['tom.eats.bread','Do you ship to Texas?','Lemon cake is back this week'],['priya.cooks','These look amazing 😍','Cinnamon rolls every Friday']].map(([user,text,post],i)=>['k'+i,{user,text,video:post,url:F+'@sunrise.bakery/video/73'+i,t:now-i*36e5}])),
 report:{me:'sunrise.bakery',time:now,rows:[['Behind the counter: how we fold croissants',48200,3910,214],['Lemon cake is back this week',21500,1480,96],['Cinnamon rolls every Friday',12800,1120,61],['We are hiring a weekend baker',7400,310,88],['New opening hours',2900,96,12]].map(([text,views,likes,comments],i)=>({text,views,likes,comments,shares:null,url:F+'@sunrise.bakery/video/74'+i,time:now-(i*6+3)*D}))},
 draft:{action:'like',mode:'users',target,limit:12,delay:60,dailyCap:30,dry:true}});
await d.reload();await d.waitForTimeout(1200);
await d.evaluate(()=>{for(const b of document.querySelectorAll('button'))if(/^(Dismiss|Hide|Got it|×)/.test(b.textContent.trim())&&b.offsetParent)b.click();});

const meta={},card=async(name,sel,btns={},maxH)=>{await d.waitForTimeout(350);const b=await d.locator(sel).boundingBox(),h=Math.min(b.height,maxH||1e9);await d.screenshot({path:path.join(OUT,name+'.png'),clip:{x:b.x,y:b.y,width:b.width,height:h},fullPage:false});const m=meta[name]={w:b.width,h,b:{}};for(const [k,q] of Object.entries(btns)){const e=await d.locator(q).first().boundingBox();if(e)m.b[k]=[e.x-b.x,e.y-b.y,e.width,e.height];}};
await d.setViewportSize({width:1280,height:2600});await card('task','#task',{start:'#start',action:'#action',mode:'#mode',target:'#target'},930);await d.setViewportSize({width:930,height:2600});
await d.evaluate(()=>{const h=document.querySelector('#approveCard');});

const rows={r0:'.apRow:nth-child(1) input',r1:'.apRow:nth-child(2) input',r2:'.apRow:nth-child(3) input',row0:'.apRow:nth-child(1)',row1:'.apRow:nth-child(2)',row2:'.apRow:nth-child(3)',go:'#approveCard button'};
await card('approve3','#approveCard',rows);
await d.locator('.apRow input[type=checkbox]').nth(2).click();await card('approve2','#approveCard',rows);
console.log(await d.locator('#approveCard button').allTextContents());
await d.locator('#approveCard button').first().click();await card('approveArm','#approveCard',rows);console.log(await d.locator('#approveCard button').allTextContents());
const side=async()=>{const b=await d.locator('aside').boundingBox();await d.setViewportSize({width:1280,height:800});};

await d.evaluate(()=>{document.querySelector('#secAdv').open=true;});const F4={f0:'#skipPrivate',f1:'#skipNoPhoto',f2:'#skipNoVideos',f3:'#maxFollowers',sum:'#secAdv summary'};await d.mouse.move(5,5);
await card('groups0','#secAdv',F4);for(const [k,i] of ['skipPrivate','skipNoPhoto','skipNoVideos'].entries()){await d.check('#'+i);await d.evaluate(()=>document.activeElement.blur());await d.mouse.move(5,5);await card('groups'+(k+1),'#secAdv',F4);}
await d.fill('#maxFollowers','100000');await card('groups4','#secAdv',F4);
await d.click('#repliesTab');await d.waitForTimeout(200);await card('replies','#replies',{ok:'#replies button:has-text("Copy answer")',lead:'#replies textarea'},900);
await d.click('#myvideosTab');await d.setViewportSize({width:1060,height:2600});await d.waitForTimeout(200);await card('posts','#myvideos',Object.fromEntries([0,1,2,3,4].map(i=>['p'+i,`#reportOut tr:nth-child(${i+2})`])));
fs.writeFileSync(path.join(OUT,'meta.js'),'globalThis.META='+JSON.stringify(meta,null,1));console.log(JSON.stringify(meta));fs.copyFileSync(path.join(ROOT,'icons/icon128.png'),path.join(OUT,'icon.png'));await c.close();})().catch(e=>{console.error(e);process.exit(1)});
