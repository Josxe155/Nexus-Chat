import {AtSign, User, Info, FileText, KeyRound, LockKeyhole, LogOut, Mail, MoreVertical, Phone, Shield, Trash2} from 'lucide-react';
import {useEffect,useState} from 'react';
import FloatingMenu from './FloatingMenu';
import {SettingsRow} from './MobileSettingsControls';
import './account-settings.css';
import './settings-reference113.css';

export function AccountMenu({go}:{go:(page:string)=>void}) {
 const [at,setAt]=useState<{x:number;y:number}>();
 return <><button type="button" className="settings-overflow" aria-label="Opciones de cuenta" aria-haspopup="menu" aria-expanded={!!at} onClick={event=>{const box=event.currentTarget.getBoundingClientRect();setAt({x:box.right-320,y:box.bottom+4});}}><MoreVertical size={24}/></button>
 {at&&<FloatingMenu at={at} onClose={()=>setAt(undefined)} label="Opciones de cuenta" className="settings-account-menu">
 <button type="button" role="menuitem" onClick={()=>{setAt(undefined);go('report');}}><FileText size={22}/><span>Solicitar info. de mi cuenta</span></button>
 <button type="button" role="menuitem" className="settings-danger" onClick={()=>{setAt(undefined);go('delete');}}><Trash2 size={22}/><span>Eliminar cuenta</span></button>
 </FloatingMenu>}</>;
}
type AccountProps={username:string;name:string;bio:string;number:string;go:(page:string)=>void;onLogout:()=>void;onName?:(value:string)=>Promise<boolean>;onBio?:(value:string)=>Promise<boolean>;onBioPrivacy?:()=>void;bioAudience?:string;busy?:boolean};
export default function AccountSettings({username,name,bio,number,go,onLogout,onName,onBio,onBioPrivacy,bioAudience,busy}:AccountProps) {
 const [draftName,setName]=useState(name),[draftBio,setBio]=useState(bio);
 useEffect(()=>setName(name),[name]);useEffect(()=>setBio(bio),[bio]);
 const nameChanged=draftName.trim()!==name,bioChanged=draftBio.trim()!==bio,limit=Math.max(140,bio.length);
 return <div className="account-settings-page">
 <section className="account-settings-group" aria-labelledby="account-name-title">
 <h3 id="account-name-title">Tu nombre</h3>
 {onName?<form className="reference-account-edit" onSubmit={event=>{event.preventDefault();if(draftName.trim()&&nameChanged)void onName(draftName.trim());}}>
 <input aria-label="Nombre de perfil" placeholder="Nombre y apellido" required maxLength={128} value={draftName} onChange={event=>setName(event.target.value)}/>
 {nameChanged&&<div className="reference-edit-actions"><small>{draftName.length}/128</small><button disabled={busy||!draftName.trim()} type="submit">Guardar nombre</button></div>}
 </form>:<SettingsRow label={name||'Nombre'} detail="Nombre de perfil" icon={User} onClick={()=>go('profile')}/>}
 </section>
 <section className="account-settings-group" aria-label="Biografía">
 {onBio?<form className="reference-account-edit" onSubmit={event=>{event.preventDefault();if(bioChanged)void onBio(draftBio.trim());}}>
 <textarea aria-label="Biografía" placeholder="Añadir biografía" rows={2} maxLength={limit} value={draftBio} onChange={event=>setBio(event.target.value)}/>
 <div className="reference-edit-actions"><small>{limit-draftBio.length}</small>{bioChanged&&<button disabled={busy} type="submit">Guardar biografía</button>}</div></form>:<SettingsRow label={bio||'Añadir biografía'} detail="Biografía" icon={Info} onClick={()=>go('info')}/>}
 </section>
 <p className="phone-setting-note">Visibilidad de tu biografía: {bioAudience||'Según tu configuración'}. {onBioPrivacy&&<button type="button" className="reference-inline-link" onClick={onBioPrivacy}>Cambiar ›</button>} <button type="button" className="reference-inline-link" onClick={()=>go('info')}>Más opciones ›</button></p>
 <section className="account-settings-group reference-account-info" aria-labelledby="account-identity-title">
 <h3 id="account-identity-title">Tu información</h3>
 <SettingsRow label={number||'Número de Nexus'} detail="Identificador de Nexus" icon={Phone} onClick={()=>go('accountNumber')}/>
 <SettingsRow label={username?'@'+username:'Elegir nombre de usuario'} detail="Nombre de usuario" icon={AtSign} onClick={()=>go('accountUsername')}/>
 </section><p className="phone-setting-note">Tu nombre de usuario permite que otras personas te encuentren sin compartir tu número de teléfono.</p>
 <section className="account-settings-group" aria-labelledby="account-security-title"><h3 id="account-security-title">Inicio de sesión y seguridad</h3>
 <SettingsRow label="Dirección de correo electrónico" icon={Mail} onClick={()=>go('accountEmail')}/>
 <SettingsRow label="Contraseña" icon={KeyRound} onClick={()=>go('accountPassword')}/>
 <SettingsRow label="Bloqueo de aplicación" icon={LockKeyhole} onClick={()=>go('lockPrivacy')}/>
 <SettingsRow label="Notificaciones de seguridad" icon={Shield} onClick={()=>go('security')}/>
 </section>
 <section className="account-settings-group"><button type="button" className="phone-setting-row account-logout settings-danger" onClick={onLogout}><LogOut size={23}/><span>Cerrar sesión</span></button></section>
 </div>;
}
