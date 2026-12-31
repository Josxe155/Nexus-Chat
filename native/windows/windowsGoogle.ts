import {GoogleAuthProvider,signInWithCredential,reauthenticateWithCredential,type Auth,type User} from 'firebase/auth';
type WindowsBridge = {
 postMessage(value:unknown):void;
 addEventListener(type:'message',listener:(event:MessageEvent)=>void):void;
 removeEventListener(type:'message',listener:(event:MessageEvent)=>void):void;
};
function bridge():WindowsBridge|undefined {
 return (window as Window & {chrome?:{webview?:WindowsBridge}}).chrome?.webview;
}
let waiting=false;
function failure(message:string,code='auth/windows-google-failure') {
 return Object.assign(new Error(message),{code});
}
async function desktopGoogleCredential(){
 const webview=bridge();
 if(!webview)throw failure('Abre la aplicación Nexus Chat para Windows.','auth/windows-google-unavailable');
 if(waiting)throw failure('Ya hay una solicitud abierta en el navegador.','auth/cancelled-popup-request');
 waiting=true;
 try{
  const id=crypto.randomUUID();
  const result=await new Promise<string>((resolve,reject)=>{
   let timer:ReturnType<typeof setTimeout>;
   const finish=()=>{clearTimeout(timer);webview.removeEventListener('message',receive);};
   const receive=(event:MessageEvent)=>{
    const msg=event.data;
    if(msg?.kind!=='desktop-google-result'||msg.id!==id)return;
    finish();
    if(typeof msg.idToken==='string'&&msg.idToken)resolve(msg.idToken);
    else reject(failure(typeof msg.error==='string'?msg.error:'No se pudo completar el acceso.'));
   };
   webview.addEventListener('message',receive);
   timer=setTimeout(()=>{finish();reject(failure('La solicitud venció. Puedes volver a intentarlo.','auth/popup-closed-by-user'));},195000);
   try{webview.postMessage({kind:'desktop-google-request',id});}catch{finish();reject(failure('No se pudo abrir el navegador.'));}
  });
  return GoogleAuthProvider.credential(result);
 }finally{waiting=false;}
}
export async function desktopGoogleSignIn(auth:Auth){return signInWithCredential(auth,await desktopGoogleCredential());}
export async function desktopGoogleReauthenticate(user:User){return reauthenticateWithCredential(user,await desktopGoogleCredential());}
