import React,{useState,useEffect,useCallback,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import UsernameProfileLink from '../src/features/UsernameProfileLink';
import ContactProfileLink from '../src/features/ContactProfileLink';
import AccountUsernamePage from '../src/features/AccountUsernamePage';
import type {UserProfile} from '../src/types';
import '../src/workspaceStyles';
import '../src/features/mobile-settings.css';
import '../src/features/telegram-settings-detail.css';
const query=new URLSearchParams(location.search),route=query.get('route'),locked=query.get('locked')==='1';
const account:UserProfile={uid:'test-owner',nombre:'Perfil de prueba',username:'example_owner',foto:'',bio:'',estado:'Disponible',online:true,lastSeen:Date.now(),createdAt:Date.now(),...(locked?{usernameChangedAt:Date.now()}: {})};
if(route!==null)history.replaceState(null,'',route);
function Fixture(){
 const count=useRef(0);
 const [user,update]=useState(account),[auth,setAuth]=useState(route===null),[opens,setOpens]=useState(0),[lookups,setLookups]=useState(0),[saved,setSaved]=useState('');
 useEffect(()=>{Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:'dark',nexusSurface:'workspace',nexusPalette:'blue'});},[]);
 const lookup=useCallback(async({username}:{username:string})=>{setLookups(v=>v+1);count.current++;return username==='reassigned'?(count.current===1?{found:true,uid:'contact',nombre:'Contacto de prueba',username}:{found:true,uid:'contact-new',nombre:'Contacto distinto',username}):username==='demo_contact'?{found:true,uid:'contact',nombre:'Contacto de prueba',username}:username==='example_owner'?{found:true,uid:user.uid,nombre:user.nombre,username}:username==='stale_name'?{found:true,uid:'contact',nombre:'Contacto de prueba',username:'changed_name'}:{found:false};},[user.uid,user.nombre]);
 return <div className="nexus-workspace" style={{height:'100dvh'}}><main className="settings-center mobile-settings telegram-settings-subpage"><div className="settings-scroll" style={{height:'100%'}}>
 {auth?<>{route===null?<><AccountUsernamePage user={user} go={()=>{}} onSave={async(value)=>{if(value==='occupied_name')return false;setSaved(value);update(u=>({...u,username:value}));return true;}}/><ContactProfileLink person={{username:'test_contact'}}/><button onClick={()=>window.dispatchEvent(new Event('nexus:save-account-username'))}>Guardar</button></>:<UsernameProfileLink uid={user.uid} lookup={lookup} blockedIds={query.get('blocked')==='1'?['contact']:[]} onContact={async()=>setOpens(v=>v+1)}/>}</>:<button onClick={()=>setAuth(true)}>Iniciar sesión de prueba</button>}
 <output aria-label="Consultas realizadas">{lookups}</output><output aria-label="Chats abiertos">{opens}</output><output aria-label="Nombre guardado">{saved}</output>
 </div></main></div>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
