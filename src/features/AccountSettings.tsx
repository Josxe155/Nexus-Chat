import {AtSign, User, Info, FileText, KeyRound, LockKeyhole, LogOut, Mail, MoreVertical, Phone, Shield, Trash2, CalendarDays, Radio, Bot, UserPlus, Plus, Copy, Check} from 'lucide-react';
import {useEffect,useMemo,useState} from 'react';
import FloatingMenu from './FloatingMenu';
import {SettingsRow,SettingsDialog} from './MobileSettingsControls';
import {birthdayStore,validBirthday,type Birthday,type BirthdayStore} from './accountBirthday';
import {copyText} from './copyText';
import './account-settings.css';
import './settings-reference113.css';
import './account-identity115.css';

export function AccountMenu({go}:{go:(page:string)=>void}) {
 const [at,setAt]=useState<{x:number;y:number}>();
 return <><button type="button" className="settings-overflow" aria-label="Opciones de cuenta" aria-haspopup="menu" aria-expanded={!!at} onClick={event=>{const box=event.currentTarget.getBoundingClientRect();setAt({x:box.right-320,y:box.bottom+4});}}><MoreVertical size={24}/></button>
 {at&&<FloatingMenu at={at} onClose={()=>setAt(undefined)} label="Opciones de cuenta" className="settings-account-menu">
 <button type="button" role="menuitem" onClick={()=>{setAt(undefined);go('report');}}><FileText size={22}/><span>Solicitar info. de mi cuenta</span></button>
 <button type="button" role="menuitem" className="settings-danger" onClick={()=>{setAt(undefined);go('delete');}}><Trash2 size={22}/><span>Eliminar cuenta</span></button>
 </FloatingMenu>}</>;
}
type AccountProps={uid?:string;birthdayOverride?:BirthdayStore;username:string;name:string;bio:string;number:string;go:(page:string)=>void;onLogout:()=>void;onName?:(value:string)=>Promise<boolean>;onBio?:(value:string)=>Promise<boolean>;onBioPrivacy?:()=>void;bioAudience?:string;busy?:boolean};
const splitName=(name:string)=>{const [given,...surname]=name.trim().split(/\s+/);return [given||'',surname.join(' ')]};
export default function AccountSettings({uid,birthdayOverride,username,name,bio,number,go,onLogout,onName,onBio,onBioPrivacy,bioAudience,busy}:AccountProps) {
 const [[given,surname],setNames]=useState(()=>splitName(name)),[draftBio,setBio]=useState(bio),[birthday,setBirthday]=useState(false);
 useEffect(()=>setNames(splitName(name)),[name]);useEffect(()=>setBio(bio),[bio]);
 const draftName=[given.trim(),surname.trim()].filter(Boolean).join(' '),nameChanged=draftName!==name.trim(),bioChanged=draftBio.trim()!==bio,limit=Math.max(140,bio.length);
 const store=useMemo(()=>birthdayOverride||(uid?birthdayStore(uid):null),[uid,birthdayOverride]);
 const [birth,setBirth]=useState<Birthday|null>(null),[birthLoad,setBirthLoad]=useState(false);
 useEffect(()=>{let live=true;setBirth(null);setBirthLoad(false);if(store)void store.load().then(value=>{if(live){setBirth(value);setBirthLoad(true);}}).catch(()=>{});return()=>{live=false};},[store]);
 return <div className="account-settings-page account-identity115">
 <section className="account-settings-group" aria-labelledby="account-name-title">
 <h3 id="account-name-title">Tu nombre</h3>
 {onName?<form className="reference-account-edit account-name-fields" onSubmit={event=>{event.preventDefault();if(given.trim()&&nameChanged&&draftName.length<=128)void onName(draftName);}}>
 <input aria-label="Nombre de perfil" placeholder="Nombre (requerido)" required maxLength={128} value={given} onChange={event=>setNames([event.target.value,surname])}/>
 <input aria-label="Apellidos" placeholder="Apellidos (opcional)" maxLength={128} value={surname} onChange={event=>setNames([given,event.target.value])}/>
 {nameChanged&&<div className="reference-edit-actions"><small>{draftName.length}/128</small><button disabled={busy||!given.trim()||draftName.length>128} type="submit">Guardar nombre</button></div>}
 </form>:<SettingsRow label={name||'Nombre'} detail="Nombre de perfil" icon={User} onClick={()=>go('profile')}/>}
 </section>
 <section className="account-settings-group" aria-label="Biografía">
 {onBio?<form className="reference-account-edit account-bio-field" onSubmit={event=>{event.preventDefault();if(bioChanged)void onBio(draftBio.trim());}}>
 <textarea aria-label="Biografía" placeholder="Añadir biografía" rows={2} maxLength={limit} value={draftBio} onChange={event=>setBio(event.target.value)}/>
 <div className="reference-edit-actions"><small aria-label="Caracteres disponibles">{limit-draftBio.length}</small>{bioChanged&&<button disabled={busy} type="submit">Guardar biografía</button>}</div></form>:<SettingsRow label={bio||'Añadir biografía'} detail="Biografía" icon={Info} onClick={()=>go('info')}/>}
 </section>
 <p className="phone-setting-note">Puedes añadir unas palabras sobre ti. Visibilidad: {bioAudience||'Según tu configuración'}. {onBioPrivacy&&<button type="button" className="reference-inline-link" onClick={onBioPrivacy}>Cambiar ›</button>} <button type="button" className="reference-inline-link" onClick={()=>go('info')}>Más opciones ›</button></p>
 <section className="account-settings-group reference-account-info" aria-labelledby="account-identity-title">
 <h3 id="account-identity-title">Tu información</h3>
 <SettingsRow label={number||'Número de Nexus'} detail="Número de Nexus" icon={Phone} onClick={()=>go('accountNumber')}/>
 <SettingsRow label={username?'@'+username:'Añadir nombre de usuario'} detail="Nombre de usuario" icon={AtSign} onClick={()=>go('accountUsername')}/>
 <SettingsRow label={birth?new Date(birth.year,birth.month-1,birth.day).toLocaleDateString('es',{day:'numeric',month:'long',year:'numeric'}):'Añadir cumpleaños'} detail="Cumpleaños" icon={CalendarDays} onClick={()=>setBirthday(true)}/>
 </section>
 <p className="phone-setting-note">Tu nombre de usuario permite que otras personas te encuentren sin compartir tu número de Nexus. Tu cumpleaños se guarda solo para ti; aún no se comparte con otros usuarios.</p>
 <section className="account-settings-group account-extra-group">
 <h3>Canal personal</h3><SettingsRow label="Añadir" icon={Radio} onClick={()=>go('accountPersonalChannel')}/>
 </section>
 <p className="phone-setting-note">Puedes crear canales para compartir publicaciones. Vincular un canal directamente al perfil aún no está disponible.</p>
 <section className="account-settings-group account-extra-group"><SettingsRow label="Automatización de chats" icon={Bot} onClick={()=>go('accountAutomation')}/></section>
 <section className="account-settings-group" aria-labelledby="account-security-title"><h3 id="account-security-title">Inicio de sesión y seguridad</h3>
 <SettingsRow label="Dirección de correo electrónico" icon={Mail} onClick={()=>go('accountEmail')}/>
 <SettingsRow label="Contraseña" icon={KeyRound} onClick={()=>go('accountPassword')}/>
 <SettingsRow label="Bloqueo de aplicación" icon={LockKeyhole} onClick={()=>go('lockPrivacy')}/>
 <SettingsRow label="Notificaciones de seguridad" icon={Shield} onClick={()=>go('security')}/>
 </section>
 <section className="account-settings-group"><button type="button" className="phone-setting-row account-logout" disabled><UserPlus size={23}/><span><strong>Añadir cuenta</strong><small>No disponible en esta versión</small></span></button><button type="button" className="phone-setting-row account-logout settings-danger" onClick={onLogout}><LogOut size={23}/><span>Cerrar sesión</span></button></section>
 {birthday&&<BirthdaySheet store={store} initial={birth} loaded={birthLoad} onClose={()=>setBirthday(false)} onSaved={value=>{setBirth(value);setBirthLoad(true);setBirthday(false);}}/>}
 </div>;
}
function BirthdaySheet({store,initial,loaded,onClose,onSaved}:{store:BirthdayStore|null;initial:Birthday|null;loaded:boolean;onClose:()=>void;onSaved:(v:Birthday|null)=>void}){
 const now=new Date();
 const [draft,setDraft]=useState<Birthday>(initial||{day:1,month:1,year:2000}),[saved,setSaved]=useState(initial),[ready,setReady]=useState(loaded),[pending,setPending]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;if(!store){setError('No está disponible la cuenta para guardar el cumpleaños.');return;}if(loaded){if(!ready){setSaved(initial);if(initial)setDraft(initial);setReady(true);setError('');}}else{void store.load().then(value=>{if(live){setSaved(value);if(value)setDraft(value);setReady(true);}}).catch(()=>{if(live)setError('No se pudo consultar tu cumpleaños. Vuelve a abrir el apartado.');});}return()=>{live=false};},[store,loaded,initial]);
 const choices=(n:number)=>Array.from({length:n},(_,i)=>i+1),months=choices(12).map(month=>new Date(2000,month-1,1).toLocaleDateString('es',{month:'long'}));
 const update=(key:keyof Birthday,value:number)=>setDraft(d=>{const next={...d,[key]:value};next.day=Math.min(next.day,new Date(next.year,next.month,0).getDate());return next});
 const run=async(remove:boolean)=>{if(!store||pending||!ready)return;if(!remove&&!validBirthday(draft)){setError('Selecciona una fecha válida que no esté en el futuro.');return;}setPending(true);setError('');try{if(remove)await store.remove();else await store.save(draft);onSaved(remove?null:draft);}catch{setError('No se pudo guardar el cambio. Inténtalo de nuevo.');}finally{setPending(false)}};
 return <SettingsDialog title="Cumpleaños" className="account-birthday-sheet" onClose={()=>{if(!pending)onClose();}} actions={<><button disabled={pending} onClick={onClose}>Cancelar</button>{saved&&<button className="settings-danger" disabled={!ready||pending} onClick={()=>void run(true)}>Quitar</button>}<button disabled={!ready||pending||!validBirthday(draft)} onClick={()=>void run(false)}>Guardar</button></>}>
 <p>Tu cumpleaños se guarda de forma privada. No se muestra a tus contactos.</p>
 <div className="account-birthday-wheels"><label>Día<select disabled={!ready||pending} aria-label="Día" value={draft.day} onChange={e=>update('day',+e.target.value)}>{choices(new Date(draft.year,draft.month,0).getDate()).map(day=><option key={day}>{day}</option>)}</select></label><label>Mes<select disabled={!ready||pending} aria-label="Mes" value={draft.month} onChange={e=>update('month',+e.target.value)}>{months.map((month,i)=><option key={i} value={i+1}>{month}</option>)}</select></label><label>Año<select disabled={!ready||pending} aria-label="Año" value={draft.year} onChange={e=>update('year',+e.target.value)}>{Array.from({length:now.getFullYear()-1899},(_,i)=>now.getFullYear()-i).map(year=><option key={year}>{year}</option>)}</select></label></div>
 {!ready&&!error&&<p>Consultando cumpleaños…</p>}{error&&<p role="alert">{error}</p>}
 </SettingsDialog>
}
function AccountArt({kind}:{kind:'number'|'channel'|'automation'}){const Icon=kind==='number'?Phone:kind==='channel'?Radio:Bot;return <div aria-hidden="true" className={'account-art account-art-'+kind}><span><Icon size={62} strokeWidth={1.8}/></span><i/><b/></div>}
export function AccountNumberPage({number,loading,error,busy}: {number:string;loading?:boolean;error?:string;busy?:boolean}){
 const [copied,setCopied]=useState(false),[failure,setFailure]=useState('');
 return <div className="account115-detail"><AccountArt kind="number"/><h3>Tu número de Nexus</h3><strong className="account115-number">{loading?'Consultando tu número…':number||error||'Número todavía no asignado'}</strong><p>Este número es tu identificador dentro de Nexus Chat. No corresponde a una tarjeta SIM ni a una línea de teléfono.</p><p>Se conserva al cambiar tu nombre de usuario. En esta versión no puede cambiarse por otro número.</p><button type="button" className="account115-primary" disabled={!number||busy||loading} onClick={()=>void copyText(number).then(()=>{setCopied(true);setFailure('')}).catch(()=>setFailure('No se pudo copiar el número.'))}>{copied?<Check size={19}/>:<Copy size={19}/>} {copied?'Copiado':'Copiar número'}</button><button type="button" className="account115-secondary" disabled>Cambiar número</button>{failure&&<p role="alert">{failure}</p>}</div>
}
export function AccountPersonalChannelPage({onCreate}: {onCreate:()=>void}){
 return <div className="account115-detail"><AccountArt kind="channel"/><h3>Canal personal</h3><p>Los canales te permiten publicar novedades para quienes los siguen.</p><section className="account-settings-group account115-selection"><h3>Selecciona tu canal</h3><p>La selección de un canal para mostrarlo en tu perfil aún no está disponible.</p><button type="button" className="phone-setting-row" onClick={onCreate}><Plus size={22}/>Crear un canal</button></section></div>
}
export function AccountAutomationPage(){
 return <div className="account115-detail"><AccountArt kind="automation"/><h3>Automatización de chats</h3><p>La conexión de bots para automatizar conversaciones todavía no está disponible en Nexus Chat. No se compartirán ni enviarán tus mensajes automáticamente.</p><section className="account-settings-group account115-selection"><h3>Bot de chat</h3><button type="button" className="phone-setting-row" disabled><Bot size={22}/><span>Conectar bot<small>No disponible</small></span></button></section></div>
}
