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
import { ArrowLeft, Camera, Users, X } from 'lucide-react';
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
            <svg viewBox="0 0 240 170" aria-hidden="true">
              <rect x="40" y="20" width="180" height="130" rx="13" fill="#e4ffe0" stroke="#101a16" />
              <path d="M115 41h83v24h-83z" fill="white" stroke="#101a16" />
              <path d="M115 80h83v24h-83z" fill="#1ed99a" stroke="#101a16" />
              <path d="M115 117h83v20h-83z" fill="#1ed99a" stroke="#101a16" />
              <path d="M128 51h53m-53 8h42m-42 30h53m-53 8h36" stroke="#101a16" strokeWidth="2" />
              <circle cx="62" cy="37" r="7" fill="#1fce78" stroke="#101a16" />
              <circle cx="82" cy="36" r="8" fill="#1fce78" stroke="#101a16" />
              <circle cx="101" cy="37" r="7" fill="#1fce78" stroke="#101a16" />
              <path
                d="M52 53q10-18 20 0v8H52zm19 1q12-23 23 0v9H71zm20 0q11-19 21 0v8H91z"
                fill="#1fce78"
                stroke="#101a16"
              />
              <path d="m16 103 61-26 15 42-64 21z" fill="#15cb6b" stroke="#101a16" strokeWidth="2" />
              <path d="m31 135 14-5 11 23-15 6z" fill="#15cb6b" stroke="#101a16" />
              <path d="m78 77 6-15 22 60-14-3z" fill="#17d874" stroke="#101a16" />
              <path d="m133 38 27-29 15 13-29 29-20 5z" fill="#bbef70" stroke="#101a16" />
              <path d="m137 32 14 13m-6-21 14 13m-6-21 14 13" stroke="#101a16" />
              <circle cx="118" cy="139" r="15" fill="#b4ef67" stroke="#101a16" />
              <path d="m117 123 1-11m-7 5 7-5 6 6" fill="none" stroke="#101a16" />
            </svg>
            <h2>Crea una comunidad</h2>
            <p>
              Reúne los chats del vecindario, la escuela y mucho más. Crea grupos en función de temas
              para los miembros y envíales fácilmente avisos de los administradores.
            </p>
            <button className="pcm-inline-link" disabled={busy} onClick={() => setExamples(true)}>
              Ver ejemplos de comunidades ›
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
                onChange={(e) => onName(e.target.value)}
              />
            </label>
            <small className="pcm-counter">{name.length}/100</small>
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
            <small className="pcm-counter">{description.length}/2048</small>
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
