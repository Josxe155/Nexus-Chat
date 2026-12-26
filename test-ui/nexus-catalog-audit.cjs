const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.NEXUS_CATALOG_AUDIT_OUTPUT||'/tmp/nexus-catalog-audit';
fs.mkdirSync(out,{recursive:true});
const base=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4197';
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
let passes=0;
try{
for(const [label,width,height,mobile,theme] of [['tiny',320,568,true,'dark'],['android',360,800,true,'dark'],['iphone',390,844,true,'light'],['tablet',768,1024,true,'dark'],['desktop',1280,720,false,'light']]){
 const ctx=await b.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
 const p=await ctx.newPage(); p.setDefaultTimeout(8000);
 const settings=p.getByRole('region',{name:'Configuración de Nexus Chat'});
 async function home(){await p.goto(base+'/test-ui/fixture.html?theme='+theme,{waitUntil:'domcontentloaded'});await p.getByText('María Demo',{exact:true}).first().waitFor();await p.getByRole('button',{name:mobile?'Ajustes':'Ajustes y perfil',exact:true}).click()}
 async function navigate(name){await settings.getByRole('button',{name:new RegExp('^'+name+'(?:$|\\b)')}).first().click();}
 async function inspect(name){await p.waitForTimeout(50);const overflow=await p.evaluate(()=>({root:document.documentElement.scrollWidth-innerWidth,items:[...document.querySelectorAll('.nfc-catalog button,.nfc-catalog input,.nfc-faq button,.nfc-faq input,.nfc-ask-dialog')].filter(e=>e.getClientRects().length).map(e=>({name:e.innerText,r:e.getBoundingClientRect()})).filter(({r})=>r.left< -3||r.right>innerWidth+3).map(x=>x.name)}));assert.equal(overflow.root,0);assert.deepEqual(overflow.items,[],label+' '+name);await p.screenshot({path:out+'/'+label+'-'+name+'.png',animations:'disabled'});console.log('PASS',label,name);passes++}
 async function back(){await settings.getByRole('button',{name:'Volver a configuración',exact:true}).click()}
 await home();
 await navigate('Funciones gratuitas de Nexus');await settings.getByText('Acceso gratuito',{exact:true}).waitFor();await inspect('free');await back();
 await navigate('Estrellas de Nexus');await settings.getByText('Sin monedero activo',{exact:true}).waitFor();await inspect('stars');await settings.getByRole('button',{name:/Programas de afiliados/}).click();await settings.getByText('Sin programa de afiliados activo').waitFor();await inspect('affiliate');await settings.getByRole('button',{name:'Volver',exact:true}).click();await back();
 await navigate('Nexus Business');await settings.getByText('Aún no disponibles').waitFor();await inspect('business');await back();
 await navigate('Enviar un regalo');await settings.getByText('María Demo',{exact:true}).waitFor();await inspect('gift-people');await settings.getByRole('button',{name:/María Demo/}).click();await settings.getByRole('button',{name:/Sorpresa/}).click();await settings.getByPlaceholder('Añade un saludo').fill('¡Felicidades!');await inspect('gift-catalog');
 await p.evaluate(()=>localStorage.setItem('nexus-draft:lab-owner:chat-lab-direct','Borrador anterior'));await settings.getByRole('button',{name:/Preparar borrador/}).click();assert.equal(await p.evaluate(()=>localStorage.getItem('nexus-draft:lab-owner:chat-lab-direct')),'Borrador anterior\n🎁 ¡Felicidades!');const composer=p.locator('.chat-composer textarea');await composer.waitFor();assert.equal(await composer.inputValue(),'Borrador anterior\n🎁 ¡Felicidades!');
 await composer.fill('Texto activo no enviado');await p.evaluate(()=>localStorage.setItem('nexus-draft:lab-owner:chat-lab-direct','Dato antiguo'));
 const handled=await p.evaluate(()=>{const dispatch=(uid,chatId,text)=>{const detail={uid,chatId,text,handled:false,error:''};window.dispatchEvent(new CustomEvent('nexus:gift-draft',{detail}));return detail};return [dispatch('otro','chat-lab-direct','incorrecto'),dispatch('lab-owner','otro','incorrecto'),dispatch('lab-owner','chat-lab-direct','💝 segundo')]});
 assert.equal(handled[0].handled,false);assert.equal(handled[1].handled,false);assert.equal(handled[2].handled,true);assert.equal(await composer.inputValue(),'Texto activo no enviado\n💝 segundo');
 assert.equal(await p.evaluate(()=>localStorage.getItem('nexus-draft:lab-owner:chat-lab-direct')),'Texto activo no enviado\n💝 segundo');
 const overflowGift=await p.evaluate(()=>{const detail={uid:'lab-owner',chatId:'chat-lab-direct',text:'x'.repeat(20000),handled:false,error:''};window.dispatchEvent(new CustomEvent('nexus:gift-draft',{detail}));return {handled:detail.handled,error:detail.error}});
 assert.equal(overflowGift.handled,true);assert.match(overflowGift.error,/borrador está lleno/);assert.equal(await composer.inputValue(),'Texto activo no enviado\n💝 segundo');await inspect('gift-active-draft');
 if(!mobile){await p.getByRole('button',{name:'Ajustes y perfil',exact:true}).click();await navigate('Enviar un regalo');await settings.getByRole('button',{name:/María Demo/}).click();await settings.getByRole('button',{name:/Abrazo/}).click();await settings.getByRole('button',{name:/Preparar borrador/}).click();assert.equal(await composer.inputValue(),'Texto activo no enviado\n💝 segundo\n🧸');await inspect('gift-active-desktop-flow')}
 await home();await navigate('Preguntas frecuentes');await settings.getByRole('navigation',{name:'Temas de ayuda'}).waitFor();await settings.getByRole('button',{name:'Privacidad y seguridad',exact:true}).last().click();await inspect('faq-index');await settings.getByRole('searchbox',{name:'Buscar en preguntas frecuentes'}).fill('micrófono');await settings.getByText('Mensajes de voz y llamadas',{exact:true}).waitFor();await inspect('faq-search');await back();
 await navigate('Hacer una pregunta');const dialog=p.getByRole('dialog',{name:'Hacer una pregunta'});await dialog.waitFor();await inspect('help-modal');await dialog.getByRole('button',{name:/preguntas frecuentes de Nexus/}).click();await settings.getByRole('button',{name:'Compartir una consulta por separado'}).click();await settings.getByRole('textbox',{name:'Escribe tu pregunta'}).fill('Consulta de prueba');await inspect('help-share');await home();
 await navigate('Hacer una pregunta');await dialog.getByRole('button',{name:'Preguntar',exact:true}).click();await p.getByRole('region',{name:'Conversación con Nexus AI'}).waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('nexus-ai-draft:lab-owner')),'Tengo una pregunta sobre cómo usar Nexus Chat: ');
 await ctx.close();
}
}finally{await b.close()}console.log('VISITS',passes);
})().catch(e=>{console.error(e);process.exitCode=1});
