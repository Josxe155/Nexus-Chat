import {archiveBadgeCount,statusUpdateTime,statusListTime,groupMemberLabel} from '../src/features/messengerReferenceModel.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {channelFollowers,canChannelReact,channelOwner,validateChannelInfo,channelKey} from '../src/features/channelModel.ts';
import {nativeCountryName,orderedContactCountries,matchingCountries} from '../src/features/contactCountries.ts';
import {STATUS_BACKGROUNDS,STATUS_FONTS,statusFontStyle,statusTextColor} from '../src/features/statusStyle.ts';
import {clearSearchHistory,recentSearchContacts,rememberSearchContact} from '../src/features/searchHistory.ts';
import {disableSecretCode,hideRestrictedChats,isChatRestricted,matchesSecretCode,restrictionSettings,saveSecretCode,chatRestrictionKey} from '../src/features/chatRestrictions.ts';
import {createLocalLock,verifyLocalLock} from '../src/features/AppLock.tsx';
import type {Chat} from '../src/types.ts';
const data=new Map<string,string>();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>data.get(key)||null,setItem:(key:string,value:string)=>data.set(key,value),removeItem:(key:string)=>data.delete(key)}});Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()});Object.defineProperty(globalThis,'crypto',{configurable:true,value:webcrypto});
const channel={id:'test-channel',kind:'channel',channelVersion:2,createdBy:'owner',title:'Canal',participants:['owner','admin'],admins:['owner','admin'],followerCount:250,createdAt:1,unreadCount:{}} as Chat;
test('los canales cuentan seguidores independientemente de sus administradores',()=>{assert.equal(channelFollowers(channel),250);assert.equal(channelOwner(channel),'owner');assert.equal(channelFollowers({...channel,channelVersion:undefined,participants:['owner','admin','one','two']}),2);});
test('las reacciones respetan Todos/Predeterminadas/Ninguna y la eliminación',()=>{assert.equal(canChannelReact(channel,'🦊'),true);assert.equal(canChannelReact({...channel,channelReactionMode:'preset'},'🦊'),false);assert.equal(canChannelReact({...channel,channelReactionMode:'preset'},'❤️'),true);assert.equal(canChannelReact({...channel,channelReactionMode:'none'},'👍'),false);assert.equal(canChannelReact({...channel,channelReactionMode:'none'},''),true);assert.equal(canChannelReact({...channel,channelDeletedAt:1},''),false);assert.equal(canChannelReact({...channel,kind:'group',channelReactionMode:'none'},'👍'),true);});
test('validación de canales conserva símbolos y rechaza identificadores y tamaños inválidos',()=>{assert.deepEqual(validateChannelInfo(' Canal **Nexus** ',` Texto con comillas " y ' `),{title:'Canal **Nexus**',description:`Texto con comillas " y '`});assert.throws(()=>validateChannelInfo('x'.repeat(101),''));assert.throws(()=>validateChannelInfo('Canal','x'.repeat(1001)));assert.throws(()=>channelKey('../other','owner'));assert.throws(()=>channelKey('channel','a/b'));assert.equal(channelKey('channel','owner'),'channel~owner');});
test('selector de país sigue la lista destacada y permite buscar nombres nativos',()=>{assert.deepEqual(orderedContactCountries('','EC').slice(0,7).map(row=>row[0]),['EC','MX','AR','CL','CO','ES','PE']);assert.equal(orderedContactCountries('','DE')[0][0],'DE');assert.equal(nativeCountryName('DE'),'Deutschland');assert.equal(matchingCountries('Deutschland')[0][0],'DE');assert.equal(matchingCountries('00593')[0][0],'EC');assert.equal(nativeCountryName('OTHER'),'');});
test('los estados conservan los 21 fondos de referencia y siete estilos legibles',()=>{assert.equal(new Set(STATUS_BACKGROUNDS).size,21);assert.ok(STATUS_BACKGROUNDS.includes('#8b6990'));assert.ok(STATUS_BACKGROUNDS.includes('#b6b327'));assert.equal(STATUS_FONTS.length,7);assert.equal(statusFontStyle('serif-italic').fontStyle,'italic');assert.equal(statusFontStyle('bold').fontWeight,700);assert.deepEqual(statusFontStyle('unexpected'),{});});
test('el historial guarda identificadores recientes por cuenta y borrar no toca datos de chats',()=>{data.clear();data.set('nexus-chat-data:owner','messages');rememberSearchContact('owner','one');rememberSearchContact('owner','two');rememberSearchContact('owner','one');rememberSearchContact('other','other-person');assert.deepEqual(recentSearchContacts('owner'),['one','two']);clearSearchHistory('owner');assert.deepEqual(recentSearchContacts('owner'),[]);assert.deepEqual(recentSearchContacts('other'),['other-person']);assert.equal(data.get('nexus-chat-data:owner'),'messages');});
test('el código secreto admite emoji y se guarda como hash con sal, sin texto original',async()=>{data.clear();await saveSecretCode('owner','🔑 mi clave',true);assert.equal(restrictionSettings('owner').hidden,true);assert.equal(await matchesSecretCode('owner','🔑 mi clave'),true);assert.equal(await matchesSecretCode('owner','incorrecta'),false);assert.equal(restrictionSettings('other').hidden,false);assert.ok(!JSON.stringify([...data.values()]).includes('mi clave'));});
test('no se oculta sin código; desactivarlo conserva los bloqueos y mensajes',async()=>{data.clear();assert.throws(()=>hideRestrictedChats('owner',true));const guard=await createLocalLock('contraseña del chat');data.set(chatRestrictionKey('owner','chat'),JSON.stringify(guard));data.set('chat-history','private');await saveSecretCode('owner','code',true);disableSecretCode('owner');assert.equal(restrictionSettings('owner').hidden,false);assert.equal(restrictionSettings('owner').code,undefined);assert.equal(isChatRestricted('owner','chat'),true);assert.equal(isChatRestricted('other','chat'),false);assert.equal(await verifyLocalLock('contraseña del chat',JSON.stringify(guard)),true);assert.equal(data.get('chat-history'),'private');});

