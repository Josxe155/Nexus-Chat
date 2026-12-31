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
