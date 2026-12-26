const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178',fixture=base+'/test-ui/desktop-development.html';
let visits=0;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const contexts=[];
 const make=async options=>{const c=await browser.newContext(options);contexts.push(c);await c.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());return c;};
 const notice=p=>p.getByRole('dialog',{name:'Estamos preparando la versión de escritorio'});
 const workspace=p=>p.locator('[data-test=workspace]');
 const check=async(condition,message)=>{assert.ok(await condition,message);visits++;};
 try{
  for(const theme of ['light','dark']){
   const ctx=await make({viewport:{width:1366,height:768},colorScheme:theme});
   const page=await ctx.newPage();
   await page.goto(fixture);await notice(page).waitFor();
   await check(notice(page).getAttribute('data-theme').then(v=>v===theme),'system theme');
   await check(workspace(page).count().then(n=>n===0),'application not mounted before acceptance');
   await check(page.locator('.nexus-desktop-notice-brand img').evaluate(img=>img.complete&&img.naturalWidth>0),'logo loaded');
   await check(notice(page).evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1),'desktop fits');
   await page.keyboard.press('Escape');await check(notice(page).isVisible(),'Escape does not bypass');
   await page.waitForTimeout(260);await page.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-desktop-notice-'+theme+'.png'});
   await page.getByRole('button',{name:'Continuar',exact:true}).click();await workspace(page).waitFor();
   await check(notice(page).count().then(n=>n===0),'continue removes notice');
   await page.reload();await workspace(page).waitFor();await check(notice(page).count().then(n=>n===0),'same tab accepted after reload');
  }
  const phone=await make({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'});
  const p=await phone.newPage();await p.goto(fixture);await workspace(p).waitFor();await check(notice(p).count().then(n=>n===0),'phone excluded');
  const tablet=await make({viewport:{width:1366,height:1024},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15'});
  const t=await tablet.newPage();await t.goto(fixture);await workspace(t).waitFor();await check(notice(t).count().then(n=>n===0),'tablet excluded');
  const resize=await make({viewport:{width:760,height:700}});const r=await resize.newPage();await r.goto(fixture);await workspace(r).waitFor();await r.getByRole('button',{name:'Contador 0'}).click();
  await r.setViewportSize({width:1280,height:500});await notice(r).waitFor();
  await check(workspace(r).count().then(n=>n===1),'resize preserves mounted workspace');
  await check(notice(r).evaluate(d=>d.scrollWidth<=d.clientWidth+1),'short viewport scrolls vertically');
  await r.getByRole('button',{name:'Continuar',exact:true}).click();await check(r.getByRole('button',{name:'Contador 1'}).isVisible(),'resize preserves workspace state');
  const popupCtx=await make({viewport:{width:1280,height:720}});const opener=await popupCtx.newPage();await opener.goto(fixture);
  const popupPromise=opener.waitForEvent('popup');await opener.evaluate(url=>window.open(url,'_blank'),fixture);const popup=await popupPromise;await notice(popup).waitFor();
  const closed=popup.waitForEvent('close');await popup.getByRole('button',{name:'Salir',exact:true}).click();await closed;visits++;
  // A history-rich user tab is not script-closable in Chromium. Confirm departure, not a fake logout.
  const fallbackCtx=await make({viewport:{width:1280,height:720}});const f=await fallbackCtx.newPage();await f.goto(fixture+'?first');await f.goto(fixture+'?second');await notice(f).waitFor();
  await f.getByRole('button',{name:'Salir',exact:true}).click();
  await f.waitForURL('about:blank',{timeout:4000});await check(Promise.resolve(f.url()==='about:blank'),'non-closable tab leaves Nexus');
  // Confirm the production entry, not just the fixture, wires in the gate. No real credentials or data.
  const appCtx=await make({viewport:{width:1440,height:900},colorScheme:'dark'});const a=await appCtx.newPage();await a.goto(base+'/');await notice(a).waitFor({timeout:15000});await check(notice(a).isVisible(),'real app entry gates desktop');
  await a.waitForTimeout(260);await a.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-desktop-notice-real.png'});
  await a.getByRole('button',{name:'Continuar',exact:true}).click();await check(notice(a).count().then(n=>n===0),'real app continues');
  const mobileApp=await phone.newPage();await mobileApp.goto(base+'/');await mobileApp.waitForTimeout(3200);await check(notice(mobileApp).count().then(n=>n===0),'real phone app has no desktop gate');
  console.log('VISITS',visits,'ISSUES 0');
 }finally{for(const c of contexts)await c.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
