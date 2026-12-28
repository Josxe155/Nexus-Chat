import {useEffect,useState,useRef} from 'react';
import {Copy,Link2,Share2} from 'lucide-react';
import type {UserProfile} from '../types';
import {usernameAvailableAt} from './profileIdentity';
import {canonicalUsername,usernameProfileURL} from './profileLinks';
import {copyText} from './copyText';
import './account-reference.css';
import './username-profile-link.css';
const usernameRequirements='Usa entre 5 y 32 caracteres: letras de la a a la z, números o guiones bajos.';
const editableUsernamePattern=/^[a-z0-9_]{5,32}$/;

export default function AccountUsernamePage({user,go,onSave,busy}:{user:UserProfile;go:(page:string)=>void;onSave:(value:string)=>Promise<boolean>;busy?:boolean}){
 const [draft,setDraft]=useState(user.username||''),[error,setError]=useState(''),[copied,setCopied]=useState(false),[shared,setShared]=useState(false);
 const available=usernameAvailableAt(user.usernameChangedAt),locked=available>Date.now(),input=useRef<HTMLInputElement>(null),pending=useRef(false);
 const currentURL=user.usernameProvisional?null:usernameProfileURL(user.username||''),parsed=canonicalUsername(draft),prefix=location.host+'/@';
 useEffect(()=>{setDraft(user.username||'');setError('');},[user.username]);
 useEffect(()=>{if(!copied&&!shared)return;const id=setTimeout(()=>{setCopied(false);setShared(false);},2200);return()=>clearTimeout(id);},[copied,shared]);
 const share=async()=>{
  if(!currentURL)return;
  setError('');
  try{
   if(typeof navigator.share==='function'){await navigator.share({title:'Mi perfil de Nexus Chat',url:currentURL});setShared(true);}
   else{await copyText(currentURL);setCopied(true);}
  }catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError('No se pudo compartir el enlace. Puedes copiarlo.');}
 };
 const submit=async()=>{
  if(locked||busy||pending.current)return;
  if(parsed===user.username&&!user.usernameProvisional){setError('');return;}
  if(!parsed||!editableUsernamePattern.test(parsed)){
   setError(usernameRequirements);
   input.current?.focus();
   return;
  }
  pending.current=true;setError('');
  try{if(await onSave(parsed))setDraft(parsed);else setError('No se pudo guardar el nombre. Revisa el aviso de la cuenta.');}
  catch{setError('No se pudo guardar el nombre de usuario.');}
  finally{pending.current=false;}
 };
 useEffect(()=>{
  const save=()=>void submit(),edit=()=>{if(!locked)input.current?.focus();};
  window.addEventListener('nexus:save-account-username',save);window.addEventListener('nexus:edit-account-username',edit);
  return()=>{window.removeEventListener('nexus:save-account-username',save);window.removeEventListener('nexus:edit-account-username',edit);};
 });
 return <div className="username-reference-page">
 <section className="phone-settings-group">
 <h3 className="phone-setting-section-title">Añadir nombre de usuario</h3>
 <form className="username-reference-field" onSubmit={event=>{event.preventDefault();void submit();}}>
  <span className="username-reference-prefix">{prefix}</span><input placeholder="usuario" ref={input} aria-label="Nombre de usuario" autoCapitalize="none" autoComplete="off" spellCheck={false} value={draft} maxLength={33} disabled={locked||busy} onChange={event=>{setDraft(event.target.value);setError('');}}/>
 </form>
 </section>
 <p className="phone-setting-note">Puedes elegir un nombre público para que otras personas te encuentren sin conocer tu número de Nexus.</p>
 {locked?<p className="phone-setting-note">Podrás cambiar tu nombre de usuario el {new Date(available).toLocaleDateString('es')}.</p>:<p className="phone-setting-note">{usernameRequirements} Después de cambiarlo, tendrás que esperar 30 días para volver a editarlo.</p>}
 {error&&<p role="alert" className="phone-setting-note settings-danger">{error}</p>}
 <section className="phone-settings-group"><h3 className="phone-setting-section-title">Enlace público</h3>
 {currentURL?<button type="button" className="phone-setting-row username-reference-link" aria-label="Copiar enlace de usuario" onClick={()=>{void copyText(currentURL).then(()=>setCopied(true)).catch(()=>setError('No se pudo copiar el enlace.'));}}><Link2 size={21}/><span><strong>{currentURL}</strong><small>{copied?'Copiado al portapapeles':'Toca para copiar el enlace'}</small></span><Copy size={19}/></button>:<p className="phone-setting-note">Tu enlace estará disponible cuando elijas y guardes un nombre de usuario.</p>}
 {currentURL&&<><button type="button" className="phone-setting-row username-reference-link" onClick={()=>void share()}><Share2 size={21}/><span><strong>Compartir enlace de usuario</strong><small>{shared?'Enlace compartido':'Abre las opciones para compartir o copia el enlace'}</small></span></button><p className="phone-setting-note">Si cambias tu nombre de usuario, el enlace cambiará también.</p></>}
 </section>
 <button className="phone-setting-row username-contact-policy" onClick={()=>go('accountUsernameContact')}><span><strong>Contactarme con mi nombre de usuario</strong><small>Todos</small></span></button>
 </div>;
}
export function AccountUsernameContact(){return <div className="reference-account-page reference-username-contact-page"><h3>Quién puede contactarme por nombre de usuario</h3><label><input type="radio" name="accountUsernameContact" checked readOnly/><span>Todos</span></label><p className="phone-setting-note">Esta es la disponibilidad actual de Nexus. Puedes bloquear contactos en Privacidad y seguridad.</p></div>}
