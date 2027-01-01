const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({console,Date});
vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8')+'\nthis.test={callEventsFrom,recentCallEvents,eligible,payload,enabledDevice,rtdbRead,rtdbRedirect};',ctx);
const {callEventsFrom,recentCallEvents,eligible,payload,enabledDevice}=ctx.test;
const now=Date.now(),at=now-500,id='12345678-1234-4123-8123-123456789012',room={id,owner:'caller',mode:'audio',members:{recipient:true,caller:true},joined:{caller:true},expiresAt:now+10000,title:'private title never sent'};
const inbox={recipient:{[id]:{from:'caller',createdAt:at}},stranger:{[id]:{from:'caller',createdAt:at}}};
const events=callEventsFrom(inbox,{[id]:room},now,now-60000);
assert.equal(events.length,1);const e=events[0];assert.equal(e.category,'calls');assert.equal(e.callId,id);assert.equal(e.recipients[0],'recipient');
for(const changed of [{closed:true},{declined:{recipient:true}},{busy:{recipient:true}},{joined:{caller:true,recipient:true}},{joined:{}},{owner:'other'},{mode:'file'},{expiresAt:now-1}]){
 assert.equal(callEventsFrom(inbox,{[id]:{...room,...changed}},now,now-60000).length,0);
}
assert.equal(callEventsFrom({recipient:{[id]:{from:'caller',createdAt:now-60000}}},{[id]:room},now,now-60000).length,0);
assert(!eligible(e,'recipient',{privacy:{blockedIds:['caller']}},now));
assert(!eligible(e,'recipient',{privacy:{silenceUnknown:true}},now));
assert(eligible(e,'recipient',{privacy:{silenceUnknown:true,contactIds:['caller']}},now));
const registration={kind:'native-push',schema:2,enabled:true,platform:'android',token:'x'.repeat(40),categories:{calls:true},updatedAt:now};
assert(enabledDevice(registration,e,now));assert(!enabledDevice({...registration,categories:{calls:false}},e,now));
const sent=payload(e,'recipient',registration.token);
assert.equal(sent.message.android.priority,'HIGH');assert(parseInt(sent.message.android.ttl)<=60);
assert.equal(sent.message.data.invitedAt,String(at));assert.equal(sent.message.data.senderId,'caller');
assert(!JSON.stringify(sent).includes(room.title));assert(!('notification' in sent.message));
let queries=[];
ctx.UrlFetchApp={fetch:(url,opts)=>{queries.push(url);const value=url.endsWith('/incoming.json')?inbox:room;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(value)};}};
const state={activationAt:now-1000,fetches:0};
assert.equal(recentCallEvents('dummy-fixture-only',state,now).length,1);assert.equal(queries.length,2);
ctx.UrlFetchApp={fetch:()=>({getResponseCode:()=>403,getContentText:()=>''})};
assert.equal(recentCallEvents('dummy-fixture-only',state,now).length,0);
console.log('PASS: bounded RTDB fallback, only pending authenticated member calls, no stale/closed/declined/answered calls, opt-in and privacy, short generic FCM envelope; fallback failure isolated.');

const {rtdbRead,rtdbRedirect}=ctx.test;
const canonical='https://s-fixture.firebaseio.com/incoming.json?ns=nexus-chat-56d9d-default-rtdb';
assert.equal(rtdbRedirect(canonical+'&auth=ATTACKER&other=ignored','/incoming',true),canonical+'&shallow=true');
for(const url of [
 'https://evildoer.example/incoming.json','https://s-fixture.firebaseio.com/other.json',
 'http://s-fixture.firebaseio.com/incoming.json','https://s-fixture.firebaseio.com/incoming.json?ns=other',
 'https://s-fixture.firebaseio.com/incoming.json#fragment',
 'https://s-fixture.firebaseio.com.evil.example/incoming.json'
])assert.throws(()=>rtdbRedirect(url,'/incoming',false));
let redirectRequests=[];
ctx.UrlFetchApp={fetch:(url,options)=>{
 redirectRequests.push({url,options});
 if(redirectRequests.length===1)return {getResponseCode:()=>307,getAllHeaders:()=>({location:canonical+'&auth=BAD'})};
 return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(null)};
}};
assert.equal(rtdbRead('/incoming','test-bearer-no-network',{fetches:0},true),null);
assert.equal(redirectRequests[1].url,canonical+'&shallow=true');
assert(redirectRequests.every(x=>x.options.headers.Authorization==='Bearer test-bearer-no-network'&&!x.options.followRedirects));
console.log('PASS: HTTPS RTDB shard redirect validated, namespace and original authorization preserved; malicious targets rejected.');

