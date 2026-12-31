import {useEffect,useRef,useState} from 'react';
import {Images,Film,X,FolderOpen} from 'lucide-react';
import {galleryFile,nativeRequest,type GalleryPage,type NativeGalleryItem} from './nativeBridge';
import {useMobileBack} from './useMobileBack';
import './native-gallery.css';
type Kind='all'|'image'|'video';
export function NativeGallery({kind='all',onSelect,onFallback}:{kind?:Kind;onSelect:(file:File)=>void;onFallback:()=>void}){
 const [page,setPage]=useState<GalleryPage>({access:'denied',items:[],more:false}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [offset,setOffset]=useState(0);const alive=useRef(true),seq=useRef(0);
 async function load(next=0){const serial=++seq.current;setLoading(true);setError('');try{
   const value=await nativeRequest<GalleryPage>('gallery.list',{kind,offset:next});
   if(!alive.current||serial!==seq.current)return;
   setPage(old=>({...value,items:next?[...old.items,...value.items]:value.items}));setOffset(next);
 }catch(e){if(alive.current&&serial===seq.current)setError(e instanceof Error?e.message:'No se pudo abrir la galería.');}
 finally{if(alive.current&&serial===seq.current)setLoading(false);}}
 useEffect(()=>{alive.current=true;void load();const refresh=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',refresh);return()=>{alive.current=false;seq.current++;document.removeEventListener('visibilitychange',refresh);};},[kind]);
 async function permission(){setBusy(true);setError('');try{await nativeRequest('gallery.request');await load();}catch(e){setError(e instanceof Error?e.message:'No se pudo pedir el permiso.');}finally{if(alive.current)setBusy(false);}}
 async function select(item:NativeGalleryItem){if(busy)return;setBusy(true);setError('');try{const file=await galleryFile(item);if(alive.current)onSelect(file);}catch(e){if(alive.current)setError(e instanceof Error?e.message:'No se pudo abrir el archivo.');}finally{if(alive.current)setBusy(false);}}
 return <section className="nx-native-gallery" aria-label="Galería del dispositivo">
   <div className="nx-native-gallery-heading"><div><strong>Galería del dispositivo</strong><small>Solo archivos que autorizaste</small></div><button disabled={busy} onClick={onFallback} aria-label="Abrir selector de archivos"><FolderOpen/> Elegir archivos</button></div>
   {loading&&<p role="status">Cargando galería…</p>}
   {!loading&&page.access==='denied'&&<div className="nx-native-gallery-access"><Images/><strong>Permite el acceso a fotos y videos</strong><p>En Android 14 o superior puedes elegir únicamente las fotos y videos que Nexus Chat verá.</p><button disabled={busy} onClick={()=>void permission()}>Permitir acceso</button></div>}
   {page.access==='partial'&&<button className="nx-native-more" disabled={busy} onClick={()=>void permission()}>Cambiar los archivos autorizados</button>}
   {error&&<p role="alert" className="nx-native-gallery-error">{error}</p>}
   <div className="nx-native-gallery-grid">{page.items.map(item=><button type="button" disabled={busy} key={item.id} aria-label={'Seleccionar '+item.name} onClick={()=>void select(item)}>
     <img loading="lazy" decoding="async" src={item.thumb} alt="" onError={e=>{e.currentTarget.style.visibility='hidden';}}/>
     {item.type.startsWith('video/')&&<span><Film size={16}/> Video</span>}
   </button>)}</div>
   {!loading&&page.access!=='denied'&&!page.items.length&&<p>No hay fotos o videos disponibles en esta selección.</p>}
   {page.more&&<button className="nx-native-more" disabled={busy||loading} onClick={()=>void load(offset+48)}>Cargar más</button>}
 </section>;
}
export function NativeGalleryDialog(props:{kind?:Kind;onSelect:(file:File)=>void;onFallback:()=>void;onClose:()=>void}){
 const [kind,setKind]=useState<Kind>(props.kind||'all');useMobileBack(true,props.onClose,105);
 return <div className="nx-native-gallery-overlay" role="dialog" aria-modal="true" aria-label="Galería"><header><button aria-label="Cerrar galería" onClick={props.onClose}><X/></button><h2>Galería</h2><select aria-label="Filtrar archivos" value={kind} onChange={event=>setKind(event.target.value as Kind)}><option value="all">Todo</option><option value="image">Fotos</option><option value="video">Videos</option></select></header><NativeGallery kind={kind} onSelect={file=>{props.onClose();props.onSelect(file);}} onFallback={()=>{props.onClose();props.onFallback();}}/></div>
}
