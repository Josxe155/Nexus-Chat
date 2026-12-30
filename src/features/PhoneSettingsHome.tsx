import {matchesSetting,settingsAliases,settingsLinks} from './phoneSettingsSearch';
import {useState} from 'react';
import {nextProfileQuestion} from './profileQuestions';
import {Accessibility, Bell, CalendarDays, ChevronRight, Search, HardDrive, HelpCircle, Info, KeyRound, List, Lock, MessageSquare, Palette, UserPlus} from 'lucide-react';
import type {UserProfile} from '../types';
import {SettingsRow} from './MobileSettingsControls';

const sections = [
  ['account', 'Cuenta', 'Notificaciones de seguridad e información de la cuenta', KeyRound],
  ['privacy', 'Privacidad', 'Cuentas bloqueadas, mensajes temporales', Lock],
  ['lists', 'Listas', 'Administrar personas y grupos', List],
  ['chats', 'Chats', 'Ajustes e historial de chats', MessageSquare],
  ['appAppearance', 'Apariencia', 'Estilo del chat, ícono de la aplicación, estilo de la aplicación', Palette],
  ['events', 'Eventos', 'Visualizar eventos de tus chats', CalendarDays],
  ['notifications', 'Notificaciones', 'Tonos de mensajes, grupos y llamadas', Bell],
  ['storage', 'Almacenamiento y datos', 'Uso de red, descarga automática', HardDrive],
  ['accessibility', 'Accesibilidad', 'Aumentar contraste, animación', Accessibility],
  ['help', 'Ayuda y comentarios', 'Centro de ayuda, comentarios, política de privacidad', HelpCircle],
  ['invite', 'Invitar amigos', '', UserPlus],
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
      <button className="phone-settings-info-bubble" type="button" onClick={()=>go('info')}>{bio?.trim()?bio:question}</button>
      <button className="phone-settings-identity-profile" type="button" aria-label="Abrir perfil" onClick={()=>go('profile')}>
        <img src={photo} alt=""/>
        <strong>{user.nombre}<ChevronRight size={18} aria-hidden="true"/></strong>
        <small>{user.username?'@'+user.username:''}</small>
      </button>
    </div>}
    <div className="phone-settings-index">
      {results.map(([id, label, detail, Icon])=><SettingsRow key={id} label={label} detail={detail} icon={Icon} onClick={()=>go(id)}/>)}
      {!!links.length&&<div className="settings-matches">
        <h3>Opciones</h3>
        {links.map(([id,label,detail])=><SettingsRow key={id} label={label} detail={detail} icon={Search} onClick={()=>go(id)}/>)}
      </div>}
      {!results.length&&!links.length&&<p className="phone-setting-note" role="status">No se encontraron ajustes.</p>}
    </div>
  </>;
}
