type Reply = { id:string; data?:unknown; error?:string };
type Bridge = { postMessage:(data:string)=>void; onmessage:((event:MessageEvent)=>void)|null };
const pending = new Map<string,{resolve:(data:any)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
let connected:Bridge|undefined, sequence=0;
function bridge():Bridge|undefined { return (window as unknown as {NexusNative?:Bridge}).NexusNative; }
export function nativeAvailable(){return !!bridge();}
export function nativeRequest<T>(op:string,data:Record<string,unknown>={}):Promise<T>{
 const target=bridge();if(!target)return Promise.reject(Error('Esta función requiere la aplicación de Android.'));
 if(connected!==target){connected=target;target.onmessage=event=>{try{const response=JSON.parse(String(event.data)) as Reply;const item=pending.get(response.id);if(!item)return;pending.delete(response.id);clearTimeout(item.timer);if(response.error)item.reject(Error(response.error));else item.resolve(response.data);}catch{}};}
 const id=Date.now().toString(36)+'-'+(++sequence).toString(36);
 return new Promise<T>((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(id);reject(Error('La operación tardó demasiado. Inténtalo de nuevo.'));},op.endsWith('.request')||['auth.google','google.authorize','file.begin'].includes(op)?180000:30000);
  pending.set(id,{resolve,reject,timer});
  try{target.postMessage(JSON.stringify({id,op,...data}));}catch{clearTimeout(timer);pending.delete(id);reject(Error('No se pudo comunicar con Android.'));}
 });
}
export type NativeGalleryItem={id:string;name:string;type:string;size:number;thumb:string;file:string};
export type GalleryPage={access:'full'|'partial'|'denied';items:NativeGalleryItem[];more:boolean};
export async function galleryFile(item:NativeGalleryItem){
 if(!/^\/native-media\/[a-f0-9-]{36}\/file$/.test(item.file)||!/^image\/|^video\//.test(item.type)||item.size<=0||item.size>20*1024**2)throw Error('Selecciona una foto o video de hasta 20 MB.');
 const response=await fetch(item.file,{cache:'no-store'});if(!response.ok)throw Error('El archivo ya no está disponible. Revisa el permiso de galería.');
 const blob=await response.blob();
 if(!blob.size||blob.size>20*1024**2||!/^image\/|^video\//.test(blob.type))throw Error('El archivo supera el límite o no es compatible.');
 return new File([blob],item.name,{type:blob.type});
}
let noticeState:'granted'|'denied'='denied';
export async function refreshNativeNotice(){if(!nativeAvailable())return false;noticeState=await nativeRequest<'granted'|'denied'>('notifications.status').catch(()=> 'denied' as const);return noticeState==='granted';}
export async function requestNativeNotice(){noticeState=await nativeRequest<'granted'|'denied'>('notifications.request');return noticeState==='granted';}
export function nativeNoticeGranted(){return noticeState==='granted';}
export function showNativeNotice(notice:{title:string;body:string;category:string;tag?:string;path?:string;nativeMessageId?:string;nativeChatId?:string;nativeSenderId?:string;nativeMessageAt?:number}){return nativeRequest<boolean>('notifications.show',notice);}
if(nativeAvailable()){
 const refresh=()=>void refreshNativeNotice().then(()=>window.dispatchEvent(new Event('nexus:push-state')));
 window.addEventListener('focus',refresh);window.addEventListener('nexus:native-permissions-resume',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});refresh();
}
