/**
 * Nexus Chat: emisor independiente, sin Blaze ni credenciales descargadas.
 * Se ejecuta solamente con autorización del propietario del proyecto Google Cloud.
 * No es una aplicación web, no tiene doGet/doPost y no expone tokens.
 */
const PROJECT = 'nexus-chat-56d9d';
const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const FCM = 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send';
const TRIGGER = 'nexusTick';
const STATE = 'nexus-push-v2';
const LIMIT = {lookbackMs:180000, events:30, recipients:40, sends:25, readsPerDay:18000, fetchesPerDay:9500, runtimeMsPerDay:65*60*1000};
const CATEGORIES = ['messages','groups','statuses'];

function decodeValue(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
}
function decodeFields(fields) { const out={}; Object.keys(fields||{}).forEach(k=>{out[k]=decodeValue(fields[k]);}); return out; }
function documentValue(doc) { return {id:doc.name.split('/').pop(), ...decodeFields(doc.fields)}; }
function validUid(u){return typeof u==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(u);}
function validChat(id){return typeof id==='string' && id.length>0 && id.length<=512 && !/[\/\u0000-\u001f]/.test(id);}
function validStatus(id){return typeof id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);}
function unique(list){return [...new Set(Array.isArray(list)?list.filter(validUid):[])];}

