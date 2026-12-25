export type SavedSticker={id:string;url:string;name:string;blobId?:string};
const key=(uid:string)=>'nexus-sticker-favorites:'+uid;
export function savedStickers(uid:string):SavedSticker[]{try{const value=JSON.parse(localStorage.getItem(key(uid))||'[]');return Array.isArray(value)?value.filter(item=>item&&typeof item==='object'&&typeof item.id==='string'&&typeof item.url==='string'&&typeof item.name==='string'&&(item.blobId===undefined||typeof item.blobId==='string')).slice(0,80):[];}catch{return [];}}
export function saveSticker(uid:string,sticker:SavedSticker){const existing=savedStickers(uid),has=existing.some(item=>item.id===sticker.id);localStorage.setItem(key(uid),JSON.stringify(has?existing.filter(item=>item.id!==sticker.id):[sticker,...existing].slice(0,80)));window.dispatchEvent(new Event('nexus:sticker-favorites'));return !has;}
async function blobStore(mode:'get'|'put'|'delete',id:string,blob?:Blob):Promise<Blob|undefined>{return new Promise((resolve,reject)=>{const request=indexedDB.open('nexus-sticker-library',1);request.onupgradeneeded=()=>request.result.createObjectStore('images');request.onerror=()=>reject(Error('No se pudo abrir la biblioteca de stickers.'));request.onsuccess=()=>{const db=request.result,tx=db.transaction('images',mode==='get'?'readonly':'readwrite'),store=tx.objectStore('images'),operation=mode==='get'?store.get(id):mode==='put'?store.put(blob,id):store.delete(id);let value:Blob|undefined;operation.onsuccess=()=>{value=operation.result;};tx.oncomplete=()=>{db.close();resolve(value);};tx.onerror=()=>{db.close();reject(Error('No se pudo guardar el sticker. Revisa el espacio del navegador.'));};};});}
export const savedStickerBlob=(id:string)=>blobStore('get',id);
export async function toggleStickerFavorite(uid:string,sticker:SavedSticker,previewURL:string){if(!uid)throw Error('Inicia sesión para guardar stickers.');const previous=savedStickers(uid),existing=previous.find(item=>item.id===sticker.id);if(existing){saveSticker(uid,sticker);if(existing.blobId)await blobStore('delete',existing.blobId).catch(()=>{});return false;}const response=await fetch(previewURL);if(!response.ok)throw Error('No se pudo abrir este sticker.');const blob=await response.blob();if(!blob.type.startsWith('image/')||!blob.size||blob.size>20*1024**2)throw Error('Este sticker no se puede guardar.');const blobId=uid+':'+sticker.id;await blobStore('put',blobId,blob);try{saveSticker(uid,{...sticker,blobId});}catch(e){await blobStore('delete',blobId).catch(()=>{});throw e;}const retained=new Set(savedStickers(uid).map(item=>item.blobId));await Promise.all(previous.filter(item=>item.blobId&&!retained.has(item.blobId)).map(item=>blobStore('delete',item.blobId!).catch(()=>{})));return true;}

export function recentStickers(uid:string):SavedSticker[]{try{const items=JSON.parse(localStorage.getItem('nexus-recent-stickers:'+uid)||'[]');return Array.isArray(items)?items.filter(item=>item&&typeof item.id==='string'&&typeof item.url==='string'&&typeof item.name==='string'&&typeof item.blobId==='string').slice(0,6):[];}catch{return [];}}
export async function rememberRecentSticker(uid:string,file:File){if(!uid||!file.type.startsWith('image/')||!file.size||file.size>20*1024**2)return;const previous=recentStickers(uid),id='recent:'+Date.now()+':'+crypto.randomUUID(),blobId=uid+':'+id;await blobStore('put',blobId,file);const next=[{id,url:'',name:file.name,blobId},...previous].slice(0,6);try{localStorage.setItem('nexus-recent-stickers:'+uid,JSON.stringify(next));}catch(e){await blobStore('delete',blobId).catch(()=>{});throw e;}await Promise.all(previous.filter(item=>!next.some(kept=>kept.blobId===item.blobId)).map(item=>blobStore('delete',item.blobId!).catch(()=>{})));window.dispatchEvent(new Event('nexus:sticker-favorites'));}

/** Import only user-selected image stickers; the original bytes remain local until sent. */
export async function importStickerFiles(uid:string,files:File[]){
 if(!uid)throw Error('Inicia sesión para importar stickers.');
 let imported=0,skipped=0;
 for(const file of files.slice(0,20)){
  if(!['image/webp','image/png','image/gif','image/jpeg'].includes(file.type)||!file.size||file.size>20*1024**2){skipped++;continue;}
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();if(!img.width||!img.height||img.width>4096||img.height>4096){skipped++;continue;}
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   const id='import:'+digest;if(savedStickers(uid).some(item=>item.id===id)){skipped++;continue;}
   await toggleStickerFavorite(uid,{id,url:'',name:file.name.slice(0,120)},url);imported++;
  }catch{skipped++;}finally{URL.revokeObjectURL(url);}
 }
 return {imported,skipped:skipped+Math.max(0,files.length-20)};
}
