import {test} from 'node:test';
import assert from 'node:assert/strict';

type Call={id:string;op:string;permission?:string};
const calls:Call[]=[];
const optionsStorage=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>optionsStorage.get(key)??null,setItem:(key:string,value:string)=>optionsStorage.set(key,value)}});
let requestLog:string[]=[];
const native={
 onmessage:null as null|((event:{data:string})=>void),
 postMessage(raw:string){
  const value=JSON.parse(raw) as Call;
  requestLog.push(value.op);
  // Initialization of the separate native notification cache uses this existing status op.
  if(value.op==='notifications.status'){queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id:value.id,data:'granted'})}));return;}
  calls.push(value);
 },
 reply(call:Call,data?:unknown,error?:string){this.onmessage?.({data:JSON.stringify({id:call.id,data,error})});}
};
Object.defineProperty(globalThis,'window',{configurable:true,value:Object.assign(new EventTarget(),{NexusNative:native})});
Object.defineProperty(globalThis,'document',{configurable:true,value:Object.assign(new EventTarget(),{hidden:false})});
// Same entry point the Android PermissionReview UI imports after apply-native-web copies it.
const {reviewBrowserPermissions,browserPermissionIds,requestAndroidPermissions}=await import('../web/browserPermissionReview.ts');
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
await tick();
const start=async(ms=1000)=>{
 calls.length=0;requestLog=[];
 const updates:Record<string,string>={},controller=new AbortController();
 const result=reviewBrowserPermissions((key,state)=>{updates[key]=state;},controller.signal,ms);
 await tick();assert.deepEqual(calls.map(c=>c.permission),[...browserPermissionIds]);
 assert.ok(requestLog.every(op=>op==='permissions.status'),'Review must not prompt or open device sensors');
 return {result,updates,controller,by:(key:string)=>calls.find(c=>c.permission===key)!};
};

test('all four permissions independently return without another button press',async()=>{
 const c=await start();
 native.reply(c.by('location'),'granted');native.reply(c.by('camera'),'denied');
 native.reply(c.by('microphone'),'granted');native.reply(c.by('notifications'),'unavailable');
 assert.deepEqual(await c.result,{timedOut:false,cancelled:false});
 assert.deepEqual(c.updates,{location:'granted',camera:'denied',microphone:'granted',notifications:'unavailable'});
});
test('failed and malformed replies do not hide successful siblings',async()=>{
 const c=await start();
 native.reply(c.by('location'),null,'Unavailable');
 native.reply(c.by('camera'),'granted');
 native.reply(c.by('notifications'),'denied');
 native.reply(c.by('microphone'),'nonsense');
 assert.deepEqual(await c.result,{timedOut:true,cancelled:false});
 assert.deepEqual(c.updates,{location:'waiting',camera:'granted',notifications:'denied',microphone:'waiting'});
});
test('one hanging reply times out; late reply does not overwrite the current result',async()=>{
 const c=await start(100);
 for(const key of ['microphone','location','notifications'])native.reply(c.by(key),'granted');
 assert.deepEqual(await c.result,{timedOut:true,cancelled:false});
 assert.deepEqual(c.updates,{microphone:'granted',location:'granted',notifications:'granted',camera:'waiting'});
 native.reply(c.by('camera'),'granted');await tick();assert.equal(c.updates.camera,'waiting');
});
test('cancelled review ignores late replies and does not leave status updates on the next screen',async()=>{
 const c=await start();c.controller.abort();
 assert.deepEqual(await c.result,{timedOut:false,cancelled:true});
 for(const call of calls)native.reply(call,'granted');
 await tick();assert.equal(Object.keys(c.updates).length,0);
});
test('a new review reads all permissions again, including changes made in Android settings',async()=>{
 const c=await start();for(const call of calls)native.reply(call,'granted');
 assert.deepEqual(await c.result,{timedOut:false,cancelled:false});
 assert.equal(Object.keys(c.updates).length,4);
 const next=await start();for(const call of calls)native.reply(call,call.permission==='camera'?'denied':'granted');
 assert.deepEqual(await next.result,{timedOut:false,cancelled:false});assert.equal(next.updates.camera,'denied');
});
test('already aborted review never calls native bridge',async()=>{
 requestLog=[];const controller=new AbortController();controller.abort();
 const result=await reviewBrowserPermissions(()=>assert.fail('aborted result'),controller.signal);
 await tick();assert.deepEqual(result,{timedOut:false,cancelled:true});assert.equal(requestLog.length,0);
});

