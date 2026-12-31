// Credential-free client transport. Provider secrets never enter an installed build.
export type RelayOperation='assistant'|'transcribe'|'image'|'geminiReport'|'geminiChat'|'turn';
type RelayUser={uid:string;getIdToken:()=>Promise<string>};
type RelayOptions={url:string;currentUser:()=>RelayUser|null;fetcher?:typeof fetch};
const MAX_MEDIA_BYTES=20*1024**2;
const MAX_RESPONSE_BYTES=Math.ceil(MAX_MEDIA_BYTES/3)*4+65536;
const neutral='El servicio está temporalmente ocupado. Inténtalo más tarde.';
export function validRelayUrl(value:unknown):value is string {
 if(typeof value!=='string')return false;
 try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='script.google.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname);}
 catch{return false;}
}
function relayError(code:unknown){
 switch(String(code).toLowerCase()){
  case 'unauthenticated':case 'invalid_token':case 'auth_required':return 'Inicia sesión para continuar.';
  case 'rate_limit':case 'rate_limited':case 'quota_exceeded':case 'quota':case '429':return 'Hay muchas solicitudes. Inténtalo dentro de un momento.';
  case 'payment_required':case 'insufficient_balance':case '402':return 'El servicio no tiene saldo disponible.';
  case 'too_large':case 'payload_too_large':return 'El archivo supera el tamaño permitido.';
  case 'invalid_argument':case 'invalid_payload':case 'bad_request':return 'La solicitud no es válida.';
  case 'forbidden':return 'No tienes acceso a esta función.';
  default:return neutral;
 }
}
function abortError(){return new DOMException('Solicitud detenida.','AbortError');}
function ensureActive(signal:AbortSignal){if(signal.aborted)throw abortError();}
async function raceAbort<T>(promise:Promise<T>,signal:AbortSignal):Promise<T>{
 ensureActive(signal);
 let onAbort=()=>{};
 const stopped=new Promise<never>((_,reject)=>{onAbort=()=>reject(abortError());signal.addEventListener('abort',onAbort,{once:true});});
 try{return await Promise.race([promise,stopped]);}finally{signal.removeEventListener('abort',onAbort);}
}
async function boundedJSON(response:Response,signal:AbortSignal){
 const length=Number(response.headers.get('content-length'));
 if(length>MAX_RESPONSE_BYTES||!response.body)throw Error(neutral);
 const reader=response.body.getReader();const decoder=new TextDecoder();let bytes=0,json='';
 try{while(true){ensureActive(signal);const part=await raceAbort(reader.read(),signal);if(part.done)break;bytes+=part.value.byteLength;if(bytes>MAX_RESPONSE_BYTES)throw Error(neutral);json+=decoder.decode(part.value,{stream:true});}json+=decoder.decode();return JSON.parse(json);}
 finally{void reader.cancel().catch(()=>{});try{reader.releaseLock();}catch{}}
}
export function createRelayClient(options:RelayOptions){
 return async function relayCall<T>(op:RelayOperation,payload:Record<string,unknown>,signal?:AbortSignal|null,timeoutMs=30000):Promise<T>{
  if(!validRelayUrl(options.url))throw Error('El servicio todavía no está disponible.');
  const user=options.currentUser();if(!user)throw Error('Inicia sesión para continuar.');
  const controller=new AbortController(),abort=()=>controller.abort();
  if(signal?.aborted)throw abortError();
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,timeoutMs);
  try{
   const idToken=await raceAbort(user.getIdToken(),controller.signal);
   ensureActive(controller.signal);if(options.currentUser()?.uid!==user.uid)throw Error('Tu sesión cambió. Inténtalo de nuevo.');
   const response=await (options.fetcher||fetch)(options.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',cache:'no-store',redirect:'follow',referrerPolicy:'no-referrer',body:JSON.stringify({op,idToken,payload}),signal:controller.signal});
   if(!response.ok)throw Error(relayError(response.status));
   if(response.url){const final=new URL(response.url);if(final.protocol!=='https:'||!['script.google.com','script.googleusercontent.com'].includes(final.hostname))throw Error(neutral);}
   const value=await boundedJSON(response,controller.signal);
   ensureActive(controller.signal);if(options.currentUser()?.uid!==user.uid)throw Error('Tu sesión cambió. Inténtalo de nuevo.');
   if(value?.ok!==true)throw Error(relayError(value?.code));
   if(!value.data||typeof value.data!=='object'||Array.isArray(value.data))throw Error(neutral);
   return value.data as T;
  }catch(e){if(controller.signal.aborted)throw abortError();if(e instanceof SyntaxError||e instanceof TypeError)throw Error(neutral);throw e;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 };
}
export async function encodeAudio(blob:Blob,signal:AbortSignal){
 if(!blob.size||blob.size>MAX_MEDIA_BYTES)throw Error('El audio debe ocupar hasta 20 MB.');
 const block=3*8192;let encoded='';
 for(let i=0;i<blob.size;i+=block){ensureActive(signal);const bytes=new Uint8Array(await raceAbort(blob.slice(i,i+block).arrayBuffer(),signal));encoded+=btoa(String.fromCharCode(...bytes));}
 return encoded;
}
export function decodeRelayImage(data:{mimeType?:unknown;base64?:unknown}){
 const type=data.mimeType,encoded=data.base64;
 if(typeof type!=='string'||!/^image\/(png|jpeg|webp|gif)$/.test(type)||typeof encoded!=='string'||!encoded.length||encoded.length%4!==0||encoded.length>Math.ceil(MAX_MEDIA_BYTES/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error('No se recibió una imagen compatible.');
 const chunks:Uint8Array[]=[];let total=0;
 for(let i=0;i<encoded.length;i+=32768){const raw=atob(encoded.slice(i,i+32768));total+=raw.length;if(total>MAX_MEDIA_BYTES)throw Error('La imagen supera el tamaño permitido.');chunks.push(Uint8Array.from(raw,c=>c.charCodeAt(0)));}
 const h=chunks[0],ascii=(from:number,to:number)=>String.fromCharCode(...h.slice(from,to));
 if(!(type==='image/png'&&h[0]===137&&ascii(1,4)==='PNG'||type==='image/jpeg'&&h[0]===255&&h[1]===216&&h[2]===255||type==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'||type==='image/gif'&&['GIF87a','GIF89a'].includes(ascii(0,6))))throw Error('No se recibió una imagen compatible.');
 return new Blob(chunks as BlobPart[],{type});
}
