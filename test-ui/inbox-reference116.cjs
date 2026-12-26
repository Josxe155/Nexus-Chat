// Synthetic inbox, before/after screenshots and geometry across sizes/themes.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const output=process.env.NEXUS_INBOX_116_OUTPUT||'/tmp/nexus116-inbox-after';
const base=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:JSON.parse(process.env.NEXUS_CHROME_ARGS||'["--no-sandbox","--disable-dev-shm-usage"]')});
 const visits=[];
 try{for(const [width,height,mobile] of [[320,568,true],[390,844,true],[844,390,true],[768,1024,true],[1280,720,false]])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?route.continue():route.abort()});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const label=width+'x'+height+'-'+theme;
  const check=async step=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,label+' '+step);await page.screenshot({path:output+'/'+label+'-'+step+'.png',animations:'disabled'});visits.push(label+' '+step)};
  const home=async extra=>{await page.goto(base+'/test-ui/fixture.html?theme='+theme+'&presence=1'+extra,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Nexus Chat, inicio',exact:true}).waitFor();};
  await home('&empty=1');
  const archive=page.locator('.archive-row'), suggestions=page.locator('.telegram-suggestions');
  await archive.waitFor();await suggestions.waitFor();
  assert.match(await archive.innerText(),/María Demo, Grupo de prueba/);
  assert.equal(await suggestions.getByRole('button').count(),1);assert.match(await suggestions.innerText(),/Carlos Demo/);assert.doesNotMatch(await suggestions.innerText(),/María Demo/);assert.equal(await page.getByText('No hay chats en este filtro').count(),0);
  if(mobile){
   const geometry=await page.evaluate(()=>{const q=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect(),style=getComputedStyle(el);return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,bg:style.backgroundColor}};return {archive:q('.archive-row'),suggestions:q('.telegram-suggestions'),heading:q('.telegram-suggestions h2'),person:q('.telegram-suggestions>button'),search:q('.mobile-search'),bar:q('.telegram-tabbar'),camera:q('.telegram-camera'),compose:q('.new-chat-fab'),header:q('.mobile-header'),shell:q('.mobile-shell')}});
   assert.ok(geometry.archive.y>=geometry.search.bottom && geometry.archive.bottom<=geometry.suggestions.y);
   assert.ok(geometry.person.h>=56&&geometry.person.h<=64);assert.ok(geometry.header.h>=55&&geometry.header.h<=59);
   assert.ok(geometry.compose.h<=51&&geometry.compose.h>=48&&geometry.camera.h>=36&&geometry.camera.h<=40);
   assert.ok(geometry.camera.bottom<geometry.compose.y&&geometry.compose.bottom<geometry.bar.y);
   assert.ok(geometry.bar.right<=geometry.shell.right&&geometry.compose.right<=geometry.shell.right);
   if(theme==='dark') assert.equal(geometry.header.bg,'rgb(29, 39, 51)');
  }
  await check('empty');
  await archive.click();await page.locator('.mobile-chat-open').first().waitFor();assert.equal(await page.locator('.mobile-chat-open').count(),2);await check('archive');
  await home('');
  const rows=page.locator('.mobile-chat-open');await rows.first().waitFor();assert.equal(await rows.count(),2);
  assert.equal(await suggestions.count(),1);assert.equal(await suggestions.getByRole('button').count(),1);assert.match(await suggestions.innerText(),/Carlos Demo/);
  assert.match(await rows.first().innerText(),/María Demo/);
  await check('active');
  const clipping=await rows.first().evaluate(el=>{const title=el.querySelector(':scope>span:not(.chat-list-avatar)>strong'),small=el.querySelector(':scope>span:not(.chat-list-avatar)>small'),avatar=el.querySelector('.chat-list-avatar'),time=el.querySelector('time');title.textContent='Conversación de prueba con un nombre excesivamente largo para verificar el truncamiento '.repeat(8);small.textContent='Vista de mensaje de prueba muy larga '.repeat(8);const a=avatar.getBoundingClientRect(),t=title.getBoundingClientRect(),m=time.getBoundingClientRect(),p=el.getBoundingClientRect();return{titleOverflow:title.scrollWidth>title.clientWidth,previewOverflow:small.scrollWidth>small.clientWidth,ellipse:getComputedStyle(title).textOverflow,avatarInside:a.x>=p.x&&a.right<t.x,timeInside:m.right<=p.right,titleInside:t.right<=m.x+1};});
  assert.ok(clipping.titleOverflow&&clipping.previewOverflow&&clipping.avatarInside&&clipping.timeInside&&clipping.titleInside,JSON.stringify({label,clipping}));assert.equal(clipping.ellipse,'ellipsis');
  await check('long');
  await home('');
  await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
  if(mobile){assert.deepEqual((await page.locator('.telegram-overflow').getByRole('menuitem').allTextContents()).map(v=>v.trim()),[theme==='dark'?'Modo diurno':'Modo nocturno','Contactos','Llamadas','Nuevo grupo','Mensajes guardados']);}
  await check('menu');assert.deepEqual(errors,[]);await context.close();console.log('PASS',label);
 }}finally{await browser.close();fs.writeFileSync(output+'/report.json',JSON.stringify(visits,null,2));}
 console.log('VISITS',visits.length,'ISSUES 0');
})().catch(e=>{console.error(e);process.exitCode=1;});
