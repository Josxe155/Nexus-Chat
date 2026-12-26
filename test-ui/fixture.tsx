import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import Sidebar from '../src/components/Sidebar';
import MobileSidebar from '../src/components/MobileSidebar';
import {useDesktopWeb} from '../src/features/useDesktopWeb';
import type {InboxSelectionService,ArchiveChange} from '../src/features/inboxSelection';
import PhoneProfile from '../src/features/PhoneProfile';
import {copyText} from '../src/features/copyText';
import {contactCodeURL} from '../src/features/contactCode';
import WorkspaceLayout from '../src/components/WorkspaceLayout';
import WorkspaceWelcome from '../src/components/WorkspaceWelcome';
import ChatWindow from '../src/components/ChatWindow';
import CallScreen from '../src/features/CallScreen';
import {IncomingCallNotice} from '../src/features/CallNotices';
import type {Chat,Message,UserProfile} from '../src/types';
import {auth,db,rtdb} from '../src/firebase';
import {connectAuthEmulator} from 'firebase/auth';
import {connectFirestoreEmulator} from 'firebase/firestore';
import {connectDatabaseEmulator} from 'firebase/database';
import '../src/workspaceStyles';
connectAuthEmulator(auth,'http://127.0.0.1:9098',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8085);connectDatabaseEmulator(rtdb,'127.0.0.1',9015);
const now=Date.now();
const stress=new URLSearchParams(location.search).get('stress')==='1';
const person=(uid:string,nombre:string):UserProfile=>({uid,nombre,username:'lab_'+uid,foto:'',bio:'Usuario de prueba',estado:'Disponible',online:true,lastSeen:now,createdAt:now});
const currentUser={...person('lab-owner','Nexus Lab'),privacy:{contactIds:['lab-other','lab-third']}},users=[currentUser,person('lab-other',stress?'María Demo Nombre Larguísimo de Prueba para Teléfonos Pequeños':'María Demo'),person('lab-third',stress?'Carlos Demo Contacto Extenso con Apellidos':'Carlos Demo')];
if(new URLSearchParams(location.search).get('profile-photo')==='1')currentUser.foto='/nexus.png';
if(new URLSearchParams(location.search).get('presence')==='1'){users[2]={...users[2],online:false,lastSeen:now-120000};}
if(new URLSearchParams(location.search).get('extra-contacts')==='1'){currentUser.privacy.contactIds.push('lab-extra');users.push(person('lab-extra','Diana Fixture'));}
const mockMessage=(id:string,chatId:string,senderId:string,content:string):Message=>({id,chatId,senderId,content,type:'text',timestamp:now-1000,status:'read'});
const demoChats:Chat[]=[{id:'chat-lab-direct',kind:'direct',participants:['lab-owner','lab-other'],createdAt:now-30,unreadCount:{'lab-owner':2},lastMessage:mockMessage('last1','chat-lab-direct','lab-other','¿Nos vemos hoy?')},{id:'chat-lab-group',kind:'group',title:stress?'Grupo de prueba con un título que supera el espacio del móvil':'Grupo de prueba',participants:['lab-owner','lab-third','lab-other'],createdAt:now-40,unreadCount:{},lastMessage:mockMessage('last2','chat-lab-group','lab-third','Todo listo.')}];
const chats:Chat[]=new URLSearchParams(location.search).get('empty')==='1'?demoChats.map(chat=>({...chat,archived:{'lab-owner':true}})):new URLSearchParams(location.search).get('saved')==='1'?[...demoChats,{id:'chat-lab-self',kind:'direct',participants:['lab-owner'],createdAt:now,unreadCount:{}}]:demoChats;
const messages=[mockMessage('m1','chat-lab-direct','lab-other','¡Hola! Esta es una conversación de prueba.'),mockMessage('m2','chat-lab-direct','lab-owner',stress?'https://nexus.invalid/'+('texto-sin-espacios'.repeat(30)):'El diseño se está comprobando en la máquina virtual.')];
function SelectionSidebar(props:React.ComponentProps<typeof MobileSidebar>){return <MobileSidebar {...props} desktop={useDesktopWeb()}/>;}
function Fixture(){
const selectionMode=new URLSearchParams(location.search).get('selection')==='1';
const [selectionChats,setSelectionChats]=useState<Chat[]>(selectionMode?[...chats,{id:'chat-lab-old',kind:'direct',participants:['lab-owner','lab-old'],createdAt:now-60000,unreadCount:{},archived:{'lab-owner':true,'lab-old':true}}]:chats);
const selectionChatsRef=useRef(selectionChats),[selectionUser,setSelectionUser]=useState<UserProfile>(selectionMode?{...currentUser,privacy:{...currentUser.privacy,contactIds:[...(currentUser.privacy.contactIds||[]),'lab-old']}}:currentUser);
const selectionUsers=selectionMode?[...users,person('lab-old','Contacto archivado de prueba')]:users;
const calls=useRef<{action:string;ids:string[];value?:unknown}[]>([]);
const publish=(next:Chat[])=>{selectionChatsRef.current=next;setSelectionChats(next);};
const record=(action:string,ids:string[],value?:unknown)=>calls.current.push(value===undefined?{action,ids}:{action,ids,value});
const mock:InboxSelectionService={
 archive:async(uid,ids,archived)=>{const list:ArchiveChange[]=[];record('archive',ids,archived);publish(selectionChatsRef.current.map(chat=>{if(!ids.includes(chat.id)||!!chat.archived?.[uid]===archived)return chat;list.push({id:chat.id,before:chat.archived?.[uid],after:archived});return {...chat,archived:{...chat.archived,[uid]:archived}};}));return list;},
 restore:async(uid,changes)=>{if(changes.some(change=>selectionChatsRef.current.find(chat=>chat.id===change.id)?.archived?.[uid]!==change.after))throw Error('El estado del chat cambió.');record('restore',changes.map(c=>c.id));publish(selectionChatsRef.current.map(chat=>{const change=changes.find(c=>c.id===chat.id);if(!change)return chat;const prior={...chat.archived};if(change.before===undefined)delete prior[uid];else prior[uid]=change.before;return {...chat,archived:prior};}));},
 pin:async(uid,ids,pinned)=>{record('pin',ids,pinned);publish(selectionChatsRef.current.map(chat=>ids.includes(chat.id)?{...chat,pinned:{...chat.pinned,[uid]:pinned}}:chat));},
 mute:async(_uid,ids,until)=>{record('mute',ids,until);},
 unread:async(uid,ids,unread)=>{record('unread',ids,unread);publish(selectionChatsRef.current.map(chat=>ids.includes(chat.id)?{...chat,unreadCount:{...chat.unreadCount,[uid]:unread?1:0}}:chat));},
 clear:async(_uid,chat)=>{record('clear',[chat.id]);},
 block:async(user,target,blocked,chatId)=>{record('block',[chatId||''],blocked);return {...user,privacy:{...user.privacy,blockedIds:blocked?[target]:[]}};}
};
useEffect(()=>{if(selectionMode)Object.assign(window,{selectionAudit:()=>({calls:calls.current,chats:selectionChatsRef.current}),selectionConflict:(id:string)=>publish(selectionChatsRef.current.map(chat=>chat.id===id?{...chat,archived:{...chat.archived,'lab-owner':false}}:chat))});},[selectionMode]);

const [active,setActive]=useState<string|null>(null),[theme,setTheme]=useState<'light'|'dark'>(new URLSearchParams(location.search).get('theme')==='dark'?'dark':'light');
const [items,setItems]=useState(messages);const [ended,setEnded]=useState(false);
useEffect(()=>{document.documentElement.classList.toggle('dark',theme==='dark');},[theme]);
const noop=()=>{},asyncNoop=async()=>{};
const sidebar=selectionMode?<SelectionSidebar selectionService={mock} currentUser={selectionUser} chats={selectionChats} activeChatId={active} users={selectionUsers} theme={theme} onToggleTheme={()=>setTheme(theme==='dark'?'light':'dark')} onChatSelect={setActive} onHome={()=>setActive(null)} onCreateChat={noop} onUpdateProfile={asyncNoop} onUserChange={setSelectionUser} onTogglePin={noop} onToggleArchive={noop} onDeleteChat={async id=>{record('delete',[id]);publish(selectionChatsRef.current.filter(c=>c.id!==id));}} onLogout={noop}/>:<Sidebar currentUser={currentUser} chats={chats} activeChatId={active} users={users} theme={theme} onToggleTheme={()=>setTheme(theme==='dark'?'light':'dark')} onChatSelect={setActive} onHome={()=>setActive(null)} onCreateChat={id=>{if(id===currentUser.uid&&chats.some(c=>c.id==='chat-lab-self'))setActive('chat-lab-self');}} onUpdateProfile={asyncNoop} onTogglePin={noop} onToggleArchive={noop} onDeleteChat={noop} onLogout={noop}/>;
const selected=chats.find(c=>c.id===active);
const call=new URLSearchParams(location.search).get('call');
if(new URLSearchParams(location.search).has('profile-copy'))return <PhoneProfile user={currentUser} photo="/assents/nexus.png" bio="Usuario de prueba" number="" busy={false} error="" go={noop} onIdentity={async()=>true} onCopyLink={async()=>{if(new URLSearchParams(location.search).get('profile-copy')==='failure')throw Error('Prueba de error');await copyText(contactCodeURL('0123456789abcdef0123456789abcdef'));}}/>;
return <><WorkspaceLayout theme={theme} showChat={!!selected} sidebar={sidebar}>{selected?<ChatWindow currentUser={currentUser} activeChat={selected} chats={chats} messages={selected.id===chats[0].id?items:[]} users={users} theme={theme} onBack={()=>setActive(null)} onSendMessage={async val=>{setItems(old=>[...old,mockMessage('m'+Date.now(),selected.id,currentUser.uid,val)]);}} onReactMessage={asyncNoop} onEditMessage={asyncNoop} onDeleteMessage={asyncNoop} onClearChatHistory={asyncNoop} setTypingStatus={noop}/>:<WorkspaceWelcome onSendDocument={()=>setActive(chats.find(chat=>chat.participants.length===1&&chat.participants[0]===currentUser.uid)?.id||null)}/>}</WorkspaceLayout>{!ended&&(call==='incoming'?<IncomingCallNotice uid="lab-owner" id="call-demo" name={stress?'María Demo Nombre muy largo para una llamada':'María Demo'} video={false} onAccept={asyncNoop} onDecline={asyncNoop}/>:call?<CallScreen uid="lab-owner" title={stress?'Grupo de prueba con nombre extremadamente largo':'Llamada de prueba'} outgoing connectedAt={now} connecting={false} people={users.slice(1).map(u=>({id:u.uid,name:u.nombre}))} muted={false} cameraOn={call==='video'} sharing={false} canShare canInvite contacts={users.slice(1).map(u=>({id:u.uid,name:u.nombre}))} group={call==='group'} participants={users.slice(1).map(u=>({id:u.uid,name:u.nombre,joined:true,hand:false,state:'connected'}))} onMute={noop} onCamera={asyncNoop} onSwitchCamera={asyncNoop} onShare={asyncNoop} onInvite={asyncNoop} onReaction={asyncNoop} onMessage={noop} onCopy={asyncNoop} onEnd={()=>setEnded(true)}/>:null)}</>
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
