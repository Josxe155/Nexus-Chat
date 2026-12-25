import {useState} from 'react';
import {AtSign, Camera, Images, Info, Phone, Trash2, User, Settings, Pencil, QrCode, MoreVertical, Palette, Link2} from 'lucide-react';
import type {UserProfile} from '../types';
import {SettingsDialog, SettingsRow} from './MobileSettingsControls';
import {usernameAvailableAt} from './profileIdentity';
import {contactCodeURL,updateContactCode} from './contactCode';
import {readBrowserValue,writeBrowserValue} from './browserStorage';
import {copyText} from './copyText';
import {useStatuses,type StatusGroup} from './StatusExperience';

type EditField = 'name' | 'username';

export default function PhoneProfile({user, photo, bio, number, busy, error, go, onIdentity}: {
  user: UserProfile; photo: string; bio: string; number: string; busy: boolean; error: string; go: (next: string) => void;
  onIdentity: (field: EditField, value: string) => Promise<boolean>;
}) {
  const statuses=useStatuses();
  const own=statuses?.groups?.find((group:StatusGroup)=>group.owner===user.uid) as StatusGroup|undefined;
  const colorKey='nexus-profile-color:'+user.uid;
  const colors=['#218bcf','#8965cf','#2e987a','#e28142','#d05b88'];
  const [profileColor,setProfileColor]=useState(()=>colors.includes(readBrowserValue(colorKey)||'')?readBrowserValue(colorKey)!:colors[0]);
  const [menu,setMenu]=useState(false),[colorPicker,setColorPicker]=useState(false),[linkFeedback,setLinkFeedback]=useState('');
  const [field, setField] = useState<EditField>();
  const [draft, setDraft] = useState('');
  const [numberOpen, setNumberOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const available = usernameAvailableAt(user.usernameChangedAt);
  const locked = available > Date.now();
  const edit = (next: EditField) => {setDraft(next==='name'?user.nombre:user.username);setField(next);};
  return <div className="phone-profile-page telegram-profile-page" style={{'--profile-color':profileColor} as React.CSSProperties}>
    <div className="telegram-profile-menu-row"><button aria-label="Código QR" onClick={()=>go('contactQr')}><QrCode/></button><button aria-label="Opciones del perfil" aria-expanded={menu} onClick={()=>setMenu(!menu)}><MoreVertical/></button></div>
    {menu&&<div className="telegram-profile-menu" role="menu"><button role="menuitem" onClick={()=>{setMenu(false);setColorPicker(true);}}><Palette/>Cambiar color del perfil</button><button role="menuitem" onClick={()=>{setMenu(false);edit('username');}}><AtSign/>Cambiar nombre de usuario</button><button role="menuitem" onClick={async()=>{setMenu(false);try{const token=await updateContactCode(user.uid);await copyText(contactCodeURL(token));setLinkFeedback('Enlace copiado.');}catch{setLinkFeedback('No se pudo copiar el enlace.');}}}><Link2/>Copiar enlace al perfil</button></div>}
    {colorPicker&&<SettingsDialog title="Color del perfil" onClose={()=>setColorPicker(false)} actions={<button onClick={()=>setColorPicker(false)}>Listo</button>}><p>Personaliza este perfil en este dispositivo, gratis.</p><div className="telegram-profile-colors">{colors.map(color=><button key={color} style={{background:color}} aria-label={'Color '+color} aria-pressed={profileColor===color} onClick={()=>{setProfileColor(color);writeBrowserValue(colorKey,color);}}/>)}</div></SettingsDialog>}
    {linkFeedback&&<p role="status">{linkFeedback}</p>}
    <div className="phone-profile-photo">
      <button type="button" className="phone-profile-image-button" aria-label="Ver foto del perfil" onClick={()=>go('profilePhoto')}><img src={photo} alt="Foto del perfil"/></button>
      <button type="button" className="phone-profile-camera" aria-label="Cambiar foto del perfil" onClick={()=>go('profilePhotoEdit')}><Camera size={22}/></button>
    </div>
    <h2 className="telegram-profile-name">{user.nombre}</h2>{user.online&&<p className="telegram-profile-online">en línea</p>}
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
