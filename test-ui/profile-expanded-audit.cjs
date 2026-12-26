const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const out=process.env.NEXUS_AUDIT_OUTPUT||'/tmp/nexus-profile-expanded',origin=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178';fs.mkdirSync(out,{recursive:true});const report=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:JSON.parse(process.env.NEXUS_CHROME_ARGS||'["--no-sandbox","--disable-dev-shm-usage"]')});
 try{
 for(const [name,width,height,mobile,theme] of [['tiny',320,568,true,'dark'],['android',360,780,true,'dark'],['iphone',390,844,true,'light'],['landscape',844,390,true,'dark'],['tablet',768,1024,true,'light']]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',acceptDownloads:true});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
  const page=await ctx.newPage();page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base=origin+'/test-ui/profile-expanded-fixture.html?theme='+theme;
  const expanded=page.locator('.is-photo-expanded'),hero=page.locator('.nexus-profile-hero');
  const openMenu=()=>page.getByRole('button',{name:'Opciones del perfil',exact:true}).click();
  const drag=async dy=>{
   const rect=await hero.boundingBox(),x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+Math.min(rect.height/2,95));
   const cdp=await ctx.newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.max(5,Math.min(height-6,Math.round(y+dy*i/5)))}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await cdp.detach();
  };
  const shot=async label=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);await page.screenshot({path:out+'/'+name+'-'+label+'.png',animations:'disabled'});report.push({name,label});console.log('PASS',name,label);};
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Expandir foto del perfil',exact:true}).waitFor();
  const compact=await hero.boundingBox();await openMenu();assert.equal(await page.getByRole('menuitem',{name:'Eliminar foto',exact:true}).count(),0);assert.equal(await page.getByRole('menuitem',{name:'Guardar en galería',exact:true}).count(),0);await shot('compact-menu');
  await page.getByRole('button',{name:'Cerrar opciones del perfil',exact:true}).click({position:{x:2,y:Math.min(215,height-10)}});
  await drag(80);await expanded.waitFor();
  const large=await hero.boundingBox();assert.ok(large.height>compact.height+20,JSON.stringify({compact,large}));assert.ok(large.x<=2,JSON.stringify(large));assert.ok(large.x+large.width<=width+2);
  const identity=await expanded.locator('.nexus-profile-identity').boundingBox();assert.ok(identity.x-large.x>=8&&identity.x-large.x<30);assert.ok(identity.y>large.y+large.height/3);
  const actions=await expanded.locator('.telegram-profile-actions').boundingBox();assert.ok(actions.y>=large.y+large.height/2&&actions.y+actions.height<=large.y+large.height+1);
  await shot('expanded-photo');await drag(-80);await expanded.waitFor({state:'detached'});await page.getByRole('button',{name:'Expandir foto del perfil',exact:true}).click();await expanded.waitFor();
  await openMenu();await page.getByRole('menuitem',{name:'Guardar en galería',exact:true}).waitFor();await page.getByRole('menuitem',{name:'Eliminar foto',exact:true}).waitFor();await shot('expanded-menu');
  const downloadPromise=page.waitForEvent('download');await page.getByRole('menuitem',{name:'Guardar en galería',exact:true}).click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'perfil-nexus.png');const image=fs.readFileSync(await download.path());assert.ok(image.length>100);assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');await shot('download');
  await openMenu();await page.getByRole('menuitem',{name:'Eliminar foto',exact:true}).click();const confirm=page.getByRole('dialog',{name:'¿Eliminar foto del perfil?',exact:true});await confirm.waitFor();await shot('delete-confirm');await confirm.getByRole('button',{name:'Cancelar',exact:true}).click();await expanded.waitFor();assert.equal((await page.getByLabel('Eliminaciones efectuadas').innerText()).trim(),'0');
  await page.getByRole('button',{name:'Contraer foto del perfil',exact:true}).press('Enter');await expanded.waitFor({state:'detached'});
  // Pulling down from the profile fields at scrollTop zero works as well.
  if(height>=568){const fields=page.locator('.telegram-profile-fields');const r=await fields.boundingBox();const x=Math.round(r.x+r.width/2),y=Math.round(r.y+10);assert.ok(y+70<height);const cdp=await ctx.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+i*13}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();await expanded.waitFor();await shot('pull-from-fields');await page.getByRole('button',{name:'Contraer foto del perfil',exact:true}).press('Enter');}
  await expanded.waitFor({state:'detached'});await page.getByRole('button',{name:'Establecer foto',exact:true}).click();const photoPicker=page.getByRole('dialog',{name:'Elige una foto o video'});await photoPicker.waitFor();assert.equal(await page.getByRole('button',{name:'Quitar foto',exact:true}).count(),0);await photoPicker.getByRole('button',{name:'Cerrar selector de foto'}).click();await photoPicker.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Expandir foto del perfil',exact:true}).click();await openMenu();await page.getByRole('menuitem',{name:'Eliminar foto',exact:true}).click();await confirm.getByRole('button',{name:'Eliminar',exact:true}).click();await expanded.waitFor({state:'detached'});assert.equal(await page.getByLabel('Eliminaciones efectuadas').textContent(),'1');await shot('deleted');assert.deepEqual(errors,[]);
  await page.goto(origin+'/test-ui/fixture.html?profile-photo=1&theme='+theme,{waitUntil:'domcontentloaded'});
  const nav=page.getByRole('navigation',{name:'Navegación principal'});
  await nav.getByRole('button',{name:'Perfil',exact:true}).click();
  await page.getByRole('button',{name:'Expandir foto del perfil',exact:true}).waitFor();
  await drag(80);await expanded.waitFor();
  assert.ok(await nav.isVisible(),'La barra inferior debe seguir disponible en Perfil');
  const pane=await page.locator('.phone-profile-page').boundingBox(),photo=await hero.boundingBox(),bar=await nav.boundingBox();
  assert.ok(Math.abs(photo.x-pane.x)<=2&&Math.abs(photo.width-pane.width)<=2,JSON.stringify({pane,photo}));
  const controls=await page.locator('.is-photo-expanded .telegram-profile-menu-row button').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()));
  assert.ok(controls.every(r=>r.left>=pane.x-2&&r.right<=pane.x+pane.width+2&&r.top>=0&&r.bottom<=bar.y),JSON.stringify({controls,bar}));
  const fieldsRect=await page.locator('.telegram-profile-fields').boundingBox(),ctaRect=await page.getByRole('button',{name:'Añadir un post',exact:true}).boundingBox();assert.ok(ctaRect.y>=fieldsRect.y+fieldsRect.height-1,JSON.stringify({ctaRect,fieldsRect}));await shot('shell-expanded');
  await openMenu();const menuRect=await page.locator('.telegram-profile-menu').boundingBox();
  assert.ok(menuRect.x>=0&&menuRect.y>=0&&menuRect.x+menuRect.width<=width+2&&menuRect.y+menuRect.height<=bar.y+2,JSON.stringify({menuRect,bar}));
  await shot('shell-menu');
  await page.getByRole('menuitem',{name:'Cambiar nombre de usuario',exact:true}).click();assert.equal(await page.locator('.settings-center').getAttribute('data-page'),'accountUsername');await page.getByRole('button',{name:'Volver a configuración',exact:true}).click();await page.getByRole('button',{name:'Expandir foto del perfil'}).waitFor();
  await page.getByRole('tab',{name:'Posts archivados',exact:true}).click();assert.ok((await page.getByRole('tabpanel',{name:'Posts archivados'}).innerText()).includes('todavía no está disponible'));await page.getByRole('tab',{name:'Posts',exact:true}).click();
  const scroll=page.locator('.settings-center[data-page=profile] .settings-scroll');await scroll.evaluate(e=>e.scrollTop=e.scrollHeight);await page.locator('.nexus-profile-head.is-profile-scrolled').waitFor();assert.ok(await page.getByText('Sin historias',{exact:true}).isVisible());const post=page.getByRole('button',{name:'Añadir un post',exact:true});assert.ok(await post.isVisible());const postRect=await post.boundingBox(),navRect=await nav.boundingBox();assert.ok(postRect.y+postRect.height<=navRect.y+2,JSON.stringify({postRect,navRect}));await shot('shell-pinned-posts');
  assert.deepEqual(errors,[]);await ctx.close();
 }
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});const p=await ctx.newPage();
 await p.goto(origin+'/test-ui/profile-expanded-fixture.html?empty=1');assert.equal(await p.getByRole('button',{name:'Expandir foto del perfil'}).count(),0);await p.getByRole('button',{name:'Opciones del perfil'}).click();assert.equal(await p.getByRole('menuitem',{name:'Eliminar foto'}).count(),0);report.push({name:'no-photo',label:'no-destructive-actions'});
 await p.goto(origin+'/test-ui/profile-expanded-fixture.html?fail=1');await p.getByRole('button',{name:'Expandir foto del perfil'}).click();await p.getByRole('button',{name:'Opciones del perfil'}).click();await p.getByRole('menuitem',{name:'Eliminar foto'}).click();await p.getByRole('dialog').getByRole('button',{name:'Eliminar',exact:true}).click();await p.getByRole('alert').getByText('No se pudo eliminar la foto. Inténtalo de nuevo.').waitFor();assert.equal(await p.getByLabel('Eliminaciones efectuadas').textContent(),'0');report.push({name:'failure',label:'photo-preserved'});
 await p.goto(origin+'/test-ui/profile-expanded-fixture.html?empty=1');await p.getByRole('button',{name:'Establecer foto',exact:true}).click();await p.getByRole('button',{name:/^Usar un emoji/}).click();const avatarDialog=p.getByRole('dialog',{name:'Usar un emoji'});await avatarDialog.getByRole('button',{name:'Cohete',exact:true}).click();await avatarDialog.getByRole('button',{name:'Rosa',exact:true}).click();await avatarDialog.getByRole('button',{name:'Establecer foto',exact:true}).click();await p.getByRole('button',{name:'Expandir foto del perfil',exact:true}).waitFor();await p.waitForFunction(()=>{const im=document.querySelector('.phone-profile-image-button img');return im?.naturalWidth===512&&im?.naturalHeight===512&&im.src.startsWith('blob:');});assert.ok(await p.evaluate(async()=>{const im=document.querySelector('.phone-profile-image-button img');const response=await fetch(im.src);return (await response.blob()).type==='image/png';}));report.push({name:'emoji',label:'local-png-avatar'});await ctx.close();
 }finally{await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2))}
 console.log('VISITS',report.length,'ISSUES 0');
})().catch(error=>{console.error(error);process.exit(1)});
