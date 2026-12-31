type Recent={id:string;name:string;blob:Blob;at:number};
const open=(uid:string)=>new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open('nexus-status-recents-'+uid,1);request.onupgradeneeded=()=>request.result.createObjectStore('files',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
export async function recentStatuses(uid:string):Promise<Recent[]>{if(!uid)return [];const db=await open(uid);try{return await new Promise((resolve,reject)=>{const request=db.transaction('files').objectStore('files').getAll();request.onsuccess=()=>resolve((request.result as Recent[]).filter(r=>r.at>Date.now()-7*86400000).sort((a,b)=>b.at-a.at).slice(0,18));request.onerror=()=>reject(request.error);});}finally{db.close();}}
export async function addRecentFiles(uid:string,files:File[]){
 if(!uid)throw Error('Inicia sesión para guardar recientes.');
 const db=await open(uid);
 try{
  return await new Promise<number>((resolve,reject)=>{
   const tx=db.transaction('files','readwrite'),store=tx.objectStore('files'),request=store.getAll();
   let added=0;
   request.onsuccess=()=>{
    const now=Date.now(),seen=new Set<string>();
    let bytes=0;
    store.clear();
    function put(item:Recent){
     const key=JSON.stringify([item.name,item.blob.size,item.blob.type,(item.blob as File).lastModified]);
     if(seen.size>=18||seen.has(key)||bytes+item.blob.size>40*1024**2)return false;
     seen.add(key);bytes+=item.blob.size;store.put(item);return true;
    }
    for(const file of files){
     if(!file.size||file.size>20*1024**2||!/^(image|video|audio)\//.test(file.type))continue;
     if(put({id:crypto.randomUUID(),name:file.name,blob:file,at:now-added}))added++;
    }
    for(const item of (request.result as Recent[]).sort((a,b)=>b.at-a.at)){
     if(item.at>now-7*86400000)put({...item,at:Math.min(item.at,now-added)});
    }
   };
   tx.oncomplete=()=>resolve(added);
   tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close()}
}
export const rememberStatus=(uid:string,file:File)=>addRecentFiles(uid,[file]);
export async function clearRecentStatuses(uid:string){
 if(!uid)return;const db=await open(uid);try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').clear();tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
