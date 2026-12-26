import {useEffect,useState} from 'react';
import {Link2,Copy} from 'lucide-react';
import type {UserProfile} from '../types';
import {usernameProfileURL} from './profileLinks';
import {copyText} from './copyText';
import './username-profile-link.css';

export default function ContactProfileLink({person}:{person?:Partial<UserProfile>}){
 const url=person?.username&&!person.usernameProvisional?usernameProfileURL(person.username):null;
 const [feedback,setFeedback]=useState('');
 useEffect(()=>{setFeedback('');},[url]);
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(''),2400);return()=>clearTimeout(timer);},[feedback]);
 if(!url)return null;
 return <section className="contact-profile-link">
  <button type="button" aria-label="Copiar enlace del contacto" onClick={()=>void copyText(url).then(()=>setFeedback('Enlace copiado')).catch(()=>setFeedback('No se pudo copiar el enlace'))}>
   <Link2 size={20}/><span><strong>Enlace de perfil</strong><small>{url}</small></span><Copy size={18}/>
  </button>
  {feedback&&<p role="status">{feedback}</p>}
 </section>;
}
