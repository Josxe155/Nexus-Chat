import ActionMenu from './ActionMenu';
import { School, House, Trophy } from 'lucide-react';
const defaultDescription='¡Hola! Esta comunidad es para que los miembros chateen en grupos en función de temas y reciban avisos importantes.';
const templates = [
  {
    icon: School,
    title: 'Familias del colegio',
    detail: 'Avisos de clase, reuniones y actividades escolares.',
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
import { ArrowLeft, Camera, Users, X, ChevronRight, ArrowRight, MoreVertical, Megaphone } from 'lucide-react';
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
  const input = useRef<HTMLInputElement>(null);
  const back = () => {
    if (!busy) {
      if (step === 'create') setStep('intro');
      else onClose();
    }
  };
  useMobileBack(true, () => menu ? setMenu(false) : examples ? setExamples(false) : back(), 90);
  const guide = new URL('/guia.html#comunidad',location.origin).href;
  async function share(send:boolean){
    setMenu(false);
    try {
      if(send && navigator.share) await navigator.share({title:'Ejemplos de comunidades',url:guide});
      else {await navigator.clipboard.writeText(guide);setNotice('Enlace copiado');}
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
      <p>Una comunidad reúne a sus miembros en grupos por temas. Los administradores pueden enviar avisos a todos. Elige un ejemplo para completar los campos vacíos y edítalos antes de crear tu comunidad.</p>
      {templates.map(({icon:Icon,title,detail},i)=><section key={title}>
        <h3>{['Primer','Segundo','Tercer'][i]} ejemplo: {title}</h3>
        <p>{detail}</p>
        <div className="nc-diagram">
          <strong><Icon/>{title}</strong>
          <span><Megaphone/>Avisos</span>
          {(i===0?['Familias por curso','Actividades']:i===1?['Reuniones','Objetos perdidos']:['Entrenamientos','Partidos']).map(label=><span key={label}><Users/>{label}</span>)}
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
      className="pcm-page pcm-community" data-stage={step}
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
          <main className="pcm-community-intro">
            <svg className="community-picture" aria-hidden="true" viewBox="0 0 244 158" fill="none" stroke="#103e30" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
              <rect x="40" y="11" width="185" height="127" rx="22" fill="#e3fed9"/>
              <rect x="101" y="28" width="105" height="34" rx="12" fill="#ffedae"/>
              <path d="M119 41h65m-65 9h36"/>
              <rect x="97" y="76" width="112" height="41" rx="14" fill="#65eab4"/>
              <path d="M146 90h45m-45 10h26"/>
              <circle cx="122" cy="89" r="6" fill="#f7fff1"/>
              <path d="M110 106q12-21 24 0Z" fill="#f7fff1"/>
              <g transform="rotate(-18 58 92)">
                <path d="M24 100l12 34h16l-9-35" fill="#65eab4"/>
                <path d="M17 79h23l38-22v63l-38-18H17Z" fill="#23d878"/>
                <path d="M40 79v23M88 68l10-7m-9 25h12m-13 17 10 5"/>
                <rect x="12" y="78" width="12" height="26" rx="6" fill="#fff4ba"/>
              </g>
              <path d="M69 25v22m-11-11h22m126 90v19m-9-10h18" strokeWidth="5" stroke="#23c972"/>
            </svg>
            <h2>Crea una comunidad</h2>
            <p>Reúne los chats del vecindario, la escuela y mucho más. Crea grupos por temas para los miembros y envía avisos fácilmente como administrador.</p>
            <button className="pcm-inline-link" disabled={busy} onClick={() => setExamples(true)}>
              Ver ejemplos de comunidades <ChevronRight size={17}/>
            </button>
          </main>
          <footer>
            <button className="pcm-primary" onClick={begin}>
              Comenzar
            </button>
          </footer>
        </>
      ) : (
        <>
          <main>
            <p className="pcm-community-examples">
              <button className="pcm-inline-link" disabled={busy} onClick={() => setExamples(true)}>
                Ver ejemplos
              </button>{' '}
              de diferentes comunidades
            </p>
            <button
              className="pcm-community-photo"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              {preview ? <img src={preview} alt="Foto de la comunidad" /> : <Users />}
              <i>
                <Camera size={16} />
              </i>
              <small>Cambiar foto</small>
            </button>
            <input
              ref={input}
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              aria-label="Foto de la comunidad"
              onChange={(e) => {const file=e.target.files?.[0];if(file)onPhoto(file);e.target.value='';}}
            />
            {photo&&<button className="pcm-inline-link" disabled={busy} onClick={()=>onPhoto()}>Quitar foto</button>}
            <label className="pcm-outlined-label">
              Nombre de la comunidad
              <input
                autoFocus
                aria-label="Nombre de la comunidad"
                required
                maxLength={100}
                value={name}
                disabled={busy}
                autoComplete="off" onChange={(e) => onName(e.target.value)}
              />
            </label>
            <small className="pcm-counter" aria-live="polite">{name.length}/100</small>
            <label>
              <span className="pcm-sr-only">Descripción de la comunidad</span>
              <textarea
                aria-label="Descripción de la comunidad"
                placeholder="Describe el propósito de la comunidad"
                maxLength={2048}
                rows={5}
                value={description}
                disabled={busy}
                onChange={(e) => onDescription(e.target.value)}
              />
            </label>
            <small className="pcm-counter" aria-live="polite">{description.length}/2048</small>
            {error && <p role="alert">{error}</p>}
          </main>
          <footer>
            <button
              className="pcm-primary"
              aria-label="Crear comunidad"
              disabled={busy || !name.trim()}
              onClick={onCreate}
            >
              {busy ? '…' : <ArrowRight/>}
            </button>
          </footer>
        </>
      )}
    </section>
  );
}
