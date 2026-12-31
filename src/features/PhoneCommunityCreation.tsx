import { SettingsDialog } from './MobileSettingsControls';
import { School, House, Trophy } from 'lucide-react';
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
import { ArrowLeft, Camera, Users, X, ChevronRight } from 'lucide-react';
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
  useMobileBack(!examples, back, 90);
  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return (
    <section
      className="pcm-page pcm-community"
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
            <p>Reúne los chats de tu colegio, tu barrio o tu equipo. Organiza los grupos por tema y comparte avisos con toda la comunidad.</p>
            <button className="pcm-inline-link" disabled={busy} onClick={() => setExamples(true)}>
              Ver ejemplos de comunidades <ChevronRight size={17}/>
            </button>
          </main>
          <footer>
            <button className="pcm-primary" onClick={() => setStep('create')}>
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
              onChange={(e) => onPhoto(e.target.files?.[0])}
            />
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
              {busy ? 'Creando…' : 'Crear comunidad'}
            </button>
          </footer>
        </>
      )}
      {examples && (
        <SettingsDialog
          title="Ejemplos de comunidades"
          onClose={() => setExamples(false)}
          actions={<button onClick={() => setExamples(false)}>Cancelar</button>}
        >
          <p>
            Elige un ejemplo para completar los campos vacíos. Puedes editarlo antes de crear la
            comunidad.
          </p>
          {templates.map(({ icon: Icon, title, detail }) => (
            <button
              className="community-template"
              key={title}
              onClick={() => {
                if (!name.trim()) onName(title);
                if (!description.trim()) onDescription(detail);
                setStep('create');
                setExamples(false);
              }}
            >
              <Icon />
              <span>
                {title}
                <small>{detail}</small>
              </span>
            </button>
          ))}
        </SettingsDialog>
      )}
    </section>
  );
}
