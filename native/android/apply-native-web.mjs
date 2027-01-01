import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(base,'../..');
function edit(file,changes){
 const full=path.join(root,file);let source=fs.readFileSync(full,'utf8');
 for(const [from,to] of changes){if(!source.includes(from))throw Error('No coincide '+file+': '+from.slice(0,100));source=source.replace(from,to);}
 fs.writeFileSync(full,source);
}
const prefix=(line)=>[line,"import {nativeAvailable,nativeRequest} from './nativeBridge';\n"+line];
for(const file of fs.readdirSync(path.join(base,'web')))fs.copyFileSync(path.join(base,'web',file),path.join(root,'src/features',file));
edit('src/App.tsx', [["if (isSecureContext && 'serviceWorker' in navigator)","if (import.meta.env.VITE_NEXUS_NATIVE !== '1' && isSecureContext && 'serviceWorker' in navigator)"]]);
// APK settings describe the installed app, never the browser update mechanism.
const installedVersion=fs.readFileSync(path.join(base,'app/build.gradle'),'utf8').match(/versionName '([^']+)'/)?.[1];
if(!installedVersion)throw Error('No se encontró la versión de Android.');
edit('src/features/PhoneSettingsHome.tsx',[
 ["  ['beta','Actualizaciones de la aplicación','Acceso anticipado',Sparkles],\n",''],
 ["['aboutWeb', 'Acerca de la web', 'Información de Nexus y actualizaciones', Info]","['aboutWeb', 'Acerca de Nexus Chat', 'Versión e información de la aplicación', Info]"]
]);
edit('src/features/PhoneOptions.tsx',[
 [" beta:[Sparkles,'Actualizaciones de la aplicación','Acceso anticipado','Actualmente solo se distribuye la versión estable. En Acerca de la web puedes buscar actualizaciones disponibles.','Acceso anticipado a las funciones','Configurar actualizaciones automáticas'],\n",'']
]);
edit('src/features/AboutWeb.tsx',[
 ["import ReleaseManager from './ReleaseManager';\n","import NativeUpdateButton from './NativeUpdateButton';\n"],
 ["import {version} from '../webVersion.json';",'const version='+JSON.stringify(installedVersion)+';'],
 ["Chats, llamadas y comunidades desde tu navegador.","Chats, llamadas y comunidades en Android."],
 ["        <ReleaseManager/>\n","        <NativeUpdateButton/>\n"],
 ["Las notificaciones requieren permiso del navegador.","Las notificaciones requieren permiso de Android."]
]);
edit('src/features/SettingsCenter.tsx',[
 ["aboutWeb:'Acerca de la web'","aboutWeb:'Acerca de Nexus Chat'"],
 ["['aboutWeb','Acerca de la web','Información de Nexus y actualizaciones',Info]","['aboutWeb','Acerca de Nexus Chat','Versión e información de la aplicación',Info]"]
]);
edit('src/interface/SettingsDirectory.tsx',[["'Versión y actualizaciones'","'Versión e información'"]]);
edit('src/features/backgroundNotifications.ts',[["if(!isSecureContext||!('serviceWorker'in navigator))","if(import.meta.env.VITE_NEXUS_NATIVE==='1'||!isSecureContext||!('serviceWorker'in navigator))"]]);
edit('src/components/AuthScreen.tsx', [
 ["import {withSecondFactor} from '../features/secondFactor';","import {nativeGoogleSignIn} from '../features/nativeGoogle';\nimport {withSecondFactor} from '../features/secondFactor';"],
 ["signInWithPopup(auth, provider)","nativeGoogleSignIn(auth)"]
]);
edit('src/features/StatusComposer.tsx', [
 ["import {DraftAudience,type StatusChoice}","import {NativeGallery} from './NativeGallery';\nimport {nativeAvailable} from './nativeBridge';\nimport {DraftAudience,type StatusChoice}"],
 ["{!displayed.length&&<div className=\"status-recents-empty\">","{mobile&&nativeAvailable()&&recentKind!=='audio/'&&<NativeGallery kind={recentKind==='image/'?'image':recentKind==='video/'?'video':'all'} onSelect={choose} onFallback={()=>picker.current?.click()}/>} {(!mobile||!nativeAvailable()||recentKind==='audio/')&&!displayed.length&&<div className=\"status-recents-empty\">"]
]);
edit('src/features/PhoneStatusComposer.tsx', [
 ["import VoiceRecorder","import {NativeGalleryDialog} from './NativeGallery';\nimport {nativeAvailable} from './nativeBridge';\nimport VoiceRecorder"],
 [" const textInput=useRef"," const [nativeGallery,setNativeGallery]=useState<'image'|'video'|null>(null);\n const textInput=useRef"],
 ["onClick={()=>video.current?.click()}>Video","onClick={()=>nativeAvailable()?setNativeGallery('video'):video.current?.click()}>Video"],
 ["onClick={()=>image.current?.click()}>Foto","onClick={()=>nativeAvailable()?setNativeGallery('image'):image.current?.click()}>Foto"],
 ["</footer>{recording&&","</footer>{nativeGallery&&<NativeGalleryDialog kind={nativeGallery} onClose={()=>setNativeGallery(null)} onSelect={choose} onFallback={()=>nativeGallery==='image'?image.current?.click():video.current?.click()}/>} {recording&&"]
]);
edit('src/components/ChatWindow.tsx', [
 ["import React","import {NativeGalleryDialog} from '../features/NativeGallery';\nimport {nativeAvailable} from '../features/nativeBridge';\nimport React"],
 ["  const chooseFiles=(kind:","  const [nativeGallery,setNativeGallery]=useState(false);\n  const chooseFiles=(kind:"],
 ["uploadKind.current=kind;const input=fileInputRef.current;","uploadKind.current=kind;if(kind==='media'&&nativeAvailable()){setNativeGallery(true);setShowAttachMenu(false);setAudioOptions(false);return;}const input=fileInputRef.current;"],
 ["{pendingFiles.length>0&&!desktopWeb&&<div", "{nativeGallery&&<NativeGalleryDialog onClose={()=>setNativeGallery(false)} onSelect={file=>{setPendingFiles([file]);setUploadError('');}} onFallback={()=>{const input=fileInputRef.current;if(input){input.accept='image/*,video/*';input.click();}}}/>}\n      {pendingFiles.length>0&&!desktopWeb&&<div"]
]);
edit('src/features/push.ts',[
 ["import {backgroundRegistration", "import {nativeAvailable,nativeNoticeGranted,requestNativeNotice,nativeRequest} from './nativeBridge';\nimport {syncNativePush,unregisterNativePush} from './nativePush';\nimport {backgroundRegistration"],
 ["export function pushSupported(){return", "export function pushSupported(){if(nativeAvailable())return true;return"],
 ["if(!pushSupported())throw Error('Abre la web mediante HTTPS o localhost para activar los avisos.');if(await Notification.requestPermission()", "if(nativeAvailable()){if(!await requestNativeNotice())throw Error('Permite las notificaciones de Nexus Chat en los ajustes de Android.');localStorage.setItem('nexus-local-notices','true');window.dispatchEvent(new Event('nexus:push-state'));return;}if(!pushSupported())throw Error('Abre la web mediante HTTPS o localhost para activar los avisos.');if(await Notification.requestPermission()"],
 ["export async function disablePush(){localStorage.removeItem", "export async function disablePush(){if(nativeAvailable()){void nativeRequest('notifications.clear').catch(()=>{});await unregisterNativePush();}localStorage.removeItem"],
 ["localStorage.getItem('nexus-local-notices')==='true'&&typeof Notification!=='undefined'&&Notification.permission==='granted'", "localStorage.getItem('nexus-local-notices')==='true'&&(nativeAvailable()?nativeNoticeGranted():typeof Notification!=='undefined'&&Notification.permission==='granted')"],
 ["const prepare=()=>{if(active&&'serviceWorker'in navigator)","const prepare=()=>{if(active&&nativeAvailable())void syncNativePush(uid).catch(()=>{});if(active&&'serviceWorker'in navigator)"],
 ["prepare();window.addEventListener('online',prepare);return()=>{active=false;window.removeEventListener('online',prepare);","prepare();window.addEventListener('online',prepare);window.addEventListener('nexus:push-state',prepare);return()=>{active=false;window.removeEventListener('online',prepare);window.removeEventListener('nexus:push-state',prepare);"],
 ["if('serviceWorker'in navigator)void clearBackgroundNotices().catch(()=>{});};},[uid]);}", "if(nativeAvailable())void nativeRequest('notifications.clear').catch(()=>{});if('serviceWorker'in navigator)void clearBackgroundNotices().catch(()=>{});};},[uid]);}"]
]);
edit('src/features/Notifications.tsx', [
 ["export function notifyLocal(", "import {nativeAvailable,showNativeNotice} from './nativeBridge';\nexport function notifyLocal("],
 ["if(notice.category!=='calls'&&!notice.viaPush)playNoticeTone(notice.category);", "if(notice.category!=='calls'&&!notice.viaPush&&(!nativeAvailable()||!document.hidden))playNoticeTone(notice.category);"],
 ["if(visible){showInternal();return;}if(pushEnabled()", "if(visible){showInternal();return;}if(nativeAvailable()){if(pushEnabled())void showNativeNotice({title,body,category:notice.category,tag:notice.tag,path:notice.path}).catch(()=>{});return;}if(pushEnabled()"]
]);
// The native/web overlay supplies a read-only Android review implementation.
edit('src/features/PermissionReview.tsx',[
 [
  "import {useDesktopWeb} from './useDesktopWeb';",
  "import {useDesktopWeb} from './useDesktopWeb';\nimport {nativeRequest} from './nativeBridge';"
 ],
 [
  " const active=useRef<AbortController|null>(null),generation=useRef(0);",
  " const active=useRef<AbortController|null>(null),generation=useRef(0),pendingRefresh=useRef(false);\n const [settingsError,setSettingsError]=useState('');"
 ],
 [
  " useEffect(()=>()=>{generation.current++;active.current?.abort();},[]);",
  " useEffect(()=>()=>{generation.current++;active.current?.abort();active.current=null;pendingRefresh.current=false;},[]);"
 ],
 [
  "const close=()=>{generation.current++;active.current?.abort();active.current=null;setBusy(false);",
  "const close=()=>{generation.current++;active.current?.abort();active.current=null;pendingRefresh.current=false;setBusy(false);"
 ],
 [
  "const show=()=>{generation.current++;active.current?.abort();setBusy(false);setSlow(false);setOpen(true);setManual(true);setReviewed(false);};",
  "const show=()=>{generation.current++;active.current?.abort();active.current=null;pendingRefresh.current=false;setBusy(false);setSlow(false);setOpen(true);setManual(true);setReviewed(false);setSettingsError('');void request();};"
 ],
 [
  "  if(busy)return;active.current?.abort();const controller=new AbortController(),id=++generation.current;active.current=controller;setBusy(true);setSlow(false);",
  "  if(active.current){pendingRefresh.current=true;return;}const controller=new AbortController(),id=++generation.current;active.current=controller;setBusy(true);setSlow(false);"
 ],
 [
  "  if(id!==generation.current)return;active.current=null;setReviewed(true);setSlow(result.timedOut);setBusy(false);",
  "  if(id!==generation.current)return;active.current=null;setReviewed(true);setSlow(result.timedOut);setBusy(false);\n  if(pendingRefresh.current){pendingRefresh.current=false;void request();}"
 ],
 [
  " const visible=open&&(!desktop||manual);",
  " const visible=open&&(!desktop||manual);\n // Read all OS permissions when opening the review and when returning from Android settings.\n useEffect(()=>{if(!visible)return;const refresh=()=>{if(!document.hidden)void request();};refresh();window.addEventListener('focus',refresh);window.addEventListener('nexus:native-permissions-resume',refresh);document.addEventListener('visibilitychange',refresh);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('nexus:native-permissions-resume',refresh);document.removeEventListener('visibilitychange',refresh);};},[visible]);"
 ],
 [
  "No permitido · puedes cambiarlo en tu navegador",
  "No permitido · puedes cambiarlo en los ajustes de Android"
 ],
 [
  "No disponible en este navegador",
  "No disponible en este dispositivo"
 ],
 [
  "  <p className=\"permission-footnote\">",
  "  {permissions.some(({id})=>states[id]==='denied')&&<button type=\"button\" className=\"permission-secondary\" onClick={()=>{setSettingsError('');void nativeRequest('permissions.settings').catch(()=>setSettingsError('No se pudieron abrir los ajustes. Puedes entrar desde la configuración de Android.'));}}>Abrir ajustes de Android</button>}\n  {settingsError&&<p className=\"permission-recovery\" role=\"status\">{settingsError}</p>}\n  <p className=\"permission-footnote\">"
 ]
]);
edit('src/features/SettingsCenter.tsx',[
 ["<h3>Avisos del navegador</h3><p>Para recibir avisos, permite las notificaciones en el navegador y deja Nexus Chat abierto.</p>", "<h3>Notificaciones de Android</h3><p>Activa los avisos del sistema. Los avisos de esta versión se generan durante la sesión; el envío remoto requiere activar Firebase Cloud Messaging.</p>"],
 ["<h3>Avisos del navegador</h3><p>Recibe avisos mientras Nexus siga abierto, incluso en otra pestaña. Si cierras la web, los avisos no están garantizados. Requieren permiso del navegador.</p>", "<h3>Notificaciones de Android</h3><p>Activa los avisos del sistema. El envío remoto con la app cerrada requiere Firebase Cloud Messaging.</p>"]
]);
for(const [file,from,to] of [
 ['src/features/PhoneTwoStep.tsx','reauthenticateWithPopup(account, new GoogleAuthProvider())','nativeGoogleReauthenticate(account)'],
 ['src/features/ApplicationLock.tsx','reauthenticateWithPopup(user,new GoogleAuthProvider())','nativeGoogleReauthenticate(user)'],
 ['src/features/SettingsCenter.tsx','reauthenticateWithPopup(account,new GoogleAuthProvider())','nativeGoogleReauthenticate(account)']
]){
 const full=path.join(root,file), original=fs.readFileSync(full,'utf8');
 if(!original.includes(from))throw Error('No coincide reautenticación: '+file);
 fs.writeFileSync(full,"import {nativeGoogleReauthenticate} from './nativeGoogle';\n"+original.replace(from,to));
}
edit('src/features/driveBackup.ts', [
 ["import {onAuthStateChanged}","import {nativeRequest} from './nativeBridge';\nimport {onAuthStateChanged}"],
 ["export function prepareDriveConnection(){return loadIdentity().then(()=>undefined);}","export function prepareDriveConnection(){return Promise.resolve();}"],
 ["if(token?.uid===uid&&token.expires>Date.now()+60000)return;const google=await loadIdentity();", "if(token?.uid===uid&&token.expires>Date.now()+60000)return;const google=await loadIdentity();"]
]); 
{
 const full=path.join(root,'src/features/driveBackup.ts');
 let source=fs.readFileSync(full,'utf8');
 const begin=source.indexOf('export async function connectDrive(uid:string)'),end=source.indexOf('async function request(uid:string,url:string',begin);
 if(begin<0||end<0)throw Error('No coincide el acceso nativo de Drive.');
 source=source.slice(0,begin)+`export async function connectDrive(uid:string){current(uid);if(token?.uid===uid&&token.expires>Date.now()+60000)return;const user=auth.currentUser,email=user?.email;if(!email||!user?.emailVerified)throw Error('Verifica tu correo antes de conectar Drive.');const value=await nativeRequest<string>('google.authorize',{kind:'drive',email});const profileResponse=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+value},redirect:'error'});const profile=await profileResponse.json();current(uid);if(!profileResponse.ok||profile.email_verified!==true||typeof profile.email!=='string'||profile.email.toLowerCase()!==email.toLowerCase())throw Error('Elige la cuenta de Google asociada a tu sesión de Nexus.');token={uid,value,expires:Date.now()+50*60000};}\n`+source.slice(end);
 fs.writeFileSync(full,source);
}