function eventsFrom(chats,statuses,now,minimum){
 const events=[];
 for(const chat of chats){
  const last=chat.lastMessage||{};
  if(!validChat(chat.id)||!validUid(last.senderId)||!Number.isFinite(last.timestamp)||last.timestamp<minimum||last.timestamp>now+30000||
      last.deletedAt||last.expiresAt&&last.expiresAt<=now||chat.kind==='channel')continue;
  const members=unique(chat.participants);
  if(!members.includes(last.senderId))continue;
  const category=chat.kind==='group'?'groups':'messages';
  const recipients=members.filter(uid=>uid!==last.senderId&&Number((chat.unreadCount||{})[uid])>0);
  if(!recipients.length)continue;
  events.push({id:'chat:'+chat.id+':'+(last.id||last.timestamp),chat:chat.id,from:last.senderId,category,recipients,at:last.timestamp,path:'/?chat='+encodeURIComponent(chat.id),tag:'chat-'+chat.id});
 }
 for(const status of statuses){
  if(!validStatus(status.id)||!validUid(status.owner)||!Number.isFinite(status.createdAt)||status.createdAt<minimum||status.createdAt>now+30000||status.expiresAt<=now)continue;
  const recipients=unique(status.audienceIds).filter(uid=>uid!==status.owner);
  if(recipients.length)events.push({id:'status:'+status.id,from:status.owner,category:'statuses',recipients,at:status.createdAt,path:'/?section=status',tag:'status-'+status.id});
 }
 return events.sort((a,b)=>a.at-b.at).slice(-LIMIT.events);
}
function eligible(event,uid,settings,now){
 if(!validUid(uid)||uid===event.from||!event.recipients.includes(uid))return false;
 const privacy=settings.privacy||{},conversation=settings.conversation||{};
 if(Array.isArray(privacy.blockedIds)&&privacy.blockedIds.includes(event.from))return false;
 if(event.chat&&(Number(conversation.mutedUntil||0)>now||Number(conversation.deletedAt||0)>=event.at||Number(conversation.clearedAt||0)>=event.at))return false;
 return true;
}
function enabledDevice(device,event,now){
 return device && device.schema===2 && device.enabled===true && device.platform==='android' &&
   device.kind==='native-push' && typeof device.token==='string' && device.token.length>=30 && device.token.length<=4096 &&
   device.categories && device.categories[event.category]===true &&
   Number.isFinite(device.updatedAt)&&device.updatedAt>now-30*86400000&&device.updatedAt<=now+30000;
}
function payload(event,uid,token){
 // Deliberately generic data only: no name, profile, chat text, audio or file URL.
 return {message:{token,data:{uid,category:event.category,tag:event.tag,path:event.path,eventId:event.id},android:{priority:event.category==='messages'||event.category==='groups'?'HIGH':'NORMAL',ttl:'180s',collapseKey:event.category}}};
}
function query(collection,field,minimum,fields,limit){
 return {structuredQuery:{from:[{collectionId:collection}],select:{fields:fields.map(fieldPath=>({fieldPath}))},
  where:{fieldFilter:{field:{fieldPath:field},op:'GREATER_THAN_OR_EQUAL',value:{integerValue:String(Math.floor(minimum))}}},
  orderBy:[{field:{fieldPath:field},direction:'DESCENDING'}],limit}};
}
function deviceQuery(){
 return {structuredQuery:{from:[{collectionId:'private'}],select:{fields:['kind','platform','token','schema','enabled','categories','updatedAt'].map(fieldPath=>({fieldPath}))},
  where:{fieldFilter:{field:{fieldPath:'kind'},op:'EQUAL',value:{stringValue:'native-push'}}},limit:6}};
}
function readState(now){
 const raw=PropertiesService.getScriptProperties().getProperty(STATE);let s={};
 try {s=JSON.parse(raw||'{}');} catch(e){}
 const day=Utilities.formatDate(new Date(now),'America/Guayaquil','yyyy-MM-dd');
 if(s.day!==day){s.day=day;s.reads=0;s.fetches=0;s.runtime=0;}
 s.seen=Array.isArray(s.seen)?s.seen.slice(-180):[];
 return s;
}
function saveState(s){PropertiesService.getScriptProperties().setProperty(STATE,JSON.stringify(s));}
function digest(text){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8).slice(0,12).map(x=>((x+256)%256).toString(16).padStart(2,'0')).join('');}
function remember(s,key){if(!s.seen.includes(key))s.seen.push(key);s.seen=s.seen.slice(-180);saveState(s);}
function options(token,body){return {method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+token},payload:JSON.stringify(body),muteHttpExceptions:true,followRedirects:false,timeoutSeconds:10};}
function fetchJson(url,token,body,s,reads){
 if(s.fetches>=LIMIT.fetchesPerDay||s.reads+reads>LIMIT.readsPerDay)throw Error('Límite preventivo diario alcanzado.');
 s.fetches++;s.reads+=reads;
 const res=UrlFetchApp.fetch(url,options(token,body));const status=res.getResponseCode();
 if(status<200||status>=300){const error=new Error('Google API respondió '+status);error.status=status;throw error;}
 return JSON.parse(res.getContentText()||'null');
}
function queryDocuments(url,token,body,s){
 const expected=body.structuredQuery.limit||1;
 const rows=fetchJson(url,token,body,s,expected);
 // Charge at least one read per query, conservatively count any actual documents.
 const docs=(Array.isArray(rows)?rows:[]).filter(x=>x.document).map(x=>documentValue(x.document));
 s.reads-=Math.max(0,expected-Math.max(1,docs.length));
 return docs;
}
function recipientSettings(event,uid,token,s){
 const names=['projects/'+PROJECT+'/databases/(default)/documents/users/'+uid+'/private/privacy'];
 if(event.chat)names.push('projects/'+PROJECT+'/databases/(default)/documents/users/'+uid+'/conversations/'+event.chat);
 const rows=fetchJson(FIRESTORE+':batchGet',token,{documents:names,mask:{fieldPaths:['blockedIds','mutedUntil','deletedAt','clearedAt']}},s,names.length);
 let privacy={},conversation={};
 for(const row of rows||[])if(row.found){if(row.found.name===names[0])privacy=decodeFields(row.found.fields);else conversation=decodeFields(row.found.fields);}
 return {privacy,conversation};
}
function sendOne(event,uid,device,token,s){
 const key=digest(event.id+'\n'+uid+'\n'+device.token);
 if(s.seen.includes(key))return 'duplicate';
 if(s.fetches>=LIMIT.fetchesPerDay)throw Error('Límite preventivo diario alcanzado.');
 // Persist the attempted event before sending: no duplicate sends on a crash. Delivery is best effort.
 remember(s,key);s.fetches++;
 const res=UrlFetchApp.fetch(FCM,options(token,payload(event,uid,device.token)));
 const status=res.getResponseCode();
 if(status>=200&&status<300)return 'accepted';
 // Never print provider response or token. On transient error let a new message trigger a fresh notification.
 if(status===401||status===403)throw Error('FCM no autorizó el emisor ('+status+').');
 return 'rejected';
}
function nexusTick(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(500))return;
 const start=Date.now();let s=readState(start),sent=0,checked=0;
 try{
  if(!s.activationAt||s.runtime>=LIMIT.runtimeMsPerDay||s.reads>=LIMIT.readsPerDay||s.fetches>=LIMIT.fetchesPerDay)return;
  const minimum=Math.max(s.activationAt,start-LIMIT.lookbackMs),token=ScriptApp.getOAuthToken();
  const chatQuery=query('chats','lastMessage.timestamp',minimum,['participants','kind','lastMessage.id','lastMessage.timestamp','lastMessage.senderId','lastMessage.deletedAt','lastMessage.expiresAt','unreadCount'],LIMIT.events);
  const statusQuery=query('statuses','createdAt',minimum,['owner','audienceIds','createdAt','expiresAt'],LIMIT.events);
  const chats=queryDocuments(FIRESTORE+':runQuery',token,chatQuery,s);
  const statuses=queryDocuments(FIRESTORE+':runQuery',token,statusQuery,s);
  const events=eventsFrom(chats,statuses,start,minimum);
  const devicesByUid={};
  loop: for(const event of events)for(const uid of event.recipients){
   if(++checked>LIMIT.recipients||sent>=LIMIT.sends||Date.now()-start>20000)break loop;
   if(!validUid(uid))continue;
   // Avoid reading private settings if no opted-in Android device is registered.
   const devices=devicesByUid[uid]|| (devicesByUid[uid]=queryDocuments(FIRESTORE+'/users/'+uid+':runQuery',token,deviceQuery(),s));
   const targets=devices.filter(device=>enabledDevice(device,event,start)&&!s.seen.includes(digest(event.id+'\n'+uid+'\n'+device.token)));
   if(!targets.length)continue;
   const settings=recipientSettings(event,uid,token,s);
   if(!eligible(event,uid,settings,start))continue;
   for(const device of targets){
    if(sent>=LIMIT.sends)break loop;
    const result=sendOne(event,uid,device,token,s);if(result!=='duplicate')sent++;
   }
  }
  if(sent)console.log('Avisos procesados: '+sent);
 }catch(error){console.log('Emisor detenido en esta ejecución: '+(error.status?'HTTP '+error.status:'consulta o cuota no disponible'));}
 finally{s.runtime=(s.runtime||0)+Math.max(0,Date.now()-start);saveState(s);lock.releaseLock();}
}
/** Comprueba permisos de lectura y FCM SIN enviar mensajes reales. */
function comprobarConexion(){
 const now=Date.now(),s=readState(now),token=ScriptApp.getOAuthToken();
 const result=queryDocuments(FIRESTORE+':runQuery',token,query('chats','lastMessage.timestamp',now+31536000000,['lastMessage.timestamp'],1),s);
 if(result.length)throw Error('Resultado de prueba inesperado.');
 // Validate-only request: a deliberately invalid token checks authorization without dispatching any notification.
 const response=UrlFetchApp.fetch(FCM,options(token,{validate_only:true,message:{token:'nexus-test-no-real-device',data:{category:'messages'}}}));
 const code=response.getResponseCode();
 if(code!==200&&code!==400)throw Error('FCM requiere autorización adicional: HTTP '+code);
 console.log('Firestore accesible. FCM validación sin entrega: HTTP '+code);
 saveState(s);
}
/** Ejecutar manualmente una sola vez, por su propietario, después de comprobar conexión. */
function activarEmisor(){
 comprobarConexion();
 const existing=ScriptApp.getProjectTriggers().filter(trigger=>trigger.getHandlerFunction()===TRIGGER);
 if(existing.length!==0){console.log('El activador ya existe.');return;}
 const s=readState(Date.now());s.activationAt=Date.now();s.seen=[];saveState(s);
 ScriptApp.newTrigger(TRIGGER).timeBased().everyMinutes(1).create();
 console.log('Emisor activado; revisiones cada minuto.');
}
function detenerEmisor(){
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===TRIGGER).forEach(t=>ScriptApp.deleteTrigger(t));
 const s=readState(Date.now());delete s.activationAt;saveState(s);
 console.log('Emisor detenido.');
}