test('Archivados cuenta chats sin leer, incluidos los marcados manualmente, en lugar de sumar mensajes',()=>{const chats=[{id:'a',unreadCount:{owner:8,other:1}},{id:'b',unreadCount:{owner:2}},{id:'c',unreadCount:{owner:0}}] as Chat[];assert.equal(archiveBadgeCount(chats,'owner'),2);assert.equal(archiveBadgeCount(chats,'owner',false),3);assert.equal(archiveBadgeCount(chats,'other'),1);assert.equal(archiveBadgeCount(chats,'owner',true,['c']),3);assert.equal(archiveBadgeCount([],'owner'),0);});
test('el visor muestra Hoy y Ayer sin cambiar la fecha de otros días',()=>{const now=new Date(2026,10,10,14,0).getTime();assert.match(statusUpdateTime(new Date(2026,10,10,12,34).getTime(),now),/^Hoy, .*12:34$/);assert.match(statusUpdateTime(new Date(2026,10,9,12,34).getTime(),now),/^Ayer, /);assert.ok(!/^(Hoy|Ayer)/.test(statusUpdateTime(new Date(2026,10,7,12,34).getTime(),now)));});

test('la lista de estados muestra minutos recientes y conserva la hora de los anteriores',()=>{const now=new Date(2026,10,10,14,0).getTime();assert.equal(statusListTime(now-11000,now),'hace un momento');assert.equal(statusListTime(now-60000,now),'hace 1 minuto');assert.equal(statusListTime(now-11*60000,now),'hace 11 minutos');assert.equal(statusListTime(now-2*3600000,now),'12:00');});