edit('src/features/googleContacts.ts', [
 ["import {withSecondFactor}","import {nativeRequest} from './nativeBridge';\nimport {withSecondFactor}"],
 ["void withSecondFactor(auth, reauthenticateWithPopup(user,provider)).then(async result=>{","void nativeRequest<string>('google.authorize',{kind:'contacts',email:user.email!}).then(async nativeToken=>{"],
 ["if(epoch!==capturedEpoch||result.user.uid!==uid)","if(epoch!==capturedEpoch||auth.currentUser?.uid!==uid)"],
 ["const value=GoogleAuthProvider.credentialFromResult(result)?.accessToken;","const value=nativeToken;"]
]);
const main=path.join(root,'src/main.tsx');fs.writeFileSync(main,"import './features/nativePlatform';\n"+fs.readFileSync(main,'utf8'));
edit('src/features/mediaTransfer.ts', [
 ["export async function downloadMedia(url:string,name:string,size=0){","import {nativeAvailable} from './nativeBridge';\nimport {nativeWrite} from './nativePlatform';\nexport async function downloadMedia(url:string,name:string,size=0){if(nativeAvailable()){const privateFile=isPrivateMedia(url);const response=privateFile?await apiFetch(url,{headers:await headers()}):await fetch(safeDownloadURL(url));if(!response.ok||!response.body)throw Error('No se pudo descargar el archivo.');const received=await nativeWrite(name,response.headers.get('Content-Type')?.split(';')[0]||'application/octet-stream',size||Number(response.headers.get('Content-Length'))||0,response.body);if(privateFile)trackTransfer(auth.currentUser?.uid||'','received',received);return;}"]
]);
// Shared URLs use the public site, never the Android virtual asset hostname.
for(const [file,from,to] of [
 ['src/features/contactCode.ts',"location.origin", "'https://nexus-chat-nc.web.app'"],
 ['src/features/contactCode.ts',"url.origin === location.origin", "url.origin === 'https://nexus-chat-nc.web.app'"],
 ['src/features/channelModel.ts',"location.origin","'https://nexus-chat-nc.web.app'"],
 ['src/features/GroupSettings.tsx',"location.origin","'https://nexus-chat-nc.web.app'"],
 ['src/components/MobileSidebar.tsx',"location.origin","'https://nexus-chat-nc.web.app'"],
 ['src/features/RealtimeProvider.tsx',"${location.origin}","${'https://nexus-chat-nc.web.app'}"],
 ['src/components/PasswordRecovery.tsx',"location.origin","'https://nexus-chat-nc.web.app'"],
 ['src/features/ShareQR.tsx',"new URL(url,location.origin)","new URL(url,'https://nexus-chat-nc.web.app')"],
 ['src/features/ShareQR.tsx',"parsed.origin!==location.origin","parsed.origin!=='https://nexus-chat-nc.web.app'"],
 ['src/features/PhoneContactForm.tsx',"location.origin","'https://nexus-chat-nc.web.app'"]
])edit(file,[[from,to]]);
console.log('Adaptaciones de Android aplicadas únicamente a la copia de compilación.');

