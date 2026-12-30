import {useEffect,useRef,useState} from 'react';
import {Delete,Phone,Video} from 'lucide-react';
import type {Chat} from '../types';
import {auth} from '../firebase';
import {PhoneReferencePage} from './PhoneReference';
import {resolveRegisteredContact} from './contactResolution';
import {normalizeContactNumber,type ResolvedContact} from './contactDraft';
import {ensureDirectContactChat} from './directContactChat';
import {useRealtime} from './RealtimeProvider';

const letters=['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ','','+',''];
export default function PhoneDialer({uid,chats,back}:{uid:string;chats:Chat[];back:()=>void}){
 const [digits,setDigits]=useState(''),[target,setTarget]=useState<ResolvedContact>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const live=useRef(true),pending=useRef(false),rt=useRealtime();
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 function edit(value:string){
  if(pending.current)return;
  setDigits(value.replace(/[^0-9]/g,'').slice(0,15));setError('');setTarget(undefined);
 }
 async function call(mode:'audio'|'video'){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');
  const active=()=>live.current&&auth.currentUser?.uid===uid;
  try{
   if(!target?.uid){
    let phone='';
    try{phone=normalizeContactNumber('OTHER','+'+digits)}
    catch{setError('Revisa el número de Nexus e incluye el código de país.');return}
    const result=await resolveRegisteredContact({phone});
    if(!active())return;
    if(!result.found||!result.uid){setError('No se encontró ese número en Nexus.');return}
    if(result.uid===uid){setError('Este es tu propio número.');return}
    setTarget(result);return;
   }
   if(!rt||!active()){setError('El servicio de llamadas no está disponible.');return}
   const person=target.uid;
   let chat=chats.find(c=>(!c.kind||c.kind==='direct')&&c.participants.includes(person)&&c.participants.includes(uid));
   if(!chat){
    chat={id:encodeURIComponent(JSON.stringify([uid,person].sort())),kind:'direct',participants:[uid,person],createdAt:Date.now(),unreadCount:{}};
    await ensureDirectContactChat(uid,chat);
   }
   if(active()){await rt.start(chat,mode);if(active())back()}
  }catch{if(active())setError(target?'No se pudo iniciar la llamada.':'No se pudo consultar el número. Revisa la conexión.')}
  finally{pending.current=false;if(live.current)setBusy(false)}
 }
 return <PhoneReferencePage title="Teclado" className="nx-dialer" onBack={back}>
  <form onSubmit={e=>{e.preventDefault();void call('audio')}}>
   <label>Número de Nexus con código de país
    <input type="tel" inputMode="tel" placeholder="+" value={digits?'+'+digits:''} disabled={busy} onChange={e=>edit(e.target.value)}/>
   </label>
   <div aria-live="polite">{error||(busy?'Un momento…':target?.nombre||target?.username)}</div>
   <div className="nx-keys">
    {Array.from('123456789*0#').map((digit,i)=><button key={digit} type="button" disabled={busy||digit==='*'||digit==='#'} onClick={()=>edit(digits+digit)}>{digit}<small>{letters[i]}</small></button>)}
    <button type="button" aria-label="Videollamada" disabled={!target||busy} onClick={()=>void call('video')}><Video/></button>
    <button type="submit" disabled={!digits||busy} aria-label={target?'Llamar':'Comprobar número'}><Phone/></button>
    <button type="button" aria-label="Borrar dígito" disabled={!digits||busy} onClick={()=>edit(digits.slice(0,-1))}><Delete/></button>
   </div>
   <small>{target?'Confirma la llamada de voz o vídeo.':'Primero comprobarás el número. Solo llamadas de Nexus.'}</small>
  </form>
 </PhoneReferencePage>
}
