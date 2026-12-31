// Windows adaptation of the disposable build checkout; not invoked by the web build.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=dirname(fileURLToPath(import.meta.url)),root=resolve(base,'../..');
function edit(file,changes){
 const full=join(root,file);
 let source=readFileSync(full,'utf8').replace(/\r\n/g,'\n');
 for(const [needle,replacement] of changes){
  if(!source.includes(needle))throw Error('No se encontró el punto de adaptación Windows: '+file+': '+needle.slice(0,90));
  source=source.replaceAll(needle,replacement);
 }
 writeFileSync(full,source);
}
function copy(from,to){writeFileSync(join(root,to),readFileSync(join(base,from)));}
const project=readFileSync(join(base,'NexusChat.csproj'),'utf8');
const version=/<Version>([\d.]+)<\/Version>/.exec(project)?.[1];
if(!version)throw Error('No se encontró la versión Windows.');
// Only use a Google installed application client, never a confidential web client.
// Desktop executables can be inspected; don't embed administrative/server keys.
const clientId=process.env.NEXUS_WINDOWS_GOOGLE_CLIENT_ID||'';
const clientSecret=process.env.NEXUS_WINDOWS_GOOGLE_CLIENT_SECRET||'';
if(Boolean(clientId)!==Boolean(clientSecret))throw Error('Falta uno de los parámetros OAuth de escritorio.');
if(clientId&&(!/^[a-zA-Z0-9_.-]+\.apps\.googleusercontent\.com$/.test(clientId)||!/^[A-Za-z0-9_.-]+$/.test(clientSecret)))throw Error('Configuración OAuth de escritorio inválida.');
writeFileSync(join(base,'DesktopOAuthConfiguration.g.cs'),
 '// Archivo generado para la compilación; no subir al repositorio.\n'+
 'internal static class DesktopOAuthConfiguration { internal const string ClientId = '+JSON.stringify(clientId)+'; internal const string ClientSecret = '+JSON.stringify(clientSecret)+'; }\n');
