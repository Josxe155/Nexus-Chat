/** Nexus Chat provider relay. Independent from FCM; no owner token, no secrets in source. */
const PROJECT_ = 'nexus-chat-56d9d';
const MAX_AUDIO_ = 20 * 1024 * 1024;
const MAX_BODY_ = Math.ceil(MAX_AUDIO_/3)*4 + 32768;
const MAX_IMAGE_ = 2 * 1024 * 1024;
const QUOTA_ = Object.freeze({
  auth: [600, 30, 0, 0],
  assistant: [120, 15, 12, 3],
  transcribe: [40, 6, 5, 1],
  image: [12, 1, 2, 1],
  turn: [120, 15, 20, 4],
  geminiReport: [10, 2, 5, 1],
  geminiChat: [25, 4, 25, 4],
  groqChat: [100, 10, 10, 2],
  groqAudio: [40, 6, 5, 1],
  openrouter: [40, 6, 8, 2]
});
const GEMINI_CHAT_WORDS_ = new Set('hola buenas buenos dias tardes noches saludos gracias por favor perdon adios chao como estas que tal bien mal puedo puedes podria podrias ayudar ayudas ayuda necesito quiero saber entender aprender explica explíca explicame dime muestrame describe definir define definicion significado ejemplo ejemplos por que porque cual cuales cuanto cuantos cuando donde quien quienes se es son ser estar funciona funcionamiento sirve sirven para con sin de del al a en el la los las una un uno unas unos y o u mas menos mejor mejores diferencia diferencias entre sobre acerca informacion general resumen breve detallado paso pasos guia tutorial consejo consejos recomienda recomendacion tipos importancia ventajas desventajas causas efectos proceso sistema sistemas aplicacion aplicaciones web movil computadora telefono escritorio android windows ios linux navegador internet red redes comunicacion mensajeria mensaje mensajes chat chats nexus assistant inteligencia artificial ia modelo modelos datos base bases firestore realtime database firebase autenticacion seguridad privacidad cifrado contrasena permiso permisos llave clave credencial configuracion configurar version versiones actualizacion actualizar repositorio github codigo programacion programar javascript typescript kotlin java python html css api apis desarrollo desarrollador servidor servidores cliente hosting hosting nube almacenamiento archivos archivo imagen imagenes audio video videos llamada llamadas notificacion notificaciones estado estados grupo grupos canal canales comunidad comunidades contacto contactos usuario usuarios cuenta cuentas perfil perfiles mantenimiento limpieza moderacion reporte reportes informe informes estadisticas estadistica actividad lectura escritura consulta consultas crear creacion editar edicion modificar modificacion eliminar eliminacion buscar busqueda registrar registro registros publicar publicacion funcionamiento prueba pruebas error errores problema problemas solucion soluciones rendimiento memoria ram cpu gpu computadora celulares dispositivos entorno informacion tecnologia ciencia matematica matematicas historia geografia cultura educacion biologia fisica quimica algoritmo algoritmos ejemplos operaciones suma resta multiplicacion division ecuacion ecuaciones numero numeros capital pais paises planeta tierra sol luna sistema solar ecuador mundo universo agua aire energia electricidad fotosintesis lenguaje idiomas espanol ingles traduccion traduce texto voz sonar sonido musica arte literatura cualidad utilidad objetivo objetivo trabajo tareas tarea proyecto proyectos saludo responde respuesta respuestas conversar conversacion conversacion abierta preguntas pregunta hablar charla conversar contigo tu eres nombre llamas llamarte capaz capacidad capacidades hacer haces puedes funcionamiento funcionamiento ahora hoy manana iniciar inicio bienvenido bienvenida estupendo excelente perfecto vale listo hola'.split(' ').map(x=>x.normalize('NFD').replace(/\p{Diacritic}/gu,'')));
const GEMINI_CHAT_KINDS_ = Object.freeze(['general','read','write','media','maintenance','history','private','clarify']);
const METRICS_ = Object.freeze(['registeredUsers','activeUsers','conversations','messages','groups','channels','statuses','reports']);
const AUDIO_ = Object.freeze({
  'audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3','audio/mp3':'mp3',
  'audio/mp4':'m4a','audio/x-m4a':'m4a','audio/ogg':'ogg',
  'audio/webm':'webm','audio/flac':'flac','audio/x-flac':'flac','video/webm':'webm','video/mp4':'mp4'
});
const MESSAGES_ = Object.freeze({
  BAD_REQUEST:'La solicitud no es válida.',
  AUTH_REQUIRED:'Inicia sesión con una cuenta verificada para continuar.',
  FORBIDDEN:'No tienes acceso a esta función.',
  QUOTA:'Has alcanzado el límite del servicio gratuito. Inténtalo más tarde.',
  UNAVAILABLE:'El servicio no está disponible por ahora.',
  PROVIDER:'No se pudo completar la solicitud. Inténtalo más tarde.'
});
function fail_(code) { const e = new Error('Relay error'); e.relayCode=code; throw e; }
function record_(x) { return x!==null && typeof x==='object' && !Array.isArray(x); }
function exact_(x, required, optional) {
  if (!record_(x)) fail_('BAD_REQUEST');
  const keys=Object.keys(x), allowed=required.concat(optional||[]);
  if(keys.some(k=>!allowed.includes(k)) || required.some(k=>!Object.prototype.hasOwnProperty.call(x,k))) fail_('BAD_REQUEST');
}
function str_(x,max) { if(typeof x!=='string'||!x.trim()||x.length>max) fail_('BAD_REQUEST'); return x.trim(); }
function finiteInt_(x,min,max) { if(!Number.isSafeInteger(x)||x<min||x>max) fail_('BAD_REQUEST'); return x; }
function prop_(name) {return PropertiesService.getScriptProperties().getProperty(name)||'';}
function enabled_(name) {return prop_(name)==='true';}
function credential_(name,flag) {const x=prop_(name); if(!enabled_(flag)||!x||x.length>256||!/^[A-Za-z0-9_.-]+$/.test(x)) fail_('UNAVAILABLE'); return x;}
function envelope_(x) {return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
function doGet() {return envelope_({ok:false,code:'BAD_REQUEST',message:MESSAGES_.BAD_REQUEST});}
function doPost(e) {
  try {
    const post=e&&e.postData;
    if (!post || typeof post.contents!=='string' || post.contents.length>MAX_BODY_ ||
      (typeof post.length==='number' && post.length>MAX_BODY_) ||
      !/^(application\/json|text\/plain)(?:;|$)/i.test(post.type||'')) fail_('BAD_REQUEST');
    let input;try {input=JSON.parse(post.contents);} catch (_) {fail_('BAD_REQUEST');}
    exact_(input,['op','idToken','payload']);
    if(!['assistant','transcribe','image','geminiReport','geminiChat','turn'].includes(input.op)) fail_('BAD_REQUEST');
    const payload=validatePayload_(input.op,input.payload);
    // Cheap validation and global auth quota before remote call; nothing is logged.
    const claims=precheckToken_(input.idToken);
    reserve_('auth',null);
    const user=authenticate_(input.idToken,claims);
    if(['geminiReport','geminiChat'].includes(input.op)&&user.uid!==prop_('GEMINI_OWNER_UID'))fail_('FORBIDDEN');
    if(input.op==='image'&&!enabled_('POLLINATIONS_FREE_ENABLED'))fail_('UNAVAILABLE');
    reserve_(input.op,user.uid);
    let data;
    switch(input.op){
      case 'assistant': data=assistant_(payload,user.uid);break;
      case 'transcribe': data=transcribe_(payload,user.uid);break;
      case 'image': data=image_(payload);break;
      case 'turn': data=turn_();break;
      case 'geminiReport': data=geminiReport_(payload,user,input.idToken);break;
      case 'geminiChat': data=geminiChat_(payload,user,input.idToken);break;
    }
    return envelope_({ok:true,data:data});
  } catch(error) {
    const code=error&&Object.prototype.hasOwnProperty.call(MESSAGES_,error.relayCode)?error.relayCode:'PROVIDER';
    return envelope_({ok:false,code:code,message:MESSAGES_[code]});
  }
}
function validatePayload_(op,p) {
  if(op==='geminiChat'){
    exact_(p,['kind','words']);
    if(!GEMINI_CHAT_KINDS_.includes(p.kind)||!Array.isArray(p.words)||p.words.length>48||p.words.some(w=>typeof w!=='string'||!GEMINI_CHAT_WORDS_.has(w))||p.kind!=='general'&&p.words.length||p.kind==='general'&&!p.words.length)fail_('BAD_REQUEST');
    return {kind:p.kind,words:p.words};
  }
  if(op==='turn'){exact_(p,[]);return {};}
  if(op==='assistant') {
    exact_(p,['messages'],['maxTokens','requireComplete']);
    if(!Array.isArray(p.messages)||p.messages.length<1||p.messages.length>20)fail_('BAD_REQUEST');
    let total=0;
    const messages=p.messages.map(m=>{
      exact_(m,['role','content']);
      if(!['user','assistant'].includes(m.role))fail_('BAD_REQUEST');
      const content=str_(m.content,8000);total+=content.length;
      return {role:m.role,content:content};
    });
    if(total>24000||messages[messages.length-1].role!=='user')fail_('BAD_REQUEST');
    if(p.requireComplete!==undefined&&typeof p.requireComplete!=='boolean')fail_('BAD_REQUEST');
    return {messages:messages,maxTokens:p.maxTokens===undefined?1000:finiteInt_(p.maxTokens,1,2000),requireComplete:p.requireComplete===true};
  }
  if(op==='transcribe') {
    exact_(p,['audioBase64','mimeType'],['language']);
    const mime=str_(p.mimeType,100).split(';')[0].trim().toLowerCase();
    if(!Object.prototype.hasOwnProperty.call(AUDIO_,mime))fail_('BAD_REQUEST');
    const b64=str_(p.audioBase64,Math.ceil(MAX_AUDIO_/3)*4);
    if(b64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))fail_('BAD_REQUEST');
    const bytesCount=(b64.length/4)*3-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
    if(bytesCount<12||bytesCount>MAX_AUDIO_)fail_('BAD_REQUEST');
    const language=p.language===undefined||p.language===''?'':str_(p.language,8).toLowerCase();
    if(language&&!/^[a-z]{2}$/.test(language))fail_('BAD_REQUEST');
    return {b64:b64,mime:mime,extension:AUDIO_[mime],language:language};
  }
  if(op==='image') {exact_(p,['prompt']);return {prompt:str_(p.prompt,600)};}
  exact_(p,['metrics']);if(!record_(p.metrics))fail_('BAD_REQUEST');
  const keys=Object.keys(p.metrics);
  if(keys.length===0||keys.length>METRICS_.length||keys.some(k=>!METRICS_.includes(k)))fail_('BAD_REQUEST');
  const metrics={};
  for(const k of keys) {
    const value=finiteInt_(p.metrics[k],0,10000000);
    // Only broad, non-identifiable aggregates, never small populations or exact counts.
    if(value>=10)metrics[k]=Math.floor(value/10)*10;
  }
  if(!Object.keys(metrics).length)fail_('BAD_REQUEST');
  return {metrics:metrics};
}
/** Parse untrusted claims solely for cheap rejection; Identity Toolkit verifies signature. */
function precheckToken_(token) {
  if(typeof token!=='string'||token.length>12000||!(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/).test(token))fail_('AUTH_REQUIRED');
  try {
    const parts=token.split('.');
    const decode=s=>JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s+'='.repeat((4-s.length%4)%4))).getDataAsString('UTF-8'));
    const h=decode(parts[0]),c=decode(parts[1]),now=Math.floor(Date.now()/1000);
    if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length<1||h.kid.length>128||
       c.aud!==PROJECT_||c.iss!=='https://securetoken.google.com/'+PROJECT_||
       typeof c.sub!=='string'||!(/^[A-Za-z0-9_-]{1,128}$/).test(c.sub)||
       !Number.isInteger(c.exp)||!Number.isInteger(c.iat)||!Number.isInteger(c.auth_time)||
       c.exp<=now||c.exp>now+3700||c.iat>now+60||c.iat<now-3700||c.exp<=c.iat||
       c.auth_time>now+60||c.auth_time<1||c.auth_time>c.iat+60||
       c.email_verified!==true||typeof c.email!=='string'||c.email.length>254||
       !c.firebase||!['google.com','password'].includes(c.firebase.sign_in_provider)) fail_('AUTH_REQUIRED');
    return c;
  } catch(_) {fail_('AUTH_REQUIRED');}
}
function options_(method,headers,payload,ctype) {
  const result={method:method,headers:headers||{},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true};
  if(payload!==undefined)result.payload=payload;
  if(ctype)result.contentType=ctype;
  return result;
}
function fetch_(url,opts) {
  try{return UrlFetchApp.fetch(url,opts);}catch(_){fail_('PROVIDER');}
}
function parseJSON_(r,max) {
  const s=r.getContentText();
  if(typeof s!=='string'||s.length>max)fail_('PROVIDER');
  try{return JSON.parse(s);}catch(_){fail_('PROVIDER');}
}
function authenticatedJSON_(url,body,headers) {return fetch_(url,options_('post',headers,JSON.stringify(body),'application/json'));}
function authenticate_(token,c) {
  const apiKey=prop_('FIREBASE_WEB_API_KEY');
  if(!/^[A-Za-z0-9_-]{15,128}$/.test(apiKey))fail_('UNAVAILABLE');
  let response,user;
  try {
    response=authenticatedJSON_('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{idToken:token});
    if(response.getResponseCode()!==200)fail_('AUTH_REQUIRED');
    const data=parseJSON_(response,65536);
    if(!Array.isArray(data.users)||data.users.length!==1)fail_('AUTH_REQUIRED');
    user=data.users[0];
    if(!record_(user)||user.localId!==c.sub||user.disabled===true||user.emailVerified!==true||
      typeof user.email!=='string'||user.email.toLowerCase()!==c.email.toLowerCase()||
      (user.validSince!==undefined&&(!/^\d+$/.test(String(user.validSince))||c.auth_time<Number(user.validSince))))fail_('AUTH_REQUIRED');
    if(!Array.isArray(user.providerUserInfo)||!user.providerUserInfo.some(p=>p&&p.providerId===c.firebase.sign_in_provider))fail_('AUTH_REQUIRED');
    return {uid:user.localId,email:user.email.toLowerCase(),provider:c.firebase.sign_in_provider};
  } catch(_) {fail_('AUTH_REQUIRED');}
}
/** Persist counters under one script lock. No raw UID/token, no reset on bad state. */
function reserve_(kind,uid) {
  const limits=QUOTA_[kind];if(!limits)fail_('UNAVAILABLE');
  const lock=LockService.getScriptLock();if(!lock.tryLock(1500))fail_('QUOTA');
  try {
    const store=PropertiesService.getScriptProperties(),now=Date.now(),day=new Date(now).toISOString().slice(0,10),minute=Math.floor(now/60000);
    const dayKey='relay:v1:day',prior=store.getProperty(dayKey);
    if(prior!==day) {
      if(prior&&(!/^\d{4}-\d{2}-\d{2}$/.test(prior)||prior>day))fail_('UNAVAILABLE');
      for(const key of store.getKeys())if(key.startsWith('relay:v1:count:'))store.deleteProperty(key);
      store.setProperty(dayKey,day);
    }
    const prefix='relay:v1:count:',keys=[prefix+'global:'+kind];
    if(uid) {
      const hash=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,day+'\n'+uid,Utilities.Charset.UTF_8)).replace(/=+$/,'');
      keys.push(prefix+'user:'+kind+':'+hash);
    }
    const next={};
    for(let i=0;i<keys.length;i++){
      const raw=store.getProperty(keys[i]);let c;
      try {c=raw?JSON.parse(raw):{d:0,m:minute,n:0,last:0};}catch(_){fail_('UNAVAILABLE');}
      if(!record_(c)||!Number.isSafeInteger(c.d)||!Number.isSafeInteger(c.m)||!Number.isSafeInteger(c.n)||!Number.isSafeInteger(c.last)||
         c.d<0||c.m>minute||c.n<0||c.last<0||c.last>now)fail_('UNAVAILABLE');
      if(c.m!==minute){c.m=minute;c.n=0;}
      if(c.d>=limits[i*2]||c.n>=limits[i*2+1]||kind==='image'&&i===0&&c.last>0&&now-c.last<45000)fail_('QUOTA');
      c.d++;c.n++;c.last=now;next[keys[i]]=JSON.stringify(c);
    }
    store.setProperties(next,false);
  } finally {lock.releaseLock();}
}
function providerStatus_(response) {
  const code=response.getResponseCode();
  if(code===429||code===402)fail_('QUOTA');
  if(code!==200)fail_('PROVIDER');
}
function generatedText_(value,complete) {
  const choice=value&&value.choices&&value.choices[0];
  const text=choice&&choice.message&&choice.message.content;
  if(typeof text!=='string'||!text.trim()||text.length>20000)fail_('PROVIDER');
  if(complete&&choice.finish_reason!=='stop')fail_('PROVIDER');
  return {text:text.trim()};
}
function assistant_(p,uid) {
  const messages=[{role:'system',content:'Te llamas Nexus AI. Responde de manera útil y clara en el idioma del usuario.'}].concat(p.messages);
  let last='UNAVAILABLE';
  const routes=[
    ['groqChat','GROQ_API_KEY','GROQ_FREE_CONFIRMED','https://api.groq.com/openai/v1/chat/completions','openai/gpt-oss-20b'],
    ['openrouter','OPENROUTER_API_KEY','OPENROUTER_FREE_CONFIRMED','https://openrouter.ai/api/v1/chat/completions','openrouter/free']
  ];
  for(const r of routes) {
    try {
      const key=credential_(r[1],r[2]);reserve_(r[0],uid);
      const body={model:r[4],messages:messages,max_tokens:p.maxTokens,temperature:0.7,stream:false};
      if(r[0]==='openrouter')body.provider={data_collection:'deny',zdr:true};
      const result=authenticatedJSON_(r[3],body,{Authorization:'Bearer '+key});
      providerStatus_(result);return generatedText_(parseJSON_(result,200000),p.requireComplete);
    } catch(e) {
      last=e&&e.relayCode==='QUOTA'?'QUOTA':e&&e.relayCode==='UNAVAILABLE'?last:'PROVIDER';
    }
  }
  fail_(last);
}
function transcribe_(p,uid) {
  const key=credential_('GROQ_API_KEY','GROQ_FREE_CONFIRMED');reserve_('groqAudio',uid);
  let bytes;try{bytes=Utilities.base64Decode(p.b64);}catch(_){fail_('BAD_REQUEST');}
  if(!bytes||bytes.length<12||bytes.length>MAX_AUDIO_)fail_('BAD_REQUEST');
  // Content must be actual allowed audio/container signature; never URLs.
  const u=i=>bytes[i]&255, at=(offset,s)=>[...s].every((c,i)=>u(offset+i)===c.charCodeAt(0));
  const wav=p.extension==='wav'&&at(0,'RIFF')&&at(8,'WAVE');
  const ogg=p.extension==='ogg'&&at(0,'OggS');
  const flac=p.extension==='flac'&&at(0,'fLaC');
  const mp4=['mp4','m4a'].includes(p.extension)&&at(4,'ftyp');
  const webm=p.extension==='webm'&&u(0)===0x1a&&u(1)===0x45&&u(2)===0xdf&&u(3)===0xa3;
  const mp3=p.extension==='mp3'&&(at(0,'ID3')||u(0)===0xff&&(u(1)&0xe0)===0xe0);
  if(!wav&&!ogg&&!flac&&!mp4&&!webm&&!mp3)fail_('BAD_REQUEST');
  const body={file:Utilities.newBlob(bytes,p.mime,'audio.'+p.extension),model:'whisper-large-v3-turbo',response_format:'json',temperature:'0'};
  if(p.language)body.language=p.language;
  const result=fetch_('https://api.groq.com/openai/v1/audio/transcriptions',options_('post',{Authorization:'Bearer '+key},body));
  providerStatus_(result);
  const value=parseJSON_(result,120000),text=value&&value.text;
  if(typeof text!=='string'||text.length>20000)fail_('PROVIDER');
  return {text:text.trim()};
}
function image_(p) {
  // Official Free Classic: no API key, no billing/account, no paid fallback.
  // Owner must explicitly enable this verified zero-charge route.
  if(!enabled_('POLLINATIONS_FREE_ENABLED'))fail_('UNAVAILABLE');
  const url='https://image.pollinations.ai/prompt/'+encodeURIComponent(p.prompt)+'?width=768&height=768';
  if(url.length>2000)fail_('BAD_REQUEST');
  const r=fetch_(url,options_('get',{Accept:'image/png,image/jpeg,image/webp'}));
  providerStatus_(r);
  const headers=r.getAllHeaders(), name=Object.keys(headers).find(k=>k.toLowerCase()==='content-type');
  const mime=String(name?headers[name]:'').split(';')[0].trim().toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(mime))fail_('PROVIDER');
  const bytes=r.getContent();if(!bytes||bytes.length<16||bytes.length>MAX_IMAGE_)fail_('PROVIDER');
  const at=(offset,s)=>[...s].every((c,i)=>(bytes[offset+i]&255)===c.charCodeAt(0));
  const valid=mime==='image/png'&&(bytes[0]&255)===137&&at(1,'PNG')||
    mime==='image/jpeg'&&(bytes[0]&255)===255&&(bytes[1]&255)===216&&(bytes[2]&255)===255||
    mime==='image/webp'&&at(0,'RIFF')&&at(8,'WEBP');
  if(!valid)fail_('PROVIDER');
  return {mimeType:mime,base64:Utilities.base64Encode(bytes)};
}
/** TURN credentials are delivered only to a verified Nexus user, never embedded in the build. */
function turn_() {
  if(!enabled_('METERED_TURN_ENABLED'))fail_('UNAVAILABLE');
  const username=prop_('METERED_TURN_USERNAME'),credential=prop_('METERED_TURN_PASSWORD');
  if(!/^[A-Za-z0-9_.:@+-]{1,256}$/.test(username)||!credential||credential.length>256||/[\r\n]/.test(credential))fail_('UNAVAILABLE');
  const urls=['turn:global.relay.metered.ca:80','turn:global.relay.metered.ca:80?transport=tcp','turn:global.relay.metered.ca:443','turns:global.relay.metered.ca:443?transport=tcp'];
  return {iceServers:[{urls:'stun:stun.relay.metered.ca:80'},...urls.map(url=>({urls:url,username:username,credential:credential}))]};
}
function verifyOwner_(user,idToken) {
  if(user.uid!==prop_('GEMINI_OWNER_UID'))fail_('FORBIDDEN');
  // Caller Firebase token, NOT Apps Script owner's Google access token.
  const root='https://firestore.googleapis.com/v1/projects/'+PROJECT_+'/databases/(default)/documents/';
  const fields=(path)=>{
    const r=fetch_(root+path,options_('get',{Authorization:'Bearer '+idToken}));
    if(r.getResponseCode()!==200)fail_('FORBIDDEN');
    return parseJSON_(r,32768).fields||{};
  };
  const owner=fields('dashboardSecurity/owner'),admin=fields('dashboardAdmins/'+encodeURIComponent(user.uid));
  if(owner.enabled?.booleanValue!==true||owner.uid?.stringValue!==user.uid||
     typeof owner.email?.stringValue!=='string'||owner.email.stringValue.toLowerCase()!==user.email||
     admin.enabled?.booleanValue!==true)fail_('FORBIDDEN');
}
function geminiReport_(p,user,idToken) {
  const key=credential_('GEMINI_API_KEY','GEMINI_FREE_CONFIRMED');
  if(!enabled_('GEMINI_ADULT_OWNER_CONFIRMED'))fail_('FORBIDDEN');
  verifyOwner_(user,idToken);
  const body={contents:[{role:'user',parts:[{text:'Resume en español estos conteos agregados aproximados (no verificados), sin inferir identidades ni datos individuales. '+JSON.stringify(p.metrics)}]}],
    generationConfig:{maxOutputTokens:512,temperature:0.2}};
  const result=authenticatedJSON_('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',body,{'x-goog-api-key':key});
  providerStatus_(result);
  const value=parseJSON_(result,120000),candidate=value&&value.candidates&&value.candidates[0];
  if(!candidate||candidate.finishReason!=='STOP'||!Array.isArray(candidate.content?.parts))fail_('PROVIDER');
  const text=candidate.content.parts.filter(part=>part&&!part.thought&&typeof part.text==='string').map(part=>part.text).join('\n').trim();
  if(!text||text.length>10000)fail_('PROVIDER');return {text:text};
}

