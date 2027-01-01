import {auth,db} from '../firebase';
import {onAuthStateChanged} from 'firebase/auth';
import {doc,setDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {getPreferences} from './preferences';
import {nativeAvailable,nativeRequest,nativeNoticeGranted,refreshNativeNotice} from './nativeBridge';
const DEVICE_KEY='nexus-native-push-device';
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}return id;}
export type PushRegistration='idle'|'registering'|'ready'|'error'|'disabled';
let registration:PushRegistration='idle';
export const nativePushState=()=>registration;
function update(state:PushRegistration){if(registration===state)return;registration=state;window.dispatchEvent(new Event('nexus:native-registration'));}
let inFlight:Promise<boolean>|undefined,registeredUid='',registeredToken='',registeredPolicy='',registeredAt=0;
const enabled=()=>localStorage.getItem('nexus-local-notices')==='true';
function currentPolicy(uid:string){
 const p=getPreferences(uid).notifications,alerts=p.banner!=='never';
 return {categories:{messages:alerts&&p.messages.enabled,groups:alerts&&p.groups.enabled,statuses:alerts&&p.statuses.enabled,calls:alerts&&p.calls.enabled},focus:p.focus||null,callSound:p.calls.sound&&p.calls.tone>0,callPreview:p.preview,callVibration:p.calls.vibration!=='off'};
}
// Preview settings and local chat locks are device-only. Don't upload them with FCM device registration.
async function syncPrivatePreview(uid:string){
 if(!nativeAvailable()||auth.currentUser?.uid!==uid)return;
 let preview=false,lockAll=true,restrictedChats:string[]=[];
 try{
  preview=getPreferences(uid).notifications.preview===true;
  lockAll=!!localStorage.getItem('nexus-lock-'+uid);
  const prefix='nexus-lock-'+uid+':chat:';
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(key?.startsWith(prefix)&&localStorage.getItem(key)){restrictedChats.push(key.slice(prefix.length));if(restrictedChats.length>256){lockAll=true;restrictedChats=[];break;}}
  }
 }catch{preview=false;lockAll=true;restrictedChats=[];}
 try{await nativeRequest('notifications.preview',{uid,preview,lockAll,restrictedChats});}catch{/* fail closed until owner registers */}
}
export async function syncNativePush(uid:string,force=false):Promise<boolean>{
 if(!nativeAvailable()||auth.currentUser?.uid!==uid)return false;
 await syncPrivatePreview(uid);
 if(!enabled()){update('disabled');return false;}
 if(inFlight){await inFlight.catch(()=>false);if(!force&&registeredUid===uid&&registeredPolicy===JSON.stringify(currentPolicy(uid))&&registration==='ready')return true;}
 const user=auth.currentUser;
 if(!user||user.uid!==uid||!enabled())return false;
 const policy=currentPolicy(uid),policyKey=JSON.stringify(policy);
 if(!force&&nativeNoticeGranted()&&registeredUid===uid&&registeredToken&&registeredPolicy===policyKey&&Date.now()-registeredAt<30*60000&&registration==='ready')return true;
 const sessionRefresh=user.refreshToken,apiKey=auth.app.options.apiKey;
 if(!sessionRefresh||!apiKey){update('error');throw Error('Vuelve a iniciar sesión para activar los avisos.');}
 const operation=(async()=>{
  update('registering');
  try{
   if(!nativeNoticeGranted()&&!await refreshNativeNotice())throw Error('Permite las notificaciones en los ajustes de Android.');
   if(auth.currentUser?.uid!==uid||!enabled())return false;
   const registrationDevice=deviceId();
   const token=await nativeRequest<string>('notifications.register',{uid,deviceId:registrationDevice,...policy,sessionRefresh,apiKey});
   if(auth.currentUser?.uid!==uid||!enabled()){await nativeRequest('notifications.unregister').catch(()=>{});return false;}
   if(!token||token.length<30)throw Error('Registro de dispositivo no disponible.');
   await Promise.race([setDoc(doc(db,'users',uid,'private','native-push-'+registrationDevice),{kind:'native-push',platform:'android',schema:2,enabled:true,token,categories:policy.categories,updatedAt:serverTimestamp()}),new Promise<never>((_,reject)=>setTimeout(()=>reject(Error('No se confirmó el registro. Revisa tu conexión.')),18000))]);
   if(auth.currentUser?.uid!==uid||!enabled()){await nativeRequest('notifications.unregister').catch(()=>{});return false;}
   await nativeRequest('notifications.confirm',{uid,deviceId:registrationDevice,token});
   await syncPrivatePreview(uid);
   registeredUid=uid;registeredToken=token;registeredPolicy=policyKey;registeredAt=Date.now();update('ready');return true;
  }catch(error){if(enabled()&&auth.currentUser?.uid===uid)update('error');throw error;}
 })();
 inFlight=operation;
 try{return await operation;}finally{if(inFlight===operation)inFlight=undefined;}
}
export async function unregisterNativePush(){
 if(!nativeAvailable())return;
 const uid=auth.currentUser?.uid;registeredUid='';registeredToken='';registeredPolicy='';registeredAt=0;update('disabled');
 await nativeRequest('notifications.unregister').catch(()=>{});
 if(uid)await deleteDoc(doc(db,'users',uid,'private','native-push-'+deviceId())).catch(()=>{});
}
onAuthStateChanged(auth,user=>{
 if(!nativeAvailable())return;
 if(!user){registeredUid='';registeredToken='';registeredPolicy='';registeredAt=0;update('idle');void nativeRequest('notifications.unregister').catch(()=>{});}
 else if(enabled())void syncNativePush(user.uid).catch(()=>{});
});
const sync=()=>{const uid=auth.currentUser?.uid;if(uid)void syncNativePush(uid).catch(()=>{});};
window.addEventListener('nexus:push-preferences',sync);
window.addEventListener('nexus:preferences',sync);
window.addEventListener('focus',()=>{const uid=auth.currentUser?.uid;if(uid&&enabled())void syncNativePush(uid,true).catch(()=>{});});

window.addEventListener('nexus:chat-locks',()=>{const uid=auth.currentUser?.uid;if(uid)void syncPrivatePreview(uid);});
