import {auth,db} from '../firebase';
import {onAuthStateChanged} from 'firebase/auth';
import {doc,setDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {getPreferences} from './preferences';
import {nativeAvailable,nativeRequest,nativeNoticeGranted} from './nativeBridge';
const DEVICE_KEY='nexus-native-push-device';
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}return id;}
let syncing=false,needsSync=false;let registeredUid='',registeredToken='',registeredPolicy='',registeredAt=0;
function currentPolicy(uid:string){
 const p=getPreferences(uid).notifications;
 const enabled=p.banner!=='never';
 return {categories:{messages:enabled&&p.messages.enabled,groups:enabled&&p.groups.enabled,statuses:enabled&&p.statuses.enabled,calls:enabled&&p.calls.enabled},focus:p.focus||null};
}
export async function syncNativePush(uid:string){
 if(!nativeAvailable()||auth.currentUser?.uid!==uid||!nativeNoticeGranted()||localStorage.getItem('nexus-local-notices')!=='true')return;
 if(syncing){needsSync=true;return;}
 syncing=true;
 try{
  const policy=currentPolicy(uid),policyKey=JSON.stringify(policy);
  const token=await nativeRequest<string>('notifications.register',{uid,...policy});
  if(auth.currentUser?.uid!==uid||localStorage.getItem('nexus-local-notices')!=='true'){await nativeRequest('notifications.unregister');return;}
  if(registeredUid===uid&&registeredToken===token&&registeredPolicy===policyKey&&Date.now()-registeredAt<24*60*60*1000)return;
  // Only the account owner can read this token document; the trusted sender checks schema and user category preferences.
  await setDoc(doc(db,'users',uid,'private','native-push-'+deviceId()),{kind:'native-push',platform:'android',schema:2,enabled:true,token,categories:policy.categories,updatedAt:serverTimestamp()});
  registeredUid=uid;registeredToken=token;registeredPolicy=policyKey;registeredAt=Date.now();
 }finally{syncing=false;if(needsSync){needsSync=false;void syncNativePush(uid).catch(()=>{});}}
}
export async function unregisterNativePush(){
 if(!nativeAvailable())return;
 const uid=auth.currentUser?.uid;registeredUid='';registeredToken='';registeredPolicy='';registeredAt=0;needsSync=false;
 await nativeRequest('notifications.unregister').catch(()=>{});
 if(uid)await deleteDoc(doc(db,'users',uid,'private','native-push-'+deviceId())).catch(()=>{});
}
onAuthStateChanged(auth,user=>{if(!user&&nativeAvailable()){registeredUid='';registeredToken='';registeredPolicy='';registeredAt=0;void nativeRequest('notifications.unregister').catch(()=>{});}});
window.addEventListener('nexus:push-preferences',()=>{const uid=auth.currentUser?.uid;if(uid)void syncNativePush(uid).catch(()=>{});});
window.addEventListener('nexus:preferences',()=>{const uid=auth.currentUser?.uid;if(uid)void syncNativePush(uid).catch(()=>{});});
