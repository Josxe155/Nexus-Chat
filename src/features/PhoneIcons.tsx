import {
  Archive, CalendarClock, CheckCheck, CircleHelp, CircleUserRound, Info, LockKeyhole,
  Radio, RefreshCw, Search, Settings, Share2, Star, Trash2, UserRoundPlus, UsersRound,
} from 'lucide-react';

const menuIcons:Record<string,typeof Info>={
  'Nuevo grupo':UserRoundPlus, 'Nueva comunidad':UsersRound,
  'Mensajes destacados':Star, 'Destacado':Star, 'Marcar todos como leídos':CheckCheck,
  'Privacidad de estados':LockKeyhole, 'Ajustes':Settings, 'Buscar':Search,
  'Ver información':Info, 'Vaciar chat':Trash2, 'Crear canal':Radio,
  'Ajustes de archivado':Archive, 'Borrar registro de llamadas':Trash2,
  'Llamadas programadas':CalendarClock, 'Ajustes de contactos':Settings,
  'Invitar amigos':Share2, 'Contactos':CircleUserRound, 'Actualizar':RefreshCw, 'Ayuda':CircleHelp,
};

export function PhoneMenuIcon({label}:{label:string}) {
  const Icon=menuIcons[label]??Info;
  return <Icon size={21} strokeWidth={1.8} aria-hidden="true"/>;
}

export function PhoneTabIcon({tab,active}:{tab:string;active:boolean}) {
  const fill=active?'currentColor':'none';
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {tab==='chats'&&<>
      <path fill={fill} d="M5 3.5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9L3 21V5.5a2 2 0 0 1 2-2Z"/>
      <path stroke={active?'var(--inbox-highlight)':'currentColor'} d="M7.5 8.5h9m-9 4h6"/>
    </>}
    {tab==='status'&&<>
      <path d="M9 2.8a9.7 9.7 0 0 0-6.2 6.1m0 6.1A9.7 9.7 0 0 0 9 21.2m6 0a9.7 9.7 0 0 0 6.2-6.2m0-6A9.7 9.7 0 0 0 15 2.8"/>
      <circle cx="12" cy="12" r="5.6" fill={fill}/>
    </>}
    {tab==='spaces'&&<>
      <circle cx="12" cy="8" r="3.1" fill={fill}/>
      <path fill={fill} d="M6.7 19.5v-1.2c0-5.9 10.6-5.9 10.6 0v1.2Z"/>
      <path d="M5.6 5.8a2.8 2.8 0 0 0 0 5.4m12.8-5.4a2.8 2.8 0 0 1 0 5.4M5 14c-2.4.5-3.4 1.9-3.4 4.5h2m15.4-4.5c2.4.5 3.4 1.9 3.4 4.5h-2"/>
    </>}
    {tab==='calls'&&<path fill={fill} d="M5 3h3l1.9 5.6-2.1 2a15 15 0 0 0 5.6 5.6l2-2.1L21 16v3a2 2 0 0 1-2.2 2A18 18 0 0 1 3 5.2 2 2 0 0 1 5 3Z"/>}
  </svg>;
}