// Android's installed interface never selects desktop mode because of device width.
const nativeVersion=fs.readFileSync(path.join(base,'app/build.gradle'),'utf8').match(/versionName '([^']+)'/)?.[1];
edit("src/features/useDesktopWeb.ts",[["const matches=()=>window.matchMedia(query).matches&&!/Android|iPad|Tablet/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);","const matches=()=>false;"]]);
edit("src/features/PhoneExpressionSheet.tsx",[["const phoneQuery='(max-width: 599px), (pointer: coarse) and (max-height: 599px)';","const phoneQuery='all';"]]);
edit("src/features/mobileSettingsModel.ts",[["export const mobileSettingsQuery='(max-width: 599px), (pointer: coarse) and (max-height: 599px)';","export const mobileSettingsQuery='all';"]]);
edit("src/features/useMobileBack.ts",[["query=matchMedia('(max-width:1023px), (hover:none) and (max-width:1366px)')","query=matchMedia('all')"]]);
function nativeCss(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const full=path.join(directory,entry.name);if(entry.isDirectory())nativeCss(full);else if(entry.name.endsWith('.css')){let css=fs.readFileSync(full,'utf8');css=css.replace(/@media\s*([^{}]+)\{/g,(match,query)=>{const q=query.replace(/\s+/g,'');if(q==='(max-width:1023px),(hover:none)and(max-width:1366px)'||q==='(max-width:1023px),(pointer:coarse)'||q==='(max-width:1023px)'||q==='(max-width:599px),(pointer:coarse)and(max-height:599px)'||q==='(hover:none)and(min-width:1024px)and(max-width:1366px)')return '@media all{';if(q.includes('(min-width:1024px)')||q.includes('(min-width:1440px)'))return '@media not all{';return match;});fs.writeFileSync(full,css);}}}
nativeCss(path.join(root,'src'));
edit("src/features/AboutWeb.tsx",[["Chats, llamadas y comunidades en Android.","Tu mundo, tus conversaciones. Conecta, comparte y mantente cerca desde Nexus Chat."],["Nexus Chat es un proyecto independiente. No se conecta a las cuentas ni a la red de WhatsApp.","Mantén tus conversaciones, llamadas, estados y comunidades a mano, dondequiera que estés."]]);
edit("src/components/AuthScreen.tsx",[["Nexus Chat para web","Nexus Chat"],["Envía mensajes, comparte archivos y llama desde tu navegador. Solo necesitas internet.","Tus conversaciones, llamadas y archivos, siempre a mano."],["El país se sugiere por la región del navegador.","El país se sugiere por la región de tu dispositivo."]]);
edit("src/features/push.ts",[["export function deviceLabel(){const ua=","export function deviceLabel(){if(nativeAvailable())return 'Nexus Chat · Android';const ua="],["localStorage.setItem('nexus-local-notices','true');window.dispatchEvent(new Event('nexus:push-state'));return;}if(!pushSupported())","localStorage.setItem('nexus-local-notices','true');window.dispatchEvent(new Event('nexus:push-state'));const uid=auth.currentUser?.uid;if(uid)await syncNativePush(uid,true);return;}if(!pushSupported())"],["if(nativeAvailable()){void nativeRequest('notifications.clear').catch(()=>{});await unregisterNativePush();}localStorage.removeItem","if(nativeAvailable()){localStorage.setItem('nexus-local-notices','false');void nativeRequest('notifications.clear').catch(()=>{});await unregisterNativePush();window.dispatchEvent(new Event('nexus:push-state'));return;}localStorage.removeItem"],["prepare();window.addEventListener('online',prepare);window.addEventListener('nexus:push-state',prepare);return()=>{active=false;window.removeEventListener('online',prepare);window.removeEventListener('nexus:push-state',prepare);","prepare();const retry=setInterval(prepare,60000);window.addEventListener('online',prepare);window.addEventListener('nexus:push-state',prepare);return()=>{active=false;clearInterval(retry);window.removeEventListener('online',prepare);window.removeEventListener('nexus:push-state',prepare);"]]);
edit("src/features/SettingsCenter.tsx",[["import {accountAPI,enablePush,disablePush,pushEnabled,pushSupported} from './push';","import {accountAPI,enablePush,disablePush,pushEnabled,pushSupported} from './push';\nimport NativePushStatus from './NativePushStatus';"],["<p>Activa los avisos del sistema. Los avisos de esta versión se generan durante la sesión; el envío remoto requiere activar Firebase Cloud Messaging.</p>","<p>Recibe avisos aunque Nexus Chat esté en segundo plano.</p><NativePushStatus uid={user.uid}/>"],["<p>Activa los avisos del sistema. El envío remoto con la app cerrada requiere Firebase Cloud Messaging.</p>","<p>Recibe avisos aunque Nexus Chat esté en segundo plano.</p><NativePushStatus uid={user.uid}/>"]]);
fs.writeFileSync(path.join(root,'src/features/MobileFullscreenSetting.tsx'),"export default function MobileFullscreenSetting(){return null;}\nexport function MobileFullscreenExit(){return null;}\n");
// Android capture: photos must not depend on microphone access. Videos explicitly acquire audio.
const nativeDeviceSettings=path.join(root,'src/features/DeviceSettings.tsx');
fs.writeFileSync(nativeDeviceSettings,"import {captureAndroidMedia} from './nativeMediaCapture';\n"+fs.readFileSync(nativeDeviceSettings,'utf8').replaceAll('navigator.mediaDevices.getUserMedia(','captureAndroidMedia(navigator.mediaDevices,'));
edit('src/features/recordingCamera.ts',[
 ["import {captureOtherCamera","import {captureAndroidMedia} from './nativeMediaCapture';\nimport {captureOtherCamera"],
 ["this.devices.getUserMedia(constraints)","captureAndroidMedia(this.devices,constraints)"],
 ["this.devices.getUserMedia(constraints)","captureAndroidMedia(this.devices,constraints)"],
 [" recordingStream(){",` async ensureAudio(audio:MediaStreamConstraints['audio']){
  const source=this.source;
  if(this.closed||!source||!this.active)throw Error('camera-missing');
  if(source.getAudioTracks().some(track=>track.readyState==='live'))return true;
  const microphone=await captureAndroidMedia(this.devices,{audio:audio||true,video:false});
  if(this.closed||this.source!==source||!this.active){stop(microphone);return false;}
  const tracks=microphone.getAudioTracks().filter(track=>track.readyState==='live');
  if(!tracks.length){stop(microphone);throw Error('microphone-missing');}
  microphone.getTracks().filter(track=>!tracks.includes(track)).forEach(track=>track.stop());
  tracks.forEach(track=>source.addTrack(track));return true;
 }
 recordingStream(){`]
]);
edit('src/features/useRecordingCamera.tsx',[
 ["preview:RefObject<HTMLVideoElement|null>){","preview:RefObject<HTMLVideoElement|null>,stillPreview=false){"],
 ["camera.open(captureConstraints(true),requested.current)","camera.open({...captureConstraints(true),...(stillPreview?{audio:false}:{})},requested.current)"],
 ["'No se pudo abrir la cámara. Permite usar la cámara y el micrófono y abre Nexus en su dirección publicada.'","'No se pudo abrir la cámara. Comprueba los permisos de Android y que otra aplicación no la esté utilizando.'"],
 [" const flip=async()=>{",` const ensureAudio=async()=>{
  if(lock.current||!controller.current)return false;lock.current=true;setBusy(true);setError('');
  try{return await controller.current.ensureAudio(captureConstraints(false).audio)&&mounted.current;}
  catch{if(mounted.current)setError('No se pudo iniciar el micrófono de esta grabación. Revisa el permiso y que no esté en uso.');return false;}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 };
 const flip=async()=>{`],
 ["return {open,flip,release,busy","return {open,ensureAudio,flip,release,busy"]
]);
edit('src/features/CameraCapture.tsx',[
 ["const camera=useRecordingCamera(preview);","const camera=useRecordingCamera(preview,true);"],
 [" const record=()=>{"," const record=async()=>{"],
 ["try{const media=camera.stream();","try{if(!await camera.ensureAudio()||!mounted.current)return;const media=camera.stream();"]
]);
edit('src/features/Recorder.tsx',[
 ["if(!await camera.open())return;if(!mounted.current)return;const media=camera.stream();","if(!await camera.open())return;if(!await camera.ensureAudio()){camera.release();return;}if(!mounted.current)return;const media=camera.stream();"]
]);
