const {chromium}=require('playwright-core');const assert=require('node:assert/strict');const fs=require('node:fs');
const out=process.env.NEXUS_PHOTO_PICKER_OUTPUT||'/tmp/nexus-profile-photo-picker';fs.mkdirSync(out,{recursive:true});
const origin=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5v0AAAAASUVORK5CYII=','base64');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const results=[];try{
for(const [name,width,height,theme,mobile] of [['tiny',320,568,'dark',true],['android',360,800,'dark',true],['iphone',390,844,'light',true],['landscape',844,390,'dark',true],['tablet',768,1024,'light',true],['desktop',1280,720,'light',false]]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const picker=p.getByRole('dialog',{name:'Elige una foto o video',exact:true});
 const avatar=p.locator('.phone-profile-image-button img');
 const shot=async(label)=>{const panel=await picker.boundingBox();assert.ok(panel.x>=0&&panel.y>=-1&&panel.x+panel.width<=width+1&&panel.y+panel.height<=height+1,JSON.stringify(panel));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);const bad=await picker.locator('button').evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>({name:e.innerText,r:e.getBoundingClientRect()})).filter(({r})=>r.left < -2||r.right>innerWidth+2));assert.deepEqual(bad,[]);await p.screenshot({path:out+'/'+name+'-'+label+'.png',animations:'disabled'});results.push({name,label});console.log('PASS',name,label)};
 await p.goto(origin+'/test-ui/profile-expanded-fixture.html?theme='+theme,{waitUntil:'domcontentloaded'});
 const original=await avatar.getAttribute('src');
 await p.getByRole('button',{name:'Expandir foto del perfil',exact:true}).click();
 await p.getByRole('button',{name:'Establecer foto',exact:true}).click();
 await picker.waitFor();
 assert.equal(await p.locator('.phone-profile-page.is-photo-expanded').count(),1,'expanded background retained');
 assert.equal(await avatar.getAttribute('src'),original);
 assert.equal(await picker.locator('.nexus-photo-picker-preview').count(),0,'no invented gallery');
 assert.ok(await picker.getByRole('button',{name:'Establecer foto'}).isDisabled());
 await shot('empty');await picker.getByRole('button',{name:'Opciones del selector'}).click();
 await picker.getByRole('menuitem',{name:'Abrir galería del dispositivo'}).waitFor();await shot('menu');
 await picker.getByRole('button',{name:'Opciones del selector'}).click();
 const gallery=picker.getByLabel('Elegir foto de la galería');
 await gallery.setInputFiles([{name:'demo-primera.png',mimeType:'image/png',buffer:png},{name:'demo-segunda.png',mimeType:'image/png',buffer:png}]);
 assert.equal(await picker.locator('.nexus-photo-picker-preview').count(),2);
 await picker.getByRole('button',{name:'Seleccionar demo-segunda.png'}).click();
 assert.equal(await picker.getByRole('button',{name:'Seleccionar demo-segunda.png'}).getAttribute('aria-pressed'),'true');
 assert.equal(await avatar.getAttribute('src'),original,'not uploaded on selection');
 await shot('selected');
 await gallery.setInputFiles([{name:'unsupported.mp4',mimeType:'video/mp4',buffer:Buffer.from([1,2,3])}]);
 await picker.getByRole('alert').waitFor();assert.equal(await picker.locator('.nexus-photo-picker-preview').count(),2);
 await picker.getByRole('button',{name:'Opciones del selector'}).click();await picker.getByRole('menuitem',{name:'Quitar archivos seleccionados'}).click();assert.equal(await picker.locator('.nexus-photo-picker-preview').count(),0);
 await picker.getByLabel('Tomar foto',{exact:true}).setInputFiles([{name:'camera.png',mimeType:'image/png',buffer:png}]);assert.equal(await picker.locator('.nexus-photo-picker-preview').count(),1);
 await picker.getByRole('button',{name:'Establecer foto'}).click();await picker.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.querySelector('.phone-profile-image-button img')?.src.startsWith('blob:'));results.push({name,label:'explicit-confirm-only'});
 await p.getByRole('button',{name:'Establecer foto',exact:true}).click();
 await picker.getByRole('button',{name:'Usar un emoji'}).click();
 const emoji=p.getByRole('dialog',{name:'Usar un emoji',exact:true});
 await emoji.getByRole('button',{name:'Cohete',exact:true}).click();await emoji.getByRole('button',{name:'Cancelar',exact:true}).click();await picker.waitFor();
 await picker.getByRole('button',{name:'Cerrar selector de foto'}).click();await picker.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);results.push({name,label:'emoji-cancel'});
 await ctx.close();
 }
 }finally{await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(results,null,2))}
 console.log('VISITS',results.length,'ISSUES 0');
})().catch(e=>{console.error(e);process.exit(1)});
