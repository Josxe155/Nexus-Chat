import {useEffect,useRef,useState} from 'react';
import {Volume2,Pause} from 'lucide-react';
import {extractSoundSticker,SOUND_STICKER_PNG_LIMIT} from './soundSticker';
let currentlyPlaying:HTMLAudioElement|null=null;
export default function SoundStickerPlayback({url}:{url?:string}){
 const [source,setSource]=useState(''),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false),player=useRef<HTMLAudioElement>(null);
 useEffect(()=>{let active=true,objectURL='';const abort=new AbortController();setSource('');setFailed(false);setPlaying(false);
  if(url)void (async()=>{try{const response=await fetch(url,{signal:abort.signal});if(!response.ok)throw Error();const reader=response.body?.getReader();if(!reader)throw Error();let size=0;const chunks:Uint8Array[]= [];while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>SOUND_STICKER_PNG_LIMIT){await reader.cancel();throw Error();}chunks.push(part.value);}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}const wave=extractSoundSticker(bytes);if(!wave)throw Error();if(active){objectURL=URL.createObjectURL(new Blob([wave as Uint8Array<ArrayBuffer>],{type:'audio/wav'}));setSource(objectURL);}}catch{if(active)setFailed(true);}})();
  return()=>{active=false;abort.abort();if(objectURL)URL.revokeObjectURL(objectURL);};
 },[url]);
 const stop=()=>{if(currentlyPlaying===player.current)currentlyPlaying=null;setPlaying(false);};
 useEffect(()=>()=>{const el=player.current;if(el){el.pause();if(currentlyPlaying===el)currentlyPlaying=null;}},[source]);
 const play=()=>{const el=player.current;if(!el||failed||!source)return;if(!el.paused){el.pause();return;}if(currentlyPlaying&&currentlyPlaying!==el)currentlyPlaying.pause();currentlyPlaying=el;void el.play().catch(()=>{setFailed(true);stop();});};
 return <div className="nexus-sticker-sound"><audio ref={player} src={source||undefined} preload="none" onPlay={()=>setPlaying(true)} onPause={stop} onEnded={stop} onError={()=>{if(source)setFailed(true);stop();}}/><button className="nexus-sticker-audio-button" type="button" disabled={!source||failed} onClick={event=>{event.stopPropagation();play();}} aria-label={playing?'Pausar sonido del sticker':'Reproducir sonido del sticker'}>{playing?<Pause size={16}/>:<Volume2 size={16}/>}<span>{failed?'Sonido no disponible':playing?'Pausar sonido':source?'Reproducir sonido':'Preparando sonido…'}</span></button></div>;
}
