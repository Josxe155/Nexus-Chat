import {useState} from 'react';
import {Contact,MessageSquare,Search} from 'lucide-react';

type Entry={name?:string[];tel?:string[]};
export default function InviteContacts({url}:{url:string}){
 const contacts=(navigator as Navigator & {contacts?:{select:(props:string[],options:{multiple:boolean})=>Promise<Entry[]>}}).contacts;
 const [entries,setEntries]=useState<Entry[]>([]),[error,setError]=useState(''),[term,setTerm]=useState('');
 if(!contacts?.select)return null;
 async function choose(){
  try{
   setError('');
   const people=await contacts!.select(['name','tel'],{multiple:true});
   if(!people.length)return;
   setTerm('');setEntries(people);
  }catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError('No se pudo abrir la agenda. Puedes compartir el enlace directamente.')}
 }
 const rows=entries.flatMap(person=>(person.tel||[]).map(tel=>({tel:tel.replace(/[ ().-]/g,''),name:person.name?.[0]||tel})))
  .filter(row=>/^\+?\d{3,15}$/.test(row.tel)&&(row.name+' '+row.tel).toLowerCase().includes(term.trim().toLowerCase()));
 return <div className="nx-invite-contacts">
  <button onClick={()=>void choose()}><Contact/>Elegir contactos del teléfono</button>
  {error&&<p role="alert">{error}</p>}
  {!!entries.length&&<>
   <label><Search size={18}/><input aria-label="Buscar contactos" placeholder="Buscar" value={term} onChange={e=>setTerm(e.target.value)}/></label>
   <p>Elige a quién invitar. Podrás revisar el SMS antes de enviarlo.</p>
   {rows.map(({name,tel},i)=><a key={i} href={'sms:'+tel+'?body='+encodeURIComponent('Conversemos en Nexus Chat. '+url)}><span>{name}<small>{tel}</small></span><MessageSquare/></a>)}
   {!rows.length&&<p>No hay coincidencias con un número válido.</p>}
   <button onClick={()=>{setEntries([]);setTerm('')}}>Quitar selección</button>
  </>}
 </div>
}
