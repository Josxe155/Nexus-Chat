const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const out=process.env.NEXUS_SETTINGS_AUDIT_OUTPUT||'/tmp/nexus-settings-detail';
fs.mkdirSync(out,{recursive:true});
const pages=[
 ['Cuenta','account',['Tu nombre','Inicio de sesión y seguridad']],
 ['Ajustes de chats','chats',['Tamaño del texto de mensajes','Tema de color','Ajustes de chat']],
 ['Privacidad y seguridad','privacy',['Seguridad','Privacidad','Contactos']],
 ['Notificaciones','notifications',['Chats privados','Grupos','Historias','Llamadas']],
 ['Datos y almacenamiento','storage',['Uso de almacenamiento','Autodescarga de multimedia']],
 ['Carpetas de chats','lists',['Crear nueva carpeta','Todos los chats']],
 ['Dispositivos','devices',['Nexus Chat Web','Audio y vídeo']],
 ['Ahorro de energía','energy',['Opciones de ahorro de energía','Usar menos datos en llamadas']],
 ['Idioma','language',['Idioma de la aplicación','Español']],
 ['Funciones gratuitas de Nexus','freeFeatures',['Funciones incluidas','Carpetas de chats','Acceso gratuito']],
 ['Estrellas de Nexus','nexusStars',['Las estrellas son una función','Explorar funciones gratuitas','Sin monedero activo']],
 ['Nexus Business','nexusBusiness',['Herramientas disponibles','Carpetas de chats','Aún no disponibles']],
 ['Enviar un regalo','nexusGift',['Contactos frecuentes','Este eres tú']],
 ['Hacer una pregunta','helpFeedback',[]],
 ['Preguntas frecuentes','helpCenter',['Temas de ayuda','Mensajería y contactos']],
 ['Funciones de Nexus','nexusFunctions',['Personalización y herramientas','Nexus Assistant','Más funciones']],
 ['Política de privacidad','helpPolicy',['Tu cuenta y tus conversaciones','Servicios externos']]
];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const results=[];
 try{
 for(const [name,width,height,mobile,theme] of [['tiny',320,568,true,'dark'],['android',360,800,true,'dark'],['iphone',390,844,true,'light'],['tablet',768,1024,true,'dark'],['desktop',1280,720,false,'light']]){
  if(process.env.NEXUS_SETTINGS_DEVICE&&name!==process.env.NEXUS_SETTINGS_DEVICE)continue;
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
  await p.goto((process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178')+'/test-ui/fixture.html?theme='+theme,{waitUntil:'domcontentloaded'});
  await p.getByText('María Demo',{exact:true}).first().waitFor();
  const settings=p.getByRole('region',{name:'Configuración de Nexus Chat',exact:true});
  await p.getByRole('button',{name:mobile?'Ajustes':'Ajustes y perfil',exact:true}).click();
  for(const [label,key,expected] of pages){
   if(!mobile&&key==='helpPolicy'){await settings.getByRole('button',{name:/^Política de privacidad/}).click();}
   else await settings.getByRole('button',{name:new RegExp('^'+label+'(?:$|\\b)')}).first().click();
   
   const actual=await settings.getAttribute('data-page');assert.equal(actual,!mobile&&key==='helpPolicy'?'webPolicies':key,`${name} ${label}`);
   for(const part of expected)assert.ok((await settings.innerText()).includes(part),`${name} ${key}: missing ${part}`);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,`${name} ${key}: overflow`);
   const bad=await settings.locator('button,input,select,textarea').evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>({label:e.getAttribute('aria-label')||e.innerText,r:e.getBoundingClientRect()})).filter(({r})=>r.left< -3||r.right>innerWidth+3).map(({label})=>label));assert.deepEqual(bad,[],`${name} ${key}`);
   await p.screenshot({animations:'disabled',path:path.join(out,`${name}-${key}.png`)});
   if(key==='chats'){
    const range=settings.getByRole('slider',{name:'Tamaño del texto de mensajes'});await range.focus();await range.press('End');assert.equal(await range.inputValue(),'2');await range.press('Home');assert.equal(await range.inputValue(),'0');
   }
   if(key==='privacy'){
     await settings.getByRole('button',{name:/^Autoeliminar mensajes/}).click();await settings.getByRole('combobox',{name:'Tiempo personalizado'}).waitFor();await settings.getByRole('button',{name:'Volver a configuración'}).click();
   }
   if(key==='storage'){
     await settings.getByRole('button',{name:/^Con Wi-Fi/}).click();await p.getByRole('dialog',{name:'Con Wi-Fi',exact:true}).waitFor();await p.getByRole('dialog').getByRole('button',{name:'Cancelar'}).click();
   }
   if(key==='helpFeedback'){const ask=p.getByRole('dialog',{name:'Hacer una pregunta'});await ask.waitFor();assert.ok((await ask.innerText()).includes('Nexus Assistant'));assert.equal(await ask.getByRole('button',{name:'Compartir',exact:true}).count(),0);await ask.getByRole('button',{name:'Cancelar',exact:true}).click();results.push({name,key});console.log('PASS',name,key);await settings.getByRole('button',{name:/^Cuenta/}).waitFor();continue;}
   if(key==='helpCenter'){await settings.getByRole('navigation',{name:'Temas de ayuda'}).waitFor();await settings.getByRole('searchbox',{name:'Buscar en preguntas frecuentes'}).fill('micrófono');await settings.getByText('Mensajes de voz y llamadas',{exact:true}).waitFor();}
   results.push({name,key});console.log('PASS',name,key);
   await settings.getByRole('button',{name:'Volver a configuración',exact:true}).click();
   await settings.getByRole('button',{name:/^Cuenta/}).waitFor();
  }
  assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2))}
 console.log('VISITS',results.length,'ISSUES 0');
})().catch(e=>{console.error(e);process.exit(1)});
