import {nativeAvailable,nativeRequest} from './nativeBridge';
const CHUNK=32*1024;
function encode(part:Uint8Array){let binary='';for(let offset=0;offset<part.length;offset+=4096)binary+=String.fromCharCode(...part.subarray(offset,offset+4096));return btoa(binary);}
export async function nativeWrite(name:string,mime:string,size:number,stream:ReadableStream<Uint8Array>,mode:'save'|'share'='save'){
 const key=await nativeRequest<string>('file.begin',{name,type:mime,size,mode});const reader=stream.getReader();let received=0;
 try {
  while(true){const {done,value}=await reader.read();if(done)break;
   for(let offset=0;offset<value.byteLength;offset+=CHUNK){const part=value.subarray(offset,offset+CHUNK);await nativeRequest('file.append',{key,chunk:encode(part)});received+=part.byteLength;}
  }
  if(size>0&&received!==size)throw Error('El archivo está incompleto.');
  await nativeRequest('file.finish',{key});return received;
 }catch(error){await nativeRequest('file.abort',{key}).catch(()=>{});await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
}
function notifyError(error:unknown){window.dispatchEvent(new CustomEvent('nexus:toast',{detail:{category:'messages',title:'Nexus Chat',body:error instanceof Error?error.message:'No se pudo guardar el archivo.'}}));}
async function saveAnchor(anchor:HTMLAnchorElement){
 try{const response=await fetch(anchor.href);if(!response.ok||!response.body)throw Error('No se pudo abrir el archivo.');const size=Number(response.headers.get('Content-Length'))||0;
 await nativeWrite(anchor.download||'Nexus-Chat',response.headers.get('Content-Type')?.split(';')[0]||'application/octet-stream',size,response.body);}
 catch(error){notifyError(error);}
}
const localDownload=(anchor:HTMLAnchorElement)=>anchor.hasAttribute('download')&&(anchor.href.startsWith('blob:'+location.origin+'/')||anchor.href.startsWith('data:')||new URL(anchor.href).origin===location.origin);
if(nativeAvailable()){
 // Existing exported reports and local image/QR downloads use download anchors.
 // Preserve the user-triggered save dialog, not automatic writes to shared storage.
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){if(localDownload(this)){void saveAnchor(this);return;}return click.call(this);};
 document.addEventListener('click',event=>{const target=(event.target as HTMLElement)?.closest?.('a[download]') as HTMLAnchorElement|null;if(target&&localDownload(target)){event.preventDefault();void saveAnchor(target);}},true);
 const share=async(data:ShareData)=>{
  if(data.files?.length){if(data.files.length!==1||data.files[0].size>20*1024**2)throw Error('Selecciona un archivo de hasta 20 MB para compartir.');const file=data.files[0];await nativeWrite(file.name,file.type||'application/octet-stream',file.size,file.stream(),'share');return;}
  const text=[data.text,data.url].filter(Boolean).join('\n').replaceAll('https://appassets.androidplatform.net','https://nexus-chat-nc.web.app');
  if(!text)throw Error('No hay contenido para compartir.');await nativeRequest('share.text',{text});
 };
 try{Object.defineProperty(navigator,'share',{value:share,configurable:true});Object.defineProperty(navigator,'canShare',{value:(data:ShareData)=>!data.files?.length||data.files.length===1&&data.files[0].size<=20*1024**2,configurable:true});}catch{/* Existing share and file picker remain available. */}
}
