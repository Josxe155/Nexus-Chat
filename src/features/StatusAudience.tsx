import {useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft, Check, ChevronRight, Heart, ListChecks, Search, UserRoundCheck, UserRoundMinus, Users, X} from 'lucide-react';
import type {UserProfile} from '../types';
import {avatar} from './avatar';
import {readBrowserValue, writeBrowserValue} from './browserStorage';
import {searchKey} from './phoneInboxModel';
import {useMobileBack} from './useMobileBack';
import {statusAudience, type PrivacyOptions} from './privacy';

export type StatusChoice = Pick<PrivacyOptions,'statusAudience'|'statusIncluded'|'statusExcluded'>;
type List = 'except'|'only'|'friends';
type Props = {
  uid:string;
  contacts:UserProfile[];
  privacy:PrivacyOptions;
  saving?:boolean;
  onSave:(choice:StatusChoice)=>Promise<boolean>;
  draft?:boolean;
};

export function audienceTitle(privacy:PrivacyOptions) {
  const labels = {contacts:'Mis contactos',except:'Mis contactos, excepto…',only:'Solo compartir con…'};
  return labels[privacy.statusAudience];
}

function countLabel(count:number, excluded=false) {
  return count+' '+(excluded?'excluido':'incluido')+(count===1?'':'s');
}

function readFriends(key:string):string[] {
  try {
    const ids=JSON.parse(readBrowserValue(key)||'[]');
    return Array.isArray(ids) ? ids.filter(id=>typeof id==='string') : [];
  } catch {return []}
}

