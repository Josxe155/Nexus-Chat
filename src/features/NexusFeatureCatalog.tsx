import {useState} from 'react';
import {ArrowLeft,AudioLines,Bot,CalendarClock,ChevronRight,FileText,Gift,Heart,Image,Link,MapPin,MessageCircle,Palette,Search,Star,Store,Users,Folder,Shield,Sparkles,Handshake,Bookmark,Video,User,Lightbulb,Sticker,Cloud,Clock,ArrowRight} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import type {UserProfile,Chat} from '../types';
import {avatar} from './avatar';
import {copyText} from './copyText';
import {addGiftDraft} from './giftDraft';
import './nexus-feature-catalog.css';

type Props={page:string;user:UserProfile;contacts:UserProfile[];chats:Chat[];go:(next:string)=>void;onSelectChat:(id:string)=>void;onContact:(uid:string)=>Promise<void>};
type Item={title:string;detail:string;icon:LucideIcon;action?:()=>void};
const navigate=(detail:string|{screen:string;filter:string})=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail}));
const gifts=[['🎁','Sorpresa'],['💝','Con cariño'],['🧸','Abrazo'],['🌹','Una rosa'],['🎂','Feliz cumpleaños'],['🌟','Brilla'],['🎉','Celebración'],['🍀','Buena suerte'],['💐','Flores']] as const;