copy('windowsGoogle.ts','src/features/windowsGoogle.ts');
copy('desktop-responsive.css','src/windows-native.css');
const main=join(root,'src/main.tsx');
writeFileSync(main,readFileSync(main,'utf8')+"\nimport './windows-native.css';\n");
edit('index.html',[
 ['<html lang="es"', '<html data-nexus-windows data-nexus-web="desktop" lang="es"'],
 ['Nexus Chat | Mensajes, notas de voz y archivos','Nexus Chat'],
 ['Chatea con tus contactos desde el navegador. Con Nexus Chat puedes enviar mensajes y notas de voz, compartir archivos y gestionar tu privacidad.','Nexus Chat para Windows: conecta con tus personas, comparte archivos y conversa desde tu escritorio.']
]);
writeFileSync(join(root,'src/features/useDesktopWeb.ts'),"if(typeof document!=='undefined')document.documentElement.dataset.nexusWeb='desktop';\nexport function useDesktopWeb(){return true;}\n");
edit('src/features/mobileSettingsModel.ts',[
 ["export const mobileSettingsActive=()=>matchMedia(mobileSettingsQuery).matches;","export const mobileSettingsActive=()=>false;"]
]);
// Desktop Settings already renders a live side preview; shrinking the window
// must not open the phone-style standalone preview when choosing a preset.
// Keep the explicit per-chat preview, which lacks the Settings side panel.
edit('src/features/Appearance.tsx',[
 ["if(chatId||!matchMedia('(min-width:1024px) and (hover:hover)').matches)setView('preview');","if(chatId)setView('preview');"]
]);
const expressions=join(root,'src/features/PhoneExpressionSheet.tsx');
let expressionsSource=readFileSync(expressions,'utf8');
const originalPhoneHook=/export function usePhoneExpressions\(\)\{[\s\S]*?\n\}/;
if(!originalPhoneHook.test(expressionsSource))throw Error('Falta el hook móvil de expresiones.');
writeFileSync(expressions,expressionsSource.replace(originalPhoneHook,'export function usePhoneExpressions(){return false;}'));
writeFileSync(join(root,'src/features/useMobileBack.ts'),"export function useMobileBack(_active:boolean,_onBack:()=>void,_priority=50){}\n");
writeFileSync(join(root,'src/features/MobileFullscreenSetting.tsx'),"export default function MobileFullscreenSetting(){return null;}\nexport function MobileFullscreenExit(){return null;}\n");
// Keep desktop styles active at small window widths. Preserve unrelated
// adaptive density, reduced-motion and height media queries.
function rewriteMedia(dir){
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const file=join(dir,entry.name);
  if(entry.isDirectory()){rewriteMedia(file);continue;}
  if(!entry.name.endsWith('.css'))continue;
  let source=readFileSync(file,'utf8');
  source=source.replace(/@media\s*([^{}]+)\{/g,(all,query)=>{
   if(/max-width\s*:\s*1023px|hover\s*:\s*none|pointer\s*:\s*coarse/i.test(query))return '@media not all{';
   if(/min-width\s*:\s*1024px/i.test(query))return '@media '+query.replace(/min-width\s*:\s*1024px/gi,'min-width:0px').replace(/\s+and\s*\(hover\s*:\s*hover\)/gi,'')+'{';
   return all;
  });
  writeFileSync(file,source);
 }
}
rewriteMedia(join(root,'src'));
edit('src/components/AuthScreen.tsx',[
 ["import {withSecondFactor} from '../features/secondFactor';","import {withSecondFactor} from '../features/secondFactor';\nimport {desktopGoogleSignIn} from '../features/windowsGoogle';"],
 ["const provider = new GoogleAuthProvider();\n      const result = await withSecondFactor(auth, signInWithPopup(auth, provider));","const result = await withSecondFactor(auth, desktopGoogleSignIn(auth));"],
 ['Nexus Chat para web','Nexus Chat'],
 ['Envía mensajes, comparte archivos y llama desde tu navegador. Solo necesitas internet.','Tus conversaciones, llamadas y archivos, ahora juntos en tu escritorio.'],
 ['El país se sugiere por la región del navegador.','El país se sugiere por la región de tu dispositivo.']
]);
edit('src/features/authErrors.ts',[
 ["return messages[code]||fallback;","if(code==='auth/windows-google-failure'||code==='auth/windows-google-unavailable')return error instanceof Error?error.message:fallback;\n return messages[code]||fallback;"]
]);
edit('src/features/AboutWeb.tsx',[
 ["import ReleaseManager from './ReleaseManager';\n", ''],
 ["import {version} from '../webVersion.json';","const version = "+JSON.stringify(version)+";"],
 ['Chats, llamadas y comunidades desde tu navegador.','Tus conversaciones, llamadas y comunidades en un solo lugar, desde tu escritorio.'],
 ['Nexus Chat es un proyecto independiente. No se conecta a las cuentas ni a la red de WhatsApp.','Nexus Chat te acerca a las personas que importan: conversa, comparte momentos y organiza tus comunidades con una experiencia adaptada a ti.'],
 ['Las notificaciones requieren permiso del navegador.','Los permisos de cámara, micrófono y notificaciones están bajo tu control.'],
 ['<ReleaseManager/>','']
]);
edit('src/features/PhoneSettingsHome.tsx', [
 ["  ['beta','Actualizaciones de la aplicación','Acceso anticipado',Sparkles],\n",''],
 ['Acerca de la web','Acerca de Nexus Chat'],
 ['Información de Nexus y actualizaciones','Versión e información']
]);
edit('src/features/PhoneOptions.tsx',[
 [" beta:[Sparkles,'Actualizaciones de la aplicación','Acceso anticipado','Actualmente solo se distribuye la versión estable. En Acerca de la web puedes buscar actualizaciones disponibles.','Acceso anticipado a las funciones','Configurar actualizaciones automáticas'],\n",'']
]);
edit('src/interface/SettingsDirectory.tsx',[
 ['Versión y actualizaciones','Versión e información']
]);
edit('src/features/SettingsCenter.tsx', [
 ['Acerca de la web','Acerca de Nexus Chat'],
 ['Avisos del navegador','Avisos de Windows'],
 ['Recibe avisos mientras Nexus siga abierto, incluso en otra pestaña. Si cierras la web, los avisos no están garantizados. Requieren permiso del navegador.','Recibe avisos mientras Nexus Chat sigue abierto. Si cierras la aplicación, los avisos aún no están garantizados. Requieren permiso de notificaciones.'],
 ["import {GoogleAuthProvider,EmailAuthProvider,reauthenticateWithPopup,reauthenticateWithCredential} from 'firebase/auth';","import {GoogleAuthProvider,EmailAuthProvider,reauthenticateWithPopup,reauthenticateWithCredential} from 'firebase/auth';\nimport {desktopGoogleReauthenticate} from './windowsGoogle';"]
]);
// Reauthentication for account deletion, lock, MFA uses the same external flow.
for(const f of ['src/features/SettingsCenter.tsx','src/features/ApplicationLock.tsx','src/features/PhoneTwoStep.tsx']){
 const path=join(root,f);let content=readFileSync(path,'utf8');
 if(!content.includes("import {desktopGoogleReauthenticate}"))content="import {desktopGoogleReauthenticate} from './windowsGoogle';\n"+content;
 const original=content;
 content=content.replace(/reauthenticateWithPopup\(([^,()]+),\s*new GoogleAuthProvider\(\)\)/g,'desktopGoogleReauthenticate($1)');
 if(content===original)throw Error('No se encontró reautenticación Windows en '+f);
 writeFileSync(path,content);
}
console.log('Interfaz Windows: modo escritorio fijo. '+(clientId?'OAuth de escritorio configurado.':'OAuth de escritorio pendiente; Google muestra un aviso sin afectar el acceso por correo.'));
