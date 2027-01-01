const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({console,Date});
vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8')+'\nthis.test={callEventsFrom,recentCallEvents,eligible,payload,enabledDevice,rtdbRead};',ctx);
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
