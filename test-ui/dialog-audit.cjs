const {chromium}=require('playwright-core');
const fs=require('node:fs');
const path=require('node:path');const OUT=process.env.NEXUS_AUDIT_OUTPUT||path.join(process.env.RUNNER_TEMP||'/tmp','nexus-dialog-audit');fs.mkdirSync(OUT,{recursive:true});
const settings=['account','accountLogout','accountNumber','accountUsername','accountUsernameContact','advanced','animation','appAppearance','appIcon','appStyle','applyTemporary','audience','background','blocked','bubble','callPrivacy','chatHistory','chatTransfer','chats','contactQr','contacts','delete','devices','downloads','energy','events','focus','fontSize','freeFeatures','help','helpCenter','helpFeedback','helpPolicy','helpReports','helpAbout','info','invite','language','lists','livePrivacy','lockPrivacy','nexusBusiness','nexusFunctions','nexusGift','nexusStars','noticeBadge','notifications','privacy','privacyAccount','privacyChats','privacyContact','privacyContacts','privacyInfo','privacyReview','profile','profilePhoto','profilePhotoEdit','quality','report','security','settingsSearch','storage','storageManage','storageTemporary','temporary','theme','usage','voiceTranscripts','webPolicies','aboutWeb','accountPassword','accountEmail','accountPasswordChange','accessibility'];
const report=[];
const launchArgs=JSON.parse(process.env.NEXUS_CHROME_ARGS||'["--no-sandbox","--disable-dev-shm-usage"]');
const executablePath=process.env.CHROME_BIN||'/usr/bin/google-chrome';
async function inspect(page,label,viewport){
 console.log('CHECK',viewport,label);await page.waitForTimeout(60);
 const data=await page.evaluate(()=>{
   const w=innerWidth,h=innerHeight,out=[];const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&s.opacity!=='0'};
   const scrollAncestor=(e,axis)=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p),v=axis==='x'?s.overflowX:s.overflowY;if(/auto|scroll/.test(v)&& (axis==='x'?p.scrollWidth>p.clientWidth+3:p.scrollHeight>p.clientHeight+3))return p; }return null};
   const label=e=>((e.getAttribute('aria-label')||e.innerText||e.title||e.getAttribute('placeholder')||e.className||e.tagName)+'').replace(/\s+/g,' ').trim().slice(0,100);
   const nodes=[...document.querySelectorAll('button,input,select,textarea,a[href],[role=menuitem],[role=dialog],[role=menu],.feature-dialog,.settings-dialog,.floating-menu,.phone-reference-page,.pcm-page')].filter(visible);
   for(const e of nodes){const r=e.getBoundingClientRect(),s=getComputedStyle(e);const q=label(e);if(!q)continue;
      if(r.left < -3 || r.right>w+3){if(!scrollAncestor(e,'x'))out.push({type:'horizontal',control:q,rect:[Math.round(r.left),Math.round(r.right)],width:w,cls:String(e.className).slice(0,80)});}
      if((s.position==='fixed'||e.matches('[role=dialog],[role=menu],.feature-dialog,.settings-dialog,.floating-menu'))&&(r.top< -3||r.bottom>h+3)&&!scrollAncestor(e,'y'))out.push({type:'panel-vertical',control:q,rect:[Math.round(r.top),Math.round(r.bottom)],height:h,cls:String(e.className).slice(0,80)});
      if(e.matches('button,[role=menuitem],input,select,textarea') && r.top>=0&&r.bottom<=h &&r.left>=0&&r.right<=w&&r.width>8&&r.height>8){const x=r.left+r.width/2,y=r.top+r.height/2;let clipped=false;for(let parent=e.parentElement;parent;parent=parent.parentElement){const p=parent.getBoundingClientRect(),s=getComputedStyle(parent);if((/hidden|clip|auto|scroll/.test(s.overflowX)&&(x<p.left||x>p.right))||(/hidden|clip|auto|scroll/.test(s.overflowY)&&(y<p.top||y>p.bottom))){clipped=true;break;}}const target=document.elementFromPoint(x,y);if(!clipped&&target&&!e.contains(target)&&target.closest('.telegram-tabbar'))out.push({type:'covered-by-navigation',control:q,by:'Navegación principal'});}
   }
   const main=document.querySelector('.mobile-shell:not(.desktop-shell),.workspace-chat:not(.mobile-hidden),.settings-center');return {rootOverflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-w,issues:out.slice(0,35),body:(document.body.innerText||'').slice(0,150)};
 });report.push({viewport,label,...data});fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2));if(data.rootOverflow>2||data.issues.length){console.log(viewport,label,JSON.stringify(data.issues.slice(0,8)), 'root',data.rootOverflow);await page.screenshot({path:OUT+'/'+viewport+'-'+label.replace(/[^\w-]/g,'_')+'.png',animations:'disabled'}).catch(()=>{})}
}
(async()=>{
for(const [name,width,height,mobile] of [['tiny',320,568,true],['keyboard',360,340,true],['landscape',844,390,true],['tablet',768,1024,true],['desktop',1280,720,false]]){
 const b=await chromium.launch({executablePath,headless:true,args:launchArgs});const ctx=await b.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',userAgent:mobile?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36':undefined});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
 const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on('pageerror',e=>console.log('PAGEERROR',name,e.message));const home=async()=>{await p.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme=dark',{waitUntil:'domcontentloaded'});await p.getByText('María Demo',{exact:true}).first().waitFor({timeout:12000})};
 const check=async(label,fn)=>{try{await home();await fn();await inspect(p,label,name);}catch(e){console.log('FAIL',name,label,e.message.slice(0,250));report.push({viewport:name,label,error:e.message.slice(0,250)});fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2));}};
 const settings=section=>p.evaluate(section=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:{screen:'settings',section}})),section);
 const chat=async()=>{await p.getByText('María Demo',{exact:true}).first().click();await p.getByText('¡Hola! Esta es una conversación de prueba.',{exact:true}).waitFor()};
 if(mobile){
 await check('group-members',async()=>{await p.getByRole('button',{name:'Abrir menú principal',exact:true}).click();await p.getByRole('menuitem',{name:'Nuevo grupo',exact:true}).click();await p.getByRole('dialog',{name:'Elegir miembros',exact:true}).waitFor()});
 await check('group-details',async()=>{await p.getByRole('button',{name:'Abrir menú principal',exact:true}).click();await p.getByRole('menuitem',{name:'Nuevo grupo',exact:true}).click();await p.getByRole('button',{name:'Confirmar miembros',exact:true}).click();await p.getByRole('dialog',{name:'Nuevo grupo',exact:true}).waitFor()});
 await check('calls',async()=>{await p.getByRole('button',{name:'Abrir menú principal',exact:true}).click();await p.getByRole('menuitem',{name:'Llamadas',exact:true}).click()});
 await check('calls-menu',async()=>{await p.getByRole('button',{name:'Abrir menú principal',exact:true}).click();await p.getByRole('menuitem',{name:'Llamadas',exact:true}).click();await p.getByRole('button',{name:'Abrir opciones de la sección'}).click()});
 await check('new-call',async()=>{await p.getByRole('button',{name:'Abrir menú principal',exact:true}).click();await p.getByRole('menuitem',{name:'Llamadas',exact:true}).click();await p.getByRole('button',{name:'Nueva llamada',exact:true}).first().click()});
 await check('contact-create',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Contactos',exact:true}).click();await p.getByRole('button',{name:'Añadir contacto',exact:true}).click();await p.getByRole('dialog',{name:'Nuevo contacto',exact:true}).waitFor();await p.locator('input[autocomplete=given-name]').fill('Nombre Largo de Prueba');const save=p.getByRole('dialog',{name:'Nuevo contacto'}).getByRole('button',{name:/Crear contacto|Guardar contacto/});await save.scrollIntoViewIfNeeded();const rect=await save.boundingBox();if(!rect||rect.y<0||rect.y+rect.height>height+2)throw Error('Crear contacto remains outside viewport')});
 await check('contact-invite',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Contactos',exact:true}).click();await p.getByRole('button',{name:'Invitar amigos',exact:true}).click()});
 if(width<600||height<600){
 await check('profile-menu',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Perfil',exact:true}).click();await p.getByRole('button',{name:'Opciones del perfil'}).click()});
 await check('profile-color',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Perfil',exact:true}).click();await p.getByRole('button',{name:'Opciones del perfil'}).click();await p.getByRole('menuitem',{name:'Cambiar color del perfil'}).click()});
 await check('settings-menu',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Ajustes',exact:true}).click();await p.getByRole('button',{name:'Opciones de ajustes'}).click()});
 await check('qr-menu',async()=>{await settings('contactQr');await p.getByRole('button',{name:'Más opciones del código QR'}).click();if(await p.getByRole('navigation',{name:'Navegación principal'}).isVisible())throw Error('QR retains bottom navigation')});
 await check('settings-search',async()=>{await p.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:'Ajustes',exact:true}).click();await p.getByRole('button',{name:'Buscar en ajustes'}).click();await p.getByRole('searchbox',{name:'Buscar en ajustes'}).fill('privacidad')});
 }
 }
 await check('chat-options',async()=>{await chat();await p.getByRole('button',{name:'Opciones del chat',exact:true}).first().click()});
 await check('attachment-menu',async()=>{await chat();await p.getByRole('button',{name:'Adjuntar archivo',exact:true}).first().click();await p.getByRole(mobile?'dialog':'menu',{name:'Adjuntar al chat',exact:true}).waitFor();if(mobile){const sheet=p.getByRole('dialog',{name:'Adjuntar al chat',exact:true});for(const label of ['Galería','Archivo','Ubicación','Artículo','Contacto'])await sheet.getByRole('tab',{name:label,exact:true}).waitFor()}});
 await check('chat-info',async()=>{await chat();await p.getByText('María Demo',{exact:true}).last().click()});
 if(mobile&&width<600){
 await check('emoji-picker',async()=>{await chat();await p.getByRole('button',{name:'Emojis',exact:true}).click()});
 await check('stickers',async()=>{await chat();await p.getByRole('button',{name:'Emojis',exact:true}).click();await p.getByRole('tab',{name:'Stickers',exact:true}).click();await p.getByRole('button',{name:'Explorar stickers',exact:true}).click()});
 await check('message-context',async()=>{await chat();const el=p.getByText('¡Hola! Esta es una conversación de prueba.',{exact:true});await el.click({button:'right'});await p.getByRole('toolbar',{name:'Mensajes seleccionados'}).waitFor();await p.getByRole('button',{name:'Más opciones de selección'}).click()});
 await check('chat-search',async()=>{await chat();await p.getByRole('button',{name:'Opciones del chat',exact:true}).first().click();const search=p.getByRole('menuitem',{name:/Buscar/}).first();if(await search.count())await search.click()});
 }
 for(const call of ['audio','group','video','incoming']){
   try{await p.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme=dark&call='+call+'&stress=1',{waitUntil:'domcontentloaded'});await p.getByRole(call==='incoming'?'dialog':'region',{name:call==='incoming'?'Llamada entrante':'Llamada en curso',exact:true}).waitFor();await inspect(p,'call-'+call,name);if(call!=='incoming'){await p.getByRole('button',{name:'Más',exact:true}).first().click();await inspect(p,'call-'+call+'-menu',name);}}catch(e){console.log('FAIL',name,'call-'+call,e.message.slice(0,250));report.push({viewport:name,label:'call-'+call,error:e.message.slice(0,250)});fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2));}
 }
 await ctx.close();await b.close();console.log('DONE',name);
}
const violations=report.filter(x=>x.error||x.rootOverflow>2||x.issues?.length);console.log('VISITS',report.length,'ISSUES',violations.length);if(violations.length)throw Error(JSON.stringify(violations.map(x=>({view:x.viewport,label:x.label,error:x.error,issues:x.issues}))));
})().catch(e=>{console.error(e);process.exit(1)});
