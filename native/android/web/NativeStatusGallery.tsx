import {useEffect,useRef,useState} from 'react';
import {Images,Film,X,FolderOpen} from 'lucide-react';
import {galleryFile,nativeRequest} from './nativeBridge';
import {StatusPaging,nearGalleryEnd,type GalleryState,type StatusKind,type StatusPage,type StatusItem} from './statusGalleryPaging';
import {useMobileBack} from './useMobileBack';
import './native-gallery.css';
type Props={initialKind?:StatusKind;onSelect:(file:File)=>void;onFallback:(kind:StatusKind)=>void};
export function NativeStatusGallery({initialKind='image',onSelect,onFallback}:Props){
 const [state,setState]=useState<GalleryState>({kind:initialKind,access:'denied',items:[],cursor:null,loading:true,error:''});
 const controller=useRef<StatusPaging|null>(null),alive=useRef(false),permissionBusy=useRef(false),selectionEpoch=useRef(0),viewport=useRef<HTMLDivElement>(null),sentinel=useRef<HTMLDivElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!controller.current)controller.current=new StatusPaging(initialKind,(kind,cursor)=>nativeRequest<StatusPage>('gallery.statusList',{kind,cursor:cursor||''}),value=>{if(alive.current)setState(value);});
 const paging=controller.current;
 const resetNative=()=>nativeRequest('gallery.statusReset').catch(()=>undefined);
 const refresh=(kind?:StatusKind)=>{selectionEpoch.current++;setError('');if(viewport.current)viewport.current.scrollTop=0;void paging.reload(kind);};
 useEffect(()=>{
  alive.current=true;refresh();
  const visibility=()=>{if(document.hidden){selectionEpoch.current++;paging.clear();void resetNative();}else if(!permissionBusy.current)refresh();};
  const resume=()=>{if(!document.hidden&&!permissionBusy.current)refresh();};
  document.addEventListener('visibilitychange',visibility);window.addEventListener('nexus:native-permissions-resume',resume);
  return()=>{alive.current=false;selectionEpoch.current++;paging.clear();void resetNative();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('nexus:native-permissions-resume',resume);};
 },[]);
 const checkScroll=()=>{const el=viewport.current;if(el&&!permissionBusy.current&&!document.hidden&&nearGalleryEnd(el.scrollTop,el.clientHeight,el.scrollHeight))void paging.next();};
 useEffect(()=>{
  const root=viewport.current,node=sentinel.current;if(!root||!node||!state.cursor||state.loading)return;
  if(typeof IntersectionObserver!=='undefined'){
   const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)&&!document.hidden&&!permissionBusy.current)void paging.next();},{root,rootMargin:'0px 0px 400px 0px'});
   observer.observe(node);return()=>observer.disconnect();
  }
  checkScroll();
 },[state.cursor,state.loading]);
 async function permission(){
  if(permissionBusy.current||busy)return;permissionBusy.current=true;setBusy(true);setError('');selectionEpoch.current++;paging.clear();void resetNative();
  try{await nativeRequest('gallery.request');}catch(e){if(alive.current)setError(e instanceof Error?e.message:'No se pudo pedir el permiso.');}
  finally{permissionBusy.current=false;if(alive.current){setBusy(false);void paging.reload();}}
 }
 async function select(item:StatusItem){
  if(busy)return;const epoch=selectionEpoch.current;setBusy(true);setError('');
  try{const file=await galleryFile(item);if(alive.current&&epoch===selectionEpoch.current&&!document.hidden)onSelect(file);}
  catch(e){if(alive.current&&epoch===selectionEpoch.current)setError(e instanceof Error?e.message:'No se pudo abrir el archivo.');}
  finally{if(alive.current)setBusy(false);}
 }
 return <section className="nx-native-gallery nx-status-gallery" aria-label="Galería de estados">
  <nav className="nx-status-tabs" aria-label="Tipo de archivo">
   <button type="button" aria-pressed={state.kind==='image'} disabled={busy} onClick={()=>{if(state.kind!=='image')refresh('image');}}>Fotos</button>
   <button type="button" aria-pressed={state.kind==='video'} disabled={busy} onClick={()=>{if(state.kind!=='video')refresh('video');}}>Videos</button>
  </nav>
  <div className="nx-native-gallery-heading"><small>{state.access==='partial'?'Hasta 50 archivos autorizados de este tipo':'Galería del dispositivo'}</small><button disabled={busy} onClick={()=>onFallback(state.kind)}><FolderOpen size={18}/> Elegir archivos</button></div>
  <div className="nx-status-scroll" ref={viewport} onScroll={checkScroll}>
   {state.access==='denied'&&!state.loading&&!state.error&&<div className="nx-native-gallery-access"><Images/><strong>Permite el acceso a fotos y videos</strong><p>Puedes elegir solo los archivos que autorizas a Nexus Chat.</p><button disabled={busy} onClick={()=>void permission()}>Permitir acceso</button></div>}
   {state.access==='partial'&&<button className="nx-native-more" disabled={busy} onClick={()=>void permission()}>Cambiar archivos autorizados</button>}
   {(state.error||error)&&<p role="alert" className="nx-native-gallery-error">{state.error||error}</p>}
   {state.error&&<button onClick={()=>refresh()}>Actualizar galería</button>}
   <div className="nx-native-gallery-grid">{state.items.map(item=><button type="button" disabled={busy} key={item.identity} aria-label={'Seleccionar '+item.name} onClick={()=>void select(item)}>
    <img loading="lazy" decoding="async" src={item.thumb} alt="" onError={e=>{e.currentTarget.style.visibility='hidden';}}/>
    {state.kind==='video'&&<span><Film size={16}/> Video</span>}
   </button>)}</div>
   {state.loading&&<p role="status">Cargando galería…</p>}
   {!state.loading&&!state.error&&state.access!=='denied'&&!state.items.length&&<p>No hay {state.kind==='image'?'fotos':'videos'} autorizados.</p>}
   <div ref={sentinel} aria-hidden="true" style={{height:1}}/>
  </div>
 </section>;
}
export function NativeStatusGalleryDialog(props:Props&{onClose:()=>void}){
 useMobileBack(true,props.onClose,105);
 return <div className="nx-native-gallery-overlay nx-status-overlay" role="dialog" aria-modal="true" aria-label="Galería de estados"><header><button aria-label="Cerrar galería" onClick={props.onClose}><X/></button><h2>Galería</h2></header><NativeStatusGallery initialKind={props.initialKind} onSelect={file=>{props.onClose();props.onSelect(file);}} onFallback={kind=>{props.onClose();props.onFallback(kind);}}/></div>;
}
