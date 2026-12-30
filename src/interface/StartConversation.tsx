import {useState} from 'react';
import {MessageSquarePlus,NotebookPen,Link2,Sparkles,Check} from 'lucide-react';
import {copyText} from '../features/copyText';

export default function StartConversation({onNotes}:{onNotes:()=>Promise<unknown>}){
 const [feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false);
 const navigate=(detail:string)=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail}));
 const notes=async()=>{
  setBusy(true);setFeedback('');
  try{await onNotes();}catch{setFeedback('No se pudo abrir tu chat. Comprueba la conexión.');}finally{setBusy(false);}
 };
 const invite=async()=>{
  try{await copyText(location.origin);setFeedback('Enlace de invitación copiado.');}
  catch{setFeedback('Copia este enlace para invitar a alguien: '+location.origin);}
 };
 return <section className="start-conversation">
  <img src="/nexus-welcome.svg" width="228" height="158" alt=""/>
  <h1>Nexus Chat</h1>
  <p>Elige un chat o inicia una conversación.</p>
  <button className="start-primary" onClick={()=>navigate('contacts')}><MessageSquarePlus/>Nuevo chat</button>
  <div className="start-shortcuts">
   <button disabled={busy} onClick={notes}><span><NotebookPen/></span>{busy?'Abriendo…':'Mis notas'}</button>
   <button onClick={invite}><span>{feedback.startsWith('Enlace')?<Check/>:<Link2/>}</span>Invitar</button>
   <button className="nexus-ai-entry" onClick={()=>navigate('assistant')}><span><Sparkles/></span>Nexus AI</button>
  </div>
  <small role="status">{feedback}</small>
 </section>;
}
