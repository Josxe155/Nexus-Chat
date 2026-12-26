import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import MobileAttachmentSheet from '../src/features/MobileAttachmentSheet';
import MobileChatComposer from '../src/features/MobileChatComposer';
import type {UserProfile} from '../src/types';
import {List} from 'lucide-react';
import '../src/workspaceStyles';
const make=(uid:string,nombre:string,username:string):UserProfile=>({uid,nombre,username,foto:'',bio:'',estado:'',online:false,lastSeen:0,createdAt:0});
const me={...make('me','Usuario Demo','usuario'),privacy:{contactIds:['allowed','blocked'],blockedIds:['blocked']}};
const users=[me,make('allowed','Contacto Demo','contactodemo'),make('blocked','Bloqueado Demo','bloqueado'),make('other','Ajeno Demo','ajeno')];
const calls:{files:any[];texts:string[];contacts:string[];live:number[];camera:number;extras:number;ai:string[]}={files:[],texts:[],contacts:[],live:[],camera:0,extras:0,ai:[]};
Object.assign(window,{attachmentCalls:calls});
function Fixture(){const [open,setOpen]=useState(false),[value,setValue]=useState(''),input=useRef<HTMLTextAreaElement>(null);const theme=new URLSearchParams(location.search).get('theme')==='light'?'light':'dark';useEffect(()=>{Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:theme,nexusSurface:'workspace',nexusPalette:'blue'});document.documentElement.classList.toggle('dark',theme==='dark');},[theme]);return <div className="nexus-workspace" data-theme={theme} style={{height:'100dvh'}}><div className="nexus-chat-window" style={{height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between'}}><header style={{padding:12}}>Conversación de prueba</header><footer className="chat-composer"><MobileChatComposer input={input} value={value} editing={false} busy={false} spellcheck onChange={event=>setValue(event.target.value)} onKeyDown={()=>{}} onSend={()=>{calls.texts.push(value);setValue('')}} onEmoji={()=>{}} onAttach={()=>setOpen(true)} onCamera={()=>{}} onRecord={()=>{}} attachmentsOpen={open}/></footer></div>{open&&<MobileAttachmentSheet user={me} users={users} onClose={()=>setOpen(false)} onFiles={(files,kind)=>{calls.files.push({files:files.map(file=>file.name),kind})}} onCamera={()=>{calls.camera++}} onText={async text=>{calls.texts.push(text)}} onContact={async person=>{calls.contacts.push(person.uid)}} onLive={async duration=>{calls.live.push(duration)}} requestArticleAI={async prompt=>{calls.ai.push(prompt);return 'Propuesta sintética'}} extraActions={[{label:'Encuesta',icon:List,onClick:()=>{calls.extras++}}]}/>}</div>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
