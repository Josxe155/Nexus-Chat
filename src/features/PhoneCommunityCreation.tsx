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
import { ArrowLeft, Camera, Users, X, Megaphone, MessagesSquare, ChevronRight } from 'lucide-react';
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
            <div className="community-scene" aria-hidden="true"><MessagesSquare/><Users/><Megaphone/></div>
            <h2>Crea una comunidad</h2>
            <p>Un espacio para los grupos de tu colegio, tu barrio o tu equipo.</p>
            <div className="community-benefit"><MessagesSquare/><span><strong>Grupos por tema</strong>Organiza las conversaciones en un solo lugar.</span></div>
            <div className="community-benefit"><Megaphone/><span><strong>Avisos para todos</strong>Comparte las novedades con toda la comunidad.</span></div>
            <button className="pcm-inline-link" disabled={busy} onClick={() => setExamples(true)}>
              Ver ejemplos <ChevronRight size={17}/>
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
