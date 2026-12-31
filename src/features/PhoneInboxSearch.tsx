import {AssistantBloom} from './InboxStories';
import {MailOpen,Image as Photo,Clapperboard,Link2,Files,AudioLines,ChartNoAxesColumn} from 'lucide-react';
import {searchKey} from './phoneInboxModel';
import {liveMessages} from './liveMessages';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,Search,X,Images,Video,Link,FileText,Headphones,ListChecks,Archive,Lock} from 'lucide-react';
import {collection,getDocs,limit,orderBy,query,startAfter,where} from 'firebase/firestore';
import {db} from '../firebase';
import type {Chat,Message,UserProfile} from '../types';
import {usePersonal,visibleMessage} from './PersonalState';
import {readableMessage} from './encryption';
import {avatar} from './avatar';
import {isChatRestricted,useRestrictionRevision,useSecretMatch} from './chatRestrictions';
import {recentSearchContacts,rememberSearchContact,clearSearchHistory} from './searchHistory';
import {SettingsDialog} from './MobileSettingsControls';
import {useMobileBack} from './useMobileBack';
import {contactActionError} from './contactMenuModel';
export default function PhoneInboxSearch({user,users,chats,onBack,onSelect,onRestricted,onAsk}:{onAsk?:(query:string)=>void;user:UserProfile;users:UserProfile[];chats:Chat[];onBack:()=>void;onSelect:(id:string)=>void;onRestricted:()=>void}){
 const [text,setText]=useState(''),[filter,setFilter]=useState('all'),[history,setHistory]=useState(()=>recentSearchContacts(user.uid)),[clear,setClear]=useState(false),[results,setResults]=useState<(Message&{name:string})[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');const personal=usePersonal(),revision=useRestrictionRevision(),secret=useSecretMatch(user.uid,text),generation=useRef(0),input=useRef<HTMLInputElement>(null);
 useMobileBack(true,()=>{if(clear)setClear(false);else onBack();},65);
 const name=(chat:Chat)=>chat.title||users.find(person=>person.uid!==user.uid&&chat.participants.includes(person.uid))?.nombre||user.nombre;
 const allowed=chats.filter(chat=>chat.kind!=='channel'&&!isChatRestricted(user.uid,chat.id)),unread=allowed.filter(chat=>((chat.unreadCount?.[user.uid]||0)>0||personal.conversations[chat.id]?.unread)&&searchKey(name(chat)).includes(searchKey(text))),people=history.map(uid=>users.find(person=>person.uid===uid)).filter((person):person is UserProfile=>!!person&&allowed.some(chat=>chat.participants.includes(person.uid))),signature=allowed.map(chat=>chat.id+':'+(chat.lastMessage?.timestamp||0)).join('|');
 const queryKey=searchKey(text);
 const localMatches=filter==='all'&&queryKey&&!secret?allowed.filter(chat=>searchKey(name(chat)).includes(queryKey)):[];
 useEffect(()=>{let live=true;const id=++generation.current;setResults([]);setBusy(false);setError('');if(secret||filter==='unread'||!text.trim()&&filter==='all')return;setBusy(true);const timer=setTimeout(()=>{void(async()=>{const found:(Message&{name:string})[]=[];for(const chat of allowed){let cursor:any;for(;;){if(!live||generation.current!==id)return;const options:any[]=[where('timestamp','>=',Math.max(chat.historyStartsAt?.[user.uid]||0,(personal.conversations[chat.id]?.clearedAt||0)+1)),orderBy('timestamp','desc'),limit(100)];if(cursor)options.push(startAfter(cursor));const snapshot=await getDocs(liveMessages(collection(db,'chats',chat.id,'messages'),...options));for(const row of snapshot.docs){const message=await readableMessage({...row.data(),id:row.id} as Message,user.uid);if(!visibleMessage({...message,chatId:chat.id} as Message,personal.conversations[chat.id],personal.flags)||message.deletedAt)continue;const type=filter==='all'||filter===message.type||filter==='links'&&/https?:\/\//.test(message.content);if(type&&(message.content+' '+(message.fileName||'')).toLocaleLowerCase().includes(text.toLocaleLowerCase()))found.push({...message,id:row.id,chatId:chat.id,name:name(chat)} as Message&{name:string});}if(snapshot.docs.length<100)break;cursor=snapshot.docs.at(-1);}}if(live&&generation.current===id)setResults(found.sort((a,b)=>b.timestamp-a.timestamp));})().catch(cause=>{if(live)setError(contactActionError(cause,'No se pudo completar la búsqueda. Comprueba tu conexión.'));}).finally(()=>{if(live&&generation.current===id)setBusy(false);});},400);return()=>{live=false;clearTimeout(timer);};},[user.uid,text,filter,secret,signature,revision,personal.loaded,JSON.stringify(personal.conversations),JSON.stringify(personal.flags)]);
 useEffect(()=>{if(!error)return;const timer=setTimeout(()=>setError(''),3000);return()=>clearTimeout(timer);},[error]);
 function chooseChat(id:string,person?:string){if(person)rememberSearchContact(user.uid,person);onSelect(id);}
 const canAsk=onAsk&&!secret&&filter==='all'&&!!text.trim()&&text.trim().length<=8000;
 return createPortal(<section className="phone-inbox-search" role="dialog" aria-modal="true" aria-label="Buscar en Nexus Chat"><header><div><button aria-label="Cerrar búsqueda" onClick={onBack}><ArrowLeft/></button>{filter!=='all'&&<button className="phone-search-chip" onClick={()=>setFilter('all')}>{filter==='unread'?'No leídos':{image:'Fotos',video:'Videos',links:'Enlaces',document:'Documentos',audio:'Audio',poll:'Encuestas'}[filter]}</button>}<input ref={input} autoFocus aria-label="Buscar en Nexus Chat" placeholder={filter==='all'?onAsk?'Preguntar a Nexus AI o buscar':'Buscar chats y mensajes':'Buscar…'} value={text} onChange={event=>setText(event.target.value)}/>{(text||filter!=='all')&&<button aria-label="Borrar búsqueda" onClick={()=>{setText('');setFilter('all');input.current?.focus();}}><X size={20}/></button>}{canAsk&&<button className="search-ai" aria-label="Preguntar a Nexus AI" onClick={()=>onAsk(text.trim())}><AssistantBloom/>Preguntar</button>}</div></header>{filter==='all'&&!secret&&<nav aria-label="Filtros de búsqueda">{[['unread','No leídos',MailOpen],['image','Fotos',Photo],['video','Videos',Clapperboard],['links','Enlaces',Link2],['document','Documentos',Files],['audio','Audio',AudioLines],['poll','Encuestas',ChartNoAxesColumn]].map(([id,label,Icon]:any)=><button key={id} onClick={()=>setFilter(id)}><Icon size={17}/><span>{label}</span></button>)}</nav>}
 <main>{secret?<button className="phone-ref-row" onClick={onRestricted}><Lock size={20}/><strong>Chats restringidos</strong></button>:!text.trim()&&filter==='all'?<>{!people.length&&<p className="phone-search-empty">Busca por nombre, grupo o mensaje, o elige un filtro.</p>}{!!people.length&&<div className="phone-search-recents-heading"><h3>Búsquedas recientes</h3>{history.length>0&&<button onClick={()=>setClear(true)}>Eliminar todo</button>}</div>}<div className="phone-search-recents">{people.map(person=>{const chat=allowed.find(chat=>chat.kind!=='group'&&chat.participants.includes(person.uid));return chat&&<button key={person.uid} onClick={()=>chooseChat(chat.id,person.uid)}><img src={avatar(person.foto)} alt=""/><small>{person.nombre}</small></button>;})}</div></>:filter==='unread'?<>{unread.map(chat=>{const person=users.find(person=>person.uid!==user.uid&&chat.participants.includes(person.uid));return <button className="phone-ref-person" key={chat.id} onClick={()=>chooseChat(chat.id,person?.uid)}><img src={avatar(person?.foto)} alt=""/><span><strong>{name(chat)}</strong><small>{chat.lastMessage?.content}</small></span></button>;})}{!unread.length&&<p className="phone-search-empty">No se encontraron resultados.</p>}</>:<>
 {localMatches.length>0&&<section className="inbox-matches" aria-label="Chats">
  <h3>Chats</h3>
  {localMatches.map(chat=>{
   const person=chat.kind==='group'?undefined:users.find(u=>u.uid!==user.uid&&chat.participants.includes(u.uid));
   return <button type="button" key={chat.id} onClick={()=>chooseChat(chat.id,person?.uid)}>
    <img src={avatar(person?.foto)} alt="" referrerPolicy="no-referrer"/>
    <span>{name(chat)}</span>
   </button>;
  })}
 </section>}
 {results.length>0&&<h3 className="inbox-message-heading">Mensajes</h3>}
 {results.map(message=><button className="phone-search-result" key={message.chatId+'~'+message.id} onClick={()=>{sessionStorage.setItem('nexus-jump-message',JSON.stringify({chatId:message.chatId,messageId:message.id}));const chat=allowed.find(chat=>chat.id===message.chatId);chooseChat(message.chatId,chat?.participants.find(uid=>uid!==user.uid));}}><strong>{message.name}</strong><span>{message.content||message.fileName||'Archivo'}</span><small>{new Date(message.timestamp).toLocaleDateString('es')}</small></button>)}{busy?<p className="phone-search-empty" role="status">Buscando…</p>:!results.length&&!localMatches.length&&!error&&<p className="phone-search-empty">No se encontraron resultados.</p>}</>}{error&&<p className="phone-ref-error" role="alert">{error}</p>}</main>
 {clear&&<SettingsDialog title="¿Quieres eliminar el historial de búsqueda?" onClose={()=>setClear(false)} actions={<><button onClick={()=>setClear(false)}>Cancelar</button><button onClick={()=>{clearSearchHistory(user.uid);setHistory([]);setClear(false);}}>Eliminar</button></>}><p>No podrás deshacer esta acción.</p></SettingsDialog>}
 </section>,document.body);
}
