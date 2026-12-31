import {isAssistantConfirmation,latestAssistantProposal,simpleConfirmationText,confirmationProposals as proposals} from './assistantConfirmation';
import {draftError,limitAnswer} from './assistantLimits';
import {useEffect,useRef,useState} from 'react';
import {Send,Sparkles,Square} from 'lucide-react';
import type {Firestore} from 'firebase/firestore';
import type {Database} from 'firebase/database';
import type {User} from 'firebase/auth';
import {createAssistantActions,type AssistantAction} from './assistantActions';
import {createDashboardReader} from './aiReads';
import {createAssistantMediaReader} from './assistantMedia';
import {localAdminCommand,localToolsHelp,formatLocalToolResult,LOCAL_READ_TOOLS} from './localAdminTools';
import {loadAssistantHistory,saveAssistantHistory,assistantAnchorValid,historyKey,clearAssistantHistory,searchAssistantHistory,type StoredTurn} from './assistantHistory';
import {SpeakAnswer} from './dashboardSpeech';
import TransientNotice from './TransientNotice';
import {verifyDashboardAccess} from './session';
import {loadOverview,type OverviewSnapshot} from './Overview';
import {requiresOverview} from './safeAdminAssistant';
import {contextualAdminCommand,userDirectoryResult} from './adminConversation';
import {parseMessageEditCommand} from './messageEditCommand';
import {editMessageByCommand} from './editMessage';
import RichText from '../features/RichText';

