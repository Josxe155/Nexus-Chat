import {MonitorSmartphone,Languages,Users,Sparkles} from 'lucide-react';
import {coverStyle} from "./PhoneCover";
import {matchesSetting,settingsAliases,settingsLinks} from './phoneSettingsSearch';
import {Fragment,useState} from 'react';
import {nextProfileQuestion} from './profileQuestions';
import {Pencil, Accessibility, Bell, CalendarRange, ChevronRight, Search, HardDrive, HelpCircle, Info, KeyRound, List, Lock, MessageSquare, Palette, UserPlus} from 'lucide-react';
import type {UserProfile} from '../types';
import {SettingsRow} from './MobileSettingsControls';

const headings:Record<string,string>={account:'Cuenta y privacidad',lists:'Conversaciones',notifications:'Preferencias',help:'Ayuda e información'};
const sections = [
  ['devices','Dispositivos vinculados','Usar Nexus en otros dispositivos',MonitorSmartphone],
  ['account', 'Cuenta', 'Seguridad, correo y número de Nexus', KeyRound],
  ['privacy', 'Privacidad', 'Cuentas bloqueadas, mensajes temporales', Lock],
  ['lists', 'Listas', 'Administrar personas y grupos', List],
  ['chats', 'Chats', 'Ajustes e historial de chats', MessageSquare],
  ['appAppearance', 'Apariencia', 'Fondos, colores e icono', Palette],
  ['events', 'Eventos', 'Próximos eventos de tus chats', CalendarRange],
  ['notifications', 'Notificaciones', 'Tonos de mensajes, grupos y llamadas', Bell],
  ['storage', 'Almacenamiento y datos', 'Red y descarga automática', HardDrive],
  ['accessibility', 'Accesibilidad', 'Contraste y animación', Accessibility],
  ['language','Idioma de la aplicación','Español',Languages],
  ['parents','Controles parentales','Cuenta familiar',Users],
  ['help', 'Ayuda y comentarios', 'Centro de ayuda, comentarios, política de privacidad', HelpCircle],
  ['invite', 'Invitar amigos', 'Compartir enlace o código QR', UserPlus],
  ['beta','Actualizaciones de la aplicación','Acceso anticipado',Sparkles],
  ['aboutWeb', 'Acerca de la web', 'Información de Nexus y actualizaciones', Info],
] as const;

export default function PhoneSettingsHome({user, photo, bio, search, go}: {
  user: UserProfile; photo: string; bio: string; search?: string; go: (id: string) => void;
}) {
  const [question]=useState(()=>nextProfileQuestion(user.uid));
  const query=search?.trim()||'';
  const results=sections.filter(([id,label,detail])=>matchesSetting(query,label,detail,settingsAliases[id]||''));
  const links=query?settingsLinks.filter(([, ...fields])=>matchesSetting(query,...fields)):[];
  return <>
    {search===undefined&&<div className="phone-settings-identity">
      {coverStyle(user.uid)&&<div aria-hidden="true" className="nx-custom-cover" style={coverStyle(user.uid)}/>}
      <button className="phone-settings-info-bubble" type="button" onClick={()=>go('info')}><Pencil size={16}/><span>{bio?.trim()?bio:question}</span></button>
      <button className="phone-settings-identity-profile" type="button" aria-label="Abrir perfil" onClick={()=>go('profile')}>
        <img src={photo} alt=""/>
        <strong>{user.nombre}<ChevronRight size={18} aria-hidden="true"/></strong>
        <small>{user.username?'@'+user.username:''}</small>
      </button>
    </div>}
    <div className="phone-settings-index">
       {results.map(([id,label,detail,Icon])=><Fragment key={id}>
        {!query&&headings[id]&&<h3 className="settings-section-title">{headings[id]}</h3>}
        <SettingsRow label={label} detail={detail} icon={Icon} onClick={()=>go(id)}/>
      </Fragment>)}
      {!!links.length&&<div className="settings-matches">
        <h3>Opciones</h3>
        {links.map(([id,label,detail])=><SettingsRow key={id} label={label} detail={detail} icon={Search} onClick={()=>go(id)}/>)}
      </div>}
      {!results.length&&!links.length&&<p className="phone-setting-note" role="status">No se encontraron ajustes.</p>}
    </div>
  </>;
}
