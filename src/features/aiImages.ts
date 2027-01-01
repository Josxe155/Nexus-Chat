import {providerRelay,providerRelayReady,decodeRelayImage} from './providerRelay';
 export const imageCreationReady=providerRelayReady;
 export async function createAIImage(prompt:string,signal:AbortSignal){
  if(!providerRelayReady())throw Error('La creación de imágenes todavía no está disponible.');
  if(signal.aborted)throw new DOMException('Detenido','AbortError');
  const value=await providerRelay<{mimeType?:unknown;base64?:unknown}>('image',{prompt:prompt.trim().slice(0,600)},signal,120000);
  if(signal.aborted)throw new DOMException('Detenido','AbortError');
  return decodeRelayImage(value);
 }
function database(uid:string){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('nexus-ai-images-'+uid,1);r.onupgradeneeded=()=>r.result.createObjectStore('images',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function saveAIImage(uid:string,blob:Blob){const db=await database(uid),id=crypto.randomUUID();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite'),store=tx.objectStore('images'),request=store.getAll();request.onsuccess=()=>{const rows=[{id,blob,at:Date.now()},...request.result.sort((a:any,b:any)=>b.at-a.at)];store.clear();let bytes=0;for(const row of rows.slice(0,8)){bytes+=row.blob.size;if(bytes<=40*1024**2)store.put(row);}};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});return id;}finally{db.close();}}
export async function readAIImage(uid:string,id:string):Promise<Blob|undefined>{const db=await database(uid);try{return await new Promise((resolve,reject)=>{const r=db.transaction('images').objectStore('images').get(id);r.onsuccess=()=>resolve(r.result?.blob);r.onerror=()=>reject(r.error);});}finally{db.close();}}
export async function clearAIImages(uid:string,ids?:string[]){const db=await database(uid);try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');const store=tx.objectStore('images');if(ids)ids.forEach(id=>store.delete(id));else store.clear();tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
