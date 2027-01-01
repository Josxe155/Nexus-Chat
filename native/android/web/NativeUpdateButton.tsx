import {useState} from 'react';
import {Download} from 'lucide-react';
import {nativeAvailable,nativeRequest} from './nativeBridge';

export default function NativeUpdateButton(){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 if(!nativeAvailable())return null;
 return <div style={{margin:'16px auto 0',maxWidth:320}}>
  <button type="button" className="phone-settings-primary" style={{margin:'0 auto',width:'100%'}} disabled={busy} onClick={()=>{
   setBusy(true);setError('');
   void nativeRequest<boolean>('updates.open').catch(()=>setError('No se pudo abrir la actualización de Android.')).finally(()=>setBusy(false));
  }}><Download size={20} aria-hidden="true"/>Actualizar Nexus Chat</button>
  {error&&<small role="alert">{error}</small>}
 </div>;
}
