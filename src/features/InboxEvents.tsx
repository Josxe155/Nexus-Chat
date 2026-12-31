import {useState} from 'react';
import {CalendarDays,CalendarPlus,Check,Copy,Search} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';
import CallHistory from './CallHistory';
import {copyText} from './copyText';
import {searchKey} from './phoneInboxModel';
import {avatar} from './avatar';
import type {Chat,UserProfile} from '../types';

type Props={
  user:UserProfile;users:UserProfile[];chats:Chat[];calls:any[];scheduled:any[];
  close:()=>void;create:(id:string)=>void;library:()=>void;
};
export default function InboxEvents({user,users,chats,calls,scheduled,close,create,library}:Props){
  const [filter,setFilter]=useState('all');
  const [picker,pick]=useState(false);
  const [query,search]=useState('');
  const [copied,copy]=useState('');
  const [error,report]=useState('');
  const now=new Date();
  const events=scheduled.filter(item=>item.when>=now.getTime()).sort((a,b)=>a.when-b.when);
  const targets=chats.filter(chat=>chat.kind!=='channel').map(chat=>{
    const person=users.find(u=>u.uid!==user.uid&&chat.participants.includes(u.uid));
    return {id:chat.id,name:chat.title||person?.nombre||(chat.participants.every(id=>id===user.uid)?'Tú':'Conversación'),photo:chat.kind==='group'?'':person?.foto};
  }).filter(t=>searchKey(t.name).includes(searchKey(query)));
  if(picker)return <PhoneReferencePage title="Compartir evento en…" className="nx-tools event-targets" onBack={()=>pick(false)}>
    <label className="nt-search"><Search/><input placeholder="Buscar chat" aria-label="Buscar chat" value={query} onChange={e=>search(e.target.value)}/></label>
    {targets.map(t=><button className="nt-row" key={t.id} onClick={()=>create(t.id)}><img src={avatar(t.photo)} alt=""/>{t.name}</button>)}
    {!targets.length&&<p>{query?'Sin resultados.':'Abre una conversación para poder compartir tu evento.'}</p>}
  </PhoneReferencePage>;
  return <PhoneReferencePage title="Eventos" className="phone-call-events inbox-events" onBack={close}
    footer={<button className="event-create" aria-label="Crear evento" onClick={()=>pick(true)}><CalendarPlus/></button>}>
    <nav className="phone-event-filters">{[['all','Todos'],['planned','Llamadas programadas'],['missed','Sin respuesta']].map(([id,label])=>
      <button key={id} aria-pressed={id===filter} onClick={()=>setFilter(id)}>{label}</button>)}</nav>
    {filter==='missed'?<CallHistory user={user} users={users} chats={chats} calls={calls.filter(c=>['missed','unanswered','failed'].includes(c.status))} search=""/>:<>
      {events.map(e=><article key={e.id}><CalendarDays/><span>{e.title}<small>{new Date(e.when).toLocaleString('es')}</small></span>
        <button aria-label="Copiar enlace" onClick={async()=>{try{await copyText(e.url);copy(e.id);report('')}catch{report('No se pudo copiar el enlace.')}}}>{copied===e.id?<Check/>:<Copy/>}</button></article>)}
      {!events.length&&<div className="no-events">
        <time>{now.toLocaleDateString('es',{month:'short'})}<br/>{now.getDate()}</time>
        <svg viewBox="0 0 130 108" aria-hidden="true" fill="#a7ed73" stroke="#0c2923" strokeWidth="2">
          <g transform="rotate(-10 59 50)"><rect x="27" y="13" width="72" height="72" rx="12" fill="#18ce72"/>
          <rect x="27" y="31" width="72" height="54" rx="10" fill="#eaffce"/><path d="M43 7v15M82 7v15" strokeWidth="5" strokeLinecap="round"/>
          <path d="M62 69C33 46 54 39 62 48 72 37 91 47 62 69Z" fill="#08caaa"/></g>
          <circle cx="26" cy="79" r="21" fill="#1dd876"/><path d="M26 64v15l13 7" fill="none"/>
          <path d="M102 93C58 40 143 43 116 79Z"/><circle cx="104" cy="71" r="5" fill="#153629"/>
        </svg>
        <div><strong>{filter==='planned'?'No hay llamadas programadas':'No hay eventos próximos'}</strong>
          <small>Crea un evento e invita a participantes desde un chat.</small></div>
        <button onClick={()=>pick(true)}>Crear</button>
      </div>}
      {filter==='all'&&<button className="event-library" onClick={library}>Eventos compartidos en chats</button>}
      {error&&<p role="alert">{error}</p>}
    </>}
  </PhoneReferencePage>;
}
