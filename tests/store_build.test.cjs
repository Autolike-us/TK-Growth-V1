// The Chrome Web Store package: right contents, and it works in a real browser without the tabs permission.
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..');let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
const POST='<!doctype html><html lang="en"><body><a data-e2e="profile-icon" href="/@me.test">me</a><main style="min-height:900px"><div data-e2e="browse-video-container"><div><a data-e2e="browse-username" href="/@shop.a">shop.a</a><button>Follow</button></div><div data-e2e="browse-video-desc">Fresh rolls</div><button id="lk" aria-pressed="false"><span data-e2e="browse-like-icon"><svg width="20" height="20"></svg></span></button></div></main><script>document.getElementById("lk").onclick=e=>{fetch("/hit/like");document.getElementById("lk").setAttribute("aria-pressed","true");}</script></body></html>';
(async()=>{
 execFileSync('node',['scripts/package.cjs','--store'],{cwd:ROOT});const v=require(path.join(ROOT,'manifest.json')).version,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'store-')),ext=path.join(tmp,'ext');
 execFileSync('unzip',['-q',path.join(ROOT,'dist',`aurora-tiktok-studio-${v}-store.zip`),'-d',ext]);
 const m=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'))),names=fs.readdirSync(ext);
 check('only the permissions named in the listing',[...m.permissions].sort().join()==='alarms,notifications,scripting,storage,unlimitedStorage');
 check('store name and summary fit',m.name==='Aurora Studio for TikTok'&&m.description.length<=132);
 check('no notes, tests or tester in the package',!names.some(n=>/\.md$|^tests$|^tester$|^store$|^scripts$/.test(n)));
 check('no code made from text and no script from outside',!names.filter(n=>/\.(js|html)$/.test(n)).some(n=>/\beval\(|new Function\(|<script[^>]+src="https?:/.test(fs.readFileSync(path.join(ext,n),'utf8'))));
 fs.appendFileSync(path.join(ext,'license.js'),"\n{const t=async()=>({allowed:true,status:'trial',message:''});AuroraLicense.check=AuroraLicense.peek=t;}");
 const c=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});let likes=0;
 try{
  await c.route(/^https:/,r=>{const u=r.request().url();if(!/^https:\/\/www\.tiktok\.com\//.test(u))return r.abort();if(u.includes('/hit/')){likes++;return r.fulfill({body:''});}return r.fulfill({contentType:'text/html',body:POST});});
  const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker'),base=`chrome-extension://${sw.url().split('/')[2]}/`,d=await c.newPage(),errs=[];d.on('pageerror',e=>errs.push(e.message));await d.goto(base+'dashboard.html');await d.waitForTimeout(600);
  const other=await c.newPage();await other.goto('https://www.tiktok.com/@shop.a/video/7300000000000000001');
  const see=await d.evaluate(async()=>({tt:(await chrome.tabs.query({url:'https://www.tiktok.com/*'})).length,own:(await chrome.tabs.query({url:chrome.runtime.getURL('dashboard.html')})).length}));
  check('it still finds the TikTok tab',see.tt===1);check('it still finds its own studio tab',see.own===1);
  const job=()=>d.evaluate(async()=>(await chrome.storage.local.get('job')).job),start=dry=>d.evaluate(dry=>chrome.runtime.sendMessage({action:'start',config:{action:'like',mode:'posts',target:'https://www.tiktok.com/@shop.a/video/7300000000000000001',perUser:1,limit:1,delay:5,dailyCap:0,exclude:'',dry}}),dry);
  const end=async()=>{let j;for(let i=0;i<90;i++){j=await job();if(j.status!=='running')break;await d.waitForTimeout(1000);}console.log('   job:',j.status,'|',j.message);return j;};
  const s=await start(true);check('a preview starts '+(s.error||''),s.ok);let j=await end();check('the preview finishes with the post in the list and no click',j.status==='completed'&&j.items?.length===1&&likes===0);
  const l=await start(false);check('a live like starts '+(l.error||''),l.ok);j=await end();check('the live task presses Like once',j.status==='completed'&&likes===1);
  // Without the tabs permission Chrome hides the address of a tab that left TikTok: the task must go back, not break.
  await start(true);await other.goto('about:blank');for(let i=0;i<20&&!/tiktok/.test(other.url());i++)await d.waitForTimeout(500);j=await job();console.log('   left TikTok:',j.status,'|',j.message);
  check('a tab that left TikTok is taken back there',/^https:\/\/www\.tiktok\.com\/@shop\.a\/video/.test(other.url())&&!/undefined|Cannot read/.test(j.message));
  check('no page errors',!errs.length);
 }finally{await c.close();fs.rmSync(tmp,{recursive:true,force:true});}
 console.log(`\n${passed} store-build checks passed`);
})().catch(e=>{console.error(e);process.exit(1);});
