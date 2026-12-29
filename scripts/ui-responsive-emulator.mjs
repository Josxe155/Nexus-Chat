import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,readFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const root=process.cwd(),tmp=await mkdtemp(join(tmpdir(),'nexus-ui-qa-'));
const qaModules=process.env.NEXUS_QA_MODULES;assert.ok(qaModules,'Specify isolated browser dependencies');
const require=createRequire(join(qaModules,'package.json'));const {chromium:pw}=require('playwright-core');const chromium=(await import(resolve(qaModules,'node_modules/@sparticuz/chromium/build/index.js'))).default;
let server;
try{
 for(const name of ['src','public','vite.config.ts','index.html','dashboard.html','tsconfig.json','package.json'])await cp(join(root,name),join(tmp,name),{recursive:true});
 await symlink(join(root,'node_modules'),join(tmp,'node_modules'),'dir');
 await writeFile(join(tmp,'firebase-applet-config.json'),JSON.stringify({apiKey:'demo-key',authDomain:'demo-nexus.firebaseapp.com',projectId:'demo-nexus',databaseURL:'https://demo-nexus-default-rtdb.firebaseio.com',appId:'1:123456:web:demo'}));
 const f=join(tmp,'src/firebase.ts');let s=await readFile(f,'utf8');s=s.replace("import { getAuth } from 'firebase/auth';","import { getAuth, connectAuthEmulator } from 'firebase/auth';").replace("import { getFirestore } from 'firebase/firestore';","import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';").replace("import { getDatabase } from 'firebase/database';","import { getDatabase, connectDatabaseEmulator } from 'firebase/database';").replace('export const rtdb = getDatabase(app);','export const rtdb = getDatabase(app);\nconnectAuthEmulator(auth,"http://127.0.0.1:9098",{disableWarnings:true});\nconnectFirestoreEmulator(db,"127.0.0.1",8085);\nconnectDatabaseEmulator(rtdb,"127.0.0.1",9015);');assert.ok(s.includes('connectAuthEmulator(auth'));await writeFile(f,s);
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4189','--strictPort'],{cwd:tmp,stdio:'inherit'});
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4189')).ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
 const executablePath=await chromium.executablePath();
 const report=[];
 for(const spec of [{name:'mobile',isMobile:true,hasTouch:true,width:390,height:844,sizes:[[320,700],[390,844],[430,932],[768,1024]]},{name:'desktop',isMobile:false,hasTouch:false,width:1366,height:900,sizes:[[1024,768],[1366,900]]}]){
  const browser=await pw.launch({executablePath,args:chromium.args,headless:true});
  try{const context=await browser.newContext({viewport:{width:spec.width,height:spec.height},isMobile:spec.isMobile,hasTouch:spec.hasTouch,deviceScaleFactor:1,serviceWorkers:'block'});const page=await context.newPage();
   // Never send requests to a live Firebase project or other external service.
   await page.route('**/*',route=>{const u=new URL(route.request().url());return ['127.0.0.1','localhost'].includes(u.hostname)?route.continue():route.abort()});
   await page.goto('http://127.0.0.1:4189/',{waitUntil:'domcontentloaded'});await page.locator('.auth-shell').waitFor({timeout:90000});const close=page.getByRole('button',{name:'Cerrar solicitud de permisos'});if(await close.isVisible())await close.click();await page.getByRole('button',{name:'Entrar como invitado',exact:true}).click();await page.locator('#guest_name_input').fill('Nexus QA '+spec.name);await page.getByRole('button',{name:'Empezar a conversar',exact:true}).click();
   const countryPicker=page.getByRole('dialog',{name:'Seleccionar país'});try{await countryPicker.waitFor({timeout:25000});const ecuador=countryPicker.getByRole('button',{name:/Ecuador/i});await ecuador.first().click();}catch(error){if(!await page.locator('.nexus-workspace').isVisible())throw error;}
   try{await page.locator('.nexus-workspace').waitFor({timeout:90000});}catch(e){console.log('Isolated guest did not open:',(await page.locator('body').innerText()).slice(0,600));throw e;}
   for(const [width,height] of spec.sizes){await page.setViewportSize({width,height});await page.locator('.mobile-shell').waitFor({timeout:20000});const metric=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,theme:document.documentElement.dataset.nexusMode,sidebar:document.querySelector('.workspace-sidebar').getBoundingClientRect().toJSON(),nav:document.querySelector('.mobile-bottom-nav,.desktop-rail')?.getBoundingClientRect().toJSON()}));assert.ok(metric.scroll<=width+1,JSON.stringify(metric));assert.ok(metric.sidebar.width<=width+1,JSON.stringify(metric));assert.ok(metric.nav&&metric.nav.width>0,JSON.stringify(metric));report.push([spec.name,width,'workspace',metric.theme,'ok']);}
   await page.setViewportSize({width:spec.width,height:spec.height});
   const status=page.getByRole('button',{name:spec.isMobile?'Novedades':'Estados',exact:true}).first();await status.click();await page.getByRole('button',{name:'Añadir estado',exact:true}).first().waitFor({timeout:20000});report.push([spec.name,'status','ok']);
   const avatar=page.locator('.status-reference-cards>.status-self-item:not(.has-status) .status-ring');if(await avatar.isVisible()){const m=await avatar.evaluate(el=>{const a=el.getBoundingClientRect(),c=el.closest('.status-self-item').getBoundingClientRect();return {dx:(a.left+a.width/2)-(c.left+c.width/2),dy:(a.top+a.height/2)-(c.top+c.height/2)}});assert.ok(Math.abs(m.dx)<2&&Math.abs(m.dy)<2,JSON.stringify(m));report.push([spec.name,'center avatar',m]);}
   await page.getByRole('button',{name:'Comunidades',exact:true}).first().click();await page.getByText('Comunidades',{exact:true}).first().waitFor({timeout:20000});report.push([spec.name,'communities','ok']);
   await page.getByRole('button',{name:'Llamadas',exact:true}).first().click();await page.getByRole('heading',{name:'Llamadas',exact:true}).first().waitFor({timeout:20000});report.push([spec.name,'calls','ok']);
   await page.getByRole('button',{name:'Chats',exact:true}).first().click();await page.locator('.mobile-chat-list').waitFor({state:'attached',timeout:20000});await page.getByRole('heading',{name:'Tus conversaciones',exact:true}).waitFor({timeout:20000});assert.equal(await page.getByText('Nexus Chat Oficial',{exact:true}).count(),0);report.push([spec.name,'chat list','ok']);console.log('NEXUS QA PHASE',JSON.stringify(report));
  }finally{await browser.close();}
 }
 console.log('NEXUS RESPONSIVE EMULATOR RESULTS',JSON.stringify(report));
}finally{server?.kill();await rm(tmp,{recursive:true,force:true});}
