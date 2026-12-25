const {chromium}=require('playwright-core');
const fs=require('node:fs');
const path=require('node:path');const OUT=process.env.NEXUS_AUDIT_OUTPUT||path.join(process.env.RUNNER_TEMP||'/tmp','nexus-viewport-audit');fs.mkdirSync(OUT,{recursive:true});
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
for(const [name,width,height,isMobile] of [['tiny',320,568,true],['android',360,640,true],['iphone',390,844,true],['landscape',844,390,true],['tablet',768,1024,true],['desktop',1280,720,false]]){
 console.log('START',name);const b=await chromium.launch({executablePath,headless:true,args:launchArgs});const ctx=await b.newContext({viewport:{width,height},isMobile,hasTouch:isMobile,reducedMotion:'reduce',userAgent:isMobile?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36':undefined});await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort()});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log('PAGEERROR',name,e.message));
 const home=async()=>{await p.goto('http://127.0.0.1:4178/test-ui/fixture.html?theme=dark',{waitUntil:'domcontentloaded'});await p.getByText('María Demo',{exact:true}).first().waitFor({timeout:10000})};
 await home();console.log('HOME',name);await inspect(p,'chats',name);
 const menu=p.getByRole('button',{name:'Abrir menú principal',exact:true});await menu.click();await inspect(p,'menu',name);
 if(isMobile){await p.getByRole('menuitem',{name:'Contactos',exact:true}).click();await inspect(p,'contacts',name);await p.getByRole('button',{name:'Añadir contacto',exact:true}).click();await inspect(p,'new-contact',name);await home();await p.getByRole('button',{name:'Nueva conversación',exact:true}).click();await inspect(p,'new-message',name);}
 await home();await p.evaluate(()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:'status'})));await inspect(p,'stories-channels',name);
 await home();await p.evaluate(()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:'communities'})));await inspect(p,'communities',name);
 await home();await p.evaluate(()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:'assistant'})));await inspect(p,'assistant',name);
 await home();await p.getByText('María Demo',{exact:true}).first().click();await p.getByText('¡Hola! Esta es una conversación de prueba.',{exact:true}).waitFor();await inspect(p,'conversation',name);
 await home();
 for(const route of (name==='tiny'||name==='landscape'?settings:name==='android'||name==='iphone'?['account','chats','privacy','notifications','storage','lists','devices','energy','language','profile','contactQr','nexusFunctions','helpCenter','aboutWeb','freeFeatures','nexusStars','nexusBusiness','nexusGift']:['account','chats','privacy','notifications','storage','aboutWeb','profile','lists'])){
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:'contacts'})));await p.locator('.settings-center').waitFor({state:'detached',timeout:3000});await p.evaluate(r=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:{screen:'settings',section:r}})),route);
   await p.locator('.settings-center').first().waitFor({state:'visible',timeout:6000});const actual=await p.locator('.settings-center').first().getAttribute('data-page');if(!actual&&route!=='contactQr')throw Error('Ruta no activa '+name+' '+route);await inspect(p,'settings-'+route,name);
 }
 await ctx.close();await b.close();console.log('DONE',name);fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2));
}
const failures=report.filter(x=>x.rootOverflow>2||x.issues.length);console.log('VISITS',report.length,'ISSUES',failures.length);if(failures.length)throw Error('Viewport violations: '+JSON.stringify(failures.map(x=>({viewport:x.viewport,label:x.label,issues:x.issues}))));
})().catch(e=>{console.error(e);fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2));process.exit(1)});
