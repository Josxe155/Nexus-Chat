import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {Crosshair,MapPin,MapPinned,Minus,Plus,Radio,X} from 'lucide-react';
import './mobile-attachments-reference.css';
import {useMobileBack} from './useMobileBack';
export function locationMessage(latitude:number,longitude:number,label:string){if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('Las coordenadas no son válidas.');return `${label.trim()||'Mi ubicación'}\nhttps://www.openstreetmap.org/?mlat=${latitude.toFixed(6)}&mlon=${longitude.toFixed(6)}#map=16/${latitude.toFixed(6)}/${longitude.toFixed(6)}`;}
type Point={lat:number;lng:number};
type Props={onClose:()=>void;onSend:(text:string)=>Promise<void>;onLive?:(duration:number)=>Promise<void>};
const project=(point:Point,z:number)=>{const n=256*2**z,lat=Math.max(-85.05112878,Math.min(85.05112878,point.lat))*Math.PI/180;return {x:(point.lng+180)/360*n,y:(1-Math.asinh(Math.tan(lat))/Math.PI)/2*n}};
const unproject=(x:number,y:number,z:number):Point=>{const n=256*2**z;return {lat:Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,y))/n)))*180/Math.PI,lng:((x/n*360)%360+360)%360-180}};
function SelectableMap({point,onPoint,onLocate,busy}:{point:Point|null;onPoint:(point:Point)=>void;onLocate:()=>void;busy:boolean}){
 const [enabled,setEnabled]=useState(false),[center,setCenter]=useState<Point>({lat:0,lng:0}),[zoom,setZoom]=useState(2),[size,setSize]=useState({w:320,h:220}),[unavailable,setUnavailable]=useState(false);
 const box=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number}|null>(null);
 useEffect(()=>{const target=box.current;if(!target)return;const measure=()=>{const r=target.getBoundingClientRect();setSize({w:r.width,h:r.height});};measure();const observer=new ResizeObserver(measure);observer.observe(target);return()=>observer.disconnect();},[enabled]);
 const current=project(center,zoom),n=2**zoom,left=current.x-size.w/2,top=current.y-size.h/2,tiles:{id:string;src:string;x:number;y:number}[]=[];
 if(enabled){for(let x=Math.floor(left/256);x<=Math.floor((left+size.w)/256);x++)for(let y=Math.floor(top/256);y<=Math.floor((top+size.h)/256);y++){if(y<0||y>=n)continue;const wrapped=((x%n)+n)%n;tiles.push({id:`${zoom}/${x}/${y}`,src:`https://tile.openstreetmap.org/${zoom}/${wrapped}/${y}.png`,x:x*256-left,y:y*256-top});}}
 const marker=point?project(point,zoom):null;
 const move=(event:ReactPointerEvent)=>{const start=drag.current;drag.current=null;if(!start||busy)return;const dx=event.clientX-start.x,dy=event.clientY-start.y;if(Math.hypot(dx,dy)>8){setCenter(unproject(current.x-dx,current.y-dy,zoom));return;}const r=box.current!.getBoundingClientRect();onPoint(unproject(left+event.clientX-r.left,top+event.clientY-r.top,zoom));};
 return <div className="nexus-location-map-wrap"><div className={'nexus-location-map'+(enabled?' is-enabled':'')} ref={box} onPointerDown={event=>{if(!enabled||busy||(event.target as HTMLElement).closest('button,a'))return;drag.current={x:event.clientX,y:event.clientY};event.currentTarget.setPointerCapture(event.pointerId);}} onPointerUp={move} onPointerCancel={()=>{drag.current=null}}>
 {!enabled?<div className="nexus-location-map-empty"><MapPinned size={46}/><button type="button" onClick={()=>{setEnabled(true);if(point){setCenter(point);setZoom(15);}}} disabled={busy}>Cargar mapa de OpenStreetMap</button><small>El mapa externo recibirá la zona que consultes.</small></div>:<>
 <div className="nexus-location-map-tiles" aria-hidden="true">{tiles.map(tile=><img draggable={false} key={tile.id} src={tile.src} alt="" style={{left:tile.x,top:tile.y}} onError={()=>setUnavailable(true)}/>)}</div>
 {marker&&<span className="nexus-location-map-pin" style={{left:marker.x-left,top:marker.y-top}} aria-hidden="true"><MapPin size={32} fill="#e86060" color="white"/></span>}
 <div className="nexus-location-map-controls"><button type="button" aria-label="Acercar mapa" disabled={zoom>=18||busy} onClick={()=>setZoom(z=>Math.min(18,z+1))}><Plus/></button><button type="button" aria-label="Alejar mapa" disabled={zoom<=2||busy} onClick={()=>setZoom(z=>Math.max(2,z-1))}><Minus/></button>{point&&<button type="button" aria-label="Ver punto seleccionado en el mapa" disabled={busy} onClick={()=>{setCenter(point);setZoom(15)}}><MapPin/></button>}</div>
 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="nexus-location-attribution">© OpenStreetMap contributors</a>
 {unavailable&&<div className="nexus-location-tile-error">Si el mapa no carga, introduce las coordenadas debajo.</div>}
 </>}
 <button type="button" aria-label="Usar mi ubicación actual" title="Usar mi ubicación actual" className="nexus-location-current" onClick={onLocate} disabled={busy}><Crosshair size={23}/></button>
 </div>{enabled&&<small className="nexus-location-map-tip">Toca un punto para elegirlo. Arrastra para mover el mapa.</small>}</div>;
}
export function LocationPanel({onClose,onSend,onLive,inline=false,onBusy}:{inline?:boolean;onBusy?:(busy:boolean)=>void}&Props){
 const [duration,setDuration]=useState(900000),[latitude,setLatitude]=useState(''),[longitude,setLongitude]=useState(''),[label,setLabel]=useState('Mi ubicación'),[accuracy,setAccuracy]=useState(0),[busy,setBusy]=useState(false),[sending,setSending]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState<'gps'|'live'|null>(null),[manual,setManual]=useState(!inline);
 const alive=useRef(true),request=useRef(0),action=useRef(false),confirmation=useRef<HTMLElement>(null);
 useMobileBack(!!confirm,()=>setConfirm(null),96);
 useEffect(()=>{if(confirm)confirmation.current?.querySelector('button')?.focus()},[confirm]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current++;};},[]);
 useEffect(()=>{onBusy?.(busy||sending);return()=>onBusy?.(false);},[busy,sending,onBusy]);
 const locate=()=>{setConfirm(null);setError('');if(!navigator.geolocation||!isSecureContext){setError('Para usar tu ubicación necesitas HTTPS y permiso del navegador. También puedes escribir las coordenadas.');return;}setBusy(true);const id=++request.current;navigator.geolocation.getCurrentPosition(position=>{if(!alive.current||id!==request.current)return;setLatitude(position.coords.latitude.toFixed(6));setLongitude(position.coords.longitude.toFixed(6));setAccuracy(Math.round(position.coords.accuracy));setBusy(false);},err=>{if(!alive.current||id!==request.current)return;setBusy(false);setError(err.code===1?'No diste permiso para usar tu ubicación. Puedes introducir las coordenadas.':'No pudimos obtener tu ubicación. Inténtalo de nuevo o introduce las coordenadas.');},{enableHighAccuracy:true,timeout:15000,maximumAge:0});};
 const ready=latitude.trim()!==''&&longitude.trim()!=='';let text='';try{if(ready)text=locationMessage(Number(latitude),Number(longitude),label);}catch{}
 const point=text?{lat:Number(latitude),lng:Number(longitude)}:null;
 const perform=async(callback:()=>Promise<void>,failure:string)=>{if(action.current||sending||busy)return;action.current=true;setSending(true);setError('');try{await callback();onClose();}catch(e){setError(e instanceof Error?e.message:failure);}finally{action.current=false;setSending(false);}};
 return <div className={'nexus-location-panel'+(inline?' is-inline':'')} aria-label="Seleccionar ubicación">
 <SelectableMap point={point} onPoint={value=>{setLatitude(value.lat.toFixed(6));setLongitude(value.lng.toFixed(6));setAccuracy(0);}} onLocate={()=>setConfirm('gps')} busy={busy||sending}/>
 <div className="nexus-location-options">
 <button type="button" className="nexus-location-row" disabled={!text||sending||busy} onClick={()=>void perform(()=>onSend(text),'No se pudo compartir la ubicación.')}><span className="nexus-location-icon"><MapPin size={25}/></span><span><strong>Enviar la ubicación seleccionada</strong><small>{point?point.lat.toFixed(6)+', '+point.lng.toFixed(6):'Elige un punto o escribe las coordenadas'}</small></span></button>
 {onLive&&<button type="button" className="nexus-location-row live" disabled={busy||sending} onClick={()=>setConfirm('live')}><span className="nexus-location-icon"><Radio size={25}/></span><span><strong>Ubicación en tiempo real…</strong><small>Actualizada mientras Nexus esté abierto</small></span></button>}
 </div>
 <button type="button" className="nexus-location-manual" disabled={busy||sending} onClick={()=>setManual(!manual)} aria-expanded={manual}>Introducir coordenadas manualmente</button>
 {manual&&<div className="nexus-location-manual-fields"><label>Nombre del lugar<input maxLength={120} value={label} onChange={event=>setLabel(event.target.value)} disabled={sending}/></label><label>Latitud<input inputMode="decimal" aria-label="Latitud" type="number" min={-90} max={90} step="any" value={latitude} onChange={event=>{setAccuracy(0);setLatitude(event.target.value);}} disabled={sending}/></label><label>Longitud<input inputMode="decimal" aria-label="Longitud" type="number" min={-180} max={180} step="any" value={longitude} onChange={event=>{setAccuracy(0);setLongitude(event.target.value);}} disabled={sending}/></label></div>}
 {accuracy>0&&<small>Precisión aproximada: {accuracy} metros.</small>}{busy&&<small role="status">Buscando tu ubicación…</small>}
 {text&&<a href={text.split('\n').at(-1)} target="_blank" rel="noopener noreferrer">Revisar punto en el mapa</a>}
 <p className="nexus-location-note">No se comparte la ubicación hasta que confirmes el envío. El acceso a la ubicación se solicita solo si lo eliges.</p>
 {error&&<p role="alert">{error}</p>}
 {confirm&&<div className="nexus-location-confirm-mask" onClick={event=>{if(event.target===event.currentTarget)setConfirm(null)}}><section ref={confirmation} role="alertdialog" aria-modal="true" onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setConfirm(null);}}} aria-label={confirm==='gps'?'Activar ubicación':'Compartir ubicación en tiempo real'} className="nexus-location-confirm">
 <div className="nexus-location-confirm-art"><Crosshair size={54}/></div>
 {confirm==='gps'?<p>Activa tu ubicación para elegir el punto actual. El navegador solicitará tu permiso; no se enviará todavía.</p>:<><p>Comparte tu posición durante el tiempo que elijas, mientras Nexus permanezca abierto. Puedes detenerlo en cualquier momento.</p><label>Duración<select aria-label="Duración de ubicación en tiempo real" value={duration} onChange={event=>setDuration(Number(event.target.value))}><option value={900000}>15 minutos</option><option value={3600000}>1 hora</option><option value={28800000}>8 horas</option></select></label></>}
 <footer><button type="button" onClick={()=>setConfirm(null)}>Cancelar</button><button type="button" onClick={()=>{if(confirm==='gps')locate();else{setConfirm(null);if(onLive)void perform(()=>onLive(duration),'No se pudo iniciar el seguimiento.');}}}>{confirm==='gps'?'Activar':'Compartir ubicación en tiempo real'}</button></footer>
 </section></div>}
 </div>;
}
export default function LocationComposer(props:Props){
 return <div className="feature-backdrop" onPointerDown={event=>{if(event.target===event.currentTarget)props.onClose()}}><section className="feature-dialog conversation-tool nexus-location-dialog" role="dialog" aria-modal="true" aria-label="Compartir ubicación"><header><h2><MapPin/>Compartir ubicación</h2><button type="button" aria-label="Cerrar ubicación" onClick={props.onClose}><X/></button></header><LocationPanel {...props}/></section></div>;
}