export function StatusAudience({uid,contacts,privacy,saving,onSave,draft}:Props) {
  const key='nexus:close-friends:'+uid;
  const [friends,setFriends]=useState(()=>readFriends(key));
  const [list,setList]=useState<List>();
  const [chosen,setChosen]=useState<string[]>([]);
  const [search,setSearch]=useState<string>();
  const [error,setError]=useState('');
  const available=privacy.contactIds.filter(id=>id!==uid&&!privacy.blockedIds.includes(id));
  const people=contacts.filter(person=>available.includes(person.uid));
  const shown=people.filter(person=>searchKey(person.nombre+' '+(person.username||'')).includes(searchKey(search||'')));
  const all=shown.length>0&&shown.every(person=>chosen.includes(person.uid));
  const included=privacy.statusIncluded.filter(id=>available.includes(id));
  const excluded=privacy.statusExcluded.filter(id=>available.includes(id));
  const best=friends.filter(id=>available.includes(id));
  const close=()=>{
    if(saving)return;
    if(search!==undefined)setSearch(undefined);
    else {setList(undefined);setError('')}
  };
  useMobileBack(!!list,close,142);
  function edit(kind:List) {
    setList(kind);
    setChosen(kind==='except'?excluded:kind==='friends'?best:included);
    setError('');
  }
  async function save() {
    if(saving)return;
    if(list==='only'&&chosen.length>500){setError('Elige hasta 500 contactos.');return}
    if(list==='friends'){
      if(!writeBrowserValue(key,JSON.stringify(chosen))){
        setError('No hay espacio para guardar la lista en este navegador.');
        return;
      }
      setFriends(chosen);
      setList(undefined);
      setSearch(undefined);
      return;
    }
    if(list==='only'&&!chosen.length){setError('Elige al menos un contacto.');return}
    const choice:StatusChoice={
      statusAudience:list||'contacts',
      statusExcluded:list==='except'?chosen:privacy.statusExcluded,
      statusIncluded:list==='only'?chosen:privacy.statusIncluded,
    };
    if(await onSave(choice)){
      setList(undefined);
      setSearch(undefined);
      setError('');
    }else setError('No se pudieron guardar los cambios. Vuelve a intentarlo.');
  }
  const rows=[
    {id:'contacts',title:'Mis contactos',Icon:Users,detail:''},
    {id:'except',title:'Mis contactos, excepto…',Icon:UserRoundMinus,detail:countLabel(excluded.length,true)},
    {id:'only',title:'Solo compartir con…',Icon:UserRoundCheck,detail:countLabel(included.length)},
    {id:'friends',title:'Mejores amigos',Icon:Heart,detail:best.length?best.length+' en este navegador':'Incluir personas'},
  ] as const;
  return <div className="status-audience">
    <p>Público que puede ver {draft?'este estado':'mis estados'}</p>
    {rows.map(({id,title,Icon,detail})=>
      <button key={id} disabled={saving} className="audience-option" data-kind={id}
        aria-pressed={id==='friends'?undefined:privacy.statusAudience===id}
        onClick={()=>id==='contacts'?void save():edit(id)}>
        <Icon/><span>{title}{detail&&<small>{detail}{id!=='friends'&&' · Editar'} <ChevronRight size={14}/></small>}</span>
        {id!=='friends'?<i aria-hidden="true"/>:<ChevronRight size={20}/>}
      </button>)}
    {!draft&&<p aria-live="polite">Público actual · {statusAudience(privacy,uid).length} de {available.length} contactos</p>}
    <p>Mejores amigos es una lista de este navegador. Puedes elegirla en «Solo compartir con…».</p>
    <p>{draft?'Esta selección se aplica a la publicación que estás preparando.':'Si reduces el público, se retira el acceso a tus estados activos. Los nuevos destinatarios solo verán publicaciones futuras.'}</p>
    {available.length>500&&<p>Cada estado admite hasta 500 destinatarios. Usa «Solo compartir con…» para elegirlos.</p>}
    {!draft&&<section className="status-sharing">
      <h3>Compartir</h3>
      {['Permitir compartir','Historia de Facebook','Historia de Instagram'].map(label=>
        <button key={label} type="button" disabled><span>{label}<small>No disponible</small></span><i/></button>)}
    </section>}
    {error&&!list&&<p role="alert">{error}</p>}
    {list&&createPortal(<section className="status-people" role="dialog" aria-modal="true" aria-label="Elegir contactos">
      <header>
        <button aria-label="Volver" onClick={close}><ArrowLeft/></button>
        {search===undefined?<><div>
          <h2>{list==='except'?'Ocultar para…':list==='friends'?'Mejores amigos':'Compartir con…'}</h2>
          <small aria-live="polite">{countLabel(chosen.length,list==='except')}</small>
        </div><button aria-label="Buscar contactos" onClick={()=>setSearch('')}><Search/></button></>:
          <input autoFocus type="search" value={search} placeholder="Buscar contactos" aria-label="Buscar contactos" onChange={e=>setSearch(e.target.value)}/>}
        <button aria-label={all?'Quitar selección visible':'Seleccionar todos los visibles'} disabled={!shown.length||saving}
          onClick={()=>setChosen(all?chosen.filter(id=>!shown.some(p=>p.uid===id)):[...new Set([...chosen,...shown.map(p=>p.uid)])])}><ListChecks/></button>
      </header>
      <main>
        {list==='only'&&!!best.length&&search===undefined&&<button className="friends-preset" disabled={saving} onClick={()=>setChosen(best)}><Heart/>Usar mejores amigos ({best.length})</button>}
        {shown.map(person=><button key={person.uid} disabled={saving} aria-pressed={chosen.includes(person.uid)}
          data-exclude={list==='except'} onClick={()=>{
            setChosen(current=>current.includes(person.uid)?current.filter(id=>id!==person.uid):[...current,person.uid]);
            setError('');
          }}>
          <img alt="" src={avatar(person.foto)} referrerPolicy="no-referrer"/>
          <span>{person.nombre}</span><i>{chosen.includes(person.uid)&&<Check size={17} strokeWidth={3}/>}</i>
        </button>)}
        {!shown.length&&<p>{search?'No hay coincidencias.':'No hay contactos disponibles.'}</p>}
      </main>
      {error&&<p role="alert">{error}</p>}
      <button className="save-audience" aria-label="Guardar selección" disabled={saving} onClick={()=>void save()}><Check/></button>
    </section>,document.body)}
  </div>;
}

export function DraftAudience({privacy,contacts,uid,onSave}:Props) {
  const [open,setOpen]=useState(false);
  useMobileBack(open,()=>setOpen(false),140);
  return <>
    <button type="button" className="draft-audience" onClick={()=>setOpen(true)} aria-label="Elegir público del estado">
      <Users size={17}/><span>{audienceTitle(privacy)} ({statusAudience(privacy,uid).length})</span><ChevronRight size={15}/>
    </button>
    {open&&createPortal(<section className="status-people" role="dialog" aria-modal="true" aria-label="Público del estado">
      <header><button aria-label="Cerrar público" onClick={()=>setOpen(false)}><X/></button><h2>Público del estado</h2></header>
      <main><StatusAudience draft uid={uid} contacts={contacts} privacy={privacy} onSave={async choice=>{
        const saved=await onSave(choice);
        if(saved)setOpen(false);
        return saved;
      }}/></main>
    </section>,document.body)}
  </>;
}
