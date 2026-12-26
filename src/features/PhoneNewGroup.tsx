import GroupDurationPicker from './GroupDurationPicker';
import GroupAvatarPicker from './GroupAvatarPicker';
import {contactActionError} from './contactMenuModel';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,Plus,Smile,Users} from 'lucide-react';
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
export default function PhoneNewGroup({user,users,chats,onBack,onCreated}:{user:UserProfile;users:UserProfile[];chats:Chat[];onBack:()=>void;onCreated:(id:string)=>void}){
 const [title,setTitle]=useState(''),[members,setMembers]=useState<string[]>([]),[duration,setDuration]=useState(getPreferences(user.uid).chat.defaultDurationMs),[picker,setPicker]=useState(true),[membersConfirmed,setMembersConfirmed]=useState(false),[photo,setPhoto]=useState<File>(),[photoURL,setPhotoURL]=useState(''),[emoji,setEmoji]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const names=useContactNames(user.uid),people=personalContacts(user,users,names),id=useRef(uuid()),created=useRef(false),uploaded=useRef(''),lock=useRef(false);
 useEffect(()=>{if(!photo){setPhotoURL('');return;}const url=URL.createObjectURL(photo);setPhotoURL(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useMobileBack(true,()=>{if(!lock.current)onBack();},90);
 if(picker)return <ContactMemberPicker user={user} users={users} chats={chats} value={members} onBack={()=>membersConfirmed?setPicker(false):onBack()} onDone={ids=>{setMembers(ids);setMembersConfirmed(true);setPicker(false);}} groupStart/>;
 return <section className="pcm-page pcm-group" role="dialog" aria-modal="true" aria-label="Nuevo grupo"><header><button aria-label="Volver" disabled={busy} onClick={onBack}><ArrowLeft/></button><h2>Nuevo grupo</h2></header><main><div className="pcm-group-subject"><GroupAvatarPicker photoURL={photoURL} disabled={busy||created.current} onPhoto={setPhoto} onError={setError}/><input aria-label="Nombre del grupo" placeholder="Nombre del grupo" maxLength={100} value={title} disabled={busy||created.current} onChange={e=>setTitle(e.target.value)}/><button aria-label="Añadir emoji al nombre" disabled={busy||created.current} onClick={()=>setEmoji(!emoji)}><Smile/></button></div><GroupDurationPicker value={duration} disabled={busy||created.current} onChange={setDuration}/><h3>Miembros: {members.length||'Ninguno'}</h3><div className="pcm-group-members"><button disabled={busy||created.current} onClick={()=>setPicker(true)}><i><Plus/></i><small>Añadir</small></button>{members.map(uid=><div key={uid}><img src={avatar(people.find(p=>p.uid===uid)?.foto)} alt=""/><small>{people.find(p=>p.uid===uid)?.nombre||'Contacto'}</small></div>)}</div><p className="group-duration-note">Puedes ajustar los permisos desde la información del grupo después de crearlo.</p></main><button className="pcm-fab" aria-label="Crear grupo" disabled={busy} onClick={async()=>{if(lock.current)return;try{validateGroupDraft(title,members,user.uid);}catch(cause){setError((cause as Error).message);return;}lock.current=true;setBusy(true);try{await createContactGroup(user,id.current,title,members,duration);created.current=true;if(photo){if(!uploaded.current)uploaded.current=(await uploadMedia(photo,{scope:'group',chatId:id.current})).fileUrl;await setDoc(doc(db,'chats',id.current),{photoURL:uploaded.current},{merge:true});}onCreated(id.current);}catch(cause){setError(created.current?'El grupo se creó. No se pudo guardar la foto; vuelve a intentar o ábrelo desde Chats.':contactActionError(cause,'No se pudo crear el grupo. Comprueba la conexión y vuelve a intentarlo.'));}finally{lock.current=false;setBusy(false);}}}>{busy?'…':<Check/>}</button>{emoji&&<EmojiPicker onClose={()=>setEmoji(false)} onSelect={value=>{setTitle(old=>(old+value).slice(0,100));setEmoji(false);}}/>}{error&&<div className="pcm-dialog-scrim"><section className="pcm-reference-dialog" role="alertdialog" aria-label="Nuevo grupo"><p>{error}</p><button onClick={()=>setError('')}>Aceptar</button></section></div>}</section>;
}