test('Continue requests OS permissions sequentially, preserving denial while continuing the remaining permissions',async()=>{
 calls.length=0;requestLog=[];const updated:Record<string,string>={};
 const controller=new AbortController();
 const result=requestAndroidPermissions((key,state)=>{updated[key]=state;},controller.signal);
 await tick();assert.equal(calls.length,1);assert.equal(calls[0].permission,'microphone');
 native.reply(calls[0],'denied');await tick();assert.equal(calls.length,2);assert.equal(calls[1].permission,'camera');assert.equal(updated.microphone,'denied');
 native.reply(calls[1],'granted');await tick();assert.equal(calls.length,3);assert.equal(calls[2].permission,'notifications');
 native.reply(calls[2],'denied');await tick();assert.equal(calls.length,4);assert.equal(calls[3].permission,'location');
 native.reply(calls[3],'granted');
 assert.deepEqual(await result,{timedOut:false,cancelled:false});
 assert.deepEqual(updated,{microphone:'denied',camera:'granted',notifications:'denied',location:'granted'});
 assert(requestLog.every(op=>op==='permissions.request'));
});
test('Cancel during a system prompt never starts next permission; late answer does not revive flow',async()=>{
 calls.length=0;requestLog=[];const controller=new AbortController();const updates:Record<string,string>={};
 const result=requestAndroidPermissions((key,state)=>{updates[key]=state;},controller.signal);
 await tick();assert.equal(calls.length,1);controller.abort();
 assert.deepEqual(await result,{timedOut:false,cancelled:true});native.reply(calls[0],'granted');await tick();
 assert.equal(calls.length,1);assert.deepEqual(updates,{});
});
test('request failure does not block other permissions, and retry is read-only',async()=>{
 calls.length=0;requestLog=[];const updated:Record<string,string>={};
 const result=requestAndroidPermissions((key,state)=>{updated[key]=state;},new AbortController().signal);
 await tick();native.reply(calls[0],null,'failed');await tick();
 native.reply(calls[1],'denied');await tick();native.reply(calls[2],'unavailable');await tick();native.reply(calls[3],'granted');
 assert.deepEqual(await result,{timedOut:true,cancelled:false});assert.equal(updated.microphone,'waiting');assert.equal(updated.location,'granted');
 const retry=await start();for(const call of calls)native.reply(call,call.permission==='camera'?'denied':'granted');
 await retry.result;assert.equal(retry.updates.camera,'denied');assert(requestLog.every(op=>op==='permissions.status'));
});


test('explicit notification grant activates push only when never opted out; passive review and denial do not',async()=>{
 const key='nexus-local-notices';optionsStorage.clear();
 const passive=await start();for(const call of calls)native.reply(call,'granted');await passive.result;assert.equal(optionsStorage.has(key),false);
 async function prompt(state:string){calls.length=0;requestLog=[];const result=requestAndroidPermissions(()=>{},new AbortController().signal);
 for(const kind of browserPermissionIds){await tick();const call=calls.find(c=>c.permission===kind)!;assert(call);native.reply(call,kind==='notifications'?state:'granted');}
 await result;
 }
 await prompt('denied');assert.equal(optionsStorage.has(key),false);
 await prompt('granted');assert.equal(optionsStorage.get(key),'true');
 optionsStorage.set(key,'false');await prompt('granted');assert.equal(optionsStorage.get(key),'false');
});
