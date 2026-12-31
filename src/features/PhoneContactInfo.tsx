import {OfferButton} from './PhoneOptions';
import {liveMessages} from './liveMessages';
import {isChatRestricted} from './chatRestrictions';
import PhoneNewGroup from './PhoneNewGroup';
import {searchKey} from './phoneInboxModel';
import {useEffect,useState,useLayoutEffect,useRef} from 'react';
import {ArrowLeft,ArrowDownWideNarrow,Bell,Bookmark,Check,Clock,FileText,Flag,Folder,Headphones,Heart,Palette,Images,ListPlus,Lock,Pencil,Phone,Search,Shield,Trash2,Users,Video} from 'lucide-react';
import {doc,updateDoc,collection,arrayRemove,arrayUnion,setDoc,where,onSnapshot,orderBy} from 'firebase/firestore';
import {db} from '../firebase';
import type {Chat,Message,UserProfile} from '../types';
import {avatar} from './avatar';
import {usePersonal,changeConversation,visibleMessage} from './PersonalState';
import {isOneTimeMedia} from './viewOnce';
import {readMedia,removeLoadedChatMedia,localMediaKeys} from './mediaCache';
import {SettingsDialog} from './MobileSettingsControls';
import {useMobileBack} from './useMobileBack';
import EncryptionPanel from './EncryptionPanel';
import RichText from './RichText';
import './phone-contact-reference.css';
const size=(bytes:number)=>bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.round(bytes/1024)+' kB';
export default function PhoneContactInfo({chat,user,person,users,chats,messages,name,photo,onClose,onFiles,onEdit,onPhoto,onCall,onAction}:{chat:Chat;user:UserProfile;person?:Partial<UserProfile>;users:UserProfile[];chats:Chat[];messages:Message[];name:string;photo:string;onClose:()=>void;onFiles:()=>void;onEdit:()=>void;onPhoto:()=>void;onCall:(video:boolean)=>void;onAction:(action:string)=>void}){
 const [keptRecords,setKeptRecords]=useState<Message[]|null>(null);
 const [page,setPage]=useState('info'),[sort,setSort]=useState('size'),[sortOpen,setSortOpen]=useState(false),[selected,setSelected]=useState<string[]>([]),[cached,setCached]=useState<Set<string>>(new Set()),[search,setSearch]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);const personal=usePersonal(),muted=(personal.conversations[chat.id]?.mutedUntil||0)>Date.now(),favorite=!!personal.conversations[chat.id]?.favorite;
 const scroll=useRef<HTMLDivElement>(null),offset=useRef(0);
 const [confirmRemoval,setConfirmRemoval]=useState(false),[hidden,setHidden]=useState<boolean|null|'offline'>(null);
 const contactId=person?.uid;
 const canGroup=contactId&&contactId!==user.uid&&user.privacy?.contactIds?.includes(contactId)&&!user.privacy?.blockedIds?.includes(contactId);
 const restricted=isChatRestricted(user.uid,chat.id);
 useLayoutEffect(()=>{
  const el=scroll.current;
  if(!el)return;
  el.scrollTop=page==='info'?offset.current:0;
  return ()=>{if(page==='info')offset.current=el.scrollTop;};
 },[page]);
 useEffect(()=>{
  if(page!=='notifications'||!contactId||contactId===user.uid)return;
  setHidden(null);
  const timeout=setTimeout(()=>setHidden(previous=>previous??'offline'),7000);
  const unsubscribe=onSnapshot(doc(db,'users',user.uid,'private','status-preferences'),{includeMetadataChanges:true},snap=>{
   if(!snap.metadata.fromCache||snap.data())setHidden((snap.data()?.hiddenOwners||[]).includes(contactId));
  },()=>setHidden('offline'));
  return ()=>{clearTimeout(timeout);unsubscribe();};
 },[page,contactId,user.uid]);
 const media=messages.filter(m=>!m.deletedAt&&visibleMessage(m,personal.conversations[chat.id],personal.flags)&&!isOneTimeMedia(m)&&(!m.expiresAt||m.expiresAt>Date.now())&&['image','video','audio','video-note','document','sticker'].includes(m.type));
 const kept=(keptRecords||messages).filter(m=>m.keptBy&&visibleMessage(m,personal.conversations[chat.id],personal.flags)&&!m.deletedAt&&!isOneTimeMedia(m)&&searchKey(String(m.content||'')).includes(searchKey(search)));
 const groups=chats.filter(c=>c.kind==='group'&&c.participants.includes(user.uid)&&!!person?.uid&&c.participants.includes(person.uid));
 const local=media.filter(m=>localMediaKeys(m).some(key=>cached.has(key)));
 const chosen=local.filter(m=>selected.includes(m.id));const sorted=[...local].sort((a,b)=>sort==='size'?(b.fileSize||0)-(a.fileSize||0):sort==='recent'?b.timestamp-a.timestamp:a.timestamp-b.timestamp);
 useEffect(()=>{if(page!=='kept')return;setKeptRecords(null);return onSnapshot(liveMessages(collection(db,'chats',chat.id,'messages'),where('timestamp','>=',chat.historyStartsAt?.[user.uid]||0),where('keptBy','>',''),orderBy('timestamp','desc')),snapshot=>setKeptRecords(snapshot.docs.map(record=>({...record.data(),id:record.id,chatId:chat.id} as Message))),()=>setError('No se pudieron consultar todos los mensajes conservados.'));},[page,chat.id]);
 useEffect(()=>{if(page!=='storage')return;let active=true;readMedia(user.uid).then(rows=>{if(active)setCached(new Set(rows.map(r=>r.id)))}).catch(()=>setError('No se pudo consultar el almacenamiento local.'));return()=>{active=false}},[page,user.uid]);
 useEffect(()=>{if(!error)return;const timer=setTimeout(()=>setError(''),3000);return()=>clearTimeout(timer)},[error]);
 const back=()=>{
  if(busy)return;
  if(selected.length){setSelected([]);return;}
  if(page==='info')onClose();else{setError('');setSearch('');setPage('info');}
 };
 useMobileBack(page!=='info'&&!sortOpen&&!confirmRemoval,back,65);
 const run=async(action:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);try{await action()}catch{setError('No se pudo guardar el cambio. Inténtalo de nuevo.')}finally{setBusy(false)}};
 const row=(label:string,Icon:any,action:()=>void,detail?:string,danger=false)=><button type="button" className={'pci-row'+(danger?' pci-danger':'')} onClick={action}><Icon aria-hidden="true"/><span>{label}{detail&&<small>{detail}</small>}</span></button>;
 if(page==='group'&&canGroup)return <PhoneNewGroup user={user} users={users} chats={chats} initialMember={contactId} onBack={back} onCreated={id=>{onClose();window.dispatchEvent(new CustomEvent('nexus:select-chat',{detail:id}));}}/>;
 const titles:Record<string,string>={info:'Info. del contacto',notifications:'Notificaciones',kept:'Mensajes conservados',security:'Cifrado',temporary:'Mensajes temporales',limited:'Chat limitado',storage:name};
 return <aside data-page={page} className="phone-contact-reference" role="dialog" aria-modal="true" aria-label="Información del contacto"><header><button type="button" aria-label={page==='info'?'Cerrar contacto':selected.length?'Cancelar selección':'Volver a información del contacto'} onClick={back}><ArrowLeft/></button><h2>{page==='storage'&&selected.length?selected.length:titles[page]}{page==='storage'&&<small>{size((selected.length?local.filter(m=>selected.includes(m.id)):local).reduce((sum,m)=>sum+(m.fileSize||0),0))}</small>}</h2>{page==='info'?<button aria-label="Editar contacto" onClick={onEdit}><Pencil/></button>:page==='storage'?selected.length?<button aria-label="Eliminar copias locales seleccionadas" disabled={!chosen.length||busy} onClick={()=>setConfirmRemoval(true)}><Trash2/></button>:<button aria-label="Ordenar archivos" onClick={()=>setSortOpen(true)}><ArrowDownWideNarrow/></button>:null}</header><div className="pci-scroll" ref={scroll}>
 {page==='kept'&&<label className="pci-search"><Search size={20}/><input type="search" placeholder="Buscar en conservados" aria-label="Buscar mensajes conservados" value={search} onChange={e=>setSearch(e.target.value)}/></label>}
 {page==='info'&&<><div className="pci-identity"><button aria-label="Ampliar foto del contacto" onClick={onPhoto}><img src={photo} alt="Foto del contacto"/></button><h2>{name}</h2><p>{person?.username?'@'+person.username:'Contacto de Nexus'}</p><div className="pci-quick"><button onClick={()=>onCall(false)}><Phone/>Llamar</button><button onClick={()=>onCall(true)}><Video/>Video</button><button onClick={()=>onAction('search')}><Search/>Buscar</button></div></div>{person?.bio&&<section><p><RichText text={person.bio}/></p></section>}<section>{row('Archivos, enlaces y docs',Images,onFiles,`${media.length}`)}{row('Administrar almacenamiento',Folder,()=>setPage('storage'))}{row('Notificaciones',Bell,()=>setPage('notifications'),muted?'Silenciadas':undefined)}{row('Estilo del chat',Palette,()=>{onClose();onAction('appearance')})}{row('Mensajes conservados',Bookmark,()=>setPage('kept'))}</section><section><OfferButton kind="limited"/>{row('Cifrado',Lock,()=>setPage('security'),'Consultar la seguridad de esta conversación')}{row('Mensajes temporales',Clock,()=>setPage('temporary'),({0:'Desactivados',86400000:'24 horas',604800000:'7 días',7776000000:'90 días'} as any)[chat.disappearingMs||0])}{row(restricted?'Quitar restricción':'Restringir chat',Lock,()=>{onClose();onAction('restrict')},restricted?'Mostrar en la lista de chats':'Ocultar en este dispositivo')}</section>{(canGroup||groups.length>0)&&<section><h3>{groups.length} {groups.length===1?'grupo en común':'grupos en común'}</h3>{canGroup&&row('Crear grupo con '+name,Users,()=>setPage('group'))}{groups.map(group=><button type="button" className="pci-common-group" key={group.id} onClick={()=>{onClose();window.dispatchEvent(new CustomEvent('nexus:select-chat',{detail:group.id}));}}><img src={avatar(group.photoURL)} alt="Foto del grupo"/><span><strong>{group.title||'Grupo Nexus'}</strong><small>{group.participants.map(uid=>uid===user.uid?'Tú':users.find(u=>u.uid===uid)?.nombre||'Contacto').join(', ')}</small></span></button>)}</section>}<section>{row(favorite?'Quitar de favoritos':'Añadir a favoritos',Heart,()=>onAction('favorite'))}{row('Añadir a la lista',ListPlus,()=>onAction('lists'))}{row('Vaciar chat',Trash2,()=>onAction('clear'),undefined,true)}{person?.uid!==user.uid&&row((user.privacy?.blockedIds?.includes(person?.uid||'')?'Desbloquear a ':'Bloquear a ')+name,Shield,()=>onAction('block'),undefined,true)}{row('Reportar a '+name,Flag,()=>onAction('report'),undefined,true)}</section></>}
 {page==='storage'&&<>{sorted.length>0&&<div className="pci-storage-toolbar"><strong>{sort==='size'?'TAMAÑO':sort==='recent'?'MÁS RECIENTE':'MÁS ANTIGUO'}</strong><label>Seleccionar todos<input type="checkbox" checked={!!sorted.length&&selected.length===sorted.length} onChange={e=>setSelected(e.target.checked?sorted.map(m=>m.id):[])}/></label></div>}<div className="pci-storage-grid">{sorted.map(m=><button key={m.id} aria-label={'Seleccionar '+(m.fileName||m.type)+' '+size(m.fileSize||0)} aria-pressed={selected.includes(m.id)} className={m.type==='audio'?'pci-audio':''} onClick={()=>setSelected(ids=>ids.includes(m.id)?ids.filter(id=>id!==m.id):[...ids,m.id])}><small>{size(m.fileSize||0)}</small>{selected.includes(m.id)?<Check/>:m.type==='audio'?<Headphones/>:<FileText/>}</button>)}</div>{!sorted.length&&<p className="pci-note">No hay copias locales en los mensajes cargados de este chat.</p>}</>}
 {page==='kept'&&(kept.length?<><p className="pci-kept-intro">Estos mensajes permanecerán en el chat y todos los participantes podrán verlos.</p>{kept.map(m=><article className="pci-kept-message" key={m.id}><strong>{m.senderId===user.uid?'Tú':users.find(u=>u.uid===m.senderId)?.nombre||'Contacto'} ▸ {name}</strong><div><RichText text={m.content}/><Bookmark size={14}/><time>{new Date(m.timestamp).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})}</time></div></article>)}</>:<div className="pci-kept-empty"><Bookmark/><p role="status">{search.trim()?'No se encontraron mensajes.':'Mantén pulsado un mensaje temporal y elige conservarlo para que siga en el chat.'}</p></div>)}
 {page==='security'&&<><EncryptionPanel user={user} chat={chat} users={users}/><OfferButton kind="verify"/></>}
 {page==='temporary'&&<><div className="pci-temporary-intro"><Clock/><h3>Activa los mensajes temporales en este chat</h3><p>Los mensajes nuevos en este chat desaparecerán para todos los participantes después de transcurrido el tiempo seleccionado, a menos que se use la opción para conservarlos.</p></div><section><h3>Duración de los mensajes</h3>{[[86400000,'24 horas'],[604800000,'7 días'],[7776000000,'90 días'],[0,'Desactivada']].map(([value,label])=><label className="pci-radio" key={value}><input type="radio" name="contact-duration" disabled={busy} checked={(chat.disappearingMs||0)===value} onChange={()=>void run(()=>updateDoc(doc(db,'chats',chat.id),{disappearingMs:value}))}/>{label}</label>)}</section></>}
 {page==='notifications'&&<><section><h3>Mensaje</h3><label className="pci-switch">Silenciar<input type="checkbox" role="switch" disabled={busy} checked={muted} onChange={e=>void run(()=>changeConversation(user.uid,chat.id,{mutedUntil:e.target.checked?Date.now()+36500*86400000:0}))}/></label><p>Silencia los avisos de mensajes de esta conversación.</p></section>
 {contactId&&contactId!==user.uid&&<section><h3>Estados</h3>
 {hidden==='offline'?<p role="status">No se pudo comprobar tu preferencia. Revisa la conexión y vuelve a abrir Notificaciones.</p>:hidden===null?<p role="status">Esperando las preferencias de estados…</p>:<label className="pci-switch">Ocultar estados<input type="checkbox" role="switch" checked={hidden} disabled={busy} onChange={e=>{
  const hide=e.target.checked;
  void run(()=>setDoc(doc(db,'users',user.uid,'private','status-preferences'),{hiddenOwners:hide?arrayUnion(contactId):arrayRemove(contactId)},{merge:true}));
 }}/></label>}
 <p>Sus actualizaciones aparecerán en la sección de estados ocultos.</p></section>}</>}
 {confirmRemoval&&<SettingsDialog title="¿Eliminar las copias locales?" onClose={()=>{if(!busy)setConfirmRemoval(false)}} actions={<>
  <button disabled={busy} onClick={()=>setConfirmRemoval(false)}>Cancelar</button>
  <button className="pci-delete" disabled={busy||!chosen.length} onClick={()=>void run(async()=>{
   try{
    await removeLoadedChatMedia(user.uid,chosen);
    const keys=new Set(chosen.flatMap(localMediaKeys));
    setCached(prev=>new Set([...prev].filter(key=>!keys.has(key))));
    setSelected([]);
   }finally{setConfirmRemoval(false);}
  })}>Eliminar</button></>}>
  <p>Se quitarán las copias de {chosen.length} {chosen.length===1?'mensaje':'mensajes'} de este navegador. Los mensajes y la galería del dispositivo se conservarán. Es posible que no puedas volver a descargar los archivos.</p>
 </SettingsDialog>}
 {error&&<p role="alert" className="pci-note">{error}</p>}</div>{sortOpen&&<SettingsDialog title="Ordenar por" className="pci-sort-sheet" onClose={()=>setSortOpen(false)} actions={null}>{[['recent','Más reciente'],['old','Más antiguo'],['size','Más grande']].map(([value,label])=><button key={value} onClick={()=>{setSort(value);setSortOpen(false)}}>{label}{sort===value&&<Check/>}</button>)}</SettingsDialog>}</aside>;
}
