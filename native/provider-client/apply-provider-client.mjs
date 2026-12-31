// Native-only disposable build overlay. Do not run on the source checkout.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
if(process.env.NEXUS_PROVIDER_CLIENT!=='1')throw Error('Solo copias de compilación nativa.');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),features=path.join(root,'src/features');
// Current Nexus Chat Web already contains the authenticated relay. Keep its
// complete implementation, especially administrative chat/report operations.
// Older native overlays are only for historic snapshots lacking these files.
const currentCore=path.join(features,'relayCore.ts');
const privateEndpoints=['api.groq.com','openrouter.ai/api','gen.pollinations.ai','config.groq','config.openrouter','pollinationsKey'];
if(fs.existsSync(currentCore)&&fs.existsSync(path.join(features,'providerRelay.ts'))){
 const core=fs.readFileSync(currentCore,'utf8');
 for(const operation of ['assistant','transcribe','image','turn','geminiChat','geminiReport'])if(!core.includes("'"+operation+"'"))throw Error('La base web no incluye la operación '+operation);
 for(const [file,operation] of [['staticServices.ts','assistant'],['VoiceTranscript.tsx','transcribe'],['aiImages.ts','image']]){
  const source=fs.readFileSync(path.join(features,file),'utf8');
  if(!source.includes('providerRelay')||!source.includes("'"+operation+"'"))throw Error('Falta proveedor integrado en '+file);
  for(const blocked of privateEndpoints)if(source.includes(blocked))throw Error('Quedó un proveedor privado en '+file);
 }
 console.log('Se conserva el proveedor autenticado de la versión web actual.');
 process.exit(0);
}
const replacements={
  "staticServices.ts": [
    [
      "replace",
      "import {liveMessages as liveMediaFiles}",
      "import {providerRelay} from './providerRelay';\nimport {liveMessages as liveMediaFiles}"
    ],
    [
      "replace",
      "const cooldown=new Map<string,number>();",
      ""
    ],
    [
      "between",
      "export async function assistant(",
      "export async function staticRequest(",
      "export async function assistant(messages:any[],signal?:AbortSignal|null,options?:{maxTokens:number;requireComplete:boolean}){\n if(!Array.isArray(messages)||!messages.length||messages.length>20||messages.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>8000)||messages.reduce((n,m)=>n+m.content.length,0)>24000)throw Error('La consulta es demasiado larga.');\n const value=await providerRelay<{text?:unknown}>('assistant',{messages:messages.map(({role,content})=>({role,content})),maxTokens:options?.maxTokens??1000,requireComplete:options?.requireComplete??false},signal,30000);\n if(typeof value.text!=='string'||!value.text.trim())throw Error(neutral);\n return {text:value.text.slice(0,20000)};\n }"
    ],
    [
      "between",
      " if(path==='/api/turn')",
      " if(path==='/api/activity')",
      " if(path==='/api/turn'){const value=await providerRelay<{iceServers?:unknown}>('turn',{},options.signal,15000);const servers=value.iceServers;if(!Array.isArray(servers)||!servers.length)throw Error('Conexión no disponible.');return result({iceServers:servers});}"
    ]
  ],
  "VoiceTranscript.tsx": [
    [
      "replace",
      "import config from '../public-services.json';",
      "import {providerRelay,encodeAudio} from './providerRelay';"
    ],
    [
      "between",
      "export async function transcribeAudio(",
      "export function VoiceTranscriptDialog(",
      "export async function transcribeAudio(src:string,language:string,signal:AbortSignal){\n if(!auth.currentUser)throw Error('Inicia sesión para continuar.');if(!['','es','en','pt','fr','de','it'].includes(language))throw Error('Selecciona un idioma válido.');\n const audio=await fetch(src,{signal});if(!audio.ok)throw Error('No se pudo cargar el audio.');const blob=await audio.blob();if(!blob.size||blob.size>20*1024**2)throw Error('El audio debe ocupar hasta 20 MB.');\n const mimeType=blob.type.split(';')[0]||'audio/webm';\n if(!/^(audio|video)\\/[a-zA-Z0-9.+_-]+$/.test(mimeType))throw Error('El formato del audio no es compatible.');\n const audioBase64=await encodeAudio(blob,signal);\n const result=await providerRelay<{text?:unknown}>('transcribe',{audioBase64,mimeType,language},signal,65000);\n if(typeof result.text!=='string'||result.text.length>50000)throw Error('No se obtuvo una transcripción válida.');\n return result.text.trim()||'No se detectó voz en este audio.';\n }"
    ]
  ],
  "aiImages.ts": [
    [
      "between",
      "import services from '../public-services.json';",
      "function database(uid:string)",
      "import {providerRelay,providerRelayReady,decodeRelayImage} from './providerRelay';\n export const imageCreationReady=providerRelayReady;\n export async function createAIImage(prompt:string,signal:AbortSignal){\n  if(!providerRelayReady())throw Error('La creación de imágenes todavía no está disponible.');\n  if(signal.aborted)throw new DOMException('Detenido','AbortError');\n  const value=await providerRelay<{mimeType?:unknown;base64?:unknown}>('image',{prompt:prompt.trim().slice(0,600)},signal,120000);\n  if(signal.aborted)throw new DOMException('Detenido','AbortError');\n  return decodeRelayImage(value);\n }"
    ]
  ]
};
for(const file of ['relayCore.ts','providerRelay.ts'])fs.copyFileSync(path.join(here,file),path.join(features,file));
for(const [file,changes] of Object.entries(replacements)){
 const full=path.join(features,file);let source=fs.readFileSync(full,'utf8');
 for(const [kind,from,to,value] of changes){
  const start=source.indexOf(from);if(start<0)throw Error('No coincide proveedor: '+from.slice(0,80));
  if(kind==='replace')source=source.replace(from,to);
  else if(kind==='between'){const end=source.indexOf(to,start+1);if(end<0)throw Error('No coincide proveedor: '+to);source=source.slice(0,start)+value+'\n'+source.slice(end);}
 }
 for(const blocked of ['api.groq.com','openrouter.ai/api','gen.pollinations.ai','config.groq','config.openrouter','pollinationsKey'])if(source.includes(blocked))throw Error('Quedó un proveedor privado en '+file);
 fs.writeFileSync(full,source);
}
