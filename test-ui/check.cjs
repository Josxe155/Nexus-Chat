const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [name,viewport,isMobile,theme] of [['android-small',{width:360,height:780},true,'light'],['mobile',{width:390,height:844},true,'dark'],['iphone',{width:430,height:932},true,'light'],['tablet',{width:820,height:1180},true,'dark'],['desktop',{width:1366,height:900},false,'light']]){
  const context=await browser.newContext({viewport,isMobile,hasTouch:isMobile,reducedMotion:'reduce',userAgent:name==='iphone'?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1':name==='tablet'?'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1':isMobile?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36':undefined});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
  await page.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme='+theme,{waitUntil:'domcontentloaded'});
  await page.getByText('María Demo',{exact:true}).first().waitFor({timeout:30000});
  if(await page.getByText('Nexus Chat Oficial',{exact:true}).count()||await page.getByText('Novedades y avisos de Nexus',{exact:true}).count())throw Error('official announcements chat remains visible');
  const loaded=await page.evaluate(async()=>{const fonts=await document.fonts.load('600 22px "Nexus Roboto"','Nexus Chat');return fonts.length>0&&fonts.every(font=>font.status==='loaded');});
  if(!loaded)throw Error('Roboto font file not loaded');
  await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-chats.png'});
  if(isMobile){
    const nav=page.getByRole('navigation',{name:'Navegación principal'});
    if(await nav.count()!==1)throw Error('duplicate mobile navigation');
    if(await page.getByRole('textbox',{name:'Buscar chats',exact:true}).count()!==1)throw Error('mobile search not unique');
    if(await page.getByRole('button',{name:'Buscar conversaciones',exact:true}).count())throw Error('duplicate search in header');
    await page.getByRole('button',{name:'Nueva conversación',exact:true}).click();
    await page.getByRole('region',{name:'Nuevo mensaje',exact:true}).waitFor();
    await page.getByRole('button',{name:'Volver',exact:true}).first().click();
    for(const label of ['Chats','Contactos','Ajustes','Perfil'])await nav.getByRole('button',{name:label,exact:true}).waitFor();
    await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
    await page.getByRole('menuitem',{name:'Nuevo grupo',exact:true}).click();
    await page.getByRole('dialog',{name:'Elegir miembros',exact:true}).waitFor();
    await page.getByRole('button',{name:'Confirmar miembros',exact:true}).click();
    await page.getByRole('dialog',{name:'Nuevo grupo',exact:true}).waitFor();
    await page.getByRole('button',{name:/^Autoeliminar mensajes:/}).click();
    await page.getByRole('menuitem',{name:'Tiempo personalizado…'}).click();
    const duration=page.getByRole('listbox',{name:'Mensajes temporales del nuevo grupo'});
    await duration.selectOption('31536000000');
    if(await duration.inputValue()!=='31536000000')throw Error('one year unavailable');
    await page.getByRole('button',{name:'Autoeliminar en 1 año',exact:true}).click();
    await page.getByRole('button',{name:'Autoeliminar mensajes: 1 año',exact:true}).waitFor();
    await page.getByRole('dialog',{name:'Nuevo grupo',exact:true}).getByRole('button',{name:'Volver',exact:true}).click();
    await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
    const labels=await page.getByRole('menu').getByRole('menuitem').allTextContents();if(labels.length!==5||!['Contactos','Llamadas','Nuevo grupo','Mensajes guardados'].every(label=>labels.some(value=>value.trim()===label)))throw Error('incorrect mobile menu: '+JSON.stringify(labels));
    if(await page.getByRole('menuitem',{name:theme==='dark'?'Modo diurno':'Modo nocturno',exact:true}).count()!==1)throw Error('missing theme option');
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-menu.png'});
    await page.getByRole('menuitem',{name:'Llamadas'}).click();
    if(viewport.width<600){await page.getByText('Haz tu primera llamada',{exact:true}).waitFor();if(await page.getByText('Tu historial de llamadas aparecerá aquí.',{exact:true}).count())throw Error('duplicate call empty state');}
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-calls.png'});
    await page.getByRole('button',{name:'Volver a chats',exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Volver a chats',exact:true}).first().click();
    await nav.getByRole('button',{name:'Contactos',exact:true}).click();
    await page.getByRole('region',{name:'Contactos'}).waitFor();
    if(await page.getByRole('button',{name:'Menú de contactos',exact:true}).count())throw Error('duplicate contacts overflow');
    await page.getByRole('button',{name:'Invitar amigos',exact:true}).locator('svg').waitFor();
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-contacts.png'});
    await page.getByRole('button',{name:'Ordenar por nombre',exact:true}).click();
    await page.getByText('Ordenado por nombre',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Ordenar por última vez',exact:true}).click();
    await page.getByRole('button',{name:'Añadir contacto',exact:true}).click();
    await page.getByRole('dialog',{name:'Nuevo contacto',exact:true}).waitFor();
    if(await nav.isVisible())throw Error('navigation overlays contact modal');
    await page.getByRole('dialog',{name:'Nuevo contacto',exact:true}).getByRole('button',{name:/Crear contacto|Guardar contacto/}).waitFor();
    if(viewport.width<600){const field=page.getByRole('dialog',{name:'Nuevo contacto',exact:true}).locator('input[autocomplete=given-name]');const border=await field.evaluate(element=>getComputedStyle(element).borderTopStyle);if(border==='none')throw Error('contact field has no border');}
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-contact-form.png'});
    const close=page.getByRole('dialog',{name:'Nuevo contacto',exact:true}).getByRole('button',{name:/Volver|Cerrar nuevo contacto/});await close.first().click();
    await page.getByRole('button',{name:'Invitar amigos',exact:true}).click();
    await page.getByRole('region',{name:'Invitar amigos',exact:true}).waitFor();
    await page.getByRole('button',{name:'Compartir Nexus Chat',exact:true}).waitFor();
    await page.getByRole('button',{name:'Volver',exact:true}).first().click();
    await nav.getByRole('button',{name:'Chats',exact:true}).click();
    await nav.getByRole('button',{name:'Ajustes',exact:true}).click();
    await page.getByRole('region',{name:'Configuración de Nexus Chat'}).waitFor();
    if(viewport.width<600){const settings=page.getByRole('region',{name:'Configuración de Nexus Chat'});await settings.getByRole('button',{name:'Código QR',exact:true}).waitFor();await settings.getByRole('button',{name:'Buscar en ajustes',exact:true}).waitFor();if(await settings.getByRole('button',{name:'Editar perfil',exact:true}).count())throw Error('duplicate profile editor');await settings.getByRole('button',{name:'Opciones de ajustes'}).click();await settings.getByRole('menuitem',{name:'Cerrar sesión'}).waitFor();await settings.getByRole('button',{name:'Cerrar opciones de ajustes'}).click();for(const label of ['Cuenta','Ajustes de chats','Privacidad y seguridad','Notificaciones','Datos y almacenamiento','Carpetas de chats','Dispositivos','Ahorro de energía','Idioma','Hacer una pregunta','Preguntas frecuentes','Funciones de Nexus','Política de privacidad'])await settings.getByRole('button',{name:new RegExp('^'+label)}).first().waitFor();await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-settings.png'});await settings.getByRole('button',{name:'Preguntas frecuentes',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-settings-help.png'});}
    await nav.getByRole('button',{name:'Perfil',exact:true}).click();
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-profile.png'});
    if(viewport.width<600){await page.getByRole('button',{name:'Añadir una historia',exact:true}).waitFor();if(await page.getByRole('heading',{name:'Perfil',exact:true}).isVisible())throw Error('duplicate profile heading');await page.getByRole('button',{name:'Opciones del perfil',exact:true}).click();await page.getByRole('menuitem',{name:'Cambiar color del perfil',exact:true}).click();await page.getByRole('dialog',{name:'Color del perfil',exact:true}).waitFor();await page.getByRole('button',{name:'Aplicar cambios',exact:true}).click();}
    await nav.getByRole('button',{name:'Chats',exact:true}).click();
  }else{
    await page.getByRole('navigation',{name:'Secciones de Nexus'}).getByRole('button',{name:'Grupos',exact:true}).click();
    await page.getByText('Grupo de prueba',{exact:true}).waitFor();
    await page.getByRole('navigation',{name:'Secciones de Nexus'}).getByRole('button',{name:/^Chats/}).first().click();
    await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
    await page.getByRole('dialog',{name:'Menú de Nexus Chat'}).getByRole('button',{name:'Llamadas',exact:true}).waitFor();
    await page.getByRole('button',{name:'Cerrar menú',exact:true}).click();
  }
  await page.getByRole('button',{name:'Nexus Chat, inicio',exact:true}).click();
  await page.getByText('María Demo',{exact:true}).first().click(); 
  await page.getByText('¡Hola! Esta es una conversación de prueba.',{exact:true}).waitFor();
  await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-conversation.png'});
  if(isMobile&&viewport.width<600){
    await page.getByRole('button',{name:'Emojis',exact:true}).click();
    await page.getByRole('tab',{name:'Stickers',exact:true}).click();
    await page.getByRole('button',{name:'Explorar stickers',exact:true}).click();
    const sample=page.getByRole('button',{name:'Enviar Gato sorprendido',exact:true});
    await sample.waitFor();await sample.locator('img').evaluate(async element=>{await element.decode();if(!element.naturalWidth)throw Error('local sticker not decoded');});
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-stickers.png'});
  }
  if(name==='mobile'){
    await page.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme=dark&empty=1',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:/Chats archivados/}).first().waitFor();
    await page.getByText('Tus contactos en Nexus Chat',{exact:true}).waitFor();
    if(await page.getByText('No hay chats en este filtro',{exact:true}).count()||await page.getByText(/Busca a alguien que ya use Nexus/).count())throw Error('legacy empty inbox prompt retained');
    await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-mobile-archived-contacts.png'});
  }
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  if(dimensions.scroll>dimensions.viewport+2)throw Error('horizontal overflow '+JSON.stringify(dimensions));
  console.log(name,'navigation, chat and layout passed; page errors:',JSON.stringify(errors));
  if(errors.length)throw Error(errors.join(';'));
  }catch(error){console.error('UI state:',await page.locator('body').innerText().catch(()=>''));console.error('Page errors:',errors);await page.screenshot({animations:'disabled',path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-failure.png'}).catch(()=>{});throw error;}
  await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
