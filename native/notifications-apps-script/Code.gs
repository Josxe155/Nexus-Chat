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
const LIMIT = {lookbackMs:180000, events:30, recipients:40, sends:25, messageQueries:4, messagesPerChat:8, expansionMs:5000, readsPerDay:18000, fetchesPerDay:9500, runtimeMsPerDay:65*60*1000};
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
function documentValue(doc) { return {...decodeFields(doc.fields), id:doc.name.split('/').pop()}; }
function validUid(u){return typeof u==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(u);}
function validChat(id){return typeof id==='string' && id.length>0 && id.length<=512 && !/[\/\u0000-\u001f]/.test(id);}
function validStatus(id){return typeof id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);}
function unique(list){return [...new Set(Array.isArray(list)?list.filter(validUid):[])];}

function validRecentMessage(last,members,now,minimum){
 return validUid(last.senderId)&&members.includes(last.senderId)&&Number.isFinite(last.timestamp)&&last.timestamp>=minimum&&last.timestamp<=now+30000&&
   !last.deletedAt&&!(last.expiresAt&&last.expiresAt<=now);
}
function needsMessageExpansion(chat,now,minimum){
 const last=chat.lastMessage||{},members=unique(chat.participants);
 return validChat(chat.id)&&chat.kind!=='channel'&&Number.isFinite(last.timestamp)&&last.timestamp>=minimum&&last.timestamp<=now+30000&&
   members.some(uid=>Number((chat.unreadCount||{})[uid])>1);
}
function eventsFrom(chats,statuses,now,minimum,expanded=new Map()){
 const events=[];
 for(const chat of chats){
  if(!validChat(chat.id)||chat.kind==='channel')continue;
  const members=unique(chat.participants),last=chat.lastMessage||{},category=chat.kind==='group'?'groups':'messages';
  // Detailed recent documents override the preview, including authoritative deletion/expiry.
  // Retain the latest preview when the bounded query wasn't attempted or doesn't include it.
  const recent=expanded.get(chat.id)||[],messages=new Map();
  for(const row of recent)if(validStatus(row.id))messages.set(row.id,row);
  const lastKey=last.id||last.timestamp;
  if(!messages.has(lastKey))messages.set(lastKey,last);
  const ordered=[...messages.values()].filter(row=>validRecentMessage(row,members,now,minimum)).sort((a,b)=>b.timestamp-a.timestamp);
  // Respect the unread count even when a recipient disabled read receipts. Do not resurrect
  // earlier read messages simply because a newer message arrived during the polling window.
  const remaining=new Map(members.map(uid=>[uid,Math.max(0,Number((chat.unreadCount||{})[uid])||0)]));
  for(const row of ordered){
   const recipients=members.filter(uid=>uid!==row.senderId&&remaining.get(uid)>0&&row.timestamp>=Number((chat.historyStartsAt||{})[uid]||0)&&
    !(Number((row.readBy||{})[uid])>0));
   for(const uid of recipients)remaining.set(uid,remaining.get(uid)-1);
   if(!recipients.length)continue;
   events.push({id:'chat:'+chat.id+':'+(row.id||row.timestamp),chat:chat.id,messageId:validStatus(row.id)?row.id:'',from:row.senderId,category,recipients,at:row.timestamp,path:'/?chat='+encodeURIComponent(chat.id),tag:'chat-'+chat.id});
  }
 }
 for(const status of statuses){
  if(!validStatus(status.id)||!validUid(status.owner)||!Number.isFinite(status.createdAt)||status.createdAt<minimum||status.createdAt>now+30000||!Number.isFinite(status.expiresAt)||status.expiresAt<=now)continue;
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
 const messageData={uid,category:event.category,tag:event.tag,path:event.path,eventId:event.id};
 if(event.chat&&event.messageId)Object.assign(messageData,{chatId:event.chat,messageId:event.messageId,senderId:event.from});
 return {message:{token,data:messageData,android:{priority:event.category==='messages'||event.category==='groups'?'HIGH':'NORMAL',ttl:'600s'}}};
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
function expandRecentMessages(chats,token,s,start,minimum){
 const expanded=new Map();let queried=0;
 for(const chat of chats){
  if(queried>=LIMIT.messageQueries||Date.now()-start>LIMIT.expansionMs||
    s.reads+LIMIT.messagesPerChat>LIMIT.readsPerDay||s.fetches+1>=LIMIT.fetchesPerDay)break;
  if(!needsMessageExpansion(chat,start,minimum))continue;
  queried++;
  // No text, media, profiles, or encryption keys are fetched by this path.
  const body=query('messages','timestamp',minimum,['senderId','timestamp','deletedAt','expiresAt','readBy'],LIMIT.messagesPerChat);
  try{expanded.set(chat.id,queryDocuments(FIRESTORE+'/chats/'+encodeURIComponent(chat.id)+':runQuery',token,body,s));}
  catch(error){
   // A failed optional expansion must not suppress the existing last-message notification path.
   console.log('Nexus: consulta adicional de recibos no disponible.'+(error.status?' HTTP '+error.status:''));
   break;
  }
 }
 return expanded;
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
 s.fetches++;
 const res=UrlFetchApp.fetch(FCM,options(token,payload(event,uid,device.token)));
 const status=res.getResponseCode();
 if(status>=200&&status<300){remember(s,key);return 'accepted';}
 if(status===401||status===403){const error=new Error('FCM no autorizó el emisor');error.status=status;throw error;}
 if(status===400||status===404||status===410)remember(s,key);
 return 'http-'+status;
}
function nexusTick(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(500))return;
 const start=Date.now();let s=readState(start),attempts=0,checked=0,accepted=0,withoutDevice=0,excluded=0,targetsFound=0,eventCount=0,chatCount=0,statusCount=0,errors={};
 try{
  if(!s.activationAt||s.runtime>=LIMIT.runtimeMsPerDay||s.reads>=LIMIT.readsPerDay||s.fetches>=LIMIT.fetchesPerDay){console.log('Emisor inactivo o límite preventivo alcanzado.');return;}
  const minimum=Math.max(s.activationAt,start-LIMIT.lookbackMs),token=ScriptApp.getOAuthToken();
  const chatQuery=query('chats','lastMessage.timestamp',minimum,['participants','kind','lastMessage.id','lastMessage.timestamp','lastMessage.senderId','lastMessage.deletedAt','lastMessage.expiresAt','unreadCount','historyStartsAt'],LIMIT.events);
  const statusQuery=query('statuses','createdAt',minimum,['owner','audienceIds','createdAt','expiresAt'],LIMIT.events);
  const chats=queryDocuments(FIRESTORE+':runQuery',token,chatQuery,s);
  const statuses=queryDocuments(FIRESTORE+':runQuery',token,statusQuery,s);
  chatCount=chats.length;statusCount=statuses.length;
  const expanded=expandRecentMessages(chats,token,s,start,minimum);
  const events=eventsFrom(chats,statuses,start,minimum,expanded);eventCount=events.length;
  const devicesByUid={};
  loop: for(const event of events)for(const uid of event.recipients){
   if(++checked>LIMIT.recipients||attempts>=LIMIT.sends||Date.now()-start>20000)break loop;
   if(!validUid(uid))continue;
   const devices=devicesByUid[uid]|| (devicesByUid[uid]=queryDocuments(FIRESTORE+'/users/'+uid+':runQuery',token,deviceQuery(),s));
   const valid=devices.filter(device=>enabledDevice(device,event,start));targetsFound+=valid.length;
   if(!valid.length){withoutDevice++;continue;}
   const targets=valid.filter(device=>!s.seen.includes(digest(event.id+'\n'+uid+'\n'+device.token)));
   if(!targets.length)continue;
   const settings=recipientSettings(event,uid,token,s);
   if(!eligible(event,uid,settings,start)){excluded++;continue;}
   for(const device of targets){
    if(attempts>=LIMIT.sends)break loop;
    const result=sendOne(event,uid,device,token,s);
    if(result==='duplicate')continue;attempts++;
    if(result==='accepted')accepted++;else errors[result]=(errors[result]||0)+1;
   }
  }
  console.log('Nexus: chats='+chatCount+' estados='+statusCount+' eventos='+eventCount+' destinatarios='+checked+' dispositivos='+targetsFound+' sinRegistro='+withoutDevice+' excluidos='+excluded+' intentos='+attempts+' aceptadosFCM='+accepted+' errores='+JSON.stringify(errors));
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
