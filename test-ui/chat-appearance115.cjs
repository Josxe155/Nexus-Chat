const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const [width,height,theme] of [[320,568,'dark'],[390,844,'light']]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});try{
 await ctx.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)||/^(data:|blob:)/.test(r.request().url())?r.continue():r.abort());
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.NEXUS_TEST_URL||'http://127.0.0.1:4189')+'/test-ui/fixture.html?theme='+theme);await p.getByText('María Demo',{exact:true}).first().waitFor();
 const settings=p.getByRole('region',{name:'Configuración de Nexus Chat'});await p.getByRole('button',{name:'Ajustes',exact:true}).click();await settings.getByRole('button',{name:/^Ajustes de chats/}).first().click();
 await settings.getByRole('slider',{name:'Esquinas de mensajes'}).fill('2');assert.equal(await settings.getByRole('slider',{name:'Esquinas de mensajes'}).inputValue(),'2');
 await settings.getByRole('button',{name:'Compacta',exact:true}).click();assert.equal(await p.locator('html').getAttribute('data-chat-list-density'),'compact');
 await settings.getByRole('button',{name:/Cambiar fondo de pantalla/}).click();const grid=settings.locator('.wallpaper-grid').first();await grid.waitFor();assert.equal((await grid.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)),3);
 await settings.getByRole('button',{name:'Buscar fondos'}).click();await settings.getByRole('textbox',{name:'Buscar fondo de pantalla'}).fill('Órbita');await settings.getByRole('button',{name:'Fondo Órbita'}).waitFor();
 const picker=settings.locator('input[type=file][aria-label="Importar fondo de chat"]');assert.equal(await picker.count(),1);
 await settings.getByRole('button',{name:'Elegir un color',exact:true}).click();const colors=settings.locator('.ref115-color-grid');await colors.waitFor();assert.equal(await colors.locator('button').count(),18);
 await colors.locator('button').first().click();assert.equal(await colors.locator('button').first().getAttribute('aria-pressed'),'true');await settings.getByRole('button',{name:'Establecer',exact:true}).click();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);await settings.getByRole('button',{name:'Volver a configuración',exact:true}).click();if(await settings.getAttribute('data-page')!=='chats')await settings.getByRole('button',{name:/^Ajustes de chats/}).first().click();
 await settings.getByRole('button',{name:'Explorar temas',exact:true}).click();await settings.locator('.ref115-theme-grid').waitFor();assert.equal(await settings.locator('.ref115-theme-grid button').count(),9);
 await settings.getByRole('button',{name:'Tema Océano'}).click();await settings.getByRole('button',{name:'Establecer',exact:true}).click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);
 console.log('PASS',width,theme);
 }finally{await ctx.close()}}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
