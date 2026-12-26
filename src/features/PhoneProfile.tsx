import {useState,type CSSProperties} from 'react';
import {AtSign, Camera, Images, Info, Phone, Trash2, User, Settings, Pencil, QrCode, MoreVertical, Palette, Link2, Check, Sparkles, Star, Heart, Moon, Sun, CircleSlash, Zap} from 'lucide-react';
import type {UserProfile} from '../types';
import {SettingsDialog, SettingsRow} from './MobileSettingsControls';
import {usernameAvailableAt} from './profileIdentity';
import {contactCodeURL,updateContactCode} from './contactCode';
import {readBrowserValue,writeBrowserValue} from './browserStorage';
import {copyText} from './copyText';
import {useStatuses,type StatusGroup} from './StatusExperience';
import './telegram-profile-editor.css';

type EditField = 'name' | 'username';
const PROFILE_COLORS = [
  ['#d24c50','Rojo'],['#e28142','Naranja'],['#8965cf','Violeta'],['#2e987a','Verde'],
  ['#219fb3','Turquesa'],['#218bcf','Azul'],['#d05b88','Rosa'],
] as const;
const PROFILE_PATTERNS = [
  {id:'none',label:'Sin icono',Icon:CircleSlash},{id:'sparkles',label:'Destellos',Icon:Sparkles},
  {id:'star',label:'Estrella',Icon:Star},{id:'heart',label:'Corazón',Icon:Heart},
  {id:'moon',label:'Luna',Icon:Moon},{id:'sun',label:'Sol',Icon:Sun},{id:'zap',label:'Rayo',Icon:Zap},
] as const;
const DEFAULT_COLOR='#218bcf';
export async function copyOwnProfileLink(uid:string) {
 const token=await updateContactCode(uid);
 await copyText(contactCodeURL(token));
}
function ProfilePattern({pattern}:{pattern:string}) {
 const Icon=PROFILE_PATTERNS.find(item=>item.id===pattern)?.Icon;
 if(!Icon||pattern==='none')return null;
 return <span className="nexus-profile-pattern" aria-hidden="true">{Array.from({length:9},(_,index)=><Icon key={index}/>)}</span>;
}

