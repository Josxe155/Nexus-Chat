import {useState} from 'react';
import {ArrowLeft,Search,X,KeyRound,LockKeyhole,MessageSquare,Video,Bell,HelpCircle,Info,LogOut,ChevronRight} from 'lucide-react';
import {matchesSetting} from '../features/phoneSettingsSearch';

const sections=[
 ['account','Cuenta','Acceso y seguridad',KeyRound],
 ['privacy','Privacidad','Visibilidad, bloqueos y mensajes temporales',LockKeyhole],
 ['chats','Chats','Estilo, fondos y archivos',MessageSquare],
 ['voice','Video y voz','Cámara, micrófono y altavoces',Video],
 ['notifications','Notificaciones','Mensajes, grupos, estados y llamadas',Bell],
 ['help','Ayuda y comentarios','Centro de ayuda y políticas',HelpCircle],
 ['aboutWeb','Acerca de Nexus Chat','Versión y actualizaciones',Info],
] as const;
type Props={name:string;username:string;photo:string;current:string;select:(page:string)=>void;exit:()=>void;logout:()=>void};
export default function SettingsDirectory({name,username,photo,current,select,exit,logout}:Props){
 const [query,setQuery]=useState('');
 const profile=matchesSetting(query,'perfil nombre',name,username);
 const rows=sections.filter(([,label,detail])=>matchesSetting(query,label,detail));
 return <nav className="settings-directory" aria-label="Secciones de configuración">
  <header><button onClick={exit} aria-label="Volver a chats"><ArrowLeft/></button><h2>Ajustes</h2></header>
  <label><Search size={18}/><input type="text" aria-label="Buscar en ajustes" value={query} placeholder="Buscar en ajustes" onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Escape')setQuery('')}}/>
   {query&&<button aria-label="Borrar búsqueda" onClick={()=>setQuery('')}><X size={18}/></button>}
  </label>
  <div className="directory-list">
   {profile&&<button className="directory-user" onClick={()=>select('profile')} aria-current={current==='profile'?'page':undefined}><img src={photo} alt=""/><span>{name}<small>{username?'@'+username:'Editar perfil'}</small></span><ChevronRight size={18}/></button>}
   {rows.map(([id,label,detail,Icon])=><button className="directory-item" key={id} onClick={()=>select(id)} aria-current={current===id?'page':undefined}><Icon/><span>{label}<small>{detail}</small></span></button>)}
   {!rows.length&&!profile&&<p role="status">No se encontraron ajustes.</p>}
   {!query&&<button className="directory-logout" onClick={logout}><LogOut/>Cerrar sesión</button>}
  </div>
 </nav>;
}
