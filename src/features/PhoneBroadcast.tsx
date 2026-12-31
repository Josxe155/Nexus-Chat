import {useEffect,useRef,useState} from 'react';
import {Check,Megaphone,Plus,Search,Send,Trash2,Users} from 'lucide-react';
import {auth} from '../firebase';
import type {Chat,UserProfile} from '../types';
import {useContactNames} from './contacts';
import {personalContacts} from './contactMenuModel';
import {phoneTargets} from './phoneTools';
import {avatar} from './avatar';
import {isChatRestricted,useRestrictionRevision} from './chatRestrictions';
import {PhoneReferencePage} from './PhoneReference';
import {SettingsDialog} from './MobileSettingsControls';
import {ensureDirectContactChat} from './directContactChat';
import {postMessage} from './chatService';
import {uuid} from './uuid';

type List={id:string;name:string;ids:string[]};
export default function PhoneBroadcast({user,users,chats,close}:{user:UserProfile;users:UserProfile[];chats:Chat[];close:()=>void}){
 const uid=user.uid,key='nexus-local-lists:'+uid;
 const today=new Date();
 const month=key+':sent:'+today.getFullYear()+'-'+today.getMonth();
 const [sent,setSent]=useState(()=>{try{return Number(localStorage.getItem(month))||0}catch{return 0}});
 const period=new Date(today.getFullYear(),today.getMonth(),1).toLocaleDateString('es',{day:'2-digit',month:'short'})+' – '+new Date(today.getFullYear(),today.getMonth()+1,0).toLocaleDateString('es',{day:'2-digit',month:'short'});
 const [lists,setLists]=useState<List[]>(()=>{
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter((l:List)=>l&&typeof l.name==='string'&&typeof l.id==='string'&&Array.isArray(l.ids))}catch{return []}
 });
 const [stage,setStage]=useState<'lists'|'choose'|'write'>('lists'),[id,setId]=useState(''),[name,setName]=useState(''),[ids,setIds]=useState<string[]>([]),[query,setQuery]=useState(''),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[notice,setNotice]=useState('');
 const names=useContactNames(uid),running=useRef(false),live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 useRestrictionRevision();
 const available=phoneTargets(uid,chats,user.privacy?.blockedIds||[],isChatRestricted);
 const people=personalContacts(user,users,names).filter(p=>available(p.uid));
 const selected=people.filter(p=>ids.includes(p.uid));
 const filtered=personalContacts(user,users,names,query).filter(p=>available(p.uid));
 const back=()=>{
  if(running.current)return;
  if(stage==='lists'){close();return}
  if(body.trim()&&!window.confirm('¿Descartar el borrador?'))return;
  setStage('lists');setNotice('');setBody('');
 };
 function edit(list?:List){
  setId(list?.id||uuid());setName(list?.name||'');setIds(list?.ids.filter(x=>people.some(p=>p.uid===x))||[]);
  setQuery('');setNotice('');setStage(list?'write':'choose');
 }
 function persist(next:List[]){
  try{localStorage.setItem(key,JSON.stringify(next));setLists(next);setNotice('');return true}
  catch{setNotice('No se pudo guardar la lista en este navegador.');return false}
 }
 function save(){
  if(!name.trim()||!selected.length||selected.length>256)return;
  const list={id,name:name.trim(),ids:selected.map(p=>p.uid)};
  if(persist([list,...lists.filter(l=>l.id!==id)])){setIds(list.ids);setStage('write')}
 }
 async function send(){
  if(running.current||!selected.length||!body.trim())return;
  running.current=true;setBusy(true);setConfirm(false);
  const failed:string[]=[];
  let count=0;
  try{
   for(const person of selected){
    if(!live.current||auth.currentUser?.uid!==uid)break;
    try{
     const peer=person.uid;
     if(!available(peer))throw Error();
     let chat=chats.find(c=>(!c.kind||c.kind==='direct')&&c.participants.includes(peer)&&c.participants.includes(uid));
     if(!chat){
      chat={id:encodeURIComponent(JSON.stringify([uid,peer].sort())),kind:'direct',participants:[uid,peer],createdAt:Date.now(),unreadCount:{}};
      await ensureDirectContactChat(uid,chat);
     }
     if(!live.current||isChatRestricted(uid,chat.id))throw Error();
     await postMessage(chat,uid,body.trim());
     count++;setNotice('En cola: '+count+' de '+selected.length);
    }catch{failed.push(person.uid)}
   }
   if(count){
      const total=sent+count;setSent(total);
      try{localStorage.setItem(month,String(total))}catch{/* Solo durante la sesión. */}
   }
   if(failed.length){setIds(failed);setNotice(count+' en cola. Solo quedan seleccionados los '+failed.length+' que fallaron.')}
   else if(count===selected.length){setBody('');setNotice(count+' mensajes en cola. Consulta la entrega en cada chat.')}
   else setNotice('La sesión cambió. Revisa los chats antes de volver a enviar.');
  }finally{running.current=false;setBusy(false)}
 }
 return <PhoneReferencePage className="nx-tools nx-broadcast" title={stage==='lists'?'Difusiones':stage==='choose'?'Destinatarios':name} onBack={back}
  footer={stage==='lists'?<button className="nt-fab" aria-label="Nueva difusión" onClick={()=>edit()}><Plus/></button>:stage==='choose'?<button className="nt-primary" disabled={!name.trim()||!selected.length} onClick={save}><Check/>Guardar lista</button>:<button className="nt-primary" disabled={busy||!body.trim()||!selected.length} onClick={()=>setConfirm(true)}><Send/>Revisar envío</button>}>
  {notice&&<p role="status">{notice}</p>}
  {stage==='lists'?<>
   <div className="broadcast-month">
    <div>Este mes <span>{period}</span></div>
    <div><strong>{sent}<small>Mensajes encolados</small></strong><strong>{lists.length}<small>Listas</small></strong></div>
   </div>
   <p>Los mensajes se envían por separado. Las listas y el contador se guardan en este navegador.</p>
   {!lists.length&&<div className="nt-empty"><Megaphone/><h3>No hay difusiones</h3><p>Pulsa + para crear la primera lista.</p></div>}
   {lists.map(l=><button key={l.id} className="nt-row" onClick={()=>edit(l)}><Megaphone/><span>{l.name}<small>{l.ids.length} contactos</small></span></button>)}
  </>:stage==='choose'?<>
   <input placeholder="Nombre de la lista" aria-label="Nombre de la lista" maxLength={55} value={name} onChange={e=>setName(e.target.value)}/>
   <label className="nt-search"><Search/><input aria-label="Buscar contactos" placeholder="Buscar" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p aria-live="polite">{selected.length} de 256 seleccionados</p><h3>Contactos con Nexus Chat</h3>
   {filtered.map(p=><button key={p.uid} className="nt-row" aria-pressed={ids.includes(p.uid)} disabled={!ids.includes(p.uid)&&selected.length>=256} onClick={()=>setIds(old=>old.includes(p.uid)?old.filter(x=>x!==p.uid):[...old,p.uid])}><img src={avatar(p.foto)} alt=""/><span>{p.nombre}</span>{ids.includes(p.uid)&&<Check/>}</button>)}
   {!filtered.length&&<p>{query?'Sin coincidencias.':'Añade contactos a tu agenda de Nexus para seleccionarlos.'}</p>}
  </>:<>
   <button className="nt-row" disabled={busy} onClick={()=>{setQuery('');setStage('choose')}}><Users/><span>Editar destinatarios<small>{selected.map(p=>p.nombre).join(', ')||'No hay contactos disponibles'}</small></span></button>
   <textarea aria-label="Mensaje de difusión" placeholder="Escribe un mensaje" disabled={busy} value={body} maxLength={2000} onChange={e=>setBody(e.target.value)}/>
   <button disabled={busy} className="nt-row nt-danger" onClick={()=>{if(window.confirm('¿Eliminar la lista y su borrador? Los mensajes enviados se conservarán.')&&persist(lists.filter(l=>l.id!==id))){setBody('');setStage('lists')}}}><Trash2/>Eliminar lista</button>
  </>}
  {confirm&&<SettingsDialog title="Revisar difusión" onClose={()=>setConfirm(false)} actions={<><button onClick={()=>setConfirm(false)}>Cancelar</button><button onClick={()=>void send()}>Enviar a {selected.length}</button></>}><p>{selected.map(p=>p.nombre).join(', ')}</p><p>{body}</p></SettingsDialog>}
 </PhoneReferencePage>
}