// Execute the exact timer entry twice. A dedicated new project sends only calls,
// prioritizes them before any optional message queries, and never resends a deduped event.
{
 const crypto=require('node:crypto'),scriptState={mode:'calls',day:'2027-01-01',activationAt:now-3000,reads:0,fetches:0,runtime:0,seen:[]},props={state:JSON.stringify(scriptState)},sent=[],queryKinds=[],requests=[];
 const encode=x=>typeof x==='string'?{stringValue:x}:typeof x==='number'?{integerValue:String(x)}:typeof x==='boolean'?{booleanValue:x}:Array.isArray(x)?{arrayValue:{values:x.map(encode)}}:{mapValue:{fields:Object.fromEntries(Object.entries(x).map(([key,value])=>[key,encode(value)]))}};
 const doc=(path,data)=>({name:'projects/fixture/databases/(default)/documents/'+path,fields:Object.fromEntries(Object.entries(data).map(([key,value])=>[key,encode(value)]))});
 const reg=doc('users/recipient/private/native-push-fixture',registration);
 const ret=value=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(value)});
 let triggerCreated=0;
 const timerVm=vm.createContext({
  console:{log:()=>{}},Date,
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>props.state,setProperty:(_name,next)=>{props.state=next;}})},
  Utilities:{formatDate:()=>scriptState.day,DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},computeDigest:(_algo,input)=>Array.from(crypto.createHash('sha256').update(input).digest())},
  ScriptApp:{getOAuthToken:()=>'fixture-only',getProjectTriggers:()=>[{getHandlerFunction:()=>'nexusTick'}],newTrigger:()=>{triggerCreated++;throw Error('should not create');}},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
  UrlFetchApp:{fetch(url,opts){
   requests.push(url);
   if(url.endsWith('/incoming.json'))return ret(inbox);
   if(url.endsWith('/calls/'+id+'.json'))return ret(room);
   if(url.endsWith('/messages:send')){sent.push(JSON.parse(opts.payload).message.data);return ret({name:'simulated'});}
   if(url.endsWith(':batchGet'))return ret([]);
   if(url.endsWith(':runQuery')){
    const collection=JSON.parse(opts.payload).structuredQuery.from[0].collectionId;queryKinds.push(collection);
    if(collection==='private')return ret([{document:reg}]);
    throw Error('Dedicated mode may not query chats or statuses');
   }
   throw Error('unexpected fixture URL');
  }}
 });
 vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),timerVm);
 vm.runInContext('nexusTick();nexusTick();',timerVm);
 assert.equal(sent.length,1);assert.equal(sent[0].category,'calls');assert.equal(sent[0].callId,id);
 assert(queryKinds.length>=1&&queryKinds.every(kind=>kind==='private'));
 assert.equal(JSON.parse(props.state).activationAt,scriptState.activationAt);
 assert.equal(JSON.parse(props.state).seen.length,1);
 assert.throws(()=>vm.runInContext('activarEmisorLlamadas();',timerVm),/Ya existe un emisor/);
 assert.equal(triggerCreated,0);
 assert.equal(JSON.parse(props.state).mode,'calls');
 console.log('PASS: dedicated calls-only entry point sends exactly one FCM on repeated ticks, never queries chats/statuses or creates duplicate triggers.');
}