import {localExpressions} from '../src/features/localExpressions.ts';
import {readFileSync} from 'node:fs';
test('la selección local de expresiones busca en español sin claves externas',()=>{
 assert.equal(localExpressions('gif','ANIMO')[0].name,'¡Tú puedes!');
 assert.equal(localExpressions('sticker','corazon')[0].name,'Con cariño');
 assert.equal(localExpressions('gif','sin coincidencia').length,0);
 for(const kind of ['gif','sticker'] as const){
  const assets=localExpressions(kind,'');
  assert.equal(assets.length,kind==='gif'?6:9);assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
  for(const a of assets){
   assert.equal(a.page,'');const file=readFileSync('public'+a.url);
   assert.equal(kind==='gif'?file.subarray(0,3).toString():file.subarray(1,4).toString(),kind==='gif'?'GIF':'PNG');
  }
 }
});

test('marca uniforme y sitemap limitado a las páginas públicas',()=>{
 const brand=readFileSync('src/components/MobileSidebar.tsx','utf8');
 const auth=readFileSync('src/components/AuthScreen.tsx','utf8');
 assert.ok(brand.includes("desktop?'Chats':'Nexus Chat'"));
 assert.ok(auth.includes('<span>Nexus Chat<span className="brand-dot">'));
 const sitemap=readFileSync('public/sitemap.xml','utf8');
 assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]),[
   'https://nexus-chat-nc.web.app/','https://nexus-chat-nc.web.app/guia.html']);
 const robots=readFileSync('public/robots.txt','utf8');
 assert.match(robots,/User-agent: \*/);
 assert.match(robots,/Disallow: \/dashboard/);
 assert.match(robots,/Sitemap: https:\/\/nexus-chat-nc\.web\.app\/sitemap\.xml/);
 assert.match(readFileSync('index.html','utf8'),/<link rel="canonical" href="https:\/\/nexus-chat-nc\.web\.app\/"\s*\/>/);
 assert.match(readFileSync('public/guia.html','utf8'),/<link rel="canonical" href="https:\/\/nexus-chat-nc\.web\.app\/guia\.html">/);
});

import {extractSoundSticker,isSoundStickerName} from '../src/features/soundSticker';
test('stickers sonoros incluyen audio WAV limitado y no se confunden con stickers comunes',()=>{
 for(const id of ['hola','gracias','fiesta']){const file='nexus-sonoro-'+id+'.png',data=new Uint8Array(readFileSync('public/expressions/'+file));assert.ok(isSoundStickerName(file));const wave=extractSoundSticker(data);assert.ok(wave);assert.equal(Buffer.from(wave.subarray(0,4)).toString(),'RIFF');const corrupt=data.slice();corrupt[corrupt.length-20]^=1;assert.equal(extractSoundSticker(corrupt),null);assert.equal(extractSoundSticker(data.slice(0,-1)),null);}
 assert.equal(extractSoundSticker(new Uint8Array(readFileSync('public/expressions/hola.png'))),null);assert.equal(isSoundStickerName('https://otro.test/nexus-sonoro-hola.png'),false);assert.equal(localExpressions('sticker','audio').length,3);assert.equal(localExpressions('gif','audio').length,0);
});

import {photoEditorGeometry,fitPhotoPreview} from '../src/features/photoEditorModel';
test('editor conserva proporción, recorta y ajusta hasta 2048 píxeles sin deformar la vista',()=>{
 assert.deepEqual(photoEditorGeometry(4000,2000,0,'original'),{width:2048,height:1024,scale:.512});
 assert.deepEqual(photoEditorGeometry(1200,600,90,'original'),{width:600,height:1200,scale:1});
 assert.deepEqual(photoEditorGeometry(1200,600,0,'1'),{width:600,height:600,scale:1});
 assert.deepEqual(fitPhotoPreview(220,220,800,500),{width:500,height:500});
 assert.deepEqual(fitPhotoPreview(1200,600,300,500),{width:300,height:150});
 assert.deepEqual(fitPhotoPreview(600,1200,300,480),{width:240,height:480});
});
test('portada declara el nombre público canónico para Google',()=>{
 const html=readFileSync('index.html','utf8');
 const match=html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
 assert.ok(match);assert.deepEqual(JSON.parse(match[1]),{'@context':'https://schema.org','@type':'WebSite',name:'Nexus Chat',url:'https://nexus-chat-nc.web.app/'});
 assert.match(html,/property="og:site_name" content="Nexus Chat"/);
});

