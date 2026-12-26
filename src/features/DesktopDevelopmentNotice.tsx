import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,LogOut,Monitor,TriangleAlert} from 'lucide-react';
import {useDesktopWeb} from './useDesktopWeb';
import {useTheme} from './preferences';
import './desktop-development-notice.css';

// A tab must acknowledge the notice once. No account data or global preference is changed.
const consentKey='nexus:desktop-development-notice:v1';
function accepted(){
 try{return sessionStorage.getItem(consentKey)==='accepted';}catch{return false;}
}
function remember(){
 try{sessionStorage.setItem(consentKey,'accepted');}catch{/* A restricted browser still allows in-memory consent. */}
}
function leave(){
 // Browsers may refuse to close a tab opened by the user. In that case, leave Nexus completely.
 try{window.close();}catch{/* Fall back to navigating away. */}
 window.setTimeout(()=>window.location.replace('about:blank'),120);
}

export default function DesktopDevelopmentNotice({children}:{children:ReactNode}){
 const desktop=useDesktopWeb(),theme=useTheme();
 const [confirmed,setConfirmed]=useState(accepted);
 const shown=desktop&&!confirmed;
 const [started,setStarted]=useState(!shown);
 const dialog=useRef<HTMLDialogElement>(null);
 const heading=useRef<HTMLHeadingElement>(null);
 const [leaving,setLeaving]=useState(false);
 // Keep the app mounted when a mobile-sized desktop window is resized; prevent interactions underneath.
 useEffect(()=>{if(!shown)setStarted(true);},[shown]);
 useLayoutEffect(()=>{
  const element=dialog.current;if(!shown||!element)return;
  if(!element.open)element.showModal();
  heading.current?.focus();
  return()=>{if(element.open)element.close();};
 },[shown]);
 return <>
  {(started||!shown)&&children}
  {shown&&<dialog ref={dialog} className="nexus-desktop-notice" data-theme={theme}
    aria-labelledby="nexus-desktop-notice-title" aria-describedby="nexus-desktop-notice-copy"
    onCancel={event=>event.preventDefault()}>
   <div className="nexus-desktop-notice-content">
    <div className="nexus-desktop-notice-brand"><img src="/nexus-icon.svg?v=4" alt="" width="72" height="72"/><span>Nexus Chat</span></div>
    <div className="nexus-desktop-notice-badge"><Monitor size={16} aria-hidden="true"/> VERSIÓN DE ESCRITORIO</div>
    <h1 ref={heading} tabIndex={-1} id="nexus-desktop-notice-title">Estamos preparando la versión de escritorio</h1>
    <p id="nexus-desktop-notice-copy">Nexus Chat para computadora aún está en desarrollo. La versión actual puede presentar errores, funciones incompletas o diferencias en la interfaz.</p>
    <div className="nexus-desktop-notice-warning"><TriangleAlert size={23} aria-hidden="true"/><p>Si decides continuar, utilizas esta versión bajo tu propia responsabilidad. Para una mejor experiencia, te recomendamos usar Nexus Chat desde tu celular.</p></div>
    <div className="nexus-desktop-notice-actions">
     <button type="button" className="nexus-desktop-notice-exit" disabled={leaving} onClick={()=>{setLeaving(true);leave();}}><LogOut size={19} aria-hidden="true"/>Salir</button>
     <button type="button" className="nexus-desktop-notice-continue" disabled={leaving} onClick={()=>{remember();setConfirmed(true);}}>Continuar<ArrowRight size={20} aria-hidden="true"/></button>
    </div>
    <p className="nexus-desktop-notice-footer">Gracias por tu paciencia.</p>
   </div>
  </dialog>}
 </>;
}
