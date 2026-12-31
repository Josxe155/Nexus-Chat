import test from 'node:test';
import assert from 'node:assert/strict';
import {createRelayClient,validRelayUrl,encodeAudio,decodeRelayImage} from '../../src/features/relayCore';
const url='https://script.google.com/macros/s/demo-deployment/exec';
const user={uid:'test-user',getIdToken:async()=> 'fixture-token'};
test('relay endpoint strictly fixed to Google Apps Script deployment',()=>{
 assert(validRelayUrl(url));
 for(const bad of ['http://script.google.com/macros/s/test/exec','https://script.google.com.evil.test/macros/s/test/exec','https://script.google.com/macros/s/test/dev','https://script.google.com/macros/s/test/exec?a=b','https://script.google.com/macros/s/test/exec#x','https://user@script.google.com/macros/s/test/exec'])assert(!validRelayUrl(bad),bad);
});
test('actual assistant, audio and image request shapes use only text/plain body and token is not in URL',async()=>{
 const seen:{target:string;init:RequestInit;body:any}[]=[];
 const call=createRelayClient({url,currentUser:()=>user,fetcher:async(target,init={})=>{seen.push({target:String(target),init,body:JSON.parse(String(init.body))});return new Response(JSON.stringify({ok:true,data:{text:'ok'}}));}});
 const operations=[
 ['assistant',{messages:[{role:'user',content:'hola'}],maxTokens:1000,requireComplete:false}],
 ['transcribe',{audioBase64:'AA==',mimeType:'audio/webm',language:'es'}],
 ['image',{prompt:'a landscape'}]
 ] as const;
 for(const [op,payload] of operations)await call(op,payload);
 for(let i=0;i<seen.length;i++){
  const request=seen[i];assert.equal(request.target,url);assert.equal(request.init.method,'POST');assert.deepEqual(request.init.headers,{'Content-Type':'text/plain;charset=UTF-8'});assert.equal(request.init.credentials,'omit');assert.equal(request.init.cache,'no-store');
  assert.deepEqual(request.body,{op:operations[i][0],idToken:'fixture-token',payload:operations[i][1]});
 }
});
test('unauthenticated, invalid URL, and cancellation do not send a request',async()=>{
 let count=0;const fetcher:typeof fetch=async()=>{count++;return new Response('{}')};
 await assert.rejects(createRelayClient({url,currentUser:()=>null,fetcher})('image',{prompt:'x'}),/Inicia sesión/);
 await assert.rejects(createRelayClient({url:'https://example.test/',currentUser:()=>user,fetcher})('image',{prompt:'x'}),/no está disponible/);
 const ctl=new AbortController();ctl.abort();
 await assert.rejects(createRelayClient({url,currentUser:()=>user,fetcher})('image',{prompt:'x'},ctl.signal),{name:'AbortError'});assert.equal(count,0);
});
test('session checked both before sending token and after response',async()=>{
 let current:any=user, count=0;
 const fetcher:typeof fetch=async()=>{count++;current=null;return new Response(JSON.stringify({ok:true,data:{text:'x'}}))};
 await assert.rejects(createRelayClient({url,currentUser:()=>current,fetcher})('assistant',{}),/sesión cambió/);assert.equal(count,1);
 current={uid:user.uid,getIdToken:async()=>{current={uid:'other'};return 'fixture-token'}};
 await assert.rejects(createRelayClient({url,currentUser:()=>current,fetcher})('assistant',{}),/sesión cambió/);assert.equal(count,1);
});
test('backend error mapped to safe text, malformed response fails, raw messages hidden',async()=>{
 for(const [data,regex] of [[{ok:false,code:'rate_limit',message:'SECRET_INTERNAL'},/muchas solicitudes/],[{ok:false,code:'unknown',message:'SECRET_INTERNAL'},/temporalmente ocupado/],[{ok:true,data:null},/temporalmente ocupado/]] as const){
  const call=createRelayClient({url,currentUser:()=>user,fetcher:async()=>new Response(JSON.stringify(data))});
  await assert.rejects(call('assistant',{}),e=>e instanceof Error&&regex.test(e.message)&&!e.message.includes('SECRET_INTERNAL'));
 }
});
test('audio base64 is correct across chunk boundaries and bounded',async()=>{
 const original=Uint8Array.from({length:50001},(_,i)=>i%256);
 assert.equal(await encodeAudio(new Blob([original]),new AbortController().signal),Buffer.from(original).toString('base64'));
 await assert.rejects(encodeAudio(new Blob([]),new AbortController().signal),/20 MB/);
 const ctl=new AbortController();ctl.abort();await assert.rejects(encodeAudio(new Blob(['a']),ctl.signal),{name:'AbortError'});
});
test('image bytes validated by media type, encoding and magic bytes',async()=>{
 const png=Uint8Array.from([137,80,78,71,13,10,26,10]);const image=decodeRelayImage({mimeType:'image/png',base64:Buffer.from(png).toString('base64')});assert.equal(image.type,'image/png');assert.deepEqual(new Uint8Array(await image.arrayBuffer()),png);
 assert.throws(()=>decodeRelayImage({mimeType:'image/svg+xml',base64:'eA=='}));
 assert.throws(()=>decodeRelayImage({mimeType:'image/png',base64:'eA=='}));assert.throws(()=>decodeRelayImage({mimeType:'image/png',base64:'bad*'}));
});