test('fondos de estado: texto negro o blanco alcanza 4.5:1 en todos los fondos y los grises intermedios',()=>{
 const ratio=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>{const s=parseInt(hex.slice(i,i+2),16)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});const l=.2126*r+.7152*g+.0722*b;return statusTextColor(hex)==='#000000'?(l+.05)/.05:1.05/(l+.05);};
 for(const color of [...STATUS_BACKGROUNDS,...Array.from({length:256},(_,i)=>'#'+i.toString(16).padStart(2,'0').repeat(3))])assert.ok(ratio(color)>=4.5,color);
 assert.equal(statusTextColor('#ffffff'),'#000000');assert.equal(statusTextColor('#000000'),'#ffffff');assert.equal(statusTextColor('invalid'),'#ffffff');
});
import {isStatusDraftReady} from '../src/features/statusDraft';
test('estado sólo se publica con contenido válido para el modo elegido',()=>{
 assert.equal(isStatusDraftReady('media','comentario'),false);
 assert.equal(isStatusDraftReady('media','',{size:10}),true);
 assert.equal(isStatusDraftReady('media','texto',{size:0}),false);
 assert.equal(isStatusDraftReady('text',' '),false);
 assert.equal(isStatusDraftReady('design','Hola'),true);
 assert.equal(isStatusDraftReady('picker','Hola',{size:10}),false);
});

