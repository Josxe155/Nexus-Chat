import {useEffect,useState} from 'react';
import {CalendarClock,Plus,Trash2,PenLine} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';
import {SettingsDialog} from './MobileSettingsControls';
import {uuid} from './uuid';

type Task={id:string;prompt:string;when:number};
export function PhonePlanner({uid,onOpen}:{uid:string;onOpen:(text:string)=>boolean}){
 const key='nexus-local-planner:'+uid;
 const [tasks,setTasks]=useState<Task[]>(()=>{
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter((t:Task)=>typeof t.prompt==='string'&&Number.isFinite(t.when)&&typeof t.id==='string')}catch{return []}
 });
 const [now,setNow]=useState(Date.now),[page,setPage]=useState<'off'|'list'|'edit'>('off');
 const [prompt,setPrompt]=useState(''),[time,setTime]=useState(''),[error,setError]=useState(''),[remove,setRemove]=useState('');
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer)},[]);
 function save(next:Task[]){
  try{localStorage.setItem(key,JSON.stringify(next));setTasks(next);setError('');return true}
  catch{setError('No hay espacio disponible para guardar los recordatorios.');return false}
 }
 function edit(text=''){
  setPrompt(text);setError('');
  const start=new Date(Date.now()+3600000);
  setTime(new Date(+start-start.getTimezoneOffset()*60000).toISOString().slice(0,16));
  setPage('edit');
 }
 const due=tasks.filter(t=>t.when<=now).length;
 return <>
  <button aria-label="Consultas programadas" onClick={()=>setPage('list')}><CalendarClock size={19}/><span>{due?due+' listas':'Agenda'}</span></button>
  {page!=='off'&&<PhoneReferencePage className="nx-tools" title={page==='list'?'Programadas':'Programar consulta'} onBack={()=>{setError('');setPage(page==='list'?'off':'list')}}
   actions={page==='list'?<button aria-label="Nueva consulta" onClick={()=>edit()}><Plus/></button>:undefined}>
   {error&&<p role="alert">{error}</p>}
   {page==='list'?<>
    <div className="nt-hero"><span><CalendarClock/></span><h3>Programa una consulta</h3><p>Los recordatorios se guardan en este navegador. Al volver a Nexus AI verás cuáles están listos. Tú decides cuándo enviarlos.</p></div>
    {[...tasks].sort((a,b)=>a.when-b.when).map(t=><div key={t.id} className="nt-row">
     <button className="nt-draft" onClick={()=>{if(onOpen(t.prompt))setPage('off')}}><span>{t.prompt}<small>{t.when<=now?'Lista · ':''}{new Date(t.when).toLocaleString('es')}</small></span></button>
     <button aria-label="Eliminar recordatorio" onClick={()=>setRemove(t.id)}><Trash2/></button>
    </div>)}
    <h3>Sugerencias</h3>
    {['Planificar mi día','Organizar el menú semanal','Preparar una rutina de ejercicio','Repasar un tema de estudio'].map(s=><button className="nt-row" key={s} onClick={()=>edit(s)}><PenLine/><span>{s}</span><Plus/></button>)}
   </>:<form onSubmit={e=>{
    e.preventDefault();const when=Date.parse(time);
    if(!Number.isFinite(when)||when<=Date.now()){setError('Elige una fecha y una hora futuras.');return}
    if(prompt.trim()&&save([...tasks,{id:uuid(),prompt:prompt.trim(),when}]))setPage('list');
   }}>
    <textarea placeholder="¿Qué quieres consultar?" aria-label="Consulta" value={prompt} maxLength={2000} onChange={e=>setPrompt(e.target.value)}/>
    <input type="datetime-local" aria-label="Fecha y hora" required value={time} onChange={e=>setTime(e.target.value)}/>
    <button className="nt-primary" disabled={!prompt.trim()}>Guardar recordatorio</button>
   </form>}
   {remove&&<SettingsDialog title="¿Eliminar recordatorio?" onClose={()=>setRemove('')} actions={<><button onClick={()=>setRemove('')}>Cancelar</button><button onClick={()=>{save(tasks.filter(t=>t.id!==remove));setRemove('')}}>Eliminar</button></>}/>}
  </PhoneReferencePage>}
 </>
}
