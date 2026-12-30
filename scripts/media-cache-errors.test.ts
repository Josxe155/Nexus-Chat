import {test} from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {runInNewContext} from 'node:vm';
const compiled=build({entryPoints:['src/features/mediaCache.ts'],bundle:true,write:false,format:'cjs',platform:'browser'});
async function fixture(){let closed=0;const timer:any[]=[];const tx:any={objectStore:()=>({put(){},openCursor:()=>cursor,delete(){}})},cursor:any={},request:any={},database:any={transaction:()=>tx,close:()=>closed++,createObjectStore(){}};request.result=database;const context:any={indexedDB:{open:()=>{queueMicrotask(()=>request.onsuccess?.());return request;}},Blob,Error,Promise,setTimeout:(fn:any)=>{timer.push(fn);return timer.length;},clearTimeout(){},module:{exports:{}},exports:{}};runInNewContext((await compiled).outputFiles[0].text,context);return {api:context.module.exports,context,tx,cursor,request,database,timer,get closed(){return closed;}};}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('un aborto al guardar se rechaza y libera la conexión',async()=>{const f=await fixture(),job=f.api.storeMedia('owner','file',new Blob(['a']));await flush();f.tx.onabort();await assert.rejects(job,/copia local/);assert.equal(f.closed,1);});
test('un error al leer no deja la base de datos abierta',async()=>{const f=await fixture(),job=f.api.readMedia('owner');await flush();f.cursor.onerror();await assert.rejects(job,/archivos locales/);assert.equal(f.closed,1);});
test('la lectura espera a la transacción y descarta entradas que no son archivos',async()=>{const f=await fixture(),job=f.api.readMedia('owner');await flush();f.cursor.result={key:'bad',value:{payload:'invalid'},continue(){}};f.cursor.onsuccess();f.cursor.result={key:'good',value:new Blob(['file']),continue(){}};f.cursor.onsuccess();f.tx.oncomplete();const rows=await job;assert.equal(rows.length,1);assert.equal(rows[0].id,'good');assert.equal(f.closed,1);});
test('una apertura bloqueada termina y cierra una conexión tardía',async()=>{const f=await fixture();f.context.indexedDB.open=()=>f.request;const job=f.api.openMediaDB('owner');f.request.onblocked();await assert.rejects(job,/almacenamiento/);f.request.onsuccess();assert.equal(f.closed,1);});
test('un fallo síncrono de la transacción también libera la conexión',async()=>{const f=await fixture();f.database.transaction=()=>{throw Error('InvalidStateError')};await assert.rejects(f.api.storeMedia('owner','file',new Blob(['a'])));assert.equal(f.closed,1);});
test('solo se liberan las claves locales asociadas a los mensajes elegidos',async()=>{
 const f=await fixture(),deleted:string[]=[];
 f.tx.objectStore=()=>({delete:(key:string)=>deleted.push(key)});
 const job=f.api.removeLoadedChatMedia('owner',[{transferId:'one'},{fileUrl:'/api/media/two_2'},{fileUrl:'/api/media/one'},{fileUrl:'https://example.com/tres'},{}]);
 await flush();
 assert.deepEqual(deleted,['one','cached:one','two_2','cached:two_2']);
 f.tx.oncomplete();await job;assert.equal(f.closed,1);
});
test('los enlaces externos y las rutas incompletas no se confunden con archivos locales',async()=>{
 const f=await fixture();
 for(const fileUrl of ['https://example.org/api/media/id','/api/media/','/api/media/x/y','blob:tmp']){
  assert.equal(f.api.localMediaKeys({fileUrl}).length,0);
 }
});
