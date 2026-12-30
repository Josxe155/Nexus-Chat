import {
  Users, Network, BookmarkCheck, Settings2, CalendarClock, CheckCheck, CircleHelp, CircleUserRound, Info, LockKeyhole,
  Radio, RefreshCw, Search, Settings, Share2, Star, Trash2,
} from 'lucide-react';

const menuIcons:Record<string,typeof Info>={
  'Nuevo grupo':Users, 'Nueva comunidad':Network,
  'Mensajes destacados':BookmarkCheck, 'Destacado':Star, 'Marcar todos como leídos':CheckCheck,
  'Privacidad de estados':LockKeyhole, 'Ajustes':Settings, 'Buscar':Search,
  'Ver información':Info, 'Vaciar chat':Trash2, 'Crear canal':Radio,
  'Ajustes de archivado':Settings2, 'Borrar registro de llamadas':Trash2,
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

export function CommunityWelcome(){
 return <div className="community-welcome" aria-hidden="true">
  <svg viewBox="0 0 256 154" fill="none" strokeLinecap="round" strokeLinejoin="round">
   <path fill="currentColor" opacity=".11" d="M28 90Q13 36 73 28C118 22 128 3 183 21Q243 40 228 94C210 149 43 160 28 90Z"/>
   <g stroke="currentColor" strokeWidth="2">
    <path d="M36 43l-8-5m16-3-2-9m149 98 6 9m6-15 10 3M64 129l5-9m-18 2 6-4"/>
    <circle cx="213" cy="37" r="4"/><circle cx="26" cy="105" r="3"/>
    <path d="M167 14v10m-5-5h10M75 22v8m-4-4h8"/>
   </g>
   <g stroke="#075e45" strokeWidth="2.5">
    <g transform="rotate(-12 65 75)">
     <path fill="#a5f6be" d="M53 48h37q12 0 12 12v23q0 12-12 12H63l-15 10V94q-9-2-9-12V61q0-13 14-13Z"/>
     <path d="M52 64h29m-29 10h19"/>
    </g>
    <g transform="rotate(10 190 75)">
     <path fill="#ffdf8c" d="M167 48h35q12 0 12 12v22q0 12-12 12v10l-14-10h-21q-12 0-12-12V60q0-12 12-12Z"/>
     <path d="M181 74q11 12 19-1m-15-7v1m12-1v1"/>
    </g>
    <rect x="82" y="33" width="92" height="92" rx="29" fill="#24d978"/>
    <g fill="#ecfff3">
     <circle cx="108" cy="75" r="8"/><circle cx="148" cy="75" r="8"/>
     <path d="M94 97q1-13 14-13t15 13Zm39 0q0-13 15-13t14 13Z"/>
     <circle cx="128" cy="66" r="12"/><path d="M107 104q0-21 21-21t21 21Z"/>
    </g>
   </g>
  </svg>
 </div>;
}
