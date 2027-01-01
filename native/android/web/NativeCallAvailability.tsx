import {useEffect,useState} from 'react';
import {nativeRequest} from './nativeBridge';
type Availability={available:boolean;enabled:boolean;running:boolean};
export default function NativeCallAvailability(){
 const [state,setState]=useState<Availability>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;const refresh=()=>void nativeRequest<Availability>('calls.backgroundStatus').then(value=>{if(active)setState(value);}).catch(()=>{});
  refresh();const timer=setInterval(refresh,3000);window.addEventListener('focus',refresh);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);};},[]);
 if(!state)return null;
 return <div className="native-notice-status">
  <label><strong>Recibir llamadas en segundo plano</strong><button type="button" disabled={busy||!state.available} onClick={()=>{setBusy(true);setError('');void nativeRequest('calls.backgroundSet',{enabled:!state.enabled}).then(()=>nativeRequest<Availability>('calls.backgroundStatus')).then(setState).catch(()=>setError('No se pudo cambiar la disponibilidad. Comprueba los permisos de notificación.')).finally(()=>setBusy(false));}}>{state.enabled?'Desactivar':'Activar'}</button></label>
  <small>{!state.available?'Activa los avisos de llamadas y permite las notificaciones de Android.':state.enabled?(state.running?'Servicio de llamadas activo.':'Esperando inicio del servicio de llamadas.'):'Opcional. Mantiene una notificación visible de disponibilidad; no usa el micrófono ni cámara.'} Android puede detenerlo si fuerza la detención de la app.</small>
  {error&&<small role="alert">{error}</small>}
 </div>;
}
