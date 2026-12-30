import InviteContacts from './InviteContacts';
import {usePhoneExpressions} from '../features/PhoneExpressionSheet';
import {useState} from 'react';
import {Copy, Share2, UsersRound} from 'lucide-react';
import ShareQR from '../features/ShareQR';
import {copyText} from '../features/copyText';

export default function InviteFriends(){
 const phone=usePhoneExpressions();
 const url=new URL('/',location.origin).href;
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 async function invite(share:boolean){
  setBusy(true);setMessage('');
  try{
   if(share && navigator.share){
    await navigator.share({title:'Nexus Chat',text:'Conversemos en Nexus Chat.',url});
   }else{
    await copyText(url);
    setMessage('Enlace copiado.');
   }
  }catch(error){
   if(!(error instanceof DOMException&&error.name==='AbortError'))
    setMessage(share?'No se pudo compartir. Prueba a copiar el enlace.':'Selecciona el enlace para copiarlo.');
  }finally{setBusy(false)}
 }
 return <section className="invite-friends">
  <UsersRound aria-hidden="true"/>
  <h3>Invita a tus amigos</h3>
  <p>Comparte el enlace o muestra el código para que puedan abrir Nexus Chat y crear su cuenta.</p>
  <ShareQR url={url} label="Código QR para invitar a Nexus Chat" publicInvite/>
  <input readOnly aria-label="Enlace de invitación" value={url} onFocus={event=>event.currentTarget.select()}/>
  <div className="invite-actions">
   {typeof navigator.share==='function'&&<button disabled={busy} onClick={()=>invite(true)}><Share2/>Compartir enlace</button>}
   <button disabled={busy} onClick={()=>invite(false)}><Copy/>Copiar enlace</button>
  </div>
  <p role="status">{message}</p>
  {phone&&<InviteContacts url={url}/>}
 </section>
}
