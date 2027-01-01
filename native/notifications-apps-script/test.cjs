const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({console,Date});
vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8')+'\nthis.test={decodeFields,eventsFrom,eligible,enabledDevice,payload,query,deviceQuery,needsMessageExpansion,expandRecentMessages,LIMIT};',ctx);
const {eventsFrom,eligible,enabledDevice,payload,query,needsMessageExpansion,expandRecentMessages,LIMIT}=ctx.test;
const now=Date.now(),minimum=now-10000;
const room={id:'room-a',kind:'group',participants:['sender','receiver','read'],unreadCount:{receiver:2,read:0},lastMessage:{id:'m1',senderId:'sender',timestamp:now-1000,content:'PRIVATE MUST NOT BE SENT'}};
const status={id:'status-1',owner:'sender',audienceIds:['receiver','sender','receiver'],createdAt:now-500,expiresAt:now+10000,text:'PRIVATE'};
const events=eventsFrom([room,{...room,id:'old',lastMessage:{...room.lastMessage,timestamp:now-20000}},{...room,id:'channel',kind:'channel'}],[status],now,minimum);
assert.equal(events.length,2);
assert.equal(JSON.stringify(events[0].recipients),'["receiver"]');assert.equal(events[0].category,'groups');
assert.equal(events[1].category,'statuses');assert.equal(JSON.stringify(events[1].recipients),'["receiver"]');
assert(eligible(events[0],'receiver',{},now));assert(!eligible(events[0],'sender',{},now));assert(!eligible(events[0],'receiver',{privacy:{blockedIds:['sender']}},now));
assert(!eligible(events[0],'receiver',{conversation:{mutedUntil:now+1}},now));assert(!eligible(events[0],'receiver',{conversation:{clearedAt:now}},now));
const device={kind:'native-push',platform:'android',schema:2,enabled:true,token:'t'.repeat(100),categories:{groups:true,statuses:false},updatedAt:now};
assert(enabledDevice(device,events[0],now));assert(!enabledDevice(device,events[1],now));assert(!enabledDevice({...device,schema:1},events[0],now));assert(!enabledDevice({...device,enabled:false},events[0],now));assert(!enabledDevice({...device,updatedAt:now-31*86400000},events[0],now));
const data=payload(events[0],'receiver',device.token);
assert.equal(data.message.data.uid,'receiver');assert(!JSON.stringify(data).includes('PRIVATE'));assert(!('notification'in data.message));
assert.equal(data.message.data.eventAt,String(now-1000));
assert.equal(data.message.android.ttl,'600s');assert.equal(data.message.data.messageId,'m1');assert.equal(data.message.data.chatId,'room-a');assert.equal(data.message.data.senderId,'sender');assert(!('collapseKey'in data.message.android));
assert.equal(query('chats','lastMessage.timestamp',now,['lastMessage.id'],1).structuredQuery.select.fields[0].fieldPath,'lastMessage.id');
console.log('PASS: eventos, no duplicados de audiencia, preferencias, dispositivos autorizados, privacidad y datos FCM.');

// Regression: multiple actual messages in one polling interval receive separate envelopes,
// while a repeated preview is not emitted twice. Existing per-device digest remains unchanged.
const batchRoom={...room,id:'burst',kind:'direct',participants:['sender','receiver'],unreadCount:{receiver:2},
 lastMessage:{id:'new',senderId:'sender',timestamp:now-100}};
const recent=[{id:'new',senderId:'sender',timestamp:now-100},{id:'prior',senderId:'sender',timestamp:now-200},{id:'alreadyRead',senderId:'sender',timestamp:now-300}];
const batch=eventsFrom([batchRoom],[],now,minimum,new Map([[batchRoom.id,recent]]));
assert.deepEqual(Array.from(batch,e=>e.messageId),['prior','new']);
assert.equal(new Set(Array.from(batch,e=>e.id)).size,2);
assert(batch.every(e=>e.recipients.length===1&&e.recipients[0]==='receiver'));
assert.equal(eventsFrom([batchRoom],[],now,minimum).length,1); // old source fallback
assert.deepEqual(Array.from(eventsFrom([{...batchRoom,unreadCount:{receiver:1}}],[],now,minimum,new Map([[batchRoom.id,recent]])),e=>e.messageId),['new']);
const stale=[{...recent[0],deletedAt:now-1},{...recent[1],expiresAt:now-1},{...recent[2],readBy:{receiver:now-1}}];
assert.equal(eventsFrom([batchRoom],[],now,minimum,new Map([[batchRoom.id,stale]])).length,0);
assert.deepEqual(Array.from(eventsFrom([{...batchRoom,historyStartsAt:{receiver:now-150}}],[],now,minimum,new Map([[batchRoom.id,recent]])),e=>e.messageId),['new']);
assert(!JSON.stringify(payload(batch[0],'receiver',device.token)).includes('alreadyRead'));
assert(needsMessageExpansion(batchRoom,now,minimum));
assert(!needsMessageExpansion({...batchRoom,unreadCount:{receiver:1}},now,minimum));
assert(!needsMessageExpansion({...batchRoom,kind:'channel'},now,minimum));

