// The real studio page with a refused key, on a fake license server: it must ask once, show the reason, and stop.
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=process.env.EXT_ROOT||path.join(__dirname,'..');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aurora-lic-')),ext=path.join(tmp,'ext');fs.mkdirSync(ext);
 for(const f of fs.readdirSync(ROOT))if(/\.(js|html|css|json)$/.test(f)||f==='icons')fs.cpSync(path.join(ROOT,f),path.join(ext,f),{recursive:true});
 const ctx=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  let calls=0;await ctx.route('**/api/license/verify',r=>{calls++;return calls>60?r.fulfill({status:429,json:{ok:false,error:'Too many attempts. Please wait a few minutes and try again.'}}):r.fulfill({status:403,json:{ok:false,status:'device_limit',message:'This license is already used on 3 browsers.'}});});
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker'),d=await ctx.newPage();await d.goto(`chrome-extension://${sw.url().split('/')[2]}/dashboard.html`);
  await d.fill('#licKey','AUR-TEST-TEST-TEST');await d.click('#licGo');await d.waitForTimeout(4000);const text=await d.innerText('#licText');
  assert(calls<=2,'asked '+calls+' times; the page shows: '+text);assert.match(text,/already used on 3 browsers/);console.log('PASS a refused key: asked '+calls+' time(s), the reason is shown');
  await d.reload();await d.waitForTimeout(2000);assert(calls<=2,'asked again after a reload: '+calls);assert.match(await d.innerText('#licText'),/already used on 3 browsers/);console.log('PASS opening the studio again shows the same reason');
 }finally{await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e.message);process.exit(1);});
