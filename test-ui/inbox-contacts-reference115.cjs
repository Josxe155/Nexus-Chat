// Reference fidelity checks against a synthetic workspace. Never requests real contacts.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178';
const output=process.env.NEXUS_INBOX_CONTACTS_OUTPUT||'/tmp/nexus-contacts-reference115';
fs.mkdirSync(output,{recursive:true});
const visits=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:JSON.parse(process.env.NEXUS_CHROME_ARGS||'["--no-sandbox","--disable-dev-shm-usage"]')});
 try{
 for(const [width,height,mobile] of [[320,568,true],[390,844,true],[844,390,true],[768,1024,true],[1280,720,false]]){
 for(const theme of ['light','dark']){
 const label=width+'x'+height+'-'+theme;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?route.continue():route.abort()});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(10000);
 const home=async extra=>{await page.goto(base+'/test-ui/fixture.html?theme='+theme+'&presence=1'+(extra||''),{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Nexus Chat, inicio',exact:true}).waitFor();};
 const check=async step=>{
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,label+' '+step+' overflow');
   await page.screenshot({path:output+'/'+label+'-'+step+'.png',animations:'disabled'});
   visits.push({label,step});
 };
 await home('&empty=1');const arch=page.locator('.archive-row');await arch.waitFor();
 assert.match(await arch.innerText(),/María Demo, Grupo de prueba/);
 assert.equal(await arch.locator('.telegram-archive-glyph').count(),1);
 const suggestions=page.locator('.telegram-suggestions');await suggestions.getByRole('heading',{name:'Tus contactos en Nexus Chat',exact:true}).waitFor();
 assert.equal(await suggestions.getByRole('button').count(),1);assert.match(await suggestions.innerText(),/Carlos Demo/);assert.doesNotMatch(await suggestions.innerText(),/María Demo/);
 assert.ok((await arch.boundingBox()).y<(await suggestions.boundingBox()).y);
 assert.equal(await page.getByText(/No hay chats en este filtro|Busca a alguien que ya use Nexus|Tu próxima conversación empieza aquí/).count(),0);
 const compose=page.getByRole('button',{name:'Nueva conversación',exact:true}).first();
 const icon=await compose.evaluate(e=>{const svg=e.querySelector('.telegram-compose-icon'),fill=svg.querySelector('path'),cross=svg.querySelector('.telegram-compose-cross');const r=e.getBoundingClientRect(),s=svg.getBoundingClientRect();return{paths:svg.querySelectorAll('path').length,fill:getComputedStyle(fill).fill,cross:getComputedStyle(cross).stroke,bg:getComputedStyle(e).backgroundColor,inBounds:s.x>=r.x-1&&s.y>=r.y-1&&s.right<=r.right+1&&s.bottom<=r.bottom+1}});
 assert.equal(icon.paths,2);assert.notEqual(icon.fill,icon.cross);assert.equal(icon.cross,icon.bg);assert.ok(icon.inBounds);
 await check('empty');
 await home();assert.equal(await page.locator('.telegram-suggestions').getByRole('button').count(),1);
 await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
 if(mobile){const labels=await page.locator('.telegram-overflow').getByRole('menuitem').allTextContents();assert.deepEqual(labels.map(v=>v.trim()),[theme==='dark'?'Modo diurno':'Modo nocturno','Contactos','Llamadas','Nuevo grupo','Mensajes guardados']);await check('menu');await page.getByRole('menuitem',{name:'Contactos',exact:true}).click();
 const contacts=page.getByRole('region',{name:'Contactos',exact:true});
 await contacts.getByRole('button',{name:'Ordenar por nombre',exact:true}).click();
 const list=contacts.locator('.telegram-contact-card');
 assert.deepEqual((await list.locator('.telegram-contact-entry strong').allTextContents()),['Carlos Demo','María Demo','Nexus Lab (Tú)']);
 assert.deepEqual((await list.locator('.telegram-contact-letter').allTextContents()),['C','M','N']);
 await check('contacts-alpha');await contacts.getByRole('button',{name:'Ordenar por última vez',exact:true}).click();
 assert.equal(await list.locator('.telegram-contact-letter').count(),0);assert.deepEqual(await list.locator('.telegram-contact-entry strong').allTextContents(),['María Demo','Carlos Demo']);
 await contacts.getByRole('button',{name:'Buscar contactos',exact:true}).click();await contacts.getByRole('textbox',{name:'Buscar contactos',exact:true}).fill('inexistente');await contacts.getByText('No se encontraron contactos',{exact:true}).waitFor();
 await contacts.getByRole('button',{name:'Volver',exact:true}).click();await contacts.getByRole('button',{name:'Invitar amigos',exact:true}).click();
 const invite=page.getByRole('region',{name:'Invitar amigos',exact:true});
 await invite.getByRole('button',{name:'Compartir Nexus Chat',exact:true}).waitFor();await invite.getByText('Aún no hay contactos',{exact:true}).waitFor();
 await invite.getByRole('button',{name:'Buscar amigos para invitar',exact:true}).click();await invite.getByRole('searchbox',{name:'Buscar personas para invitar',exact:true}).fill('inexistente');
 assert.equal(await page.getByRole('navigation',{name:'Navegación principal'}).isVisible(),false);
 await check('invitation');await invite.getByRole('button',{name:'Volver',exact:true}).click();await invite.getByRole('button',{name:'Volver',exact:true}).click();await contacts.getByRole('button',{name:'Invitar amigos',exact:true}).waitFor();
 }else{const drawer=page.getByRole('dialog',{name:'Menú de Nexus Chat',exact:true});await drawer.getByRole('button',{name:'Contactos',exact:true}).waitFor();assert.equal(await drawer.getByRole('button',{name:'Ajustes',exact:true}).count(),0);await page.getByRole('button',{name:'Cerrar menú',exact:true}).click();await page.getByRole('button',{name:'Opciones de la lista de chats',exact:true}).click();const actions=await page.getByRole('menu',{name:'Opciones de la lista de chats',exact:true}).getByRole('menuitem').allTextContents();assert.deepEqual(actions.map(v=>v.trim()),['Seleccionar chats','Marcar todos como leídos']);await check('desktop-menu');}
 assert.deepEqual(errors,[]);await ctx.close();console.log('PASS',label);
 }
 }
 }finally{await browser.close();fs.writeFileSync(output+'/report.json',JSON.stringify(visits,null,2));}
 console.log('VISITS',visits.length,'ISSUES 0');
})().catch(error=>{console.error(error);process.exitCode=1});
