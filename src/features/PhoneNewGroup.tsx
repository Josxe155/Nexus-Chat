import {SettingsDialog} from './MobileSettingsControls';
import {contactActionError} from './contactMenuModel';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Camera,Check,Clock,Plus,Settings,Smile,Users} from 'lucide-react';
import {doc,setDoc} from 'firebase/firestore';
import {db} from '../firebase';
import type {Chat,UserProfile} from '../types';
import {useContactNames} from './contacts';
import {personalContacts,validateGroupDraft} from './contactMenuModel';
import {createContactGroup} from './contactCreation';
import ContactMemberPicker from './ContactMemberPicker';
import {getPreferences} from './preferences';
import {uploadMedia} from './mediaTransfer';
import {avatar} from './avatar';
import {uuid} from './uuid';
import EmojiPicker from './EmojiPicker';
import {useMobileBack} from './useMobileBack';
export default function PhoneNewGroup({user,users,chats,onBack,onCreated,initialMember}:{initialMember?:string;user:UserProfile;users:UserProfile[];chats:Chat[];onBack:()=>void;onCreated:(id:string)=>void}){
 const [permissionsOpen,setPermissionsOpen]=useState(false);
 const [permissions,setPermissions]=useState({membersCanEdit:false,membersCanAdd:false,sendPolicy:'everyone' as 'everyone'|'admins'});
 const [title,setTitle]=useState(''),[members,setMembers]=useState<string[]>(initialMember?[initialMember]:[]),[duration,setDuration]=useState(getPreferences(user.uid).chat.defaultDurationMs),[picker,setPicker]=useState(false),[photo,setPhoto]=useState<File>(),[photoURL,setPhotoURL]=useState(''),[emoji,setEmoji]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const names=useContactNames(user.uid),people=personalContacts(user,users,names),id=useRef(uuid()),created=useRef(false),uploaded=useRef(''),lock=useRef(false);
 useEffect(()=>{if(!photo){setPhotoURL('');return;}const url=URL.createObjectURL(photo);setPhotoURL(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useMobileBack(!permissionsOpen&&!picker,()=>{
  if(lock.current)return;
  if(error)setError('');else if(emoji)setEmoji(false);else onBack();
 },90);
 if(picker)return <ContactMemberPicker user={user} users={users} chats={chats} value={members} onBack={()=>setPicker(false)} onDone={ids=>{setMembers(ids);setPicker(false);}}/>;
 return <section className="pcm-page pcm-group" role="dialog" aria-modal="true" aria-label="Nuevo grupo"><header><button aria-label="Volver" disabled={busy} onClick={onBack}><ArrowLeft/></button><h2>Nuevo grupo</h2></header><main><div className="pcm-group-subject"><label className="pcm-group-photo" aria-label="Foto del grupo">{photoURL?<img src={photoURL} alt="Foto del grupo"/>:<Camera/>}<input hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||created.current} onChange={e=>{const next=e.target.files?.[0];if(next&&(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>5*1024**2)){setError('Elige una imagen JPG, PNG o WebP de hasta 5 MB.');return;}setPhoto(next);}}/></label><input aria-label="Nombre del grupo" placeholder="Nombre del grupo" maxLength={100} value={title} disabled={busy||created.current} onChange={e=>setTitle(e.target.value)}/><button aria-label="Añadir emoji al nombre" disabled={busy||created.current} onClick={()=>setEmoji(!emoji)}><Smile/></button></div><label className="pcm-group-option"><span>Mensajes temporales<small>{({0:'Desactivados',86400000:'24 horas',604800000:'7 días',7776000000:'90 días'} as any)[duration]}</small></span><Clock/><select aria-label="Mensajes temporales del nuevo grupo" value={duration} disabled={busy||created.current} onChange={e=>setDuration(Number(e.target.value))}>{[[0,'Desactivados'],[86400000,'24 horas'],[604800000,'7 días'],[7776000000,'90 días']].map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label><button className="pcm-group-option" disabled={busy||created.current} onClick={()=>setPermissionsOpen(true)}><span>Permisos del grupo</span><Settings/></button><h3>{members.length?'Miembros ('+members.length+')':'Participantes'}</h3>{!members.length&&<p className="group-guide">Añade contactos para empezar tu grupo.</p>}<div className="pcm-group-members"><button disabled={busy||created.current} onClick={()=>setPicker(true)}><i><Plus/></i><small>Añadir</small></button>{members.map(uid=><div key={uid}><img src={avatar(people.find(p=>p.uid===uid)?.foto)} alt=""/><small>{people.find(p=>p.uid===uid)?.nombre||'Contacto'}</small></div>)}</div></main><footer><button className="pcm-primary" aria-label="Crear grupo" disabled={busy} onClick={async()=>{if(lock.current)return;try{validateGroupDraft(title,members,user.uid);}catch(cause){setError((cause as Error).message);return;}lock.current=true;setBusy(true);try{await createContactGroup(user,id.current,title,members,duration,permissions);created.current=true;if(photo){if(!uploaded.current)uploaded.current=(await uploadMedia(photo,{scope:'group',chatId:id.current})).fileUrl;await setDoc(doc(db,'chats',id.current),{photoURL:uploaded.current},{merge:true});}onCreated(id.current);}catch(cause){setError(created.current?'El grupo se creó. No se pudo guardar la foto; vuelve a intentar o ábrelo desde Chats.':contactActionError(cause,'No se pudo crear el grupo. Comprueba la conexión y vuelve a intentarlo.'));}finally{lock.current=false;setBusy(false);}}}>{busy?'…':<Check aria-hidden="true"/>}</button></footer> {permissionsOpen&&<SettingsDialog title="Permisos del grupo" onClose={()=>setPermissionsOpen(false)} actions={<button onClick={()=>setPermissionsOpen(false)}>Listo</button>}>
  <p>Los miembros pueden</p>
  {([['membersCanEdit','Editar la información del grupo'],['membersCanAdd','Añadir miembros'],['sendPolicy','Enviar mensajes']] as const).map(([key,label])=>
   <label key={key} className="pci-switch group-draft-switch">{label}<input role="switch" type="checkbox" checked={key==='sendPolicy'?permissions.sendPolicy==='everyone':permissions[key]} onChange={e=>{
    const enabled=e.target.checked;
    setPermissions(prev=>({...prev,[key]:key==='sendPolicy'?(enabled?'everyone':'admins'):enabled}));
   }}/></label>)}
  <p>Los administradores conservan estos permisos.</p>
 </SettingsDialog>}{emoji&&<EmojiPicker onClose={()=>setEmoji(false)} onSelect={value=>{setTitle(old=>(old+value).slice(0,100));setEmoji(false);}}/>}{error&&<div className="pcm-dialog-scrim"><section className="pcm-reference-dialog" role="alertdialog" aria-label="Nuevo grupo"><p>{error}</p><button onClick={()=>setError('')}>Aceptar</button></section></div>}</section>;
}
