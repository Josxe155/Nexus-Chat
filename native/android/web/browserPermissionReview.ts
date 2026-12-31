import {nativeRequest} from './nativeBridge';

export type ReviewedPermissionState='granted'|'denied'|'unavailable'|'waiting';
export const browserPermissionIds=['microphone','camera','notifications','location'] as const;

// This file is copied into src/features/ ONLY for the Android build. A review
// reads the native OS permission for each item. It never opens a permission
// dialogue, starts capture, enables a sensor, or requests a location fix.
export function reviewBrowserPermissions(update:(key:string,state:ReviewedPermissionState)=>void,signal:AbortSignal,timeoutMs=12000){
 return new Promise<{timedOut:boolean;cancelled:boolean}>(resolve=>{
  const remaining=new Set<string>(browserPermissionIds);
  let active=true,waiting=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const finish=(timedOut=false,cancelled=false)=>{
   if(!active)return;
   active=false;clearTimeout(timer);signal.removeEventListener('abort',cancel);
   // Keep every result that already arrived, and finish all unfinished rows.
   if(timedOut)for(const key of remaining)update(key,'waiting');
   resolve({timedOut:!cancelled&&(timedOut||waiting),cancelled});
  };
  const cancel=()=>finish(false,true);
  const publish=(key:string,value:unknown)=>{
   if(!active||!remaining.delete(key))return;
   const state=value==='granted'||value==='denied'||value==='unavailable'?value:'waiting';
   if(state==='waiting')waiting=true;
   update(key,state);
   if(!remaining.size)finish();
  };
  if(signal.aborted){finish(false,true);return;}
  signal.addEventListener('abort',cancel,{once:true});
  timer=setTimeout(()=>finish(true),timeoutMs);
  for(const permission of browserPermissionIds){
   // Send each query separately. One failed/delayed reply must not prevent
   // the other permission results from updating the screen.
   void Promise.resolve().then(()=>active?nativeRequest<unknown>('permissions.status',{permission}):'waiting')
    .then(value=>publish(permission,value),()=>publish(permission,'waiting'));
  }
 });
}

// The Continue button calls this separate path. Android's bridge records an
// attempt before any OS prompt, so repeat reviews only report an actual denial.
// Do not request media capture or a location fix just to ask for permission.
export async function requestAndroidPermissions(update:(key:string,state:ReviewedPermissionState)=>void,signal:AbortSignal){
 let waiting=false;
 for(const permission of browserPermissionIds){
  if(signal.aborted)return {timedOut:false,cancelled:true};
  let abort:()=>void=()=>{};
  const cancelled=new Promise<undefined>(resolve=>{abort=()=>resolve(undefined);signal.addEventListener('abort',abort,{once:true});});
  let value:unknown;
  try{value=await Promise.race([nativeRequest<unknown>('permissions.request',{permission}),cancelled]);}
  catch{value='waiting';}
  finally{signal.removeEventListener('abort',abort);}
  if(signal.aborted)return {timedOut:false,cancelled:true};
  const state=value==='granted'||value==='denied'||value==='unavailable'?value:'waiting';
  if(state==='waiting')waiting=true;
  // Explicit Continue + Android's grant is an opt-in. A passive review never
  // activates notifications, and a previous in-app opt-out is not overwritten.
  if(permission==='notifications'&&state==='granted'){
   try{if(localStorage.getItem('nexus-local-notices')===null){localStorage.setItem('nexus-local-notices','true');window.dispatchEvent(new Event('nexus:push-state'));window.dispatchEvent(new Event('nexus:push-preferences'));}}catch{}
  }
  update(permission,state);
 }
 return {timedOut:waiting,cancelled:false};
}
