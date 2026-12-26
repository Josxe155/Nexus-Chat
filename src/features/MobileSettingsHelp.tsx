import {useEffect,useRef,useState} from 'react';
import {version} from '../webVersion.json';
import {BookOpen,Bug,Camera,FileText,Flag,HelpCircle,Info,MessageCircle,Search,Shield,Users} from 'lucide-react';
import {collection,onSnapshot,query,where} from 'firebase/firestore';
import {db} from '../firebase';
import SupportCenter,{supportArticles} from './SupportCenter';
import {SettingsRow,SettingsDialog} from './MobileSettingsControls';
import './nexus-feature-catalog.css';

export const mobileHelpTitles={helpCenter:'Preguntas frecuentes',helpFeedback:'Hacer una pregunta',helpPolicy:'Política de privacidad',helpReports:'Reportes del canal',helpAbout:'Info. de la aplicación'};

export default function MobileSettingsHelp({page,uid,go,onBack}:{page:string;uid:string;go:(next:string)=>void;onBack?:()=>void}){
 const [search,setSearch]=useState(''),[feedback,setFeedback]=useState(''),[files,setFiles]=useState<File[]>([]),[result,setResult]=useState(''),[askOpen,setAskOpen]=useState(page==='helpFeedback');
 const reader=useRef<HTMLElement>(null);
 const openAssistant=()=>{try{const key='nexus-ai-draft:'+uid;if(!localStorage.getItem(key)?.trim())localStorage.setItem(key,'Tengo una pregunta sobre cómo usar Nexus Chat: ');}catch{}setAskOpen(false);window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:'assistant'}));};
 const closeAsk=()=>{setAskOpen(false);onBack?.();};
 const [reports,setReports]=useState<{id:string;reason:string;at:number}[]|null>(null);
 useEffect(()=>{
  if(page==='helpReports')return onSnapshot(query(collection(db,'communityReports'),where('reporter','==',uid)),snapshot=>setReports(snapshot.docs.flatMap(item=>{
   const data=item.data();return data.kind==='channel'?[{id:item.id,reason:String(data.reason||''),at:Number(data.at)||0}]:[];
  }).sort((a,b)=>b.at-a.at)),()=>setResult('No se pudieron cargar los reportes.'));
 },[page,uid]);
 async function shareFeedback(){
  const text=feedback.trim();if(!text)return;
  const data={title:'Comentarios sobre Nexus Chat',text,...(files.length?{files}:{})};
  setResult('');
  try{
   if(navigator.share&&(!files.length||navigator.canShare?.(data))){await navigator.share(data);setResult('Comentario compartido.');return;}
   const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');
   link.href=url;link.download='comentario-nexus.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   setResult(files.length?'Se descargó el texto. Adjunta los archivos por separado al compartirlo.':'Se descargó el comentario para compartir.');
  }catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setResult('No se pudo compartir el comentario.');}
 }
 if(page==='help')return <div className="phone-settings-group">{[
  ['helpCenter','Preguntas frecuentes','Obtén ayuda sobre Nexus.',HelpCircle],['helpFeedback','Hacer una pregunta','Consulta a Nexus Assistant o comparte una pregunta.',Bug],['helpPolicy',mobileHelpTitles.helpPolicy,'',FileText],['helpReports',mobileHelpTitles.helpReports,'',Flag],['helpAbout',mobileHelpTitles.helpAbout,'',Info],
 ].map(([id,label,detail,Icon])=><SettingsRow key={id as string} label={label as string} detail={detail as string} icon={Icon as typeof Info} onClick={()=>go(id as string)}/>)}</div>;
 if(page==='helpCenter'){
  const groups=[{id:'general',title:'Mensajería y contactos',articles:['messages','search']},{id:'media',title:'Llamadas y publicaciones',articles:['voice','states']},{id:'privacy',title:'Privacidad y seguridad',articles:['privacy']},{id:'settings',title:'Ajustes y apariencia',articles:['appearance']}];
  const matches=supportArticles.filter(([,label,body])=>(label+' '+body).toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es')));
  const jump=(id:string)=>reader.current?.querySelector<HTMLElement>('[data-faq-id="'+id+'"]')?.scrollIntoView({block:'start',behavior:'instant'});
  return <article className="nfc-faq" ref={reader}><header><img src="/nexus-icon.svg?v=4" alt=""/><h2>Preguntas frecuentes de Nexus Chat</h2><p>Respuestas y guía de uso de las funciones disponibles en Nexus.</p></header><label className="nfc-search"><Search size={19}/><input type="search" aria-label="Buscar en preguntas frecuentes" placeholder="Buscar en preguntas frecuentes" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   {!search&&<nav className="nfc-faq-index" aria-label="Temas de ayuda"><h3>Temas de ayuda</h3>{groups.map(group=><section key={group.id}><button onClick={()=>jump(group.id)}>{group.title}</button>{supportArticles.filter(([id])=>group.articles.includes(id)).map(([id,title])=><button key={id} onClick={()=>jump('article-'+id)}>{title}</button>)}</section>)}</nav>}
   {groups.map(group=>{const articles=matches.filter(([id])=>group.articles.includes(id));if(!articles.length)return null;return <section className="nfc-faq-section" key={group.id} data-faq-id={group.id}><h3>{group.title}</h3>{articles.map(([id,title,body])=><section data-faq-id={'article-'+id} key={id}><h4>{title}</h4><p>{body}</p></section>)}</section>;})}
   {!matches.length&&<p>No encontramos artículos para esa búsqueda.</p>}
   <button className="nfc-primary" onClick={()=>go('helpFeedback')}>Hacer una pregunta</button>
  </article>;
 }
 if(page==='helpFeedback')return <div className="phone-help-feedback"><button className="nfc-primary" type="button" onClick={openAssistant}>Preguntar a Nexus Assistant</button><p>El asistente de IA puede orientarte sobre el uso de Nexus Chat. Revisa sus respuestas y no compartas contraseñas ni información sensible.</p><p>También puedes escribir y compartir tu pregunta con quien administra tu comunidad. No se envía automáticamente a un equipo de soporte.</p><label><textarea placeholder="Escribe tu pregunta" aria-label="Escribe tu pregunta" value={feedback} maxLength={4000} onChange={event=>setFeedback(event.target.value)}/></label><p>Capturas de pantalla o grabaciones (opcional)</p><label className="phone-feedback-file"><Camera size={21}/><span className="sr-only">Adjuntar capturas o grabaciones</span><input type="file" multiple accept="image/*,video/*" onChange={event=>{setFiles(Array.from(event.target.files||[]).slice(0,3));event.target.value='';}}/></label>{files.map((file,index)=><SettingsRow key={index} label={file.name} detail="Toca para quitar" onClick={()=>setFiles(items=>items.filter(item=>item!==file))}/>)}<button className="phone-settings-primary" disabled={!feedback.trim()} onClick={()=>void shareFeedback()}>Compartir pregunta</button>{result&&<p role="status">{result}</p>}
   {askOpen&&<SettingsDialog title="Hacer una pregunta" onClose={closeAsk} className="nfc-ask-dialog" actions={<><button onClick={closeAsk}>Cancelar</button><button onClick={()=>setAskOpen(false)}>Compartir</button><button onClick={openAssistant}>Preguntar</button></>}><p>Nexus Assistant puede ayudarte a resolver dudas sobre las funciones de Nexus Chat. Es un asistente de IA, no un equipo de voluntarios.</p><p>Consulta también las <button className="nfc-faq-link" onClick={()=>{setAskOpen(false);go('helpCenter')}}>preguntas frecuentes de Nexus</button> antes de escribir.</p><p>No introduzcas contraseñas ni información sensible.</p></SettingsDialog>}
 </div>;
 if(page==='helpPolicy')return <SupportCenter policiesOnly initialPage="privacy"/>;
 if(page==='helpReports')return <>{result?<p className="phone-setting-note" role="alert">{result}</p>:reports===null?<p className="phone-setting-note" role="status">Cargando reportes…</p>:reports.length?reports.map(report=><div className="phone-report" key={report.id}><strong>{report.reason}</strong><small>{new Date(report.at).toLocaleDateString('es')}</small></div>):<div className="phone-settings-empty"><h3>No hay informes</h3><p>Cuando reportas un canal, puedes consultar aquí tu reporte.</p></div>}</>;
 return <div className="phone-settings-about phone-help-about"><h3>Nexus Chat</h3><p>Versión {version}</p><img src="/nexus-icon.svg?v=4" alt=""/><SettingsRow label="Acerca de la web" icon={Info} onClick={()=>go('aboutWeb')}/></div>;
}
