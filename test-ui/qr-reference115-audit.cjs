const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),QR=require('qrcode');
const out=process.env.NEXUS_QR_AUDIT_OUTPUT||'/tmp/nexus115-qr-audit';
const origin=process.env.NEXUS_TEST_URL||'http://127.0.0.1:4178';
const base=origin+'/test-ui/qr-reference115-fixture.html';
const token='0123456789abcdef0123456789abcdef';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const qrImage=await QR.toBuffer(origin+'/?contact='+token,{width:480,margin:3}),foreign=await QR.toBuffer('https://example.invalid',{width:480,margin:3});
 let passes=0;
 try{
 for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1280,720]])for(const theme of ['dark','light']){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<1024,acceptDownloads:true,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='127.0.0.1'||url.protocol==='data:'||url.protocol==='blob:'?r.continue():r.abort();});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const validateBounds=async locator=>{
   const b=await locator.boundingBox();assert.ok(b,await locator.getAttribute('class'));
   assert.ok(b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({width,height,b}));
  };
  await p.goto(base+'?theme='+theme+'&camera=denied');
  const own=p.getByRole('region',{name:'Código QR',exact:true});await own.getByRole('img',{name:'Mi código QR de Nexus Chat'}).waitFor();
  const color=await own.evaluate(e=>getComputedStyle(e).backgroundColor);
  assert.ok(theme==='dark'?color!=='rgb(255, 255, 255)'&&color!=='rgba(0, 0, 0, 0)':color==='rgb(255, 255, 255)'||color==='rgb(247, 249, 251)',theme+': '+color);
  await validateBounds(own);await validateBounds(own.locator('.phone-qr-card'));await validateBounds(own.getByRole('button',{name:'Escanear código QR'}));
  for(const label of ['Compartir','Descargar'])await validateBounds(own.getByRole('button',{name:label,exact:true}));
  const data=await own.getByRole('img',{name:'Mi código QR de Nexus Chat'}).getAttribute('src');assert.ok(data.startsWith('data:image/png;'));
  assert.equal((await p.evaluate(()=>window.qrCounts())).cameraCalls,0);
  const download=p.waitForEvent('download');await own.getByRole('button',{name:'Descargar',exact:true}).click();assert.equal((await download).suggestedFilename(),'contacto-nexus.png');
  await p.screenshot({path:path.join(out,`qr-${width}x${height}-${theme}.png`)});
  await own.getByRole('button',{name:'Escanear código QR'}).click();
  const scanner=p.getByRole('dialog',{name:'Escanear código QR',exact:true});await scanner.waitFor();await scanner.getByRole('alert').waitFor();
  assert.equal(await scanner.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
  await validateBounds(scanner);await validateBounds(scanner.locator('.nexus-qr-frame'));await validateBounds(scanner.getByRole('button',{name:'Cerrar escáner'}));await validateBounds(scanner.getByLabel('Escanear desde la galería'));
  assert.equal(await scanner.locator('.nexus-qr-frame i').count(),4);assert.equal(await scanner.getByRole('button',{name:'Encender linterna'}).isDisabled(),true);
  assert.ok((await p.evaluate(()=>window.qrCounts())).cameraCalls>0);
  await p.screenshot({path:path.join(out,`scan-${width}x${height}-${theme}.png`)});
  await scanner.getByRole('button',{name:'Cerrar escáner'}).click();await scanner.waitFor({state:'hidden'});await own.waitFor();
  await p.waitForTimeout(150);
  assert.deepEqual(errors,[]);
  await ctx.close();passes++;console.log('PASS appearance',width,height,theme);
 }
 for(const camera of ['pending','denied','torch','no-torch']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});await ctx.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='127.0.0.1'||url.protocol==='data:'||url.protocol==='blob:'?r.continue():r.abort();});
  const p=await ctx.newPage();await p.goto(base+'?scenario=scanner&camera='+camera);const scanner=p.getByRole('dialog',{name:'Escanear código QR'});await scanner.waitFor();
  await p.waitForFunction(()=>window.qrCounts().cameraCalls>0);
  if(camera==='torch'){await scanner.getByRole('button',{name:'Encender linterna'}).click();await scanner.getByRole('button',{name:'Apagar linterna'}).waitFor();assert.equal((await p.evaluate(()=>window.qrCounts())).torchChanges,1);}else assert.equal(await scanner.getByRole('button',{name:'Encender linterna'}).isDisabled(),true);
  await scanner.getByLabel('Escanear desde la galería').setInputFiles({name:'foreign.png',mimeType:'image/png',buffer:foreign});await scanner.getByRole('alert').filter({hasText:'No se encontró'}).waitFor();
  assert.equal(await scanner.getByRole('button',{name:'Reintentar cámara'}).count(),camera==='denied'?1:0,camera);
  if(camera==='pending')await scanner.getByRole('status').filter({hasText:'Esperando acceso a la cámara'}).waitFor();
  if(camera==='denied')await scanner.getByRole('alert').filter({hasText:'No se pudo abrir la cámara'}).waitFor();
  const chooser=p.waitForEvent('filechooser');
  await scanner.getByLabel('Escanear desde la galería').click();
  await (await chooser).setFiles({name:'contact.png',mimeType:'image/png',buffer:qrImage});await p.waitForFunction(t=>document.querySelector('[aria-label="Código decodificado"]').textContent===t,token);
  if(camera==='torch'||camera==='no-torch')await p.waitForFunction(()=>window.qrCounts().stops>0);
  await ctx.close();passes++;console.log('PASS camera/gallery',camera);
 }
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});await ctx.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='127.0.0.1'||url.protocol==='data:'||url.protocol==='blob:'?r.continue():r.abort();});
 const p=await ctx.newPage();await p.goto(base+'?scenario=initial-scan&camera=no-torch');await p.getByRole('button',{name:'Cerrar escáner'}).waitFor();await p.waitForFunction(()=>window.qrCounts().cameraCalls>0);await p.getByRole('button',{name:'Cerrar escáner'}).click();await p.getByRole('dialog',{name:'Escanear código QR'}).waitFor({state:'hidden'});await p.waitForFunction(()=>window.qrCounts().stops>0);assert.equal(await p.getByRole('region',{name:'Código QR'}).count(),0);await ctx.close();passes++;console.log('PASS initial scan exit');
 }finally{await browser.close();}
 console.log('PASS',passes,'QR scenarios');
})().catch(error=>{console.error(error);process.exit(1)});
