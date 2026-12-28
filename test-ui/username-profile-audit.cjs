const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178')+'/test-ui/username-profile-fixture.html';
 try{
 const output=process.env.NEXUS_AUDIT_OUTPUT;if(output)fs.mkdirSync(output,{recursive:true});
 for(const viewport of [{width:320,height:568},{width:360,height:800},{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1024,height:768},{width:1280,height:720},{width:1920,height:1080}]){
  const ctx=await browser.newContext({viewport,permissions:['clipboard-read','clipboard-write']});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
  await ctx.addInitScript(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
  const p=await ctx.newPage(),errors=[];p.on('pageerror',error=>errors.push(error.message));
  const route=async(path,extra='')=>{await p.goto(base+'?route='+encodeURIComponent(path)+extra,{waitUntil:'domcontentloaded'});await p.getByRole('button',{name:'Iniciar sesión de prueba'}).waitFor();assert.equal(new URL(p.url()).pathname,path);assert.equal(await p.getByLabel('Consultas realizadas').innerText(),'0');await p.getByRole('button',{name:'Iniciar sesión de prueba'}).click();await p.getByRole('dialog',{name:'Perfil de Nexus Chat'}).waitFor();};
  await route('/u/DEMO_CONTACT');await p.getByText('Contacto de prueba',{exact:true}).waitFor();await p.waitForFunction(()=>location.pathname==='/@demo_contact');await p.getByRole('button',{name:'Cancelar',exact:true}).click();await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);
  await route('/%40DEMO_CONTACT');await p.getByText('Contacto de prueba',{exact:true}).waitFor();await p.waitForFunction(()=>location.pathname==='/@demo_contact');await p.getByRole('button',{name:'Cancelar',exact:true}).click();await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);
  await route('/@example_owner');await p.getByRole('button',{name:'Abrir mensajes guardados'}).waitFor();await p.getByRole('button',{name:'Cancelar',exact:true}).click();await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);
  await route('/@demo_contact');await p.getByText('Contacto de prueba',{exact:true}).waitFor();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');assert.equal(new URL(p.url()).pathname,'/@demo_contact');if(output)await p.screenshot({path:path.join(output,'link-'+viewport.width+'x'+viewport.height+'.png')});
  await p.getByRole('button',{name:'Cancelar',exact:true}).click();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);
  await route('/@demo_contact');await p.getByRole('button',{name:'Abrir chat',exact:true}).click();await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);assert.equal(await p.getByLabel('Chats abiertos').innerText(),'1');
  await route('/@reassigned');await p.getByText('Contacto de prueba',{exact:true}).waitFor();await p.getByRole('button',{name:'Abrir chat',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');assert.equal(new URL(p.url()).pathname,'/@reassigned');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/@demo_contact','&blocked=1');await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('button',{name:'Abrir chat',exact:true}).count(),0);assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/@stale_name');await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('button',{name:'Abrir chat',exact:true}).count(),0);await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/@ab');await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Consultas realizadas').innerText(),'0');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await p.goto(base);const field=p.getByRole('textbox',{name:'Nombre de usuario'});
  const save=p.getByRole('button',{name:'Guardar',exact:true});
  for(const invalid of ['abcd','new.name','new-name']){
   await field.fill(invalid);await save.click();
   await p.getByRole('alert').filter({hasText:'5 y 32'}).waitFor({timeout:5000});
   assert.equal(await p.getByLabel('Nombre guardado').innerText(),'');
  }
  await field.fill('occupied_name');await save.click();
  await p.getByRole('alert').filter({hasText:'No se pudo guardar'}).waitFor();
  assert.equal(await field.inputValue(),'occupied_name');
  assert.equal(await p.getByRole('button',{name:'Copiar enlace de usuario'}).locator('strong').innerText(),new URL('/@example_owner',base).href);
  await field.fill('New_Name2');await save.click();await p.getByText(new URL('/@new_name2',base).href,{exact:true}).waitFor();assert.equal(await p.getByLabel('Nombre guardado').innerText(),'new_name2');await p.getByRole('button',{name:'Copiar enlace de usuario'}).click();await p.getByText('Copiado al portapapeles',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),new URL('/@new_name2',base).href);
  await p.getByRole('button',{name:/Compartir enlace de usuario/}).click();await p.getByText('Copiado al portapapeles',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),new URL('/@new_name2',base).href);
  await p.getByRole('button',{name:'Copiar enlace del contacto'}).click();await p.getByText('Enlace copiado',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),new URL('/@test_contact',base).href);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);if(output)await p.screenshot({path:path.join(output,'account-'+viewport.width+'x'+viewport.height+'.png')});

  await p.goto(base+'?locked=1');await field.waitFor();assert.equal(await field.isDisabled(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',viewport.width+'x'+viewport.height,'profile route, auth gate fixture, explicit confirm/cancel, invalid/stale, validation, public URL, clipboard and lock');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