// Mock external API locally. Expansion observes quota, selects only minimal metadata, and
// returns unchanged fallback behavior on a failed lookup without disclosing an identifier.
const fetched=[];
ctx.UrlFetchApp={fetch(url,params){
 const body=JSON.parse(params.payload);fetched.push({url,body});
 return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(recent.slice(0,2).map(m=>({
  document:{name:'path/messages/'+m.id,fields:{senderId:{stringValue:m.senderId},timestamp:{integerValue:String(m.timestamp)}}}
 })))};
}};
const syntheticState={reads:0,fetches:0};
const rooms=Array.from({length:LIMIT.messageQueries+2},(_,i)=>({...batchRoom,id:'burst-'+i}));
const expanded=expandRecentMessages(rooms,'dummy-no-real-key',syntheticState,now,minimum);
assert.equal(expanded.size,LIMIT.messageQueries);
assert.equal(fetched.length,LIMIT.messageQueries);
assert.equal(syntheticState.fetches,LIMIT.messageQueries);
assert.equal(syntheticState.reads,LIMIT.messageQueries*2);
assert(fetched.every(r=>r.body.structuredQuery.from[0].collectionId==='messages'&&r.body.structuredQuery.limit===LIMIT.messagesPerChat));
assert(fetched.every(r=>r.body.structuredQuery.select.fields.map(f=>f.fieldPath).join(',')==='senderId,timestamp,deletedAt,expiresAt,readBy'));
assert.equal(expandRecentMessages(rooms,'dummy-no-real-key',{reads:LIMIT.readsPerDay,fetches:0},now,minimum).size,0);
ctx.UrlFetchApp={fetch(){return {getResponseCode:()=>500}}};
const failed=expandRecentMessages([batchRoom],'dummy-no-real-key',{reads:0,fetches:0},now,minimum);
assert.equal(failed.size,0);
assert.deepEqual(Array.from(eventsFrom([batchRoom],[],now,minimum,failed),e=>e.messageId),['new']);
console.log('PASS: mensajes consecutivos, recibos por cada ID, vista previa no duplicada, no reavivar leídos/caducados, cuota y fallback.');

// Exercise the timer entry point twice, including actual sendOne/digest/state logic.
// Every external service is a local stub, never an actual Google request.
{
 const crypto=require('node:crypto'),clock=Date.now(),scriptState={day:'2026-12-31',activationAt:clock-3000,reads:0,fetches:0,runtime:0,seen:[]},props={state:JSON.stringify(scriptState)},sent=[];
 const encode=x=>typeof x==='string'?{stringValue:x}:typeof x==='number'?{integerValue:String(x)}:typeof x==='boolean'?{booleanValue:x}:Array.isArray(x)?{arrayValue:{values:x.map(encode)}}:{mapValue:{fields:Object.fromEntries(Object.entries(x).map(([key,value])=>[key,encode(value)]))}};
 const doc=(path,data)=>({name:'projects/fixture/databases/(default)/documents/'+path,fields:Object.fromEntries(Object.entries(data).map(([key,value])=>[key,encode(value)]))});
 const chat=doc('chats/room-burst',{participants:['sender','receiver'],kind:'direct',unreadCount:{receiver:2},lastMessage:{id:'m2',senderId:'sender',timestamp:clock-500}});
 const messages=['m2','m1'].map((id,i)=>doc('chats/room-burst/messages/'+id,{senderId:'sender',timestamp:clock-500-i*100,deletedAt:0,expiresAt:0,readBy:{}}));
 const registration=doc('users/receiver/private/native-push-dummy',{kind:'native-push',platform:'android',schema:2,enabled:true,token:'fixture-token-not-real-'.repeat(4),updatedAt:clock,categories:{messages:true}});
 const ret=value=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(value)});
 const timerVm=vm.createContext({
  console:{log:()=>{}},Date,
  PropertiesService:{getScriptProperties:()=>({
   getProperty:()=>props.state,setProperty:(_name,next)=>{props.state=next;}
  })},
  Utilities:{formatDate:()=>scriptState.day,DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},computeDigest:(_algorithm,input)=>Array.from(crypto.createHash('sha256').update(input).digest())},
  ScriptApp:{getOAuthToken:()=>'dummy-only-no-network'},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
  UrlFetchApp:{fetch(url,opts){
   const body=JSON.parse(opts.payload);
   if(url.endsWith('/messages:send')){sent.push(body.message.data);return ret({name:'simulated'});}
   if(url.endsWith(':batchGet'))return ret([]);
   if(!url.endsWith(':runQuery'))throw Error('unexpected fixture URL');
   switch(body.structuredQuery.from[0].collectionId){
    case 'chats':return ret([{document:chat}]);
    case 'statuses':return ret([]);
    case 'private':return ret([{document:registration}]);
    case 'messages':return ret(messages.map(document=>({document})));
    default:throw Error('unexpected fixture query');
   }
  }}
 });
 vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),timerVm);
 vm.runInContext('nexusTick();nexusTick();',timerVm);
 assert.deepEqual(sent.map(p=>p.messageId),['m1','m2']);
 assert(sent.every(p=>p.uid==='receiver'&&p.senderId==='sender'&&p.category==='messages'));
 assert.equal(JSON.parse(props.state).activationAt,scriptState.activationAt);
 assert.equal(JSON.parse(props.state).seen.length,2);
 console.log('PASS: dos ejecuciones nexusTick sintéticas producen exactamente dos eventos distintos, sin repetir ni reiniciar el estado.');
}
