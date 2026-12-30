import {useMobileBack} from './useMobileBack';
import {useLayoutEffect,useRef,useState} from 'react';
import {ArrowLeft,ChevronRight,Info,Images,Search,Bell,BellOff,Timer,Palette,Download,Trash2,LogOut,Shield,Flag,UserPlus,MoreHorizontal} from 'lucide-react';
export default function MobileChatOptions({group,canEdit,canAdd,muted,onAction}:{group:boolean;canEdit:boolean;canAdd:boolean;muted:boolean;onAction:(action:string)=>void}){
 const [more,setMore]=useState(false);
 useMobileBack(more,()=>setMore(false),110);
 const moreButton=useRef<HTMLButtonElement>(null);
 const backButton=useRef<HTMLButtonElement>(null);
 const wasOpen=useRef(false);
 useLayoutEffect(()=>{
  if(!more){
   if(wasOpen.current) moreButton.current?.focus();
   wasOpen.current=false;
   return;
  }
  wasOpen.current=true;
  backButton.current?.focus();
  const back=(event:KeyboardEvent)=>{
   if(event.key!=='Escape') return;
   event.preventDefault();
   event.stopPropagation();
   setMore(false);
  };
  window.addEventListener('keydown',back,true);
  return ()=>window.removeEventListener('keydown',back,true);
 },[more]);
 const entries=more?[['export','Exportar chat'],['clear','Vaciar chat'],[group?'leave':'block',group?'Salir del grupo':'Bloquear contacto'],['report',group?'Reportar grupo':'Reportar contacto'],...(!group?[['delete','Eliminar chat']]:[])]:[...(group&&canAdd?[['members','Añadir miembro']]:[]),['info',group?'Info. del grupo':'Ver contacto'],['files','Archivos, enlaces y documentos'],['search','Buscar'],['mute',muted?'Desactivar silencio de notificaciones':'Silenciar notificaciones'],...(canEdit?[['temporary','Mensajes temporales']]:[]),['appearance','Estilo del chat']];
 const icons:Record<string,typeof Info>={info:Info,files:Images,search:Search,mute:muted?Bell:BellOff,temporary:Timer,appearance:Palette,export:Download,clear:Trash2,leave:LogOut,block:Shield,report:Flag,delete:Trash2,members:UserPlus};
 return <>{more&&<button ref={backButton} role="menuitem" onClick={()=>setMore(false)}><ArrowLeft size={21}/>Volver</button>}{entries.map(([action,label])=>{const Icon=icons[action];return <button role="menuitem" key={action} data-divider={['mute','block','delete'].includes(action)} data-destructive={action==='delete'||action==='leave'} onClick={()=>onAction(action)}><Icon size={21} aria-hidden="true"/><span>{label}</span></button>;})}{!more&&<button ref={moreButton} data-divider="true" role="menuitem" aria-haspopup="menu" aria-expanded={false} onClick={()=>setMore(true)}><MoreHorizontal size={21}/><span>Más</span><ChevronRight size={18}/></button>}</>;
}
