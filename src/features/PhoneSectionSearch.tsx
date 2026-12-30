import {createContext,useContext,useEffect,useRef} from 'react';
import {ArrowLeft,X} from 'lucide-react';
import {useMobileBack} from './useMobileBack';

export const SectionQuery=createContext<string|null>(null);
export const useSectionQuery=()=>useContext(SectionQuery);

export function PhoneSectionSearch({label,value,change,close}:{label:string;value:string;change:(value:string)=>void;close:()=>void}){
 const input=useRef<HTMLInputElement>(null);
 useMobileBack(true,close,25);
 useEffect(()=>{
  const escape=(event:KeyboardEvent)=>{
   if(event.key==='Escape'&&!event.defaultPrevented&&!event.isComposing)close();
  };
  window.addEventListener('keydown',escape);
  return ()=>window.removeEventListener('keydown',escape);
 },[close]);
 return <div className="section-query" role="search">
  <button aria-label="Cerrar búsqueda" onClick={close}><ArrowLeft/></button>
  <input ref={input} autoFocus type="text" inputMode="search" enterKeyHint="search" autoComplete="off"
   aria-label={label} placeholder={label} value={value} onChange={e=>change(e.target.value)}
   onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)input.current?.blur();}}/>
  {value&&<button aria-label="Borrar búsqueda" onClick={()=>{change('');input.current?.focus();}}><X size={21}/></button>}
 </div>;
}
