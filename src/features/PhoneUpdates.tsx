import {Camera, ChevronRight, EyeOff, Mic, Music, Pencil, Play, Plus} from 'lucide-react';
import {useState} from 'react';
import {createPortal} from 'react-dom';
import {contrastColor} from './Appearance';
import {searchKey} from './phoneInboxModel';
import {StatusRing, useStatuses, type StatusGroup} from './StatusExperience';
import StatusVisibilityPrompt from './StatusVisibilityPrompt';
import {useChatPress} from './useChatPress';

function StoryCard({group, own=false}:{group:StatusGroup; own?:boolean}) {
  const statuses = useStatuses();
  const [options, setOptions] = useState(false);
  const press = useChatPress(()=>setOptions(true));
  const last = group.items.at(-1)!;
  const url = statuses.urls[last.id];
  const background = last.style?.background || '#27584d';
  const label = own ? 'Mi estado' : group.name;
  return <>
    <button type="button" className="update-card" aria-label={'Ver estado de '+label}
      style={{backgroundColor:background}}
      onClick={()=>{if(!press.consume(group.owner)) statuses.openGroup(group)}}
      onPointerDown={event=>{if(!own)press.down(event,group.owner)}}
      onPointerMove={press.move} onPointerUp={press.cancel} onPointerCancel={press.cancel}
      onContextMenu={event=>{if(!own){event.preventDefault();setOptions(true)}}}>
      {last.mediaType==='image' && url ? <img src={url} alt=""/> :
        last.mediaType==='video' ? <><span className="update-media"><Play size={24}/></span>
          {url && <video muted playsInline preload="metadata" src={url}/>}</> :
        last.mediaType==='audio' ? <span className="update-media">{last.fileName?.startsWith('voz')?<Mic/>:<Music/>}</span> :
        <span className="update-snippet" style={{color:contrastColor(background)}}>{last.text}</span>}
      <StatusRing group={group} size={42}/>
      <strong>{label}</strong>
    </button>
    {options && <StatusVisibilityPrompt name={group.name} hidden={false}
      onConfirm={()=>statuses.hide(group.owner,true)} onClose={()=>setOptions(false)}/>}
  </>;
}

export default function PhoneUpdates({query}:{query:string|null}) {
  const statuses = useStatuses();
  const term = searchKey(query || '');
  const groups: StatusGroup[] = statuses.others.filter((group:StatusGroup)=>searchKey(group.name).includes(term));
  const visible = groups.filter(group=>!group.hidden);
  const hidden = groups.filter(group=>group.hidden);
  const sorted = [...visible].sort((a,b)=>Number(b.unseen)-Number(a.unseen) ||
    b.items.at(-1)!.createdAt-a.items.at(-1)!.createdAt);
  return <section className="phone-updates" aria-label="Estados">
    <header><h2>Estados</h2>
      {!!hidden.length && <button type="button" onClick={()=>statuses.setHidden(true)}
        aria-label={'Actualizaciones ocultas, '+hidden.length}><EyeOff size={17}/>Ocultos ({hidden.length})<ChevronRight size={16}/></button>}
    </header>
    <div className="update-cards">
      {!term && <div className="update-mine">
        {statuses.mine ? <StoryCard group={statuses.mine} own/> :
          <button className="update-card update-create" onClick={()=>statuses.create()}>
            <StatusRing size={48}/><strong>Añadir estado</strong>
          </button>}
        <button className="update-plus" aria-label="Añadir otro estado" onClick={()=>statuses.create()}><Plus size={16} strokeWidth={3}/></button>
      </div>}
      {sorted.map(group=><StoryCard key={group.owner} group={group}/>)}
      {term && !groups.length && <p role="status">No se encontraron estados.</p>}
    </div>
    {statuses.error && <p role="alert">{statuses.error} <button onClick={statuses.retry}>Reintentar</button></p>}
    {query===null && createPortal(<div className="updates-actions">
      <button aria-label="Crear estado de texto" onClick={()=>statuses.create('text')}><Pencil size={21}/></button>
      <button aria-label="Añadir estado con cámara o archivos" onClick={()=>statuses.create()}><Camera size={26}/><Plus size={14}/></button>
    </div>,document.body)}
  </section>;
}
