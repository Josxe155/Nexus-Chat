import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {connectAuthEmulator} from 'firebase/auth';
import {connectFirestoreEmulator} from 'firebase/firestore';
import {connectDatabaseEmulator} from 'firebase/database';
import {auth,db,rtdb} from '../src/firebase';
import ChatWindow from '../src/components/ChatWindow';
import WorkspaceLayout from '../src/components/WorkspaceLayout';
import RealtimeProvider from '../src/features/RealtimeProvider';
import {PersonalContext} from '../src/features/PersonalState';
import {saveStickerEmojiPreferences} from '../src/features/stickerSettingsModel';
import {stickerFile} from '../src/features/EmojiPicker';
import type {Chat,Message,UserProfile} from '../src/types';
import '../src/workspaceStyles';
connectAuthEmulator(auth,'http://127.0.0.1:9098',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8085);connectDatabaseEmulator(rtdb,'127.0.0.1',9015);
const q=new URLSearchParams(location.search),mode=q.get('theme')==='dark'?'dark':'light',scenario=q.get('scenario')||'messages';
const now=Date.now(),person=(uid:string,nombre:string):UserProfile=>({uid,nombre,username:'lab_'+uid,foto:'',bio:'',estado:'Disponible',online:true,lastSeen:now,createdAt:now});
const owner:UserProfile={...person('fixture-owner','Persona de prueba'),privacy:{contactIds:['fixture-contact','fixture-member'],blockedIds:scenario==='blocked'?['fixture-contact']:[]}};
const users=[owner,person('fixture-contact',q.get('long')==='1'?'Contacto de prueba con nombre que supera el ancho disponible':'Contacto de prueba'),person('fixture-member','Miembro de prueba')];
const chat:Chat={id:'fixture-conversation',kind:scenario==='group'?'group':'direct',title:scenario==='group'?'Grupo de prueba':undefined,participants:scenario==='group'?[owner.uid,users[1].uid,users[2].uid]:[owner.uid,users[1].uid],createdAt:now,unreadCount:{},admins:scenario==='group'?[owner.uid]:undefined};
const messages:Message[]=scenario==='emoji'?[{id:'emoji1',chatId:chat.id,senderId:owner.uid,content:'👨‍👩‍👧‍👦 ❤️ 🇪🇨',type:'text',timestamp:now-60000,status:'sent'},{id:'emoji2',chatId:chat.id,senderId:owner.uid,content:'Texto ❤️',type:'text',timestamp:now-50000,status:'sent'},{id:'emoji3',chatId:chat.id,senderId:owner.uid,content:'https://example.invalid',type:'text',timestamp:now-40000,status:'sent'}]:scenario==='messages'?[{id:'fixture-msg',chatId:chat.id,senderId:owner.uid,content:'Mensaje de prueba',type:'text',timestamp:now-60000,status:'sent'}]:[];
Object.assign(window,{fixtureGreeting:async()=>{const png=await stickerFile(await (await fetch('/stickers/nexus-greeting.svg')).blob(),'saludo-nexus');const bitmap=await createImageBitmap(png);const result={type:png.type,size:png.size,width:bitmap.width,height:bitmap.height};bitmap.close();return result;}});
const noop=()=>{},asyncNoop=async()=>{};
function Fixture(){
 const [blocked,setBlocked]=useState(scenario==='blocked');
 useEffect(()=>{
  const update=(event:Event)=>setBlocked((event as CustomEvent<boolean>).detail);
  window.addEventListener('fixture:block',update);
  return()=>window.removeEventListener('fixture:block',update);
 },[]);
 const currentUser={...owner,privacy:{...owner.privacy,blockedIds:blocked?['fixture-contact']:[]}};
 const [items,setItems]=useState(messages),[open,setOpen]=useState(true),[cleared,setCleared]=useState(0),[reactions,setReactions]=useState(0);
 useEffect(()=>{document.documentElement.classList.toggle('dark',mode==='dark');if(scenario==='emoji')saveStickerEmojiPreferences(owner.uid,{quickReaction:'🔥',largeEmoji:true});},[]);
 return <PersonalContext.Provider value={{loaded:true,conversations:{},flags:{}}}><RealtimeProvider user={owner} users={users} knownIds={chat.participants}><WorkspaceLayout theme={mode} showChat={open} sidebar={<button onClick={()=>setOpen(true)}>Abrir conversación de prueba</button>}>
 {open?<ChatWindow currentUser={currentUser} activeChat={chat} chats={[chat]} messages={items} users={users} theme={mode} onBack={()=>setOpen(false)} onSendMessage={async(content,type,details)=>setItems(previous=>[...previous,{id:'msg-'+Date.now(),chatId:chat.id,senderId:owner.uid,content,type,timestamp:Date.now(),status:'sent',...details}])} onReactMessage={async(id,emoji)=>{setReactions(v=>v+1);setItems(previous=>previous.map(m=>m.id===id?{...m,reactions:{...m.reactions,[owner.uid]:emoji}}:m));}} onEditMessage={asyncNoop} onDeleteMessage={asyncNoop} onClearChatHistory={async()=>{setItems([]);setCleared(v=>v+1);}} setTypingStatus={noop}/>:null}
 <output className="sr-only" aria-label="Veces vaciado">{cleared}</output><output className="sr-only" aria-label="Reacciones efectuadas">{reactions}</output>
 </WorkspaceLayout></RealtimeProvider></PersonalContext.Provider>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