function useProfileDesign(uid:string) {
  const colorKey='nexus-profile-color:'+uid;
  const patternKey='nexus-profile-pattern:'+uid;
  const [profileColor,setProfileColor]=useState(()=>PROFILE_COLORS.some(([hex])=>hex===readBrowserValue(colorKey))?readBrowserValue(colorKey)!:DEFAULT_COLOR);
  const [profilePattern,setProfilePattern]=useState(()=>PROFILE_PATTERNS.some(item=>item.id===readBrowserValue(patternKey))?readBrowserValue(patternKey)!:'none');
  const [customized,setCustomized]=useState(()=>!!readBrowserValue(colorKey));
  const [draftColor,setDraftColor]=useState(profileColor),[draftPattern,setDraftPattern]=useState(profilePattern);
  const [colorPicker,setColorPicker]=useState(false);
  const openColor=()=>{setDraftColor(profileColor);setDraftPattern(profilePattern);setColorPicker(true);};
  const applyColor=()=>{setProfileColor(draftColor);setProfilePattern(draftPattern);setCustomized(true);writeBrowserValue(colorKey,draftColor);writeBrowserValue(patternKey,draftPattern);setColorPicker(false);};
  return {profileColor,profilePattern,customized,draftColor,draftPattern,colorPicker,setColorPicker,openColor,applyColor,setDraftColor,setDraftPattern};
}
type ProfileDesign=ReturnType<typeof useProfileDesign>;
function ProfileMenu({user,photo,design,onQr,onUsername,onCopyLink=copyOwnProfileLink}:{user:UserProfile;photo:string;design:ProfileDesign;onQr:()=>void;onUsername:()=>void;onCopyLink?:(uid:string)=>Promise<void>}) {
 const {colorPicker,setColorPicker,draftColor,draftPattern,setDraftColor,setDraftPattern,applyColor,openColor}=design;
 const [menu,setMenu]=useState(false),[linkError,setLinkError]=useState('');
 return <>
    <div className="telegram-profile-menu-row"><button aria-label="Código QR" type="button" onClick={onQr}><QrCode/></button><button type="button" aria-label="Opciones del perfil" aria-expanded={menu} onClick={()=>setMenu(!menu)}><MoreVertical/></button></div>
    {menu&&<div className="telegram-profile-menu" role="menu"><button role="menuitem" type="button" onClick={()=>{setMenu(false);openColor();}}><Palette/>Cambiar color del perfil</button><button type="button" role="menuitem" onClick={()=>{setMenu(false);onUsername();}}><AtSign/>Cambiar nombre de usuario</button><button type="button" role="menuitem" onClick={async()=>{setMenu(false);setLinkError('');try{await onCopyLink(user.uid);}catch{setLinkError('No se pudo copiar el enlace. Inténtalo de nuevo.');}}}><Link2/>Copiar enlace al perfil</button></div>}
    {colorPicker&&<SettingsDialog title="Color del perfil" className="nexus-profile-color-dialog" onClose={()=>setColorPicker(false)} actions={<><button onClick={()=>setColorPicker(false)}>Cancelar</button><button className="nexus-profile-apply" onClick={applyColor}>Aplicar cambios</button></>}>
      <div className="nexus-profile-color-preview" style={{'--preview-color':draftColor} as CSSProperties}>
        <ProfilePattern pattern={draftPattern}/><img src={photo} alt=""/><strong>{user.nombre}</strong><small>{user.online?'en línea':'Vista previa del perfil'}</small>
      </div>
      <h4>Color</h4><div className="nexus-profile-palette" role="group" aria-label="Colores del perfil">{PROFILE_COLORS.map(([color,name])=><button key={color} style={{'--swatch':color} as CSSProperties} aria-label={name} title={name} aria-pressed={draftColor===color} onClick={()=>setDraftColor(color)}>{draftColor===color&&<Check size={20}/>}</button>)}</div>
      <h4>Icono del fondo</h4><div className="nexus-profile-pattern-options" role="group" aria-label="Iconos del fondo">{PROFILE_PATTERNS.map(({id,label,Icon})=><button key={id} aria-label={label} title={label} aria-pressed={draftPattern===id} onClick={()=>setDraftPattern(id)}><Icon size={23}/></button>)}</div>
      <p>Personaliza tu perfil gratis. Estos cambios se guardan en este dispositivo.</p>
    </SettingsDialog>}
    {linkError&&<p className="nexus-profile-copy-error" role="alert">{linkError}</p>}
 </>;
}
export function DesktopProfileAppearance({user,photo,onQr,onUsername}:{user:UserProfile;photo:string;onQr:()=>void;onUsername:()=>void}) {
 const design=useProfileDesign(user.uid);
 return <div className="telegram-profile-page desktop-profile-appearance" style={{'--profile-color':design.profileColor} as CSSProperties}>
   <ProfileMenu user={user} photo={photo} design={design} onQr={onQr} onUsername={onUsername}/>
   {design.customized&&<div className="nexus-profile-hero is-customized"><ProfilePattern pattern={design.profilePattern}/><h2 className="telegram-profile-name">{user.nombre}</h2></div>}
 </div>;
}

