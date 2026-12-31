import {useEffect,useState} from 'react';
import {EyeOff,Plus} from 'lucide-react';
import type {UserProfile} from '../types';
import {useSectionQuery} from './PhoneSectionSearch';
import {searchKey} from './phoneInboxModel';
import {StatusProvider,useStatuses,StatusRow,StatusRing,type StatusGroup} from './StatusExperience';
import PhoneUpdates from './PhoneUpdates';

export default function StatusPanel({user,users,camera=false}:{user:UserProfile;users:UserProfile[];camera?:boolean}) {
  return <StatusProvider user={user} users={users}><StatusPanelBody camera={camera}/></StatusProvider>;
}

function StatusPanelBody({camera}:{camera:boolean}) {
  const s=useStatuses();
  const [search,setSearch]=useState('');
  const [searching,setSearching]=useState(false);
  const query=useSectionQuery();
  useEffect(()=>{if(camera)s.create('camera')},[camera]);
  useEffect(()=>{
    const open=()=>setSearching(true);
    window.addEventListener('nexus:status-search',open);
    return ()=>window.removeEventListener('nexus:status-search',open);
  },[]);
  if(s.mobile) return <PhoneUpdates query={query}/>;

  const term=searchKey(query??search);
  const others=s.others.filter((g:StatusGroup)=>searchKey(g.name).includes(term));
  const recent=others.filter((g:StatusGroup)=>!g.hidden&&g.unseen);
  const seen=others.filter((g:StatusGroup)=>!g.hidden&&!g.unseen);
  const hidden=others.filter((g:StatusGroup)=>g.hidden);
  return <section className="section-panel status-panel status-reference-panel">
    <div className="section-heading"><div><h2>Estados</h2></div>
      <button className="primary-action" onClick={()=>s.create()}><Plus size={18}/>Añadir estado</button>
    </div>
    {searching&&<input autoFocus className="section-search" aria-label="Buscar estados" placeholder="Buscar estados" value={search} onChange={e=>setSearch(e.target.value)}/>}
    <><button className="my-status" onClick={()=>s.mine?s.openGroup(s.mine):s.create()}><StatusRing group={s.mine}/><span><strong>Mi estado</strong><small>{s.mine?s.mine.items.length+' actualizaciones':'Haz clic para añadir una actualización de estado'}</small></span></button><h3>Recientes</h3>{recent.map((g:StatusGroup)=><StatusRow key={g.owner} group={g}/>)}{!recent.length&&<p>No hay actualizaciones nuevas.</p>}{seen.length>0&&<><h3>Vistos</h3>{seen.map((g:StatusGroup)=><StatusRow key={g.owner} group={g}/>)}</>}{hidden.length>0&&<button className="open-hidden-statuses" onClick={()=>s.setHidden(true)}><EyeOff size={18}/>Ocultos <span>{hidden.length}</span></button>}</>
    {s.error&&<p className="status-error" role="alert">{s.error}<button onClick={s.retry}>Reintentar</button></p>}
  </section>;
}
