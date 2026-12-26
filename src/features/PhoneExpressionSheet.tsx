import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type RefObject} from 'react';
import {Apple,Clock,Flag,Grid3X3,Hand,Hash,Lightbulb,PawPrint,Pencil,Plane,Search,Smile,Star,Sticker,Trophy,X,Settings,Delete,ImagePlus,Heart,ThumbsUp,ThumbsDown,PartyPopper,Frown} from 'lucide-react';
import {emojiCatalog,emojiGroups,matchesEmoji,readRecentEmoji,rememberEmoji,type EmojiCatalog} from './emojiCatalog';
import RemoteExpressions from './RemoteExpressions';
import config from '../public-services.json';
import SavedStickerPicker from './SavedStickerPicker';
import {recentStickers} from './stickerLibrary';
import {useDismissOutside} from './useDismissOutside';
import {useMobileBack} from './useMobileBack';
import './phone-expression-sheet.css';
import {useExperience,saveExperience} from './DeviceExperience';

const phoneQuery='(max-width: 599px), (pointer: coarse) and (max-height: 599px)';
export function usePhoneExpressions(){
 const [phone,setPhone]=useState(()=>matchMedia(phoneQuery).matches);
 useEffect(()=>{const media=matchMedia(phoneQuery),update=()=>setPhone(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 return phone;
}

type Tab='emoji'|'gif'|'sticker';
type Shelf='recent'|'favorites'|'catalog';
type Props={
 uid:string;history:RefObject<HTMLDivElement|null>;atEnd:boolean;
 onSelect:(emoji:string)=>void;onClose:()=>void;
 onAsset:(url:string,name:string,type:'sticker'|'image')=>Promise<void>;
 onCreateSticker:()=>void;
};
const categoryIcons=[Smile,Hand,PawPrint,Apple,Plane,Trophy,Lightbulb,Hash,Flag];
const batchSize=112;
const gifSearchAvailable=Boolean((config as typeof config&{giphyKey?:string}).giphyKey);
const suggestions=[['👋','Hola'],['😂','Me divierte'],['❤️','Me encanta'],['😢','Triste']];
const lastTabKey='nexus-phone-expression-tab';
function lastTab():Tab{
 try{const saved=localStorage.getItem(lastTabKey);if(saved==='gif'||saved==='sticker')return saved;}catch{}
 return 'emoji';
}

export default function PhoneExpressionSheet({uid,history,atEnd,onSelect,onClose,onAsset,onCreateSticker}:Props){
 const [tab,setTab]=useState<Tab>(lastTab),[expanded,setExpanded]=useState(false);
 const [shelf,setShelf]=useState<Shelf>(()=>recentStickers(uid).length?'recent':'catalog');
 const [searching,setSearching]=useState(false),[query,setQuery]=useState(''),[showOptions,setShowOptions]=useState(false),[fileError,setFileError]=useState(''),[fileBusy,setFileBusy]=useState(false);
 const experience=useExperience();
 const [category,setCategory]=useState('all'),[recent,setRecent]=useState(readRecentEmoji);
 const [catalog,setCatalog]=useState<EmojiCatalog>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const [limit,setLimit]=useState(batchSize),[roomHeight,setRoomHeight]=useState<number>();
 const panel=useDismissOutside<HTMLElement>(onClose),body=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 const pointer=useRef<{id:number;y:number}|null>(null),swiped=useRef(false),follow=useRef(atEnd);

 useLayoutEffect(()=>{
  const area=history.current,room=area?.closest('.nexus-chat-window');
  if(!area||!room)return;
  let observedHeight=area.clientHeight;
  const update=()=>{
   setRoomHeight(room.clientHeight);
   observedHeight=area.clientHeight;
   if(follow.current)area.scrollTo({top:area.scrollHeight,behavior:'instant'});
  };
  const scroll=()=>{
   if(area.clientHeight===observedHeight)follow.current=area.scrollHeight-observedHeight-area.scrollTop<40;
  };
  update();
  const observer=new ResizeObserver(update);
  observer.observe(area);observer.observe(room);
  area.addEventListener('scroll',scroll,{passive:true});
  return()=>{observer.disconnect();area.removeEventListener('scroll',scroll);};
 },[history]);
 useEffect(()=>{
  let live=true;
  setFailed(false);
  emojiCatalog().then(value=>{if(live)setCatalog(value);}).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[retry]);
 useLayoutEffect(()=>{body.current?.scrollTo({top:0});setLimit(batchSize);},[tab,query,category,shelf]);

 const entries=useMemo(()=>{
  const found=(catalog?.entries||[]).filter(entry=>(category==='all'||(category==='recent'?recent.includes(entry.emoji):entry.group===category))&&matchesEmoji(entry,query));
  return category==='recent'?found.sort((a,b)=>recent.indexOf(a.emoji)-recent.indexOf(b.emoji)):found;
 },[catalog,category,query,recent]);
 const clearSearch=()=>{input.current?.blur();setSearching(false);setQuery('');};
 const back=()=>{if(showOptions)setShowOptions(false);else if(searching)clearSearch();else if(expanded)setExpanded(false);else onClose();};
 useMobileBack(true,back,95);
 const switchTab=(next:Tab)=>{clearSearch();setShowOptions(false);setFileError('');setTab(next);if(next==='emoji')setCategory('all');try{localStorage.setItem(lastTabKey,next);}catch{}};
 const chooseShelf=(next:Shelf)=>{clearSearch();setShelf(next);};
 const createTile=<button type="button" className="phone-expression-create" onClick={onCreateSticker}><span><Pencil size={17}/></span><strong>Crear<br/>sticker</strong></button>;
 const searchLabel=tab==='emoji'?'Buscar emojis':tab==='gif'?'Buscar GIF':'Buscar stickers';
 // React-controlled composer: update only the existing field in this composer's
 // scope, preserving selection and deleting a full Unicode grapheme.
 const backspace=()=>{
  const field=panel.current?.closest('.chat-composer')?.querySelector<HTMLTextAreaElement>('textarea');
  if(!field||field.disabled||field.readOnly)return;
  const start=field.selectionStart,end=field.selectionEnd;
  if(start===0&&end===0)return;
  const prefix=field.value.slice(0,start);
  let cut=start;
  if(start===end){const graphemes=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(prefix)].map(item=>item.segment):Array.from(prefix);cut=start-(graphemes.at(-1)?.length||0);}
  const next=field.value.slice(0,cut)+field.value.slice(end);
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')?.set?.call(field,next);
  field.setSelectionRange(cut,cut);
  field.dispatchEvent(new Event('input',{bubbles:true}));
 };
 const importGif=async(file:File|undefined)=>{
  if(!file||fileBusy)return;
  setFileError('');
  if(file.type!=='image/gif'||file.size>20*1024*1024){setFileError('Selecciona un GIF de hasta 20 MB.');return;}
  const magic=new Uint8Array(await file.slice(0,6).arrayBuffer());
  if(!/^GIF8[79]a$/.test(String.fromCharCode(...magic))){setFileError('No es un archivo GIF válido.');return;}
  const url=URL.createObjectURL(file);setFileBusy(true);
  try{await onAsset(url,file.name.replace(/\.gif$/i,''),'image');}catch(error){setFileError(error instanceof Error?error.message:'No se pudo enviar el GIF.');}finally{URL.revokeObjectURL(url);setFileBusy(false);}
 };
 const openFullSettings=()=>{onClose();window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:{screen:'settings',section:'stickerSettings'}}));};
 const gifCategories=[[Heart,'Amor'],[ThumbsUp,'Aprobación'],[ThumbsDown,'Desacuerdo'],[PartyPopper,'Celebración'],[Smile,'Risas'],[Frown,'Tristeza']] as const;
 return <section ref={panel} className="phone-expression-sheet" data-expanded={expanded} data-tab={tab} role="dialog" aria-label="Emojis, GIF y stickers"
  style={roomHeight?{'--phone-expression-room':roomHeight+'px'} as CSSProperties:undefined}
  onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();back();}}}>
  <button type="button" className="phone-expression-grip" aria-label={expanded?'Reducir panel de expresiones':'Ampliar panel de expresiones'} aria-expanded={expanded}
   onPointerDown={event=>{swiped.current=false;pointer.current={id:event.pointerId,y:event.clientY};event.currentTarget.setPointerCapture?.(event.pointerId);}}
   onPointerUp={event=>{const start=pointer.current;pointer.current=null;if(start?.id!==event.pointerId)return;const dy=event.clientY-start.y;if(Math.abs(dy)>=28){swiped.current=true;setExpanded(dy<0);}}}
   onPointerCancel={()=>{pointer.current=null;swiped.current=false;}}
   onClick={event=>{if(event.detail===0||!swiped.current)setExpanded(value=>!value);swiped.current=false;}}><span/></button>
  {tab==='emoji'&&<nav className="phone-expression-shelves" aria-label="Categorías de emojis">
   <button type="button" aria-label="Emojis recientes" aria-pressed={category==='recent'} onClick={()=>{setCategory('recent');setQuery('');}}><Clock/></button>
   <button type="button" aria-label="Todos los emojis" aria-pressed={category==='all'} onClick={()=>{setCategory('all');setQuery('');}}><Grid3X3/></button>
   {Object.entries(emojiGroups).map(([id,label],i)=>{const Icon=categoryIcons[i];return <button type="button" key={id} aria-label={label} aria-pressed={category===id} onClick={()=>{setCategory(id);setQuery('');}}><Icon/></button>;})}
  </nav>}
  {tab==='sticker'&&<nav className="phone-expression-shelves" aria-label="Biblioteca de stickers">
   <button type="button" aria-label="Stickers recientes" aria-pressed={shelf==='recent'} onClick={()=>chooseShelf('recent')}><Clock/></button>
   <button type="button" aria-label="Stickers favoritos" aria-pressed={shelf==='favorites'} onClick={()=>chooseShelf('favorites')}><Star/></button>
   <button type="button" aria-label="Explorar stickers" aria-pressed={shelf==='catalog'} onClick={()=>chooseShelf('catalog')}><Sticker/></button>
  </nav>}
  <div className="phone-expression-searchbar">
   <label className="phone-expression-search"><Search size={18}/><input ref={input} aria-label={searchLabel} placeholder="Buscar" type="search" disabled={tab==='gif'&&!gifSearchAvailable} value={query} onFocus={()=>{setSearching(true);if(tab==='emoji')setCategory('all');}} onChange={event=>{setQuery(event.target.value);if(tab==='emoji')setCategory('all');}}/>{query&&<button type="button" aria-label="Borrar búsqueda" onClick={clearSearch}><X size={16}/></button>}</label>
   {tab==='gif'&&<nav className="phone-expression-gif-categories" aria-label="Categorías de GIF">{gifCategories.map(([Icon,label])=><button type="button" key={label} aria-label={label} aria-pressed={query===label} disabled={!gifSearchAvailable} onClick={()=>setQuery(label)}><Icon size={21}/></button>)}</nav>}
   {tab==='emoji'&&<button type="button" className="phone-expression-options-button" aria-label="Ajustes de emojis" aria-expanded={showOptions} onClick={()=>setShowOptions(!showOptions)}><Settings size={21}/></button>}
  </div>
  {showOptions&&<div className="phone-expression-options">
   {tab==='emoji'?<label>Emojis animados<input type="checkbox" role="switch" checked={experience.mediaMotion?.emoji!==false} onChange={e=>saveExperience({mediaMotion:{...experience.mediaMotion,emoji:e.target.checked}})}/></label>:<><button type="button" onClick={()=>{chooseShelf('favorites');setShowOptions(false);}}>Gestionar stickers favoritos</button><button type="button" onClick={onCreateSticker}>Crear sticker desde una foto</button></>}
   <button type="button" onClick={openFullSettings}>Ajustes de stickers y emojis</button>
  </div>}
  {expanded&&tab==='sticker'&&!searching&&<div className="phone-expression-suggestions" aria-label="Buscar stickers por expresión">{suggestions.map(([emoji,label])=><button type="button" key={label} onClick={()=>{setShelf('catalog');setQuery(label);}} aria-pressed={query===label}>{emoji} {label}</button>)}</div>}
  <div ref={body} className="phone-expression-body" role="tabpanel" aria-label={tab==='emoji'?'Emojis':tab==='gif'?'GIF':'Stickers'}
   onScroll={event=>{const list=event.currentTarget;if(tab==='emoji'&&limit<entries.length&&list.scrollHeight-list.clientHeight-list.scrollTop<150)setLimit(value=>value+batchSize);}}>
   {tab==='gif'&&<><label className="phone-expression-gif-import"><ImagePlus size={20}/><span>{fileBusy?'Enviando GIF…':'Elegir GIF desde archivos'}</span><input aria-label="Elegir GIF desde archivos" type="file" accept="image/gif" disabled={fileBusy} onChange={event=>{const file=event.target.files?.[0];event.target.value='';void importGif(file).catch(()=>setFileError('No se pudo abrir el GIF.'));}}/></label>{fileError&&<p role="alert">{fileError}</p>}</>}
   {tab==='emoji'?<>
    <div className="emoji-grid phone-emoji-grid" aria-label="Resultados de emojis">{entries.slice(0,limit).map(entry=><button key={entry.emoji} type="button" aria-label={entry.name} onClick={()=>{setRecent(rememberEmoji(entry.emoji,recent));onSelect(entry.emoji);}}>{entry.emoji}</button>)}</div>
    {!catalog&&!failed&&<p role="status">Cargando emojis…</p>}
    {failed&&<p role="alert">No se pudieron cargar los emojis. <button type="button" onClick={()=>setRetry(value=>value+1)}>Reintentar</button></p>}
    {catalog&&!entries.length&&<p>{category==='recent'&&!query?'Los emojis que uses aparecerán aquí.':'No se encontraron emojis.'}</p>}
   </>:tab==='sticker'&&shelf!=='catalog'?<SavedStickerPicker leading={createTile} recent={shelf==='recent'} query={query} onSend={onAsset}/>:tab==='gif'&&!gifSearchAvailable?<p role="status">La biblioteca GIF en línea no está configurada. Puedes elegir un archivo GIF de tu dispositivo.</p>:<RemoteExpressions kind={tab} query={query} onSend={onAsset} leading={tab==='sticker'?createTile:undefined}/>}
  </div>
  <footer className="phone-expression-toolbar">
   <span aria-hidden="true"/>
   <div role="tablist" aria-label="Expresiones">
    <button type="button" role="tab" aria-selected={tab==='emoji'} onClick={()=>switchTab('emoji')}>Emojis</button>
    <button type="button" role="tab" aria-selected={tab==='gif'} onClick={()=>switchTab('gif')}>GIF</button>
    <button type="button" role="tab" aria-selected={tab==='sticker'} onClick={()=>switchTab('sticker')}>Stickers</button>
   </div>
   {tab==='emoji'?<button type="button" aria-label="Borrar último carácter" onPointerDown={event=>event.preventDefault()} onClick={backspace}><Delete/></button>:tab==='sticker'?<button type="button" aria-label="Ajustes de stickers" aria-expanded={showOptions} onClick={()=>setShowOptions(!showOptions)}><Settings/></button>:<span/>}
  </footer>
 </section>;
}