export default function PhoneProfile({user, photo, bio, number, busy, error, go, onIdentity, onCopyLink=copyOwnProfileLink}: {
  user: UserProfile; photo: string; bio: string; number: string; busy: boolean; error: string; go: (next: string) => void;
  onIdentity: (field: EditField, value: string) => Promise<boolean>;
  onCopyLink?: (uid:string)=>Promise<void>;
}) {
  const statuses=useStatuses();
  const own=statuses?.groups?.find((group:StatusGroup)=>group.owner===user.uid) as StatusGroup|undefined;
  const design=useProfileDesign(user.uid);
  const {profileColor,profilePattern,customized}=design;
  const [field, setField] = useState<EditField>();
  const [draft, setDraft] = useState('');
  const [numberOpen, setNumberOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const available = usernameAvailableAt(user.usernameChangedAt);
  const locked = available > Date.now();
  const edit = (next: EditField) => {setDraft(next==='name'?user.nombre:user.username);setField(next);};
  return <div className="phone-profile-page telegram-profile-page" style={{'--profile-color':profileColor} as CSSProperties}>
    <ProfileMenu user={user} photo={photo} design={design} onQr={()=>go('contactQr')} onUsername={()=>edit('username')} onCopyLink={onCopyLink}/>
    <div className={'nexus-profile-hero'+(customized?' is-customized':'')}><ProfilePattern pattern={customized?profilePattern:'none'}/><div className="phone-profile-photo">
      <button type="button" className="phone-profile-image-button" aria-label="Ver foto del perfil" onClick={()=>go('profilePhoto')}><img src={photo} alt="Foto del perfil"/></button>
      <button type="button" className="phone-profile-camera" aria-label="Cambiar foto del perfil" onClick={()=>go('profilePhotoEdit')}><Camera size={22}/></button>
    </div>
    <h2 className="telegram-profile-name">{user.nombre}</h2>{user.online&&<p className="telegram-profile-online">en línea</p>}</div>
    <div className="telegram-profile-actions"><button onClick={()=>go('profilePhotoEdit')}><Camera/>Establecer foto</button><button onClick={()=>edit('name')}><Pencil/>Editar info.</button><button onClick={()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:{screen:'settings'}}))}><Settings/>Ajustes</button></div>
    <div className="telegram-profile-fields">
      <button className="telegram-profile-field" onClick={()=>{setNumberOpen(true);setCopied(false);}}><strong>{number||'Número todavía no asignado'}</strong><small>Número de Nexus</small></button>
      <button className="telegram-profile-field" onClick={()=>go('info')}><strong>{bio||'Añadir biografía'}</strong><small>Biografía</small></button>
      <button className="telegram-profile-field" onClick={()=>edit('username')}><strong>{user.username?'@'+user.username:'Añadir nombre de usuario'}</strong><small>Nombre de usuario</small></button>
    </div>
    <section className="telegram-profile-posts" aria-label="Historias del perfil"><h3>Historias</h3>{own?.items.length?<button onClick={()=>statuses.openGroup(own)}>{own.items.length} {own.items.length===1?'historia activa':'historias activas'}</button>:<p>Aún no hay historias</p>}<button className="telegram-profile-post-button" onClick={()=>statuses?.create('camera')}><Camera size={20}/>Añadir una historia</button></section>
    {field&&<SettingsDialog title={field==='name'?'Editar nombre':'Nombre de usuario'} onClose={()=>{if(!busy)setField(undefined);}} actions={<>
      <button type="button" disabled={busy} onClick={()=>setField(undefined)}>Cancelar</button>
      <button type="button" disabled={busy||!draft.trim()||(field==='username'&&locked)} onClick={async()=>{
        if(await onIdentity(field,draft))setField(undefined);
      }}>Guardar</button>
    </>}>
      {field==='username'&&<p>{locked?'Podrás cambiar tu usuario el '+new Date(available).toLocaleDateString('es')+'.':'Puedes cambiar tu nombre de usuario cada 30 días.'}</p>}
      <input className="phone-profile-edit-input" aria-label={field==='name'?'Nombre':'Nombre de usuario'} value={draft}
        disabled={busy||(field==='username'&&locked)} maxLength={field==='name'?128:32} onChange={event=>setDraft(event.target.value)}/>
      {error&&<p role="alert">{error}</p>}
    </SettingsDialog>}
    {numberOpen&&<SettingsDialog title="Número de Nexus" onClose={()=>setNumberOpen(false)} actions={<>
      <button type="button" onClick={()=>setNumberOpen(false)}>Cerrar</button>
      <button type="button" disabled={!number} onClick={()=>void copyText(number).then(()=>setCopied(true)).catch(()=>setCopied(false))}>Copiar</button>
    </>}><p>{number||'Número todavía no asignado'}</p>{copied&&<p role="status">Número copiado.</p>}</SettingsDialog>}
  </div>;
}

export function PhoneProfilePhotoActions({hasPhoto, busy, onPhoto}: {
  hasPhoto: boolean; busy: boolean; onPhoto: (file: File | null) => Promise<boolean>;
}) {
  return <div className="phone-profile-photo-actions">
    <label><Camera size={23}/><span>Cámara</span><input type="file" accept="image/*" capture="user" aria-label="Tomar foto" disabled={busy} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';if(file)void onPhoto(file);
    }}/></label>
    <label><Images size={23}/><span>Galería</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Elegir foto de la galería" disabled={busy} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';if(file)void onPhoto(file);
    }}/></label>
    {hasPhoto&&<button type="button" disabled={busy} onClick={()=>void onPhoto(null)}><Trash2 size={23}/> Quitar foto</button>}
  </div>;
}
