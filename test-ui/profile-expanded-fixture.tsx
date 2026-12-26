import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import PhoneProfile,{PhoneProfilePhotoActions} from '../src/features/PhoneProfile';
import type {UserProfile} from '../src/types';
import {DEFAULT_AVATAR} from '../src/features/avatar';
import '../src/workspaceStyles';
import '../src/features/phone-settings-profile.css';
import '../src/features/mobile-settings.css';
const query=new URLSearchParams(location.search);
const initialPhoto=query.get('empty')==='1'?'':'/nexus.png';
const stress=query.get('stress')==='1';
const account:UserProfile={uid:'profile-expanded-lab',nombre:stress?'Perfil de prueba con un nombre extremadamente extenso para validar múltiples líneas sin cortar los botones de acciones':'Perfil de prueba',username:stress?'nexus_demo_usuario_nombre_largo':'nexus_demo',foto:initialPhoto,bio:stress?'Biografía sintética con acentos, saltos lógicos y contenido extenso para probar la adaptación y lectura de los textos en teléfonos pequeños. 这是测试。':'Biografía de prueba',estado:'Disponible',online:true,lastSeen:Date.now(),createdAt:Date.now()};
function Fixture(){
 const [user,setUser]=useState(account),[section,setSection]=useState('profile'),[busy,setBusy]=useState(false),[deleteCount,setDeleteCount]=useState(0);
 const [theme]=useState(query.get('theme')==='light'?'light':'dark');
 useEffect(()=>{Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:theme,nexusSurface:'workspace',nexusPalette:'blue'});document.documentElement.classList.toggle('dark',theme==='dark');},[theme]);
 const updatePhoto=async(file:File|null)=>{
  if(file){setUser(previous=>({...previous,foto:URL.createObjectURL(file)}));setSection('profile');return true;}
  setBusy(true);await new Promise(resolve=>setTimeout(resolve,100));setBusy(false);
  if(query.get('fail')==='1')return false;
  setDeleteCount(count=>count+1);setUser(previous=>({...previous,foto:''}));return true;
 };
 return <div className="nexus-workspace" data-theme={theme} style={{height:'100dvh'}}><main className="settings-center mobile-settings" data-page={section} aria-label="Configuración de Nexus Chat"><div className="settings-scroll" style={{height:'100%'}}>
 {section==='profile'?<PhoneProfile user={user} photo={user.foto||DEFAULT_AVATAR} bio={user.bio} number="000-000" busy={busy} error="" go={setSection} onIdentity={async()=>true} onPhoto={updatePhoto} onCopyLink={async()=>{}}/>
 :section==='profilePhotoEdit'?<><button onClick={()=>setSection('profile')}>Volver al perfil</button><PhoneProfilePhotoActions busy={busy} hasPhoto={!!user.foto} onPhoto={updatePhoto}/></>
 :<><button onClick={()=>setSection('profile')}>Volver al perfil</button><p role="status">{section}</p></>}
 <output aria-label="Eliminaciones efectuadas" className="sr-only">{deleteCount}</output>
 </div></main></div>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
