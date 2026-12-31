import {providerRelay} from '../features/providerRelay';
import {safeAdminAnswer} from './safeAdminAssistant';
import type {OverviewSnapshot} from './Overview';
import {publicChatPayload} from './adminPublicChat';

export async function askDashboardAI(question:string,snapshot:OverviewSnapshot|undefined,signal:AbortSignal){
 const result=await safeAdminAnswer(question,snapshot?.metrics,signal,(metrics,signal)=>providerRelay<{text?:unknown}>('geminiReport',{metrics},signal,40000));
 if(!/^(?:Hola\. )?Puedo resumir la actividad/.test(result.text))return result;
 const payload=publicChatPayload(question);
 try{
  const response=await providerRelay<{text?:unknown}>('geminiChat',payload,signal,40000);
  if(typeof response.text!=='string'||!response.text.trim()||response.text.length>12000)throw Error('Respuesta no válida');
  return {text:response.text.trim(),truncated:false};
 }catch(error){signal.throwIfAborted();return {text:'No se pudo obtener una respuesta de Nexus Assistant en este momento. Puedes intentarlo otra vez. Las consultas directas y herramientas del panel siguen disponibles.',truncated:false};}
}
