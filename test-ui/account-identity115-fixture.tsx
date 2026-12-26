import React,{useState,useEffect,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import AccountSettings from '../src/features/AccountSettings';
import type {Birthday,BirthdayStore} from '../src/features/accountBirthday';
import '../src/workspaceStyles';
import '../src/features/mobile-settings.css';
import '../src/features/telegram-settings-detail.css';
function Fixture(){
 const [name,setName]=useState('Persona Demo'),[bio,setBio]=useState('Prueba de biografía'),[birthday,setBirthday]=useState<Birthday|null>(null);
 const store=useMemo<BirthdayStore>(()=>({load:async()=>{if(new URLSearchParams(location.search).has('load-delay'))await new Promise(r=>setTimeout(r,750));return birthday;},save:async(value)=>setBirthday(value),remove:async()=>setBirthday(null)}),[birthday]);
 useEffect(()=>{Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:new URLSearchParams(location.search).get('theme')||'dark',nexusSurface:'workspace',nexusPalette:'blue'})},[]);
 return <div className="nexus-workspace" style={{height:'100dvh'}}><main className="settings-center mobile-settings telegram-settings-subpage" data-page="account"><header className="settings-heading"><h2>Cuenta</h2></header><div className="settings-scroll" style={{height:'100%'}}><AccountSettings birthdayOverride={store} name={name} username="demo" bio={bio} number="+593 01 234 5678" go={()=>{}} onLogout={()=>{}} onName={async value=>{setName(value);return true}} onBio={async value=>{setBio(value);return true}}/></div><output aria-label="Cumpleaños guardado">{JSON.stringify(birthday)}</output><output aria-label="Nombre guardado">{name}</output></main></div>
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
