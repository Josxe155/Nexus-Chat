import ActionMenu from './ActionMenu';
import { Building2, House, Trophy } from 'lucide-react';
const defaultDescription='¡Hola! Esta comunidad es para que los miembros chateen en grupos en función de temas y reciban avisos importantes.';
const templates = [
  {
    icon: Building2,
    title: 'Departamentos del parque',
    detail: 'Podrías crear una comunidad para tu edificio de apartamentos donde podrías añadir un grupo de padres y crear un grupo para organizar reuniones sociales.',
  },
  {
    icon: House,
    title: 'Vecinos del barrio',
    detail: 'Novedades del barrio, objetos perdidos y ayuda entre vecinos.',
  },
  {
    icon: Trophy,
    title: 'Club deportivo',
    detail: 'Entrenamientos, partidos y avisos para los equipos.',
  },
];
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Image as Gallery, Trash2, Users, X, ChevronRight, ArrowRight, MoreVertical, Megaphone } from 'lucide-react';
import { useMobileBack } from './useMobileBack';
export default function PhoneCommunityCreation({
  name,
  description,
  photo,
  busy,
  error,
  onName,
  onDescription,
  onPhoto,
  onCreate,
  onClose,
}: {
  name: string;
  description: string;
  photo?: File;
  busy: boolean;
  error: string;
  onName: (value: string) => void;
  onDescription: (value: string) => void;
  onPhoto: (value?: File) => void;
  onCreate: () => void;
  onClose: () => void;
}) {
  const [menu,setMenu]=useState(false);
  const [notice,setNotice]=useState('');
  const [examples, setExamples] = useState(false);
  const [step, setStep] = useState<'intro' | 'create'>('intro'),
    [preview, setPreview] = useState('');
  const picker=useRef<HTMLDialogElement>(null);
  const camera=useRef<HTMLInputElement>(null);
  const gallery=useRef<HTMLInputElement>(null);
  const page=useRef<HTMLElement>(null);
  const nameField=useRef<HTMLInputElement>(null);
  const [choosing,setChoosing]=useState(false);
  const dismissPhoto=()=>{picker.current?.close();setChoosing(false);};
  useEffect(()=>{
    const viewport=window.visualViewport;
    function resize(){
      if(!page.current||!viewport||viewport.scale!==1)return;
      page.current.style.height=viewport.height+'px';
      page.current.style.top=viewport.offsetTop+'px';
    }
    resize();
    viewport?.addEventListener('resize',resize);
    viewport?.addEventListener('scroll',resize);
    return ()=>{
      viewport?.removeEventListener('resize',resize);
      viewport?.removeEventListener('scroll',resize);
    };
  },[examples,step]);
  const canCreate=Boolean(name.trim())&&!busy;
  const back = () => {
    if (!busy) {
      if (step === 'create') setStep('intro');
      else onClose();
    }
  };
  useMobileBack(true, () => choosing ? dismissPhoto() : menu ? setMenu(false) : examples ? setExamples(false) : back(), 90);
  const guide = new URL('/guia.html#comunidad',location.origin).href;
  async function share(send:boolean){
    setMenu(false);setNotice("");
    try {
      if(send && navigator.share) await navigator.share({title:'Ejemplos de comunidades',url:guide});
      else await navigator.clipboard.writeText(guide);
    }catch(e){
      if(!(e instanceof DOMException && e.name==='AbortError'))setNotice(guide);
    }
  }
  function begin(){
    if(!description && !name)onDescription(defaultDescription);
    setStep('create');
  }
  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  if(examples)return <section className="pcm-page pcm-community nc-article" role="dialog" aria-label="Artículo de ayuda">
    <header>
      <button aria-label="Volver" onClick={()=>setExamples(false)}><ArrowLeft/></button>
      <h2>Artículo de ayuda</h2>
      <button aria-label="Opciones del artículo" aria-expanded={menu} onClick={()=>setMenu(!menu)}><MoreVertical/></button>
    </header>
    {menu&&<button className="nc-dismiss" aria-label="Cerrar menú" onClick={()=>setMenu(false)}/>}
    {menu&&<ActionMenu className="nc-article-menu" label="Opciones del artículo" onClose={()=>setMenu(false)}>
      <button role="menuitem" onClick={()=>{setMenu(false);window.open(guide,'_blank','noopener,noreferrer')}}>Abrir en el navegador</button>
      <button role="menuitem" onClick={()=>void share(true)}>Enviar</button>
      <button role="menuitem" onClick={()=>void share(false)}>Copiar enlace</button>
    </ActionMenu>}
    <main>
      {notice&&<p role="status">{notice}</p>}
      <h2>Ejemplos de comunidades en Nexus Chat</h2>
      <p>Las comunidades de Nexus Chat reúnen a los miembros en grupos por temas. A continuación, encontrarás algunos ejemplos de comunidades, así como distintas formas de utilizarlas.</p>
      {templates.map(({icon:Icon,title,detail},i)=><section key={title}>
        <h3>{['Primer','Segundo','Tercer'][i]} ejemplo: {title}</h3>
        <p>{detail}</p>
        <div className="nc-diagram">
          <strong><Icon/>{title}</strong>
          <span><Megaphone/>Avisos</span>
          {(i===0?['General','Padres','Reuniones sociales']:i===1?['Reuniones','Objetos perdidos']:['Entrenamientos','Partidos']).map(label=><span key={label}><Users/>{label}</span>)}
        </div>
        <button className="pcm-inline-link" onClick={()=>{
          if(!name.trim())onName(title);
          if(!description.trim()||description===defaultDescription)onDescription(detail);
          setStep('create');setExamples(false);
        }}>Usar este ejemplo <ChevronRight/></button>
      </section>)}
    </main>
  </section>
  return (
    <section
      ref={page} className="nc-flow" data-stage={step}
      role="dialog"
      aria-modal="true"
      aria-label={step === 'intro' ? 'Crea una comunidad' : 'Nueva comunidad'}
    >
      <header>
        <button aria-label="Volver" disabled={busy} onClick={back}>
          {step === 'intro' ? <X /> : <ArrowLeft />}
        </button>
        {step === 'create' && <h2>Nueva comunidad</h2>}
      </header>
      {step === 'intro' ? (
        <>
          <main className="nc-intro">
            <img src="/graphics/community-start.svg" alt=""/>
            <h2>Crea una comunidad</h2>
            <p>Reúne los chats del vecindario, la escuela y mucho más. Crea grupos en función de temas para los miembros y envíales fácilmente avisos de los administradores.</p>
            <button className="nc-link" disabled={busy} onClick={() => setExamples(true)}>
              Ver ejemplos de comunidades <ChevronRight size={17}/>
            </button>
          </main>
          <footer>
            <button className="nc-begin" onClick={begin}>
              Comenzar
            </button>
          </footer>
        </>
      ) : (
        <>
          <main className="nc-editor">
            <div className="nc-examples">
              <button disabled={busy} onClick={()=>setExamples(true)}><strong>Ver ejemplos</strong> de diferentes comunidades</button>
            </div>
            <button className="nc-photo" aria-label="Cambiar foto" disabled={busy}
              onClick={()=>{setChoosing(true);picker.current?.showModal();}}>
              <span>
                {preview?<img src={preview} alt=""/>:
                  <svg viewBox="0 0 120 120" aria-hidden="true" fill="currentColor">
                    <circle cx="60" cy="46" r="12.5"/>
                    <circle cx="33" cy="52" r="9.5"/><circle cx="87" cy="52" r="9.5"/>
                    <path d="M38 84v-8q0-13 22-13t22 13v8q0 2-3 2H41q-3 0-3-2M32 86H20q-3 0-3-3v-6q0-11 20-11-7 5-5 20M88 86h12q3 0 3-3v-6q0-11-20-11 7 5 5 20"/>
                  </svg>}
                <i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 18a7 7 0 1 1 8-1M12 13v6h6"/></svg></i>
              </span>
              Cambiar foto
            </button>
            <label className="nc-field">
              <span>Nombre de la comunidad</span>
              <input ref={nameField} autoFocus aria-label="Nombre de la comunidad" autoComplete="off" required
                enterKeyHint="next" maxLength={100} value={name} disabled={busy} onChange={e=>onName(e.target.value)}
                onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.currentTarget.closest('main')?.querySelector('textarea')?.focus();}}/>
            </label>
            <small>{name.length}/100</small>
            <textarea aria-label="Descripción de la comunidad" placeholder="Descripción de la comunidad" maxLength={2048}
              value={description} disabled={busy} onChange={e=>onDescription(e.target.value)}/>
            <small>{description.length}/2048</small>
            {error&&<p role="alert">{error}</p>}
          </main>
          <button className="nc-next" aria-label="Crear comunidad" aria-busy={busy} aria-disabled={!canCreate}
            onClick={()=>{if(canCreate)onCreate();else if(!busy)nameField.current?.focus();}}><ArrowRight/></button>
          <dialog ref={picker} className="nc-picker" aria-label="Foto de la comunidad"
            onCancel={()=>setChoosing(false)} onClick={e=>{if(e.target===e.currentTarget)dismissPhoto();}}>
            <div>
              <header>
                <button aria-label="Cerrar" onClick={dismissPhoto}><X/></button>
                <h2>Foto de la comunidad</h2>
                {photo&&<button aria-label="Quitar foto" onClick={()=>{onPhoto();dismissPhoto();}}><Trash2/></button>}
              </header>
              <button onClick={()=>{dismissPhoto();camera.current?.click();}}><Camera/>Cámara</button>
              <button onClick={()=>{dismissPhoto();gallery.current?.click();}}><Gallery/>Galería</button>
            </div>
          </dialog>
          {[camera,gallery].map((ref,i)=><input key={i} ref={ref} type="file" hidden
            aria-label={i?'Foto de la comunidad':'Tomar foto'} accept="image/jpeg,image/png,image/webp"
            capture={i?undefined:'environment'} disabled={busy}
            onChange={e=>{const file=e.target.files?.[0];if(file)onPhoto(file);e.target.value='';}}/>)}
        </>
      )}
    </section>
  );
}
