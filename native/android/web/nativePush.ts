import {auth,db} from '../firebase';
import {onAuthStateChanged} from 'firebase/auth';
import {doc,setDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {nativeAvailable,nativeRequest,nativeNoticeGranted} from './nativeBridge';
const DEVICE_KEY='nexus-native-push-device';
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}return id;}
let syncing=false;let registeredUid='',registeredToken='';
export async function syncNativePush(uid:string){
 if(syncing||!nativeAvailable()||auth.currentUser?.uid!==uid||!nativeNoticeGranted()||localStorage.getItem('nexus-local-notices')!=='true')return;
 syncing=true;
 try{
  const token=await nativeRequest<string>('notifications.register',{uid});
  if(auth.currentUser?.uid!==uid||localStorage.getItem('nexus-local-notices')!=='true'){await nativeRequest('notifications.unregister');return;}
  if(registeredUid===uid&&registeredToken===token)return;
  // Existing Firestore rules restrict this document to its authenticated owner.
  await setDoc(doc(db,'users',uid,'private','native-push-'+deviceId()),{kind:'native-push',platform:'android',token,updatedAt:serverTimestamp()});
  registeredUid=uid;registeredToken=token;
 }finally{syncing=false;}
}
export async function unregisterNativePush(){
 if(!nativeAvailable())return;
 const uid=auth.currentUser?.uid;registeredUid='';registeredToken='';
 await nativeRequest('notifications.unregister').catch(()=>{});
 if(uid)await deleteDoc(doc(db,'users',uid,'private','native-push-'+deviceId())).catch(()=>{});
}


onAuthStateChanged(auth,user=>{if(!user&&nativeAvailable()){registeredUid='';registeredToken='';void nativeRequest('notifications.unregister').catch(()=>{});}});