function geminiChat_(p,user,idToken) {
  const key=credential_('GEMINI_API_KEY','GEMINI_FREE_CONFIRMED');
  if(!enabled_('GEMINI_ADULT_OWNER_CONFIRMED'))fail_('FORBIDDEN'); verifyOwner_(user,idToken);
  const prompts={read:'Solicita al administrador de forma natural la ruta, chat o filtro exacto que desea consultar. Explica que puede buscar mensajes, consultar documentos o contar colecciones con las herramientas locales. No afirmes que has leído registros.',write:'Pregunta qué registro exacto quiere modificar y qué cambio solicita. Explica que las operaciones generales se preparan antes de confirmar. No inventes una ejecución.',media:'Pregunta qué archivo quiere consultar y solicita su identificador. Se puede abrir su contenido en una vista local, no describas un archivo que no recibiste.',maintenance:'Pregunta si quiere preparar mantenimiento, programar la limpieza mensual o una limpieza manual. Ningún cambio se hará solo por responder.',history:'Aclara qué fragmento del historial local quiere buscar.',private:'Pide reformular la consulta sin datos personales, confidenciales ni credenciales. Ofrece utilizar las herramientas privadas del panel.',clarify:'Responde de forma amable y breve; solicita aclarar qué necesita el administrador, sin inventar datos.'};
  const instruction='Eres Nexus Assistant, el asistente de administración de Nexus Chat. Responde de manera natural en español. No menciones proveedores, modelos, claves, ni aspectos internos. No digas que ejecutaste acciones, consultaste registros, o que conoces datos de la cuenta. Las herramientas administrativas se ejecutan localmente y solo una respuesta de la herramienta demuestra una acción. No solicites datos personales o credenciales. Si el tema es una pregunta general, responde con tus conocimientos sin atribuirte acceso privado.';
  const message=p.kind==='general'?'Pregunta general expresada como palabras públicas, posiblemente incompleta: '+p.words.join(' ')+'. Interprétala con sentido común; pide aclaración si falta significado.':prompts[p.kind];
  const body={systemInstruction:{parts:[{text:instruction}]},contents:[{role:'user',parts:[{text:message}]}],generationConfig:{maxOutputTokens:1024,temperature:0.4}};
  const result=authenticatedJSON_('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',body,{'x-goog-api-key':key}); providerStatus_(result);
  const value=parseJSON_(result,120000),candidate=value&&value.candidates&&value.candidates[0];
  if(!candidate||candidate.finishReason!=='STOP'||!Array.isArray(candidate.content?.parts))fail_('PROVIDER');
  const text=candidate.content.parts.filter(part=>part&&!part.thought&&typeof part.text==='string').map(part=>part.text).join('\n').trim();
  if(!text||text.length>12000)fail_('PROVIDER');return {text:text};
}
