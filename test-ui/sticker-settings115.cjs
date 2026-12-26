const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:JSON.parse(process.env.NEXUS_CHROME_ARGS||'["--no-sandbox","--disable-dev-shm-usage"]')});
 try{for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1280,720]])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height}});
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.NEXUS_TEST_URL||'http://127.0.0.1:4199')+'/test-ui/sticker-settings115-fixture.html?theme='+theme);
  const overflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),0);
  await page.getByRole('button',{name:'Stickers destacados'}).waitFor();await overflow();
  await page.getByRole('button',{name:'Reacción rápida'}).click();
  await page.getByRole('button',{name:'Fuego'}).click();
  assert.equal(await page.getByRole('button',{name:'Fuego'}).getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:/Mensaje de prueba/}).dblclick();await overflow();
  await page.getByRole('button',{name:'Volver'}).click();await page.getByRole('button',{name:'Opciones del pack'}).click();
  await page.getByRole('menuitem',{name:'Archivar'}).click();await page.getByRole('button',{name:'Restaurar'}).waitFor();
  await page.getByRole('button',{name:'Stickers destacados'}).click();
  assert.equal(await page.getByRole('dialog').locator('.st115-pack-preview img').count(),9);await overflow();
  await page.getByRole('button',{name:'Añadir'}).click();await page.getByRole('button',{name:'Cerrar destacados'}).click();
  await page.getByRole('button',{name:'Opciones del pack'}).click();await page.getByRole('menuitem',{name:'Eliminar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Eliminar'}).click();await page.getByText('No hay packs activos.').waitFor();
  await page.getByRole('button',{name:'Emojis',exact:true}).click();await page.getByText('Mostrar más emojis').waitFor();await overflow();
  await page.getByRole('button',{name:'Mostrar más emojis'}).click();
  await page.getByPlaceholder('Buscar emojis').fill('corazon');await overflow();
  await page.goto(page.url(),{waitUntil:'domcontentloaded'});assert.match(await page.getByRole('button',{name:'Reacción rápida'}).innerText(),/🔥/);
  await page.getByText('No hay packs activos.').waitFor();assert.deepEqual(errors,[]);
  console.log('PASS',width,height,theme);await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
