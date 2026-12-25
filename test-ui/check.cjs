const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [name,viewport,isMobile] of [['mobile',{width:390,height:844},true],['desktop',{width:1366,height:900},false]]){
  const context=await browser.newContext({viewport,isMobile,hasTouch:isMobile,userAgent:isMobile?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36':undefined});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
  await page.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme=light',{waitUntil:'domcontentloaded'});
  await page.getByText('María Demo',{exact:true}).first().waitFor({timeout:30000});
  await page.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-chats.png'});
  if(isMobile){
    const nav=page.getByRole('navigation',{name:'Navegación principal'});
    for(const label of ['Chats','Contactos','Ajustes','Perfil'])await nav.getByRole('button',{name:label,exact:true}).waitFor();
    await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
    await page.getByRole('menuitem',{name:'Llamadas'}).click();
    await page.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-mobile-calls.png'});
    await page.getByRole('button',{name:'Volver a chats',exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Volver a chats',exact:true}).first().click();
    await nav.getByRole('button',{name:'Contactos',exact:true}).click();
    await page.getByRole('region',{name:'Contactos'}).waitFor();
    await nav.getByRole('button',{name:'Chats',exact:true}).click();
    await nav.getByRole('button',{name:'Ajustes',exact:true}).click();
    await page.getByRole('region',{name:'Configuración de Nexus Chat'}).waitFor();
    await nav.getByRole('button',{name:'Perfil',exact:true}).click();
    await nav.getByRole('button',{name:'Chats',exact:true}).click();
  }else{
    await page.getByRole('navigation',{name:'Secciones de Nexus'}).getByRole('button',{name:'Grupos',exact:true}).click();
    await page.getByText('Grupo de prueba',{exact:true}).waitFor();
    await page.getByRole('navigation',{name:'Secciones de Nexus'}).getByRole('button',{name:/^Chats/}).first().click();
    await page.getByRole('button',{name:'Abrir menú principal',exact:true}).click();
    await page.getByRole('dialog',{name:'Menú de Nexus Chat'}).getByRole('button',{name:'Llamadas',exact:true}).waitFor();
    await page.getByRole('button',{name:'Cerrar menú',exact:true}).click();
  }
  await page.getByText('María Demo',{exact:true}).first().click(); 
  await page.getByText('¡Hola! Esta es una conversación de prueba.',{exact:true}).waitFor();
  await page.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-conversation.png'});
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  if(dimensions.scroll>dimensions.viewport+2)throw Error('horizontal overflow '+JSON.stringify(dimensions));
  console.log(name,'navigation, chat and layout passed; page errors:',JSON.stringify(errors));
  if(errors.length)throw Error(errors.join(';'));
  }catch(error){console.error('UI state:',await page.locator('body').innerText().catch(()=>''));console.error('Page errors:',errors);await page.screenshot({path:(process.env.RUNNER_TEMP||'/tmp')+'/nexus-'+name+'-failure.png'}).catch(()=>{});throw error;}
  await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
