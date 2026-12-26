const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178')+'/test-ui/username-profile-fixture.html';
 try{
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:1280,height:720}]){
  const ctx=await browser.newContext({viewport,permissions:['clipboard-read','clipboard-write']});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',error=>errors.push(error.message));
  const route=async(path,extra='')=>{await p.goto(base+'?route='+encodeURIComponent(path)+extra);await p.getByRole('button',{name:'Iniciar sesión de prueba'}).waitFor();assert.equal(new URL(p.url()).pathname,path);assert.equal(await p.getByLabel('Consultas realizadas').innerText(),'0');await p.getByRole('button',{name:'Iniciar sesión de prueba'}).click();await p.getByRole('dialog',{name:'Perfil de Nexus Chat'}).waitFor();};
  await route('/u/demo_contact');await p.getByText('Contacto de prueba',{exact:true}).waitFor();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');assert.equal(new URL(p.url()).pathname,'/u/demo_contact');
  await p.getByRole('button',{name:'Cancelar',exact:true}).click();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);
  await route('/u/demo_contact');await p.getByRole('button',{name:'Abrir chat',exact:true}).click();await p.waitForFunction(()=>location.pathname==='/');await p.waitForTimeout(120);assert.equal(await p.getByLabel('Chats abiertos').innerText(),'1');
  await route('/u/reassigned');await p.getByText('Contacto de prueba',{exact:true}).waitFor();await p.getByRole('button',{name:'Abrir chat',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');assert.equal(new URL(p.url()).pathname,'/u/reassigned');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/u/demo_contact','&blocked=1');await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('button',{name:'Abrir chat',exact:true}).count(),0);assert.equal(await p.getByLabel('Chats abiertos').innerText(),'0');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/u/stale_name');await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('button',{name:'Abrir chat',exact:true}).count(),0);await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await route('/u/ab');await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Consultas realizadas').innerText(),'0');await p.getByRole('button',{name:'Cancelar'}).click();await p.waitForTimeout(120);
  await p.goto(base);const field=p.getByRole('textbox',{name:'Nombre de usuario'});await field.fill('ab');await p.getByRole('button',{name:'Guardar',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Nombre guardado').innerText(),'');
  await field.fill('New_Name.2');await p.getByRole('button',{name:'Guardar',exact:true}).click();await p.getByText('http://127.0.0.1:'+new URL(base).port+'/u/new_name.2',{exact:true}).waitFor();assert.equal(await p.getByLabel('Nombre guardado').innerText(),'new_name.2');await p.getByRole('button',{name:'Copiar enlace de usuario'}).click();await p.getByText('Copiado al portapapeles',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),new URL('/u/new_name.2',base).href);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await p.goto(base+'?locked=1');await field.waitFor();assert.equal(await field.isDisabled(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',viewport.width,'profile route, auth gate fixture, explicit confirm/cancel, invalid/stale, validation, public URL, clipboard and lock');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
