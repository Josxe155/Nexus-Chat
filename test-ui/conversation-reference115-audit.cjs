const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const out=process.env.NEXUS_CHAT_REFERENCE_AUDIT_OUTPUT||'/tmp/nexus115-conversation-audit';
const base=(process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178')+'/test-ui/conversation-reference115-fixture.html';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let passes=0;
 try{
 for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390]])for(const theme of ['dark','light']){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const validate=async(locator)=>{const r=await locator.boundingBox();assert.ok(r);assert.ok(r.x>=-2&&r.y>=-2&&r.x+r.width<=width+2&&r.y+r.height<=height+2,JSON.stringify({width,height,r}));};
  const launch=async(scenario)=>{await p.goto(base+'?theme='+theme+'&scenario='+scenario+'&long=1',{waitUntil:'domcontentloaded'});await p.locator('.nexus-chat-window').waitFor();};
  await launch('messages');
  const chat=p.locator('.nexus-chat-window'),header=chat.locator('header').first(),history=chat.locator('.chat-history');
  await header.getByRole('button',{name:'Volver a conversaciones'}).waitFor();await validate(header);await validate(header.locator('.nexus-conversation-contact-pill'));await validate(header.getByRole('button',{name:'Opciones del chat'}));
  assert.equal(await header.getByRole('button',{name:'Buscar mensajes',exact:true}).count(),0);
  assert.equal(await header.getByRole('button',{name:'Videollamada',exact:true}).count(),0);
  await header.getByRole('button',{name:'Llamada de voz',exact:true}).waitFor();
  await history.getByText('Mensaje de prueba',{exact:true}).waitFor();
  await p.waitForTimeout(150);
  const [messageBox,historyBox]=await Promise.all([history.locator('.message-bubble').boundingBox(),history.boundingBox()]);assert.ok(messageBox&&historyBox);assert.ok(messageBox.y>historyBox.y+historyBox.height*.45,JSON.stringify({messageBox,historyBox}));
  const date=await history.locator('.nexus-conversation-date').innerText();assert.match(date,/\d+ de /);
  await p.screenshot({path:path.join(out,`messages-${width}x${height}-${theme}.png`)});
  await header.getByRole('button',{name:'Opciones del chat'}).click();let menu=p.getByRole('menu',{name:'Opciones del chat',exact:true});
  await menu.waitFor();assert.deepEqual((await menu.getByRole('menuitem').allTextContents()).map(t=>t.trim()),['Silenciar','Buscar','Cambiar fondo','Vaciar chat','Eliminar chat']);await validate(menu);
  await p.screenshot({path:path.join(out,`menu-${width}x${height}-${theme}.png`)});
  await menu.getByRole('menuitem',{name:'Buscar',exact:true}).click();await p.getByRole('textbox',{name:'Buscar en esta conversación'}).waitFor();
  await launch('messages');await header.getByRole('button',{name:'Opciones del chat'}).click();await menu.getByRole('menuitem',{name:'Cambiar fondo',exact:true}).click();await p.getByRole('dialog',{name:'Personalizar chat'}).waitFor();
  await launch('messages');await header.getByRole('button',{name:'Opciones del chat'}).click();await menu.getByRole('menuitem',{name:'Vaciar chat',exact:true}).click();await p.getByText('Aún no hay mensajes...',{exact:true}).waitFor();assert.equal(await p.getByLabel('Veces vaciado').textContent(),'1');
  const empty=chat.locator('.nexus-conversation-empty-card');await validate(empty);assert.equal(await empty.getByRole('button',{name:'Enviar sticker de saludo'}).isEnabled(),true);
  const asset=await p.evaluate(()=>window.fixtureGreeting());assert.equal(asset.type,'image/png');assert.equal(asset.width,512);assert.equal(asset.height,512);assert.ok(asset.size>1000);
  await p.screenshot({path:path.join(out,`empty-${width}x${height}-${theme}.png`)});
  await launch('blocked');await chat.getByText('Aún no hay mensajes...',{exact:true}).waitFor();assert.equal(await chat.getByRole('button',{name:'Enviar sticker de saludo'}).isDisabled(),true);await chat.getByRole('button',{name:'Desbloquear usuario',exact:true}).waitFor();await validate(chat.getByRole('button',{name:'Desbloquear usuario',exact:true}));assert.equal(await chat.locator('textarea').count(),0);
  await p.screenshot({path:path.join(out,`blocked-${width}x${height}-${theme}.png`)});
  await launch('messages');
  const files=chat.getByLabel('Seleccionar archivos para enviar');
  await files.setInputFiles({name:'prueba.txt',mimeType:'text/plain',buffer:Buffer.from('Prueba local')});
  const review=p.getByRole('dialog',{name:'Revisar archivos'});
  await review.waitFor();
  const setBlocked=value=>p.evaluate(blocked=>window.dispatchEvent(new CustomEvent('fixture:block',{detail:blocked})),value);
  await setBlocked(true);
  await chat.getByRole('button',{name:'Desbloquear usuario',exact:true}).waitFor();
  assert.equal(await chat.locator('textarea').count(),0);
  assert.equal(await review.count(),0,'La revisión no debe ofrecer envío mientras el contacto está bloqueado');
  await setBlocked(false);
  await chat.locator('textarea').waitFor();
  await review.getByRole('button',{name:'Cancelar archivos'}).click();
  await launch('group');await chat.getByRole('button',{name:'Opciones del chat'}).click();await menu.getByRole('menuitem',{name:'Añadir miembro',exact:true}).waitFor();await menu.getByRole('menuitem',{name:'Más',exact:true}).waitFor();
  await launch('emoji');const emoji=chat.locator('#message-emoji1 .message-bubble');await emoji.waitFor();assert.equal(await emoji.getAttribute('data-large-emoji'),'true');assert.equal(await chat.locator('#message-emoji2 .message-bubble').getAttribute('data-large-emoji'),null);
  const body=emoji.locator('.message-text-body');await body.tap();await body.tap();await p.waitForFunction(()=>document.querySelector('[aria-label="Reacciones efectuadas"]').textContent==='1');await emoji.getByRole('button',{name:'Ver reacciones del mensaje'}).waitFor();assert.ok((await emoji.innerText()).includes('🔥'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);await ctx.close();passes++;console.log('PASS',width,height,theme);
 }
 const ctx=await browser.newContext({viewport:{width:1280,height:900},hasTouch:false});await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();});
 const p=await ctx.newPage();await p.goto(base+'?theme=dark&scenario=messages');const chat=p.locator('.nexus-chat-window');await chat.getByRole('button',{name:'Buscar mensajes',exact:true}).waitFor();await chat.getByRole('button',{name:'Videollamada',exact:true}).waitFor();await chat.getByRole('button',{name:'Opciones del chat'}).click();await p.getByRole('menu',{name:'Opciones del chat'}).getByText('Exportar chat',{exact:true}).waitFor();await p.goto(base+'?theme=dark&scenario=emoji');const emoji=chat.locator('#message-emoji1 .message-bubble');await emoji.waitFor();await emoji.locator('.message-text-body').dblclick();await p.waitForFunction(()=>document.querySelector('[aria-label="Reacciones efectuadas"]').textContent==='1');assert.ok((await emoji.innerText()).includes('🔥'));await ctx.close();passes++;console.log('PASS desktop preserved + reaction');
 }finally{await browser.close();}
 console.log('PASS',passes,'conversation scenarios');
})().catch(error=>{console.error(error);process.exit(1)});