export default function DashboardAI({db,rtdb,user,snapshot}:{db:Firestore;rtdb:Database;user:User;snapshot?:OverviewSnapshot}){
 const [question,setQuestion]=useState(''),[error,setError]=useState('');
 const [turns,setTurns]=useState<StoredTurn[]>([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[committing,setCommitting]=useState(false);
 const request=useRef<AbortController|null>(null),storageFailed=useRef(false),historyOwner=useRef('');
 const bottom=useRef<HTMLDivElement|null>(null);
 const [preview,setPreview]=useState<{url:string;mime:string;name:string;turn:number}>();
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
 useEffect(()=>{setPreview(undefined);},[user.uid]);
 const answer=[...turns].reverse().find(turn=>turn.answer)?.answer||'';
 useEffect(()=>{let live=true;const load=async()=>{setReady(false);storageFailed.current=false;try{const history=await loadAssistantHistory(user.uid);if(live){historyOwner.current=user.uid;setTurns(history);}}catch{if(live){setTurns([]);setError('No se pudo abrir el historial local. Esta conversación permanecerá solo durante la sesión.');storageFailed.current=true;}}finally{if(live)setReady(true);}};void load();const clear=()=>{request.current?.abort();void load();};const focus=()=>{void assistantAnchorValid().then(valid=>{if(live&&!valid)clear();});};const storage=(event:StorageEvent)=>{if(event.newValue===null&&(event.key===null||event.key===historyKey(user.uid)))clear();};window.addEventListener('nexus:assistant-history-cleared',clear);window.addEventListener('focus',focus);window.addEventListener('storage',storage);return()=>{live=false;window.removeEventListener('nexus:assistant-history-cleared',clear);window.removeEventListener('focus',focus);window.removeEventListener('storage',storage);};},[user.uid]);
 useEffect(()=>{if(!ready||storageFailed.current||historyOwner.current!==user.uid)return;try{saveAssistantHistory(user.uid,turns);}catch{storageFailed.current=true;setError('No se pudo guardar el historial local. Revisa el espacio y los permisos del navegador.');}},[turns,ready,user.uid]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});},[turns,busy]);
 useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
 async function ask(){
  if(request.current||!question.trim()||!ready)return;
  const invalid=draftError(question);if(invalid){setError(invalid);return;}
  const prompt=question.trim();setPreview(undefined);
  if(/^(?:borra|elimina|vac[ií]a|limpia)\s+(?:(?:el|este)\s+)?(?:historial|conversaci[oó]n)(?:\s+local)?(?:\s+(?:de\s+Nexus\s+Assistant|del\s+asistente))?\s*[.!]?$/iu.test(prompt)){clearAssistantHistory(user.uid);setQuestion('');return;}
  const controller=new AbortController();request.current=controller;
  const timer=setTimeout(()=>controller.abort('timeout'),600000);const index=turns.length,plans:AssistantAction[]=[];
  const complete=(text:string,actions:AssistantAction[]=plans)=>setTurns(previous=>previous.map((turn,i)=>i===index?{...turn,answer:limitAnswer(simpleConfirmationText(text)).text,...(actions.length?{actions}:{} )}:turn));
  const commit=()=>{clearTimeout(timer);setCommitting(true);};
  setTurns(previous=>[...previous,{question:prompt,answer:'',at:Date.now()}]);setQuestion('');setBusy(true);setError('');
  try{
   if(!await verifyDashboardAccess(user,db))throw Error('Tu acceso de administración ya no está disponible.');
   const actions=createAssistantActions(db,rtdb,user,plan=>plans.push(plan));
   if(/^(?:CONFIRMAR|LIMPIAR AHORA)\s+[a-f0-9-]{36}$/iu.test(prompt))throw Error('Ahora solo necesitas escribir CONFIRMAR para la última propuesta.');
   if(isAssistantConfirmation(prompt)){
    const action=latestAssistantProposal(turns,user.uid);
    complete(await actions.execute(action,controller.signal,commit));
    setTurns(previous=>previous.map(turn=>({...turn,...(turn.actions?{actions:(turn.actions as AssistantAction[]).map(plan=>plan.id===action.id?{...plan,executedAt:Date.now()}:plan)}:{})})));return;
   }
   const command=parseMessageEditCommand(prompt);
   if(command){complete(await editMessageByCommand(db,user,command,controller.signal,commit));return;}
   if(/^(?:(?:muestra|lista|dime|cuales son|cuáles son)\s+(?:las\s+)?)?(?:herramientas|funciones|comandos|ayuda)[.!?]?$/iu.test(prompt)){complete(localToolsHelp());return;}
   const local=contextualAdminCommand(prompt,turns)||localAdminCommand(prompt);
   if(local){
    if(local.name==='inspect_media'){
     const readMedia=createAssistantMediaReader(db,rtdb,user),media=await readMedia(local.args,controller.signal);
     const part=media.parts[0]?.inlineData;
     if(part){const bytes=Uint8Array.from(atob(part.data),c=>c.charCodeAt(0));controller.signal.throwIfAborted();setPreview({url:URL.createObjectURL(new Blob([bytes],{type:part.mimeType})),mime:part.mimeType,name:String(media.result.name||'Archivo'),turn:index});}
     complete(formatLocalToolResult(media.result)+(part?'\n\nEl contenido está disponible en la vista previa local. No se envió a ningún servicio de IA.':''));return;
    }
    if(local.name==='search_local_history'){complete(formatLocalToolResult(searchAssistantHistory(turns,local.args)));return;}
    if((LOCAL_READ_TOOLS as readonly string[]).includes(local.name)){const read=createDashboardReader(db,rtdb,user);const value=await read(local.name,local.args,controller.signal);complete(local.view==='userNames'?userDirectoryResult(value):formatLocalToolResult(value));return;}
    const result=await actions.prepare(local.name,local.args,controller.signal);
    if(local.name==='navigate_dashboard'){complete('Se abrió la pantalla solicitada.');return;}
    complete('Cambio preparado. No se ejecutó todavía.'+proposals(plans));return;
   }
   const {askDashboardAI}=await import('./askDashboardAI');
   let current=snapshot;if(!current&&requiresOverview(prompt)){const metrics=await loadOverview(db,rtdb,controller.signal,()=>{});current={metrics,updatedAt:Date.now(),asOf:Date.now()};}
   const result=await askDashboardAI(prompt,current,controller.signal,turns);
   if(!controller.signal.aborted)complete(result.text);

  }catch(failure){if(request.current===controller){if(plans.length)complete('Se prepararon los siguientes cambios. Aún no se han ejecutado.'+proposals(plans));setQuestion(prompt);setError(controller.signal.reason==='timeout'?'La consulta tardó demasiado. Puedes volver a intentarlo.':controller.signal.aborted?'Consulta cancelada.':failure instanceof Error?failure.message:'No se pudo completar la consulta.');}}
  finally{clearTimeout(timer);if(request.current===controller){request.current=null;setBusy(false);setCommitting(false);}}
 }
 return <section className="dashboard-ai dashboard-chat">
  <header className="dashboard-chat-header"><Sparkles size={20}/><div><h2>Nexus Assistant</h2><small>Administración de Nexus Chat</small></div></header>
  <div className="dashboard-ai-transcript" role="log" aria-label="Conversación de Nexus Assistant" aria-live="polite">
   {!ready?<p>Cargando historial local…</p>:!turns.length&&<div className="dashboard-chat-welcome"><Sparkles size={36}/><h3>¿En qué te ayudo?</h3><p>Consulta o administra los datos de Nexus Chat y analiza estadísticas. También puedes hacer preguntas generales. No incluyas datos privados en preguntas generales.</p></div>}
   {turns.map((turn,index)=><article key={index} className="dashboard-ai-turn"><div className="dashboard-ai-user-message"><RichText text={turn.question}/></div>{turn.answer&&<div className="report-preview" aria-label="Respuesta de Nexus Assistant"><strong>Nexus Assistant</strong><RichText text={simpleConfirmationText(turn.answer)}/>{preview?.turn===index&&<div className="assistant-media-preview">{preview.mime.startsWith('image/')?<img src={preview.url} alt="Vista previa del archivo" style={{maxWidth:'100%',maxHeight:360}}/>:preview.mime.startsWith('audio/')?<audio src={preview.url} controls preload="metadata"/>:preview.mime.startsWith('video/')?<video src={preview.url} controls preload="metadata" style={{maxWidth:'100%',maxHeight:360}}/>:null}<a href={preview.url} download={preview.name}>Descargar archivo</a></div>}</div>}</article>)}
   {busy&&<p className="assistant-working" role="status">{committing?'Ejecutando la acción…':'Nexus Assistant está trabajando…'}</p>}
   <div ref={bottom}/>
  </div>
  <form className="dashboard-ai-composer" aria-label="Escribir una consulta" onSubmit={event=>{event.preventDefault();void ask();}}>
   <TransientNotice message={error} onClose={()=>setError('')}/>
   <SpeakAnswer text={simpleConfirmationText(answer)} compact/>
   <textarea aria-label="Escribe un mensaje" rows={1} value={question} disabled={busy||!ready} onChange={event=>{setQuestion(event.target.value);const invalid=draftError(event.target.value);if(invalid)setError(invalid);}} placeholder="Escribe un mensaje" title="Hasta 500 líneas. Usa Mayús + Intro para un salto de línea." onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void ask();}}}/>
   {busy?<button type="button" className="dashboard-ai-composer-icon" disabled={committing} onClick={()=>request.current?.abort()} aria-label="Cancelar consulta"><Square size={18}/></button>:<button type="submit" className="dashboard-ai-composer-icon" disabled={!ready||!question.trim()||!!draftError(question)} aria-label="Enviar consulta"><Send size={18}/></button>}
  </form>
 </section>;
}
