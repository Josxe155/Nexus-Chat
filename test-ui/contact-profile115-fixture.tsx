import React,{useEffect,useState} from 'react';import {createRoot} from 'react-dom/client';
import PhoneContactInfo from '../src/features/PhoneContactInfo';import type {Chat,UserProfile} from '../src/types';
import {auth,db,rtdb} from '../src/firebase';import {connectAuthEmulator} from 'firebase/auth';import {connectFirestoreEmulator} from 'firebase/firestore';import {connectDatabaseEmulator} from 'firebase/database';
import '../src/workspaceStyles';
import {notifyLocal} from '../src/features/Notifications';
import {storePreferences,DEFAULT_PREFERENCES} from '../src/features/preferences';
connectAuthEmulator(auth,'http://127.0.0.1:9098',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8085);connectDatabaseEmulator(rtdb,'127.0.0.1',9015);
const user:UserProfile={uid:'fixture-own',nombre:'Persona Demo',username:'fixture_own',foto:'',bio:'',estado:'',online:false,lastSeen:0,createdAt:0,privacy:{contactIds:['fixture-other']}};
const person:UserProfile={uid:'fixture-other',nombre:'Contacto de prueba',username:'fixture_other',foto:'/nexus.png',bio:'Biografía sintética de prueba.',estado:'',online:false,lastSeen:Date.now()-60000,createdAt:0};
const chat:Chat={id:'fixture-chat',kind:'direct',createdAt:0,participants:[user.uid,person.uid],unreadCount:{}};
function App(){const [action,setAction]=useState(''),[open,setOpen]=useState(true);useEffect(()=>{const theme=new URLSearchParams(location.search).get('theme')||'dark';Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:theme,nexusSurface:'workspace',nexusPalette:'blue'});document.documentElement.classList.toggle('dark',theme==='dark')},[]);
 return <div className="nexus-workspace" style={{height:'100dvh',position:'relative'}}>{open?<PhoneContactInfo chat={chat} user={user} person={person} users={[user,person]} chats={[chat]} messages={[]} name={person.nombre} photo={person.foto} onClose={()=>{setAction('cerrado');setOpen(false)}} onFiles={()=>setAction('archivos')} onEdit={()=>setAction('editar')} onPhoto={()=>{}} onCall={video=>setAction(video?'video':'audio')} onAction={setAction}/>:<button onClick={()=>setOpen(true)}>Abrir contacto</button>}<output aria-label="Acción" style={{position:'absolute',bottom:0,left:0,zIndex:1}}>{action}</output></div>}
createRoot(document.getElementById('root')!).render(<App/>);

// Browser-local notification integration test; synthetic auth object only.
if(new URLSearchParams(location.search).has('notice-test')){
 Object.defineProperty(auth,'currentUser',{value:{uid:user.uid},configurable:true});
 storePreferences(user.uid,{...DEFAULT_PREFERENCES,notifications:{...DEFAULT_PREFERENCES.notifications,banner:'always'}});
 const results:{title:string;body:string}[]=[],sounds:string[]=[],vibrations:unknown[]=[];
 window.addEventListener('nexus:toast',((e:CustomEvent)=>results.push(e.detail)) as EventListener);
 Object.defineProperty(window,'Audio',{configurable:true,value:class{volume=0;constructor(url:string){sounds.push(url)}play(){return Promise.resolve()}}});
 Object.defineProperty(navigator,'vibrate',{configurable:true,value:(v:unknown)=>{vibrations.push(v);return true}});
 (window as any).noticeFixture={results,sounds,vibrations,emit:(tag:string)=>notifyLocal({category:'messages',title:'Contacto de prueba',body:'Texto sintético privado',path:'/?chat=fixture-chat',tag}),setGlobalPreview:(preview:boolean)=>storePreferences(user.uid,{...DEFAULT_PREFERENCES,notifications:{...DEFAULT_PREFERENCES.notifications,banner:'always',preview}})};
}
