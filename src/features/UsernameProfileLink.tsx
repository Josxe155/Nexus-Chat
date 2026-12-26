import {useEffect,useRef,useState} from 'react';
import {AtSign,UserRound} from 'lucide-react';
import {SettingsDialog} from './MobileSettingsControls';
import {resolveRegisteredContact} from './contactResolution';
import {isUsernameProfilePath,parseUsernameProfilePath,usernameProfilePath} from './profileLinks';
import type {ResolvedContact} from './contactDraft';
import './username-profile-link.css';

type Lookup=(query:{username:string})=>Promise<ResolvedContact>;
const publicLookup:Lookup=query=>resolveRegisteredContact(query,{publicOnly:true});

export default function UsernameProfileLink({uid,onContact,lookup=publicLookup,blockedIds=[]}:{uid:string;onContact:(uid:string)=>Promise<void>;lookup?:Lookup;blockedIds?:string[]}){
 const [path,setPath]=useState(()=>location.pathname);
 const [retry,setRetry]=useState(0);
 const [target,setTarget]=useState<ResolvedContact|null>(null),[error,setError]=useState(''),[pending,setPending]=useState(false);
 const busy=useRef(false),mounted=useRef(true),handled=useRef('');
 const handle=parseUsernameProfilePath(path),active=isUsernameProfilePath(path);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{const update=()=>{
  if(handled.current&&location.pathname===handled.current){const url=new URL(location.href);url.pathname='/';history.replaceState(history.state,'',url);}
  setPath(location.pathname);
 };window.addEventListener('popstate',update);return()=>window.removeEventListener('popstate',update);},[]);
 useEffect(()=>{
  let live=true;setTarget(null);setError('');setPending(false);
  if(!active)return;
  if(!handle){setError('El enlace de usuario no es válido.');return;}
  setPending(true);
  lookup({username:handle}).then(person=>{
   if(!live)return;
   if(person.uid&&blockedIds.includes(person.uid)){setError('Este contacto está bloqueado.');return;}
   if(person.found&&typeof person.uid==='string'&&person.uid.length<=128&&!person.uid.includes('/')&&person.uid!==''&&person.username?.toLowerCase()===handle)setTarget(person);
   else setError('Este nombre de usuario ya no está disponible en Nexus Chat.');
  }).catch(()=>{if(live)setError('No se pudo consultar el perfil. Inténtalo de nuevo.');}).finally(()=>{if(live)setPending(false);});
  return()=>{live=false;};
 },[handle,active,uid,lookup,retry,blockedIds.join('|')]);
 // Normalize legacy, copied percent-encoded or mixed-case links only after login.
 useEffect(()=>{
  if(!active||!handle||location.pathname!==path)return;
  const canonical=usernameProfilePath(handle);
  if(canonical&&canonical!==path){
   const url=new URL(location.href);url.pathname=canonical;
   history.replaceState(history.state,'',url);setPath(url.pathname);
  }
 },[path,active,handle]);
 const close=()=>{
  if(busy.current)return;
  // Keep unrelated query parameters or fragments intact (for example invite links).
  handled.current=path;
  if(location.pathname===path){const url=new URL(location.href);url.pathname='/';history.replaceState(history.state,'',url);}
  setPath(location.pathname);
 };
 const open=async()=>{
  if(!target?.uid||busy.current||pending)return;
  busy.current=true;setPending(true);setError('');
  try{
   if(!handle||blockedIds.includes(target.uid)){setError('Este contacto no está disponible.');return;}
   const confirmed=await lookup({username:handle});
   if(!confirmed.found||confirmed.uid!==target.uid||confirmed.username?.toLowerCase()!==handle){
    setTarget(null);setError('Este nombre de usuario cambió. Vuelve a consultar el perfil antes de abrir un chat.');return;
   }
   if(!mounted.current)return;
   await onContact(target.uid);
   busy.current=false;
   if(mounted.current)close();
  }catch{
   if(mounted.current)setError('No se pudo abrir este chat. Inténtalo de nuevo.');
  }finally{busy.current=false;if(mounted.current)setPending(false);}
 };
 if(!active)return null;
 return <SettingsDialog title="Perfil de Nexus Chat" className="username-link-dialog" onClose={close} actions={<>
  <button type="button" disabled={busy.current} onClick={close}>Cancelar</button>
  {target?<button type="button" disabled={pending||!!target.uid&&blockedIds.includes(target.uid)} onClick={()=>void open()}>{target.uid===uid?'Abrir mensajes guardados':'Abrir chat'}</button>:handle&&error?<button type="button" disabled={pending} onClick={()=>setRetry(n=>n+1)}>Reintentar</button>:null}
 </>}>
 <div className="username-link-person"><span aria-hidden="true"><UserRound size={38}/></span>{target?<><strong>{target.nombre||'Usuario de Nexus'}</strong><small>@{target.username}</small></>:handle?<small><AtSign size={15}/>{handle}</small>:null}</div>
 {target&&<p>{target.uid&&blockedIds.includes(target.uid)?'Este contacto está bloqueado.':target.uid===uid?'Abre tu chat personal para guardar mensajes.':'Abre el chat y añade este perfil a tus contactos si aún no está guardado.'}</p>}
 {pending&&!target&&<p role="status">Buscando perfil…</p>}
 {error&&<p role="alert">{error}</p>}
 </SettingsDialog>;
}
