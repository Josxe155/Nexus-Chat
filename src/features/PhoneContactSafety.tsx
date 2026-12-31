import {useRef,useState} from 'react';
import {Flag,ShieldBan,ShieldCheck} from 'lucide-react';
import {SettingsDialog} from './MobileSettingsControls';

export function PhoneContactSafety({mode,name,blocked,change,close,report}:{
 mode:'block'|'report';name:string;blocked:boolean;change:(value:boolean)=>Promise<void>;close:()=>void;report:()=>void;
}){
 const [also,setAlso]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const running=useRef(false);
 const reporting=mode==='report',unblocking=blocked&&!reporting;
 const Icon=reporting?Flag:unblocking?ShieldCheck:ShieldBan;
 const title=reporting?'Reportar a Nexus Chat':(blocked?'¿Desbloquear a ':'¿Bloquear a ')+name+'?';
 async function proceed(){
  if(running.current)return;
  running.current=true;setBusy(true);setError('');
  try{
   if(!reporting||also)await change(!blocked);
   close();
   if(reporting||also)report();
  }catch{
   setError('No se pudo cambiar el bloqueo. Comprueba tu conexión e inténtalo de nuevo.');
   running.current=false;setBusy(false);
  }
 }
 return <SettingsDialog className="nt-safety" title={title} onClose={()=>{if(!running.current)close()}} actions={<>
  <button disabled={busy} onClick={close}>Cancelar</button>
  <button disabled={busy} onClick={proceed}>{busy?'Guardando…':reporting?(also?'Bloquear y continuar':'Continuar'):blocked?'Desbloquear':'Bloquear'}</button>
 </>}>
  <Icon aria-hidden="true" size={28}/>
  <p>{reporting?'En el siguiente paso podrás explicar el motivo. Nexus no adjuntará tus mensajes ni archivos al reporte.':unblocking?'Podrás volver a intercambiar mensajes con este contacto.':'Este contacto ya no podrá enviarte mensajes directos. No se le avisará del bloqueo.'}</p>
  {!blocked&&<label><input type="checkbox" checked={also} disabled={busy} onChange={e=>setAlso(e.target.checked)}/>
   <span>{reporting?'Bloquear a '+name:'Reportar a Nexus Chat'}<small>{reporting?'El bloqueo se aplicará al continuar, incluso si cancelas el reporte.':'Después de bloquear, podrás escribir y enviar el reporte.'}</small></span>
  </label>}
  {error&&<p role="alert">{error}</p>}
 </SettingsDialog>;
}
