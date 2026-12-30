import {useState} from 'react';
import {findReactions} from './reactions';

export default function GifLibrary({query,onSend}:{query:string;onSend:(url:string,name:string,type:'image')=>Promise<void>}) {
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const results=findReactions(query);
 return <section className="gif-library" aria-label="Reacciones de Nexus">
  {error&&<p role="alert">{error}</p>}
  {!results.length&&<p role="status">Prueba con «risa», «amor» o «fiesta».</p>}
  {results.map(([id,label])=><button type="button" key={id} disabled={busy} aria-label={'Enviar GIF de '+label} onClick={async()=>{
   setBusy(true);setError('');
   try{await onSend('/reactions/'+id+'.gif',id,'image')}
   catch{setError('No se pudo enviar el GIF. Vuelve a intentarlo.')}
   finally{setBusy(false)}
  }}>
   <picture><source media="(prefers-reduced-motion: reduce)" srcSet={'/reactions/'+id+'.png'}/><img loading="lazy" src={'/reactions/'+id+'.gif'} alt={label}/></picture>
  </button>)}
 </section>
}