import {readPalette,defaultBubble} from '../src/features/InterfacePalette';
import {readMobileAccent} from '../src/features/mobileSettingsModel';
test('Nexus es la paleta inicial y conserva cualquier paleta elegida explícitamente',()=>{
 data.clear();assert.equal(readPalette(),'nexus');
 for(const palette of ['graphite','green','blue','purple','nexus'] as const){data.set('nexus-interface-palette',palette);assert.equal(readPalette(),palette);assert.match(defaultBubble(palette,'light'),/^#[0-9a-f]{6}$/i);assert.match(defaultBubble(palette,'dark'),/^#[0-9a-f]{6}$/i);}
 assert.equal(defaultBubble('nexus','light'),'#d8ebfa');assert.equal(defaultBubble('nexus','dark'),'#153b58');
 data.set('nexus-interface-palette','invalid');assert.equal(readPalette(),'nexus');data.clear();
});
test('el color móvil sigue la paleta si no hay preferencia específica',()=>{
 data.clear();assert.equal(readMobileAccent(),'');data.set('nexus-mobile-accent','#398aec');assert.equal(readMobileAccent(),'#398aec');data.set('nexus-mobile-accent','');assert.equal(readMobileAccent(),'');data.clear();
});
test('la paleta Nexus mantiene contraste legible en texto, menús y botones principales',()=>{
 const css=readFileSync('src/nexus-brand-palette.css','utf8');
 const luminance=(hex:string)=>{const values=hex.match(/[0-9a-f]{2}/gi)!.map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*values[0]+.7152*values[1]+.0722*values[2];};
 const ratio=(a:string,b:string)=>{const l=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (l[0]+.05)/(l[1]+.05);};
 for(const mode of ['light','dark']){const block=css.match(new RegExp('data-nexus-mode='+mode+'\\]\\[data-nexus-palette=nexus\\]\\s*\\{([^}]+)'))![1];const tokens=Object.fromEntries([...block.matchAll(/--nx-([\w-]+):\s*(#[0-9a-f]{3,6})/gi)].map(m=>[m[1],m[2].length===4?('#'+m[2].slice(1).split('').map(c=>c+c).join('')):m[2]]));for(const surface of ['base','panel','field','selected','own','incoming'])assert.ok(ratio(tokens.text,tokens[surface])>=4.5,mode+' '+surface);assert.ok(ratio(tokens.accent,tokens['accent-ink'])>=4.5,mode+' button');assert.ok(ratio(tokens.muted,tokens.base)>=4.5,mode+' muted');}
});

test('etiquetas de integrantes del grupo usan singular únicamente para uno',()=>{assert.equal(groupMemberLabel(0),'0 miembros');assert.equal(groupMemberLabel(1),'1 miembro');assert.equal(groupMemberLabel(2),'2 miembros');});

import {inboxMessagePreview,inboxDateLabel,inboxSearchMatch} from '../src/features/messengerReferenceModel';
test('la lista y búsqueda no muestran mensajes borrados, vaciados o caducados',()=>{const chat:any={id:'chat',lastMessage:{id:'m',senderId:'owner',content:'privado',timestamp:1000}};assert.equal(inboxMessagePreview(chat,'owner',1000).text,'');assert.equal(inboxMessagePreview(chat,'owner',0,true).search,'');assert.equal(inboxMessagePreview({...chat,lastMessage:{...chat.lastMessage,expiresAt:2000}},'owner',0,false,2000).search,'');assert.equal(inboxMessagePreview({...chat,historyStartsAt:{owner:1001}},'owner').text,'');assert.equal(inboxMessagePreview(chat,'owner').search,'privado');assert.equal(inboxSearchMatch('José','','jose'),true);});
test('la fecha de la lista distingue hoy, ayer y fechas antiguas',()=>{const now=new Date(2026,11,28,12).getTime(),yesterday=new Date(2026,11,27,12).getTime(),older=new Date(2026,11,20,12).getTime();assert.equal(inboxDateLabel(yesterday,now),'Ayer');assert.equal(inboxDateLabel(older,now),'20/12');assert.equal(inboxDateLabel(0,now),'');assert.match(inboxDateLabel(now,now),/12:00/);});

import {activeOfficialNotices,officialUnreadCount,OFFICIAL_NOTICE_DURATION_MS,LEGACY_NOTICE_CUTOFF} from '../src/features/officialNoticeVisibility';
test('el chat oficial no aparece sin anuncios vigentes y los eliminados no reaparecen',()=>{const now=LEGACY_NOTICE_CUTOFF+1000,stamp=(n:number)=>({toMillis:()=>n}),newest={id:'new',publishedAt:stamp(now)},old={id:'old',publishedAt:stamp(now-OFFICIAL_NOTICE_DURATION_MS)},previous={id:'previous',publishedAt:stamp(now-2000)};assert.deepEqual(activeOfficialNotices([],undefined,now),[]);assert.deepEqual(activeOfficialNotices([old],undefined,now),[]);assert.deepEqual(activeOfficialNotices([newest,previous],{deleted:true},now),[newest]);assert.deepEqual(activeOfficialNotices([newest,previous],{dismissedThrough:stamp(now)},now),[]);assert.deepEqual(activeOfficialNotices([newest,previous],{dismissedThrough:stamp(now-2000)},now),[newest]);assert.equal(officialUnreadCount([newest,previous],{seenThrough:stamp(now-2000)}),1);});

import {diagnosticCode} from '../src/features/publicDiagnostics';
test('los diagnósticos públicos no imprimen mensajes de error ni códigos arbitrarios',()=>{assert.equal(diagnosticCode({code:'permission-denied',message:'usuario@ejemplo.com token secreto'}),'permission-denied');assert.equal(diagnosticCode({code:'usuario@ejemplo.com'}),'unknown');assert.equal(diagnosticCode(Error('secreto')),'unknown');assert.equal(diagnosticCode(null),'unknown');});
