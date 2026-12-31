'use strict';
const fs=require('node:fs');
const path=require('node:path');
function run(source) {
  const assert=(value,message='assertion')=>{if(!value)throw Error(message);};
  const eq=(a,b,message)=>assert(JSON.stringify(a)===JSON.stringify(b),message||'unexpected result');
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function encode(bytes){let out='';for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,n=a*65536+b*256+c;out+=alphabet[n>>18]+alphabet[(n>>12)&63]+(i+1<bytes.length?alphabet[(n>>6)&63]:'=')+(i+2<bytes.length?alphabet[n&63]:'=');}return out;}
  function decode(s){s=s.replace(/-/g,'+').replace(/_/g,'/').replace(/=+$/,'');let n=0,bits=0,out=[];for(const t of s){const x=alphabet.indexOf(t);if(x<0)throw Error('bad fixture');n=n*64+x;bits+=6;if(bits>=8){bits-=8;out.push(n>>bits);n&=(1<<bits)-1;}}return out;}
  const utf8=s=>Array.from(s,c=>c.charCodeAt(0));
  const b64url=s=>encode(utf8(s)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const NOW=Date.UTC(2026,11,31,20,0,0);
  const baseClaims={aud:'nexus-chat-56d9d',iss:'https://securetoken.google.com/nexus-chat-56d9d',sub:'fake_uid',email:'test@example.invalid',email_verified:true,exp:NOW/1000+3300,iat:NOW/1000-100,auth_time:NOW/1000-500,firebase:{sign_in_provider:'google.com'}};
  const token=(overrides={},header={alg:'RS256',kid:'fake-kid'})=>b64url(JSON.stringify(header))+'.'+b64url(JSON.stringify({...baseClaims,...overrides}))+'.fake_signature';
  const account={localId:'fake_uid',email:'test@example.invalid',emailVerified:true,disabled:false,validSince:String(NOW/1000-900),providerUserInfo:[{providerId:'google.com'}]};
  const defaults={FIREBASE_WEB_API_KEY:'fake_firebase_public_api_key',GROQ_API_KEY:'fake-groq-key',GROQ_FREE_CONFIRMED:'true',OPENROUTER_API_KEY:'fake-openrouter-key',OPENROUTER_FREE_CONFIRMED:'true',POLLINATIONS_FREE_ENABLED:'true',GEMINI_API_KEY:'fake-gemini-key',GEMINI_FREE_CONFIRMED:'true',GEMINI_ADULT_OWNER_CONFIRMED:'true',GEMINI_OWNER_UID:'fake_uid'};
  function runtime(config={}){
    let now=NOW, props=new Map(Object.entries({...defaults,...config.props})), calls=[],locked=false;
    class FakeDate extends Date {constructor(...p){super(...(p.length?p:[now]));}static now(){return now;}}
    const store={getProperty:k=>props.get(k)??null,getKeys:()=>[...props.keys()],setProperty:(k,v)=>{props.set(k,v)},deleteProperty:k=>{props.delete(k)},setProperties:(p)=>{Object.entries(p).forEach(([k,v])=>props.set(k,v));}};
    const utilities={base64DecodeWebSafe:decode,base64Decode:decode,base64Encode:encode,base64EncodeWebSafe:x=>encode(x).replace(/\+/g,'-').replace(/\//g,'_'),newBlob:(bytes,type,name)=>({bytes,type,name,getDataAsString:()=>String.fromCharCode(...bytes)}),DigestAlgorithm:{SHA_256:'hash'},Charset:{UTF_8:'utf8'},computeDigest:(_,s)=>utf8(s)};
    const response=(status,body,headers={},bytes=[])=>({getResponseCode:()=>status,getContentText:()=>JSON.stringify(body),getAllHeaders:()=>headers,getContent:()=>bytes});
    const fetch=(url,opts)=>{
      calls.push({url,opts});assert(opts.followRedirects===false&&opts.validateHttpsCertificates===true,'unsafe HTTP');
      if(url.startsWith('https://identitytoolkit.googleapis.com/'))return response(config.authStatus||200,{users:[{...account,...config.account}]});
      if(url.endsWith('/dashboardSecurity/owner'))return response(config.ownerStatus||200,{fields:{uid:{stringValue:'fake_uid'},email:{stringValue:'test@example.invalid'},enabled:{booleanValue:true}}});
      if(url.endsWith('/dashboardAdmins/fake_uid'))return response(config.adminStatus||200,{fields:{enabled:{booleanValue:config.adminEnabled!==false}}});
      if(url.includes('api.groq.com/openai/v1/chat/completions'))return response(config.groqStatus||200,config.groqResponse||{choices:[{message:{content:'respuesta'},finish_reason:'stop'}]});
      if(url.includes('openrouter.ai/api/v1/chat/completions'))return response(config.routerStatus||200,{choices:[{message:{content:'respaldo'},finish_reason:'stop'}]});
      if(url.includes('api.groq.com/openai/v1/audio/transcriptions'))return response(config.audioStatus||200,{text:'hola'});
      if(url.startsWith('https://image.pollinations.ai/prompt/'))return response(config.imageStatus||200,{}, {'Content-Type':config.imageType||'image/png'},config.imageBytes||[137,80,78,71,13,10,26,10,0,0,0,0,1,2,3,4]);
      if(url.startsWith('https://generativelanguage.googleapis.com/'))return response(config.geminiStatus||200,{candidates:[{finishReason:'STOP',content:{parts:[{text:'Resumen aproximado'}]}}]});
      throw Error('unapproved endpoint');
    };
    const dependencies={Date:FakeDate,Utilities:utilities,PropertiesService:{getScriptProperties:()=>store},LockService:{getScriptLock:()=>({tryLock:()=>{if(config.lockFail||locked)return false;locked=true;return true;},releaseLock:()=>{locked=false;}})},UrlFetchApp:{fetch},ContentService:{MimeType:{JSON:'json'},createTextOutput:x=>({setMimeType:()=>JSON.parse(x)})}};
    const api=new Function(...Object.keys(dependencies),source+'\nreturn {doPost,doGet,reserve_};')(...Object.values(dependencies));
    const post=(op,payload,idToken=token(),more={})=>{const contents=JSON.stringify({op,idToken,payload,...more});return api.doPost({postData:{contents,type:'text/plain;charset=UTF-8',length:contents.length}});};
    return {api,post,props,calls,advance:ms=>{now+=ms;},response};
  }
  const p={messages:[{role:'user',content:'hola'}]},bad=(r,code)=>{eq(r.ok,false);eq(r.code,code);assert(typeof r.message==='string'&&!r.message.includes('fake-'));};
  let count=0;function test(name,fn){try{fn();count++;}catch(e){throw Error(name+': '+e.message);}}
  test('successful Groq, exact fixed free model and no client injection',()=>{const r=runtime();eq(r.post('assistant',p),{ok:true,data:{text:'respuesta'}});eq(r.calls.length,2);eq(JSON.parse(r.calls[1].opts.payload).model,'openai/gpt-oss-20b');eq(r.calls[0].opts.headers,{});});
  test('fallback free OpenRouter and deny data collection',()=>{const r=runtime({groqStatus:429});eq(r.post('assistant',p).data.text,'respaldo');const body=JSON.parse(r.calls[2].opts.payload);eq(body.model,'openrouter/free');eq(body.provider,{data_collection:'deny',zdr:true});});
  test('unconfirmed paid-capable credentials never sent',()=>{const r=runtime({props:{GROQ_FREE_CONFIRMED:'false',OPENROUTER_FREE_CONFIRMED:'false'}});bad(r.post('assistant',p),'UNAVAILABLE');eq(r.calls.length,1);});
  test('no raw provider error or key leakage',()=>{const r=runtime({groqStatus:500,routerStatus:500});bad(r.post('assistant',p),'PROVIDER');});
  test('partial response rejected when complete required',()=>{const r=runtime({groqResponse:{choices:[{message:{content:'partial'},finish_reason:'length'}]}});eq(r.post('assistant',{...p,requireComplete:true}).data.text,'respaldo');});
  test('malformed token never reaches provider',()=>{const r=runtime();bad(r.post('assistant',p,'bad'),'AUTH_REQUIRED');eq(r.calls.length,0);});
  test('wrong project rejected locally',()=>{const r=runtime();bad(r.post('assistant',p,token({aud:'wrong'})),'AUTH_REQUIRED');eq(r.calls.length,0);});
  test('expired or unsigned rejected locally',()=>{const r=runtime();bad(r.post('assistant',p,token({exp:NOW/1000-1})),'AUTH_REQUIRED');bad(r.post('assistant',p,token({}, {alg:'none',kid:'fake'})),'AUTH_REQUIRED');eq(r.calls.length,0);});
  test('anonymous or unverified rejected locally',()=>{const r=runtime();bad(r.post('assistant',p,token({firebase:{sign_in_provider:'anonymous'}})),'AUTH_REQUIRED');bad(r.post('assistant',p,token({email_verified:false})),'AUTH_REQUIRED');eq(r.calls.length,0);});
  test('forged signature fails remote lookup',()=>{const r=runtime({authStatus:400});bad(r.post('assistant',p),'AUTH_REQUIRED');eq(r.calls.length,1);});
  test('lookup account mismatch, disabled or revoked',()=>{for(const value of [{localId:'other_uid'},{disabled:true},{validSince:String(NOW/1000)},{emailVerified:false},{providerUserInfo:[]}]){const r=runtime({account:value});bad(r.post('assistant',p),'AUTH_REQUIRED');eq(r.calls.length,1);}});
  test('reject unknown operation and injected key/model',()=>{const r=runtime();bad(r.post('arbitrary',p),'BAD_REQUEST');bad(r.post('assistant',{...p,model:'paid'}),'BAD_REQUEST');bad(r.post('assistant',{...p,messages:[{role:'system',content:'x'}]}),'BAD_REQUEST');bad(r.post('assistant',p,token(),{key:'bad'}),'BAD_REQUEST');eq(r.calls.length,0);});
  test('reject oversize prompt and output limits',()=>{const r=runtime();bad(r.post('assistant',{messages:[{role:'user',content:'x'.repeat(8001)}]}),'BAD_REQUEST');bad(r.post('assistant',{...p,maxTokens:2001}),'BAD_REQUEST');eq(r.calls.length,0);});
  test('persistent per-user minute quota and no call after limit',()=>{const r=runtime();for(let i=0;i<3;i++)assert(r.post('assistant',p).ok);const before=r.calls.length;bad(r.post('assistant',p),'QUOTA');eq(r.calls.length,before+1);assert([...r.props.keys()].every(k=>!k.includes('test@example.invalid')));});
  test('global quota blocks before lookup; lock errors fail closed',()=>{const r=runtime();for(let i=0;i<30;i++)r.api.reserve_('auth',null);bad(r.post('assistant',p),'QUOTA');eq(r.calls.length,0);const q=runtime({lockFail:true});bad(q.post('assistant',p),'QUOTA');eq(q.calls.length,0);});
  test('corrupt durable counter blocks instead of resetting',()=>{const r=runtime();r.api.reserve_('auth',null);r.props.set('relay:v1:count:global:auth','not json');bad(r.post('assistant',p),'UNAVAILABLE');eq(r.calls.length,0);});
  test('day rollover deletes only old quota records',()=>{const r=runtime();r.api.reserve_('auth',null);r.advance(24*60*60*1000);r.api.reserve_('auth',null);eq(r.props.get('GROQ_API_KEY'),'fake-groq-key');eq(JSON.parse(r.props.get('relay:v1:count:global:auth')).d,1);});
  test('audio accepts actual WAV and selected two-letter language',()=>{const r=runtime();const audio=encode(utf8('RIFF0000WAVEabcd'));eq(r.post('transcribe',{audioBase64:audio,mimeType:'audio/wav',language:'es'}).data.text,'hola');const body=r.calls[1].opts.payload;eq(body.model,'whisper-large-v3-turbo');eq(body.file.name,'audio.wav');eq(body.language,'es');});
  test('invalid MIME/base64/container fails closed',()=>{const r=runtime();bad(r.post('transcribe',{audioBase64:'invalid!',mimeType:'audio/wav'}),'BAD_REQUEST');bad(r.post('transcribe',{audioBase64:encode(utf8('fake file 12345678')),mimeType:'audio/wav'}),'BAD_REQUEST');eq(r.calls.length,1);});
  test('image free classic, no API key or payment, cooldown',()=>{const r=runtime();const out=r.post('image',{prompt:'árbol'});assert(out.ok);eq(out.data.mimeType,'image/png');eq(r.calls[1].opts.headers,{Accept:'image/png,image/jpeg,image/webp'});assert(r.calls[1].url.startsWith('https://image.pollinations.ai/prompt/'));bad(r.post('image',{prompt:'otro'}),'QUOTA');});
  test('image disabled by flag; incompatible response rejected',()=>{const r=runtime({props:{POLLINATIONS_FREE_ENABLED:'false'}});bad(r.post('image',{prompt:'tree'}),'UNAVAILABLE');eq(r.calls.length,1);const q=runtime({imageType:'text/html'});bad(q.post('image',{prompt:'tree'}),'PROVIDER');});
  test('Gemini no personal records, only rounded aggregate metrics',()=>{const r=runtime();eq(r.post('geminiReport',{metrics:{messages:123,groups:2,reports:31}}).data.text,'Resumen aproximado');const sent=JSON.parse(r.calls[3].opts.payload);const text=sent.contents[0].parts[0].text;assert(text.includes('"messages":120')&&text.includes('"reports":30')&&!text.includes('groups')&&!text.includes('test@example.invalid'));assert(!('tools' in sent));eq(r.calls[1].opts.headers.Authorization,'Bearer '+token());});
  test('Gemini rejects free text, raw records, tiny populations',()=>{const r=runtime();bad(r.post('geminiReport',{metrics:{messages:'private text'}}),'BAD_REQUEST');bad(r.post('geminiReport',{metrics:{email:123}}),'BAD_REQUEST');bad(r.post('geminiReport',{metrics:{messages:4}}),'BAD_REQUEST');bad(r.post('geminiReport',{metrics:{messages:40},question:'x'}),'BAD_REQUEST');eq(r.calls.length,0);});
  test('Gemini owner role current and opt-in adult required',()=>{const r=runtime({adminEnabled:false});bad(r.post('geminiReport',{metrics:{messages:20}}),'FORBIDDEN');eq(r.calls.length,3);const q=runtime({props:{GEMINI_ADULT_OWNER_CONFIRMED:'false'}});bad(q.post('geminiReport',{metrics:{messages:20}}),'FORBIDDEN');eq(q.calls.length,1);});
  test('Gemini general chat uses only allowlisted public tokens and owner auth',()=>{const r=runtime();eq(r.post('geminiChat',{kind:'general',words:['hola','como','estas']}).data.text,'Resumen aproximado');const sent=JSON.parse(r.calls[3].opts.payload);assert(sent.contents[0].parts[0].text.includes('hola como estas'));assert(!JSON.stringify(sent).includes('test@example.invalid'));const q=runtime({adminEnabled:false});bad(q.post('geminiChat',{kind:'general',words:['hola']}),'FORBIDDEN');});
  test('Gemini chat rejects arbitrary words, raw prompt, private payload and records',()=>{const r=runtime();bad(r.post('geminiChat',{kind:'general',words:['private@example.invalid']}),'BAD_REQUEST');bad(r.post('geminiChat',{kind:'general',words:['hola'],prompt:'secret'}),'BAD_REQUEST');bad(r.post('geminiChat',{kind:'write',words:['hola']}),'BAD_REQUEST');bad(r.post('geminiChat',{kind:'general',words:[]}),'BAD_REQUEST');eq(r.calls.length,0);assert(r.post('geminiChat',{kind:'write',words:[]}).ok);});
  test('TURN returns only approved relay hosts to a verified Nexus user',()=>{const r=runtime({props:{METERED_TURN_ENABLED:'true',METERED_TURN_USERNAME:'test-user',METERED_TURN_PASSWORD:'test-pass'}});const out=r.post('turn',{});assert(out.ok);eq(out.data.iceServers.length,5);assert(out.data.iceServers.slice(1).every(x=>x.username==='test-user'&&x.credential==='test-pass'));bad(r.post('turn',{},'bad'),'AUTH_REQUIRED');bad(r.post('turn',{hostname:'other'}),'BAD_REQUEST');const z=runtime();bad(z.post('turn',{}),'UNAVAILABLE');});
  test('no GET details or arbitrary owner token',()=>{const r=runtime();bad(r.api.doGet(),'BAD_REQUEST');eq(r.calls.length,0);assert(!source.includes('ScriptApp.getOAuthToken'));});
  return count;
}
const count=run(fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8'));
console.log(count+' pruebas del emisor de proveedores aprobadas (servicios simulados, sin red).');
