import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Music,Play,Search,Pause,X} from 'lucide-react';
import {findStatusSongs,fetchStatusSong,clipStatusSong,songSource,songTime,type StatusSong} from './statusMusicCatalog';
import {useMobileBack} from './useMobileBack';
import './native-status-music.css';

type Props={query:string;onSelect:(file:File,song:StatusSong)=>void};
export function NativeStatusMusicCatalog({query,onSelect}:Props){
 const [selected,setSelected]=useState<StatusSong>(),[file,setFile]=useState<File>(),[url,setURL]=useState(''),[start,setStart]=useState(0),[duration,setDuration]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const abort=useRef<AbortController|null>(null),audio=useRef<HTMLAudioElement>(null),epoch=useRef(0),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;abort.current?.abort();};},[]);
 useEffect(()=>{if(!file){setURL('');return;}const object=URL.createObjectURL(file);setURL(object);return()=>URL.revokeObjectURL(object);},[file]);
 useEffect(()=>{const hide=()=>{if(!document.hidden)return;audio.current?.pause();epoch.current++;abort.current?.abort();if(mounted.current)setBusy(false);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
 const reset=()=>{epoch.current++;abort.current?.abort();audio.current?.pause();setSelected(undefined);setFile(undefined);setError('');setPlaying(false);setStart(0);setDuration(0);setBusy(false);};
 async function open(song:StatusSong){reset();setSelected(song);setBusy(true);const run=++epoch.current,controller=new AbortController();abort.current=controller;const timer=setTimeout(()=>controller.abort(),30000);
  try{const music=await fetchStatusSong(song.id,controller.signal);if(mounted.current&&run===epoch.current&&!controller.signal.aborted)setFile(music);}
  catch(e){if(mounted.current&&run===epoch.current)setError(e instanceof Error&&e.name!=='AbortError'?e.message:'No se pudo cargar la música. Comprueba tu conexión.');}
  finally{clearTimeout(timer);if(mounted.current&&run===epoch.current)setBusy(false);}
 }
 async function play(){const player=audio.current;if(!player||!duration)return;if(!player.paused){player.pause();return;}try{player.currentTime=start;await player.play();}catch{setError('No se pudo reproducir la vista previa.');}}
 async function use(){if(!file||!selected||busy||duration<=0)return;audio.current?.pause();setBusy(true);setError('');const run=++epoch.current,controller=new AbortController();abort.current=controller;
  try{const output=await clipStatusSong(file,start,controller.signal);if(mounted.current&&run===epoch.current&&!controller.signal.aborted)onSelect(output,selected);}
  catch(e){if(mounted.current&&run===epoch.current)setError(e instanceof Error?e.message:'No se pudo preparar el fragmento.');}
  finally{if(mounted.current&&run===epoch.current)setBusy(false);}
 }
 const results=findStatusSongs(query);
 return <section className="nx-status-music-catalog" aria-label="Biblioteca de música libre">
   <div className="nx-music-heading"><strong>Música libre</strong><small>Catálogo CC0 de artistas independientes</small></div>
   {selected?<div className="nx-music-selection">
      <button type="button" className="nx-music-back" onClick={reset}><ArrowLeft size={18}/> Volver a canciones</button>
      <div><strong>{selected.title}</strong><small>{selected.artist} · {selected.genre} · CC0</small><a href={songSource(selected)} target="_self" rel="noreferrer">Fuente y licencia</a></div>
      {busy&&!file&&<p role="status">Verificando licencia y cargando audio…</p>}
      {url&&<><audio ref={audio} src={url} preload="metadata" onLoadedMetadata={()=>{const d=audio.current?.duration||0;if(Number.isFinite(d)&&d>0)setDuration(d);else setError('No se pudo leer la duración.');}} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setError('Este audio no se puede reproducir.')} onTimeUpdate={()=>{const p=audio.current;if(p&&p.currentTime>=start+15)p.pause();}}/>
      <label>Fragmento de hasta 15 segundos <span>{songTime(start)} – {songTime(Math.min(duration,start+15))}</span><input type="range" min="0" max={Math.max(0,Math.floor(duration-15))} value={start} disabled={busy||!duration} step="1" aria-label="Inicio del fragmento musical" onChange={e=>{audio.current?.pause();setStart(Number(e.target.value));}}/></label>
      <div className="nx-music-controls"><button type="button" disabled={busy||!duration} onClick={()=>void play()}>{playing?<Pause size={18}/>:<Play size={18}/>} {playing?'Pausar':'Escuchar'}</button><button type="button" disabled={busy||!duration} onClick={()=>void use()}>{busy?'Preparando…':'Usar fragmento'} <ArrowRight size={18}/></button></div></>}
      {error&&<p role="alert">{error} <button type="button" onClick={()=>void open(selected)}>Reintentar</button></p>}
   </div>:<>
   {!results.length&&<p>No hay canciones que coincidan con la búsqueda.</p>}
   <div className="nx-music-list">{results.map(song=><button type="button" key={song.id} aria-label={'Seleccionar '+song.title} onClick={()=>void open(song)}><span className="nx-music-art"><Music size={20}/></span><span><strong>{song.title}</strong><small>{song.artist} · {song.genre} · {songTime(song.seconds)}</small></span><ArrowRight size={18}/></button>)}</div>
   <small>La música se descarga solo al elegir una canción. Sin suscripciones ni cuentas.</small></>}
 </section>;
}
export function NativeStatusMusicDialog({onSelect,onClose,onLocal}:{onSelect:(file:File)=>void;onClose:()=>void;onLocal:()=>void}){
 const [query,setQuery]=useState('');
 useMobileBack(true,onClose,110);
 useEffect(()=>{const stop=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onClose();}};document.addEventListener('keydown',stop,true);return()=>document.removeEventListener('keydown',stop,true);},[onClose]);
 return <section className="nx-native-music-dialog" role="dialog" aria-modal="true" aria-label="Elegir música del estado">
   <header><button type="button" aria-label="Cerrar música" onClick={onClose}><X/></button><h2>Música</h2></header>
   <label className="nx-music-search"><Search size={19}/><input type="search" placeholder="Buscar canción o artista" aria-label="Buscar música" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <main><NativeStatusMusicCatalog query={query} onSelect={file=>onSelect(file)}/><button type="button" className="nx-music-local" onClick={onLocal}>Elegir música del dispositivo</button></main>
 </section>;
}
