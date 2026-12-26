const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const [width,height,theme] of [[320,568,'dark'],[390,844,'light']]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});try{
 await ctx.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)||/^(data:|blob:)/.test(r.request().url())?r.continue():r.abort());
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.NEXUS_TEST_URL||'http://127.0.0.1:4197')+'/test-ui/fixture.html?theme='+theme);await p.getByText('María Demo',{exact:true}).first().click();
 const composer=p.locator('.chat-composer textarea');await composer.fill('Hola 👨‍👩‍👦');await p.getByRole('button',{name:'Emojis',exact:true}).click();
 const panel=p.getByRole('dialog',{name:'Emojis, GIF y stickers'});await panel.waitFor();const grid=panel.locator('.emoji-grid');await grid.locator('button').first().waitFor();
 const nav=panel.getByRole('navigation',{name:'Categorías de emojis'});assert.ok((await nav.boundingBox()).y<(await grid.boundingBox()).y);
 assert.equal((await grid.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)),8);
 assert.ok((await panel.getByRole('tablist').boundingBox()).y>(await grid.boundingBox()).y);
 await panel.getByRole('button',{name:'Borrar último carácter'}).click();assert.equal(await composer.inputValue(),'Hola ');
 await panel.getByRole('searchbox',{name:'Buscar emojis'}).fill('heart');await grid.locator('button').first().waitFor();const first=await grid.locator('button').first().innerText();await grid.locator('button').first().click();assert.equal(await composer.inputValue(),'Hola '+first);
 await panel.getByRole('button',{name:'Ajustes de emojis'}).click();const toggle=panel.getByRole('switch',{name:'Emojis animados'});await toggle.uncheck();assert.equal(await p.locator('html').getAttribute('data-emoji-motion'),'off');await panel.getByRole('button',{name:'Ajustes de emojis'}).click();
 await p.screenshot({path:'/tmp/expression115-'+width+'-emoji.png',animations:'disabled'});
 await panel.getByRole('tab',{name:'GIF',exact:true}).click();const gif=panel.getByLabel('Elegir GIF desde archivos');assert.equal(await gif.getAttribute('accept'),'image/gif');
 await gif.setInputFiles({name:'not-a-gif.gif',mimeType:'image/gif',buffer:Buffer.from('invalid')});await panel.getByRole('alert').filter({hasText:'No es un archivo GIF válido'}).waitFor();
 await p.screenshot({path:'/tmp/expression115-'+width+'-gif.png',animations:'disabled'});
 await panel.getByRole('tab',{name:'Stickers',exact:true}).click();await panel.getByRole('button',{name:'Explorar stickers'}).click();const sample=panel.getByRole('button',{name:'Enviar Gato sorprendido'});await sample.waitFor();await sample.locator('img').evaluate(e=>e.decode());
 assert.equal(await panel.locator('.remote-expression-grid').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),5);
 await panel.getByRole('button',{name:'Ajustes de stickers'}).click();await panel.getByRole('button',{name:'Gestionar stickers favoritos'}).click();await panel.getByLabel('Importar stickers de archivos').waitFor();
 await panel.getByRole('button',{name:'Explorar stickers'}).click();await p.screenshot({path:'/tmp/expression115-'+width+'-stickers.png',animations:'disabled'});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 await p.evaluate(()=>window.addEventListener('nexus:navigate',event=>{window.__expressionSettingsRoute=event.detail;},{once:true}));
 await panel.getByRole('button',{name:'Ajustes de stickers'}).click();await panel.getByRole('button',{name:'Ajustes de stickers y emojis',exact:true}).click();
 assert.deepEqual(await p.evaluate(()=>window.__expressionSettingsRoute),{screen:'settings',section:'stickerSettings'});
 await p.getByRole('heading',{name:'Stickers y emojis',exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS',width,theme);
 }finally{await ctx.close()}}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
