import {Bell, BatteryLow, CircleHelp, Gift, Globe, HardDrive, Laptop, Lightbulb, List, Lock, MessageCircle, MessageSquare, Shield, Star, Store, UserRound} from 'lucide-react';
import {version} from '../webVersion.json';
import type {UserProfile} from '../types';
import {SettingsRow} from './MobileSettingsControls';

const groups = [
  {title:'',items:[
    ['account','Cuenta','Número, nombre de usuario, biografía',UserRound],
    ['chats','Ajustes de chats','Fondo, modo nocturno, animaciones',MessageSquare],
    ['privacy','Privacidad y seguridad','Últ. vez, privacidad, llaves de acceso',Lock],
    ['notifications','Notificaciones','Sonidos, llamadas, distintivos',Bell],
    ['storage','Datos y almacenamiento','Ajustes de descarga de multimedia',HardDrive],
    ['lists','Carpetas de chats','Ordena los chats en carpetas',List],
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

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

export default function PhoneSettingsHome({user, photo, number, search, go}: {
  user: UserProfile; photo: string; number: string; search?: string; go: (id: string) => void;
}) {

  const terms = searchKey(search?.trim() || '').split(/\s+/);
  const results = groups.map(group=>({...group,items:group.items.filter(([,label,detail])=>terms.every(term=>searchKey(label+' '+detail).includes(term)))})).filter(group=>group.items.length);
  return <>
    {search===undefined&&<div className="phone-settings-identity">

      <button className="phone-settings-identity-profile" type="button" aria-label="Abrir perfil" onClick={()=>go('profile')}>
        <img src={photo} alt=""/>
        <strong>{user.nombre}</strong>
        <small>{[number,user.username?'@'+user.username:''].filter(Boolean).join(' · ')}</small>
      </button>
    </div>}
    {results.map((group,index)=><section key={index} className="phone-settings-index telegram-settings-index" aria-label={group.title||undefined}>
      {group.title&&<h3>{group.title}</h3>}
      {group.items.map(([id,label,detail,Icon])=><SettingsRow key={id} label={label} detail={detail||undefined} icon={Icon} onClick={()=>go(id)}/>)}
    </section>)}
    {!results.length&&<p className="phone-setting-note" role="status">No se encontraron ajustes.</p>}
    {search===undefined&&<button className="telegram-settings-version" onClick={()=>go('aboutWeb')}>Nexus Chat · versión {version}</button>}
  </>;
}