function Hero({icon:Icon,title,detail,tone='violet'}:{icon:LucideIcon;title:string;detail:string;tone?:string}){return <header className={'nfc-hero nfc-'+tone}><div className="nfc-art" aria-hidden="true"><span className="nfc-spark s1">✦</span><span className="nfc-spark s2">✧</span><span className="nfc-spark s3">✦</span><span className="nfc-spark s4">✦</span><span className="nfc-spark s5">✧</span><span className="nfc-emblem"><Icon size={74} strokeWidth={1.55}/></span></div><h2>{title}</h2><p>{detail}</p></header>}
function Rows({title,items}:{title?:string;items:Item[]}){return <section className="nfc-card">{title&&<h3>{title}</h3>}{items.map(({title,detail,icon:Icon,action},i)=><div className="nfc-row" key={title}>{action?<button type="button" onClick={action}><span className={'nfc-icon hue-'+i%7}><Icon size={22}/></span><span className="nfc-label"><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={19}/></button>:<div className="nfc-static"><span className={'nfc-icon hue-'+i%7}><Icon size={22}/></span><span className="nfc-label"><strong>{title}</strong><small>{detail}</small></span></div>}</div>)}</section>}
export default function NexusFeatureCatalog({page,user,contacts,chats,go,onSelectChat,onContact}:Props){
 const [recipient,setRecipient]=useState<UserProfile|null>(null),[search,setSearch]=useState(''),[selection,setSelection]=useState<(typeof gifts)[number]|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[affiliate,setAffiliate]=useState(false);
 const destination=(person:UserProfile)=>chats.find(c=>(!c.kind||c.kind==='direct')&&!c.moderationRemoved&&c.participants.includes(user.uid)&&c.participants.includes(person.uid)&&(person.uid!==user.uid||c.participants.every(id=>id===user.uid)));
 const people=[...contacts].filter(p=>p.uid!==user.uid&&!p.moderationRemoved).sort((a,b)=>(destination(b)?.lastMessage?.timestamp||0)-(destination(a)?.lastMessage?.timestamp||0)||a.nombre.localeCompare(b.nombre,'es'));
 const includes=(p:UserProfile)=>(p.nombre+' '+p.username).toLowerCase().includes(search.trim().toLowerCase());
 const giftText=selection?selection[0]+(message.trim()?' '+message.trim():''):'';
 async function prepare(){if(!recipient||!giftText||busy)return;setBusy(true);setError('');try{const chat=destination(recipient);if(chat){addGiftDraft(user.uid,chat.id,giftText);onSelectChat(chat.id);}else{await copyText(giftText);await onContact(recipient.uid)} }catch(error){setError(error instanceof Error&&error.message.startsWith('El borrador está lleno.')?error.message:'No pudimos preparar el chat. Inténtalo de nuevo.')}finally{setBusy(false)}}
 const select=(p:UserProfile)=>{setRecipient(p);setSelection(null);setMessage('');setError('')};
 const present=(label:string,detail:string,icon:LucideIcon,next:string):Item=>({title:label,detail,icon,action:()=>go(next)});
 let content;
 if(page==='freeFeatures'||page==='nexusFunctions')content=<>
 <Hero icon={page==='freeFeatures'?Star:Lightbulb} title={page==='freeFeatures'?'Funciones gratuitas de Nexus':'Funciones de Nexus'} detail="Explora las herramientas disponibles sin contratar una suscripción."/>
 <div className="nfc-banner"><Sparkles size={24}/><span><strong>Acceso gratuito</strong><small>Sin planes de pago ni renovación.</small></span></div>
 <Rows title="Personalización y herramientas" items={[
 present('Colores y temas','Personaliza los chats y su apariencia.',Palette,'appearance'),
 present('Carpetas de chats','Organiza conversaciones y grupos.',Folder,'lists'),
 present('Transcripción de voz','Configura las transcripciones disponibles.',AudioLines,'voiceTranscripts'),
 present('Calidad multimedia','Gestiona descargas y almacenamiento.',Cloud,'storage'),
 {title:'Historias y canales',detail:'Crea y comparte publicaciones.',icon:Video,action:()=>navigate('status')},
 {title:'Comunidades',detail:'Reúne tus grupos.',icon:Users,action:()=>navigate('communities')},
 {title:'Mensajes destacados',detail:'Encuentra mensajes marcados.',icon:Bookmark,action:()=>navigate('starred')},
 {title:'Contenido multimedia',detail:'Explora los archivos de tus chats.',icon:Image,action:()=>navigate('library')},
 {title:'Nexus Assistant',detail:'Consulta al asistente de IA disponible.',icon:Bot,action:()=>navigate('assistant')},
 present('Privacidad y seguridad','Controla quién puede consultar tu información.',Shield,'privacy'),
 present('Accesibilidad','Ajusta contraste y movimiento.',Heart,'accessibility'),
 present('Eventos','Revisa llamadas y eventos.',CalendarClock,'events'),
 present('Invitar amigos','Comparte tu acceso a Nexus.',Link,'invite'),
 present('Ayuda','Encuentra respuestas y recursos.',MessageCircle,'helpCenter'),
 ]}/>
 {page==='nexusFunctions'&&<Rows title="Administrar chats" items={[{title:'Chats archivados',detail:'Consulta tus conversaciones archivadas.',icon:Folder,action:()=>navigate('archived')},{title:'Marcar todos como leídos',detail:'Usa la acción de organización de chats.',icon:MessageCircle,action:()=>navigate('markAll')},present('Acerca de la web','Versión y actualizaciones.',FileText,'aboutWeb'),present('Apariencia','Personalización gratuita.',Palette,'appAppearance')]}/>}{page==='nexusFunctions'&&<Rows title="Filtros de chats" items={([['Todos','all'],['No leídos','unread'],['Favoritos','favorites'],['Grupos','groups']] as const).map(([title,filter])=>({title,detail:'Ver lista filtrada',icon:Folder,action:()=>navigate({screen:'filter',filter})}))}/>}
 <p className="nfc-note">Los coleccionables, la traducción automática de chats completos y los límites de otros servicios no forman parte de estas herramientas.</p>
 </>;
 else if(page==='nexusStars')content=affiliate?<><button className="nfc-return" onClick={()=>setAffiliate(false)}><ArrowLeft size={20}/> Estrellas de Nexus</button><Hero icon={Handshake} title="Programas de afiliados" detail="Nexus no ofrece todavía programas de afiliación ni comisiones."/><Rows items={[{title:'Sin programa de afiliados activo',detail:'No hay miniaplicaciones asociadas, ingresos ni enlaces de referidos.',icon:Shield}]}/><button className="nfc-primary" onClick={()=>setAffiliate(false)}>Volver</button></>:<>
 <Hero icon={Star} tone="gold" title="Estrellas de Nexus" detail="Las estrellas son una función que aún no está disponible en Nexus. No hay compras ni créditos."/>
 <div className="nfc-card nfc-stars-card"><Star size={34}/><h3>Sin monedero activo</h3><p>No necesitas recargar ni comprar estrellas para utilizar Nexus Chat.</p><button className="nfc-primary" onClick={()=>go('freeFeatures')}>Explorar funciones gratuitas</button></div>
 <Rows items={[{title:'Enviar un regalo gratuito',detail:'Prepara un emoji o saludo para un contacto.',icon:Gift,action:()=>go('nexusGift')},{title:'Programas de afiliados',detail:'Consulta la disponibilidad.',icon:Handshake,action:()=>setAffiliate(true)}]}/></>;
 else if(page==='nexusBusiness')content=<><Hero icon={Store} title="Nexus Business" detail="Organiza tus conversaciones y presenta tu actividad con las herramientas gratuitas disponibles."/>
 <Rows title="Herramientas disponibles" items={[present('Perfil','Presenta tu actividad con tu nombre, usuario y biografía.',User,'profile'),present('Carpetas de chats','Clasifica conversaciones.',Folder,'lists'),{title:'Historias y canales',detail:'Comparte publicaciones con tu audiencia.',icon:MessageCircle,action:()=>navigate('status')},present('Invitar amigos','Comparte una invitación a Nexus.',Link,'invite')]}/>
 <Rows title="Aún no disponibles" items={[{title:'Ubicación y horario comercial',detail:'Requieren configuración empresarial propia.',icon:MapPin},{title:'Respuestas rápidas',detail:'No hay automatización comercial instalada.',icon:MessageCircle},{title:'Mensajes de bienvenida y ausencia',detail:'No se envían respuestas automáticas.',icon:Clock},{title:'Página de inicio comercial',detail:'El perfil no incorpora una portada de negocio independiente.',icon:Store},{title:'Chatbots empresariales',detail:'Nexus Assistant es un asistente de consulta, no un bot que responda en tu nombre.',icon:Bot}]}/>
 </>;
 else content=recipient?<><button className="nfc-return" onClick={()=>setRecipient(null)}><ArrowLeft size={20}/> Elegir contacto</button><header className="nfc-gift-head"><img src={avatar(recipient.foto)} alt=""/><h2>{recipient.nombre}</h2><p>Envía un regalo simbólico en tu conversación. No cuesta dinero.</p></header><section className="nfc-gift-grid" aria-label="Regalos gratuitos">{gifts.map(gift=><button key={gift[0]} aria-pressed={selection===gift} onClick={()=>setSelection(gift)}><span aria-hidden="true">{gift[0]}</span><strong>{gift[1]}</strong><small>Gratis</small></button>)}</section><section className="nfc-card nfc-gift-preview"><h3>Tu regalo</h3><p>{selection?giftText:'Selecciona un regalo para continuar.'}</p><label>Mensaje opcional<textarea rows={3} maxLength={500} placeholder="Añade un saludo" value={message} onChange={e=>setMessage(e.target.value)}/></label><p className="nfc-note">{destination(recipient)?'Se añadirá a tu borrador existente y podrás enviarlo tú.':'Se copiará al portapapeles y se abrirá el chat para que lo pegues.'}</p><button className="nfc-primary" disabled={!selection||busy} onClick={()=>void prepare()}>{destination(recipient)?'Preparar borrador':'Copiar y abrir chat'} <ArrowRight size={18}/></button>{error&&<p role="alert">{error}</p>}</section></>:<>
 <Hero icon={Gift} title="Enviar un regalo" detail="Elige a una persona y prepara un saludo o regalo de emoji gratuito. El catálogo de regalos coleccionables no está disponible."/>
 <label className="nfc-search"><Search size={19}/><input type="search" placeholder="Elegir contacto" aria-label="Elegir contacto" value={search} onChange={e=>setSearch(e.target.value)}/></label>
 {includes(user)&&<section className="nfc-card"><h3>Este eres tú</h3><button className="nfc-contact" onClick={()=>select(user)}><img src={avatar(user.foto)} alt=""/><span><strong>{user.nombre}</strong><small>Prepara un saludo para ti</small></span><ChevronRight/></button></section>}
 <section className="nfc-card"><h3>Tus contactos</h3>{people.filter(includes).map(person=><button key={person.uid} className="nfc-contact" onClick={()=>select(person)}><img src={avatar(person.foto)} alt=""/><span><strong>{person.nombre}</strong><small>{person.username?'@'+person.username:'Contacto de Nexus'}</small></span><ChevronRight/></button>)}{!people.filter(includes).length&&<p className="nfc-note">No hay contactos que coincidan.</p>}</section>
 </>;
 return <div className="nfc-catalog">{content}</div>;
}
