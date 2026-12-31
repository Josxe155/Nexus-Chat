import {useEffect,useState} from 'react';
import {Clock,Globe,Info,Monitor,Pencil,Smartphone} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';
import {SettingsDialog} from './MobileSettingsControls';
import {useMobileBack} from './useMobileBack';
import {deviceActivity,deviceTitle,type SessionDevice} from './sessionModel';
import {editSession,useDeviceList} from './webSessions';

function DeviceMark({device:d}:{device:SessionDevice}){
  const brand=d.browser==='Google Chrome'?'chrome':d.browser==='Microsoft Edge'?'edge':
    d.browser==='Safari'?'safari':d.browser==='Firefox'?'firefox':d.platform==='Windows'?'windows':'other';
  return <span className={'session-logo brand-'+brand} aria-hidden="true">
    {brand==='other'&&(/Android|iOS|iPad/.test(d.platform)?<Smartphone/>:<Monitor/>)}
  </span>;
}
function DevicePicture(){
  return <svg className="session-picture" viewBox="0 0 218 138" aria-hidden="true" stroke="#111e24" strokeWidth="2" strokeLinejoin="round">
    <g transform="translate(12 18)"><rect width="56" height="90" rx="12" fill="#a0d8b5"/><rect x="5" width="56" height="90" rx="12" fill="#e7ffce"/>
    <path d="M23 7h18M25 83h14" strokeLinecap="round"/></g>
    <path fill="#00cd66" d="M130 8l58 19v58l-58-18z"/><path fill="#98f283" d="M188 85l-57-18-50 31 62 32z"/>
    <path d="M143 118L94 97l39-23 44 15zM108 90l47 21m-33-30l44 20m-54 1l32-23m-18 30l32-24" fill="none"/>
    <rect x="42" y="43" width="47" height="35" rx="10" fill="#fff"/><path d="M65 69c-23-14-7-24 0-15 8-9 21 2 0 15z" fill="#00cda8"/>
    <rect x="97" y="43" width="65" height="35" rx="11" fill="#fff"/><path d="M109 61h23m-23-7h12m-12 14h14" strokeLinecap="round"/>
    <circle cx="144" cy="60" r="11" fill="#e4ffbd"/><path d="M141 54v12l8-6z" fill="#244b38"/>
  </svg>;
}
function Rename({initial,close,save}:{initial:string;close:()=>void;save:(name:string)=>Promise<void>}){
  const [value,setValue]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [bottom,setBottom]=useState(0);
  useMobileBack(true,()=>{if(!busy)close()},115);
  useEffect(()=>{
    const v=window.visualViewport;
    const fit=()=>setBottom(v?Math.max(0,innerHeight-v.height-v.offsetTop):0);
    fit();v?.addEventListener('resize',fit);v?.addEventListener('scroll',fit);
    return ()=>{v?.removeEventListener('resize',fit);v?.removeEventListener('scroll',fit)};
  },[]);
  return <div className="rename-layer" onClick={event=>{if(event.target===event.currentTarget&&!busy)close()}}>
    <form role="dialog" aria-modal="true" aria-label="Editar nombre" style={{bottom}} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();if(!busy)close()}}}
      onSubmit={async event=>{
        event.preventDefault();if(busy||!value.trim())return;
        setBusy(true);
        try{await save(value.trim());close()}catch{setBusy(false);setError('No se pudo guardar el nombre. Inténtalo de nuevo.')}
      }}>
      <label>Edita el nombre del dispositivo<input autoFocus disabled={busy} maxLength={48} value={value} onChange={event=>setValue(event.target.value)}/></label>
      {error&&<p role="alert">{error}</p>}
      <div><button type="button" disabled={busy} onClick={close}>Cancelar</button><button disabled={busy||!value.trim()}>Guardar</button></div>
    </form>
  </div>;
}
export default function LinkedDevices({uid,close}:{uid:string;close:()=>void}){
  const {devices,local,error,loading,reload}=useDeviceList(uid);
  const [selected,select]=useState('');
  const [editing,edit]=useState(false);
  const [confirm,ask]=useState(false);
  const [problem,report]=useState('');
  const [busy,setBusy]=useState(false);
  const active=devices.find(d=>d.id===selected);
  const back=()=>{if(selected){select('');edit(false);ask(false);report('')}else close()};
  useEffect(()=>{if(!active){edit(false);ask(false)}},[active?.id]);
  const logout=async()=>{
    if(!active||busy)return;
    setBusy(true);ask(false);
    try{await editSession(uid,active.id);select('')}
    catch{report('No se pudo cerrar la sesión. Revisa tu conexión.')}
    finally{setBusy(false)}
  };
  return <PhoneReferencePage title={active?'Edita el dispositivo':'Dispositivos vinculados'} className="nx-tools session-page" onBack={back}
    actions={active&&<button aria-label="Editar nombre del dispositivo" disabled={busy} onClick={()=>edit(true)}><Pencil/></button>}>
    {active?<div className="session-detail">
      <DeviceMark device={active}/>
      <h3 dir="auto">{active.name||deviceTitle(active)}</h3>
      <small>Nombre del dispositivo</small>
      <p><Clock/>{deviceActivity(active.lastActive)}</p>
      <p><Globe/>{deviceTitle(active)}</p>
      <button disabled={busy} onClick={()=>ask(true)}>Cerrar sesión</button>
      <small>Si no reconoces este dispositivo o ya no puedes acceder a él, debes cerrar la sesión.</small>
      {problem&&<p role="alert">{problem}</p>}
      {editing&&<Rename initial={active.name||deviceTitle(active)} close={()=>edit(false)} save={name=>editSession(uid,active.id,name)}/>}
      {confirm&&<SettingsDialog title="¿Cerrar sesión?" onClose={()=>ask(false)} actions={<>
        <button onClick={()=>ask(false)}>Cancelar</button><button onClick={logout}>Cerrar sesión</button></>}>
        <p>{active.id===local?'Se cerrará tu sesión en este navegador.':'Se cerrará la sesión cuando ese navegador se conecte a Nexus Chat.'}</p>
      </SettingsDialog>}
    </div>:<div className="session-list">
      <DevicePicture/>
      <h3>Estado del dispositivo</h3>
      <p>Toca un dispositivo para cambiar su nombre o cerrar sesión.</p>
      {loading&&<p role="status">Buscando sesiones…</p>}
      {error&&<p role="alert">{error} <button onClick={reload}>Reintentar</button></p>}
      {!loading&&!error&&!devices.length&&<p>No hay sesiones registradas.</p>}
      {devices.map(d=><button className="session-row" key={d.id} onClick={()=>{select(d.id);report('')}}>
        <DeviceMark device={d}/><span dir="auto">{d.name||deviceTitle(d)}
        <small>{d.id===local?'Este dispositivo':deviceActivity(d.lastActive)}</small></span>
      </button>)}
      <p className="session-note"><Info size={16}/>Los mensajes nuevos de Nexus Chat no tienen cifrado de extremo a extremo.</p>
    </div>}
  </PhoneReferencePage>;
}
