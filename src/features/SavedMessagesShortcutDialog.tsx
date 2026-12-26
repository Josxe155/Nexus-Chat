import {Bookmark,Copy,X} from 'lucide-react';
import {useEffect,useState} from 'react';
import {savedMessagesShortcut} from './savedMessagesShortcut';
import {copyText} from './copyText';
export default function SavedMessagesShortcutDialog({onClose}:{onClose:()=>void}) {
 const [message,setMessage]=useState('');const url=savedMessagesShortcut(location.origin);
 useEffect(()=>{const handle=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);},[onClose]);
 return <div className="feature-backdrop"><section className="feature-dialog saved-shortcut-dialog" role="dialog" aria-modal="true" aria-label="Crear acceso directo"><button autoFocus className="dialog-close" aria-label="Cerrar acceso directo" onClick={onClose}><X/></button><div className="saved-message-avatar"><Bookmark size={27}/></div><h2>Crear acceso directo</h2><p>Este enlace abre los Mensajes guardados de la cuenta con la que inicies sesión. No contiene tus datos personales.</p><input aria-label="Enlace a mensajes guardados" readOnly value={url} onFocus={event=>event.target.select()}/><button className="primary-action" onClick={()=>void copyText(url).then(()=>setMessage('Enlace copiado')).catch(()=>setMessage('No se pudo copiar. Selecciona el enlace para copiarlo.'))}><Copy size={18}/>Copiar enlace</button><p>Guarda el enlace como favorito en tu navegador. Si tu navegador lo permite, también puedes añadirlo a la pantalla de inicio.</p>{message&&<p role="status">{message}</p>}</section></div>;
}
