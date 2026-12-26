import {FileText,Mail,Sparkles,UserPlus} from 'lucide-react';
import {useState} from 'react';
export default function WorkspaceWelcome({onSendDocument}:{onSendDocument:()=>void}) {
 const [feedback,setFeedback]=useState('');
 const navigate=(detail:string)=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail}));
 const invite=async()=>{try{await navigator.clipboard.writeText(location.origin);setFeedback('Enlace de invitación copiado');}catch{setFeedback('No se pudo copiar el enlace.');}};
 return <section className="workspace-empty" aria-label="Inicio de conversaciones"><span className="empty-mark"><img src="/nexus-icon.svg?v=4" width="76" height="76" alt=""/></span><h1>Selecciona una conversación</h1><p>Elige un chat o busca un contacto para empezar.</p><div className="desktop-welcome-actions"><button onClick={onSendDocument}><span><FileText size={23}/></span>Enviar documento</button><button data-welcome-action="contact" onClick={()=>navigate('contacts')}><span><UserPlus size={23}/></span>Añadir contacto</button><button data-welcome-action="invite" onClick={()=>void invite()}><span><Mail size={23}/></span>Invitar a un amigo</button><button className="nexus-ai-entry" onClick={()=>navigate('assistant')}><span className="nexus-ai-mark"><Sparkles size={23}/></span>Pregúntale a Nexus AI</button></div>{feedback&&<p role="status">{feedback}</p>}<span className="empty-footnote">Sin tarjeta SIM. Solo internet.</span></section>;
}
