import {PhoneArt} from './PhoneArt';
import {useState} from 'react';
import {ArrowRight,Check,ChevronRight,Copy,FileKey2,Globe,KeyRound,Languages,Link2,LockKeyhole,MonitorSmartphone,Network,Plus,QrCode,ShieldCheck,ShieldOff,Smartphone,Sparkles,Trash2,UserPlus,Users,CalendarDays,ScanLine,Shield,Cloud,AtSign} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';
import {SettingsDialog} from './MobileSettingsControls';
import {copyText} from './copyText';
import {calendarURL,strictPatch,safeProfileLink} from './phoneTools';
import type {PrivacyOptions} from './privacy';

export const offers={
 devices:[MonitorSmartphone,'Dispositivos vinculados','Usa Nexus en otros dispositivos','El inicio de sesión por QR aún no está disponible. Puedes abrir Nexus en otro navegador e iniciar sesión con tu cuenta.','Vincular un dispositivo','Escanear código QR','Cerrar otras sesiones'],
 passkeys:[KeyRound,'Llaves de acceso','Inicia sesión con tu dispositivo','El bloqueo local ya admite la verificación del dispositivo. Registrar una llave para iniciar sesión requiere verificación en el servidor.','Crear una llave de acceso','Administrar llaves de acceso'],
 twoStep:[ShieldCheck,'Verificación en dos pasos','Añade una segunda comprobación','La verificación adicional al iniciar sesión está desactivada en el servicio de acceso de Nexus.','Activar verificación en dos pasos','Aplicación de autenticación','Dispositivos de confianza'],
 addAccount:[UserPlus,'Añadir cuenta','Usa más de una cuenta','Este navegador admite una sesión de Nexus a la vez. Para entrar con otra cuenta puedes cerrar la sesión actual desde Cuenta.','Añadir una cuenta','Elegir país','Verificar número por SMS'],
 usernameKey:[AtSign,'Clave de nombre de usuario','Controla quién inicia un chat','La validación de una clave para nuevos contactos aún no está habilitada. El nombre de usuario sigue funcionando como antes.','Crear clave','Cambiar clave','Eliminar clave'],
 parents:[Users,'Controles parentales','Administrar una cuenta familiar','Nexus aún no vincula cuentas familiares ni permite administrar los ajustes de otra persona.','Vincular una cuenta familiar','Configurar controles'],
 backupKey:[FileKey2,'Copia de seguridad cifrada','Protege tu copia de seguridad','El formato actual de las copias de Nexus no admite restauración con una contraseña o clave de recuperación.','Usar llave de acceso','Crear contraseña','Generar clave de recuperación'],
 privateData:[Shield,'Tratamiento privado','Privacidad de las funciones de IA','El modo temporal evita guardar el historial en este navegador. Las consultas se procesan con proveedores externos. El procesamiento privado aislado no está habilitado.','Activar tratamiento privado','Ayuda para escribir','Resúmenes de mensajes'],
 proxy:[Network,'Proxy','Configurar un servidor proxy','Este navegador utiliza los ajustes de red del sistema. Nexus todavía no puede enrutar los mensajes y llamadas por un proxy propio.','Configurar proxy','Usar proxy'],
 language:[Languages,'Idioma de la aplicación','Español','Esta versión está disponible en español. Los demás idiomas requieren traducciones de las pantallas y mensajes de la aplicación.','Idioma del dispositivo','English','Português','Français'],
 beta:[Sparkles,'Actualizaciones de la aplicación','Acceso anticipado','Actualmente solo se distribuye la versión estable. En Acerca de la web puedes buscar actualizaciones disponibles.','Acceso anticipado a las funciones','Configurar actualizaciones automáticas'],
 verify:[ScanLine,'Verificar el cifrado','Seguridad de esta conversación','Nexus protege la conexión, pero los mensajes nuevos no tienen cifrado de extremo a extremo. El QR del perfil identifica un contacto y no permite verificar el cifrado.','Escanear código de seguridad','Compartir código de seguridad'],
 limited:[ShieldOff,'Chat limitado','Limita el uso de los mensajes','Esta versión aún no impide que los participantes exporten el chat o guarden archivos. Restringir chat solo lo oculta en tu dispositivo.','Activar chat limitado','Limitar exportación','Limitar archivos compartidos'],
 links:[Link2,'Enlaces','Enlaces personales','Puedes guardar enlaces en este navegador y copiarlos para compartirlos. No se publican en tu perfil.','Visibilidad para contactos','Verificar enlace'],
 numberChange:[Smartphone,'Cambiar número','Cambiar tu número de Nexus','Para cambiar un número es necesario verificar su titularidad. Nexus todavía no admite este cambio desde la aplicación.','Verificar el nuevo número'],
 calendar:[CalendarDays,'Calendarios conectados','Añade un evento a tu calendario','Desde el formulario de un evento puedes abrirlo en Google Calendar u Outlook. Revisa y guarda la invitación allí. La sincronización automática no está habilitada.','Calendario de Google','Microsoft Outlook'],
} as const;
export type Offer=keyof typeof offers;
export function OfferButton({kind,uid,label}:{kind:Offer;uid?:string;label?:string}){
 const [show,setShow]=useState(false);
 const [Icon,title]=offers[kind];
 return <><button type="button" className="nt-row nt-entry" onClick={()=>setShow(true)}><Icon/><span>{label||title}</span><ChevronRight/></button>
 {show&&<OfferPage kind={kind} uid={uid} close={()=>setShow(false)}/>}</>;
}
type EventDraft={start:number;end:number;name:string;description:string;place:string;link:string};
export function OfferPage({kind,close,uid,event}:{kind:Offer;close:()=>void;uid?:string;event?:EventDraft}){
 const [Icon,title,heading,detail,...options]=offers[kind];
 const [choice,choose]=useState('');
 const service=choice===options[0]?'google':'outlook';
 let url='',problem='';
 if(event&&choice)try{url=calendarURL(service,event)}catch(e){problem=(e as Error).message}
 const ready=!!url;
 return <PhoneReferencePage title={title} className={"nx-tools nt-"+kind} onBack={close}>
  <div className="nt-hero"><PhoneArt kind={kind} icon={Icon}/><h3>{heading}</h3><p>{detail}</p></div>
  {kind==='links'&&uid&&<LocalLinks uid={uid}/>}
  {kind==='devices'&&<><h3>Este dispositivo</h3><div className="nt-row"><Smartphone/><span>Este navegador<small>Sesión actual</small></span></div></>}
  {kind==='language'&&<div className="nt-row"><Check/>Español</div>}
  {options.map((item,i)=>{
   const Mark=kind==='calendar'?CalendarDays:kind==='devices'&&i<2?QrCode:kind==='language'||kind==='proxy'?Globe:kind==='backupKey'?Cloud:kind==='twoStep'&&i===2?MonitorSmartphone:LockKeyhole;
   return <button className="nt-row" key={item} type="button" onClick={()=>choose(item)}>{kind==='calendar'?<b aria-hidden="true" className={'nt-calendar-icon icon-'+i}>{i?'O':'31'}</b>:<Mark/>}<span>{item}<small>{kind==='calendar'?(event?'Abrir con este evento':'Abrir calendario'):'No disponible'}</small></span><ChevronRight/></button>
  })}
  {choice&&<SettingsDialog title={choice} onClose={()=>choose('')} actions={<>
    <button onClick={()=>choose('')}>{kind==='calendar'?'Cancelar':'Entendido'}</button>
    {kind==='calendar'&&!problem&&<a className="nt-external" rel="noopener noreferrer" target="_blank" href={url||(service==='google'?'https://calendar.google.com/':'https://outlook.live.com/calendar/')}>Abrir</a>}
   </>}><p>{kind==='calendar'?problem||(ready?'Se compartirán el título, las fechas, la descripción, el lugar y el enlace con el calendario elegido. No se enviará un mensaje al chat.':'Se abrirá el calendario en otra pestaña. Nexus no tendrá acceso a tu agenda.'):'Esta opción no está disponible. '+detail}</p></SettingsDialog>}
 </PhoneReferencePage>;
}
function LocalLinks({uid}:{uid:string}){
 const key='nexus-links:'+uid;
 const [links,setLinks]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem(key)||'[]').filter((s:unknown)=>typeof s==='string'&&safeProfileLink(s)===s).slice(0,5)}catch{return []}});
 const [draft,setDraft]=useState(''),[notice,setNotice]=useState('');
 function save(next:string[]){
  try{localStorage.setItem(key,JSON.stringify(next));setLinks(next);setDraft('');setNotice('')}
  catch{setNotice('No se pudo guardar en este navegador.')}
 }
 return <section>
 {links.map((s,i)=><div className="nt-row" key={s}><a href={s} rel="noopener noreferrer" target="_blank">{s}</a><button aria-label={'Copiar enlace '+(i+1)} onClick={()=>void copyText(s).then(()=>setNotice('Enlace copiado.'),()=>setNotice('No se pudo copiar.'))}><Copy/></button><button aria-label={'Quitar enlace '+(i+1)} onClick={()=>save(links.filter(x=>x!==s))}><Trash2/></button></div>)}
 {links.length<5&&<form onSubmit={e=>{e.preventDefault();const next=safeProfileLink(draft);if(!next||links.includes(next))setNotice('Escribe un enlace HTTPS nuevo y válido.');else save([...links,next])}}><input aria-label="Dirección del enlace" placeholder="https://" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={512}/><button className="nt-primary"><Plus/>Añadir enlace</button></form>}
 {notice&&<p role="status">{notice}</p>}</section>
}
export function StrictPrivacy({privacy,apply}:{privacy:PrivacyOptions;apply:(value:Partial<PrivacyOptions>)=>Promise<boolean>}){
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false);
 const patch=strictPatch(privacy);
 const active=Object.keys(patch).length===0;
 return <div className="nx-tools"><div className="nt-hero"><PhoneArt kind="strict" icon={ShieldCheck}/><h3>Ajustes estrictos de la cuenta</h3><p>Aplica estas medidas juntas. Después puedes modificar cada control desde Privacidad.</p></div>
 <div className="nt-row"><Users/><span>Limitar a tus contactos quién puede añadirte a grupos y ver tu foto e información.</span></div>
 <div className="nt-row"><Smartphone/><span>Silenciar llamadas de desconocidos y proteger tu IP en llamadas.<small>Puede reducir la calidad o impedir una llamada si el servidor de retransmisión no está disponible.</small></span></div>
 <div className="nt-row"><LockKeyhole/><span>Ocultar la última conexión y el estado en línea. Desactivar confirmaciones de lectura individuales.</span></div>
 <button className="nt-primary" disabled={active||busy} onClick={()=>setConfirm(true)}>{active?<><Check/>Medidas aplicadas</>:<>Revisar cambios<ArrowRight/></>}</button>
 {confirm&&<SettingsDialog title="¿Aplicar estas medidas?" onClose={()=>setConfirm(false)} actions={<><button onClick={()=>setConfirm(false)}>Cancelar</button><button onClick={async()=>{setConfirm(false);setBusy(true);try{await apply(patch)}finally{setBusy(false)}}}>Aplicar</button></>}><p>Se conservarán las restricciones de audiencia que ya sean más estrictas. No se cambiarán los mensajes existentes.</p></SettingsDialog>}
 </div>
}
