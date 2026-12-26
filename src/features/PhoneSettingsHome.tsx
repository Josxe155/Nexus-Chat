import {useState} from 'react';
import ProfilePhotoPicker from './ProfilePhotoPicker';
import {Camera, BatteryLow, CircleHelp, Gift, Globe, ChartPie, Laptop, Lightbulb, Folder, KeyRound, MessageCircle, MessageSquare, Shield, Star, Store, CircleUserRound,Volume2} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {version} from '../webVersion.json';
import type {UserProfile} from '../types';
import {SettingsRow} from './MobileSettingsControls';

const groups = [
  {title:'',items:[
    ['account','Cuenta','Número, nombre de usuario, biografía',CircleUserRound],
    ['chats','Ajustes de chats','Fondo, modo nocturno, animaciones',MessageSquare],
    ['privacy','Privacidad y seguridad','Últ. vez, privacidad, seguridad',KeyRound],
    ['notifications','Notificaciones','Sonidos, llamadas, distintivos',Volume2],
    ['storage','Datos y almacenamiento','Ajustes de descarga de multimedia',ChartPie],
    ['lists','Carpetas de chats','Ordena los chats en carpetas',Folder],
    ['devices','Dispositivos','Gestiona este dispositivo',Laptop],
    ['energy','Ahorro de energía','Reduce las animaciones y el uso de datos',BatteryLow],
    ['language','Idioma','Español',Globe],
  ]},
  {title:'',items:[
    ['freeFeatures','Funciones gratuitas de Nexus','',Star],
    ['nexusStars','Estrellas de Nexus','',Star],
    ['nexusBusiness','Nexus Business','',Store],
    ['nexusGift','Enviar un regalo','',Gift],
  ]},
  {title:'Ayuda',items:[
    ['helpFeedback','Hacer una pregunta','',MessageCircle],
    ['helpCenter','Preguntas frecuentes','',CircleHelp],
    ['nexusFunctions','Funciones de Nexus','',Lightbulb],
    ['helpPolicy','Política de privacidad','',Shield],
  ]},
] as const;

const iconColors:Record<string,string>={account:'#2196e3',chats:'#ed9d23',privacy:'#43c652',notifications:'#ed5365',storage:'#5a78eb',lists:'#1ca8e1',devices:'#25b7bf',energy:'#e78b34',language:'#aa59df',freeFeatures:'#9670f4',nexusStars:'#ed9d23',nexusBusiness:'#ed5365',nexusGift:'#e78b34',helpFeedback:'#ed9d23',helpCenter:'#2196e3',nexusFunctions:'#aa59df',helpPolicy:'#43c652'};
const settingGlyphs=Object.fromEntries(groups.flatMap(group=>group.items.map(([id,,,Icon])=>[id,makeGlyph(Icon,id)])));
function makeGlyph(Icon:LucideIcon,id:string){return function SettingsGlyph({size}:{size?:number}){return <Icon size={size} className="nexus-setting-index-icon" style={{background:iconColors[id]}} strokeWidth={2.7} aria-hidden="true"/>;};}

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

export default function PhoneSettingsHome({user, photo, number, search, go, busy=false, onPhoto}: {
  user: UserProfile; photo: string; number: string; search?: string; go: (id: string) => void; busy?:boolean;onPhoto?:(file:File|null)=>Promise<boolean>;
}) {

  const [photoPickerOpen,setPhotoPickerOpen]=useState(false);
  const terms = searchKey(search?.trim() || '').split(/\s+/);
  const results = groups.map(group=>({...group,items:group.items.filter(([,label,detail])=>terms.every(term=>searchKey(label+' '+detail).includes(term)))})).filter(group=>group.items.length);
  return <>
    {search===undefined&&<div className="phone-settings-identity">

      <div className="nexus-settings-photo-wrap">
        <button className="phone-settings-identity-profile" type="button" aria-label="Abrir perfil" onClick={()=>go('profile')}>
          <img src={photo} alt=""/>
        </button>
        <button className="nexus-settings-photo-edit" type="button" aria-label="Cambiar foto del perfil en ajustes" onClick={()=>onPhoto?setPhotoPickerOpen(true):go('profilePhotoEdit')}><Camera size={20} strokeWidth={2.7}/></button>
      </div>
      <button className="phone-settings-identity-profile" type="button" aria-label="Ver mi perfil" onClick={()=>go('profile')}>
        <strong>{user.nombre}</strong>
        <small>{[number,user.username?'@'+user.username:''].filter(Boolean).join(' · ')}</small>
      </button>
    </div>}
    {results.map((group,index)=><section key={index} className="phone-settings-index telegram-settings-index" aria-label={group.title||undefined}>
      {group.title&&<h3>{group.title}</h3>}
      {group.items.map(([id,label,detail])=><SettingsRow key={id} label={label} detail={detail||undefined} icon={settingGlyphs[id]} onClick={()=>go(id)}/>)}
    </section>)}
    {!results.length&&<p className="phone-setting-note" role="status">No se encontraron ajustes.</p>}
    {photoPickerOpen&&onPhoto&&<ProfilePhotoPicker busy={busy} onPhoto={onPhoto} onClose={()=>setPhotoPickerOpen(false)}/>}
    {search===undefined&&<button className="telegram-settings-version" onClick={()=>go('aboutWeb')}>Nexus Chat · versión {version}</button>}
  </>;
}
