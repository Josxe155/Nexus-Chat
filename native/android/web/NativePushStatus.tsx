import {useEffect,useState} from 'react';
import {nativePushState,syncNativePush} from './nativePush';
import {nativeRequest} from './nativeBridge';
type Diagnostic={lastEventAt:number;lastStatus:string;tokenDirty:boolean;callStatus?:string};
export default function NativePushStatus({uid}:{uid:string}){
 const [state,setState]=useState(nativePushState),[diagnostic,setDiagnostic]=useState<Diagnostic>();
 useEffect(()=>{let active=true;const onChange=()=>{setState(nativePushState());void nativeRequest<Diagnostic>('notifications.diagnostics').then(value=>{if(active)setDiagnostic(value)}).catch(()=>{});};window.addEventListener('nexus:native-registration',onChange);const timer=setInterval(onChange,15000);onChange();return()=>{active=false;clearInterval(timer);window.removeEventListener('nexus:native-registration',onChange);};},[]);
 if(state==='idle'||state==='disabled')return null;
 const status=diagnostic?.lastStatus;
 const call: string|undefined=({connected:"Receptor de llamadas activo mientras usas Nexus Chat.",push_waiting:"En reposo: esperando avisos de llamada.",push_received:"Aviso de llamada recibido; comprobando la invitación.",queue_unavailable:"No se pudo iniciar la comprobación de llamada.",ongoing_service_unavailable:"Android no pudo mantener la llamada activa.",incoming:"Invitación de llamada recibida.",reconnecting:"Reconectando el receptor de llamadas…",validation_unavailable:"No se pudo validar una llamada.",starting:"Iniciando receptor de llamadas."} as Record<string,string>)[diagnostic?.callStatus||""];
 return <div className="native-notice-status" role="status"><small>{state==='ready'?'Dispositivo registrado para avisos en segundo plano.':state==='registering'?'Registrando este dispositivo…':'No se pudo registrar este dispositivo para avisos en segundo plano.'}</small>{state==='error'||diagnostic?.tokenDirty?<button type="button" onClick={()=>void syncNativePush(uid,true).catch(()=>{})}>Reintentar registro</button>:null}{diagnostic?.lastEventAt?<small>Último aviso recibido: {new Date(diagnostic.lastEventAt).toLocaleString()}. {status==='delivered'||status==='already_delivered'?'Entrega confirmada.':status==='queued'?'Confirmación pendiente.':''}</small>:null}{call&&<small>{call}</small>}</div>;
}
