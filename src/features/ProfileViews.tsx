import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Camera, Images, Pencil, Share2, Smile, Trash2, X } from 'lucide-react';
import { useMobileBack } from './useMobileBack';
import EmojiPicker from './EmojiPicker';
import './profile-views.css';

export function PhotoSheet({
  title,
  close,
  save,
  exists,
  busy,
  error,
  group = false,
}: {
  title: string;
  close: () => void;
  save: (file: File | null) => Promise<boolean>;
  exists: boolean;
  busy: boolean;
  error: string;
  group?: boolean;
}) {
  const back = () => {
    if (!busy) close();
  };
  useMobileBack(true, back, 85);
  async function choose(file: File | null) {
    if (!busy && (await save(file))) close();
  }
  return createPortal(
    <div className="pv pv-mask" onClick={back}>
      <section role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="pv-grip" />
        <header>
          <button disabled={busy} aria-label="Cerrar" onClick={back}>
            <X />
          </button>
          <h2>{title}</h2>
          <button aria-label="Quitar foto" disabled={busy || !exists} onClick={() => void choose(null)}>
            <Trash2 />
          </button>
        </header>
        {['Cámara', 'Galería'].map((name, i) => (
          <label key={name}>
            {i ? <Images /> : <Camera />}
            {name}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture={i ? undefined : group ? 'environment' : 'user'}
              aria-label={name}
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void choose(f);
              }}
            />
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>,
    document.body,
  );
}
export function PhotoView({
  title,
  src,
  close,
  edit,
}: {
  title: string;
  src: string;
  close: () => void;
  edit?: () => void;
}) {
  const [error, setError] = useState('');
  useMobileBack(true, close, 74);
  async function share() {
    try {
      const response = await fetch(src);
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw Error();
      const file = new File([blob], 'nexus.' + blob.type.split('/')[1].split('+')[0], { type: blob.type });
      if (navigator.share && navigator.canShare?.({ files: [file] }))
        await navigator.share({ files: [file] });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('No se pudo compartir la foto.');
    }
  }
  return createPortal(
    <section className="pv pv-view" role="dialog" aria-label={title} aria-modal="true">
      <header>
        <button aria-label="Volver" onClick={close}>
          <ArrowLeft />
        </button>
        <h2>{title}</h2>
        {edit && (
          <button aria-label="Editar foto" onClick={edit}>
            <Pencil />
          </button>
        )}
        <button aria-label="Compartir foto" onClick={() => void share()}>
          <Share2 />
        </button>
      </header>
      <img alt={title} src={src} />
      {error && <p role="alert">{error}</p>}
    </section>,
    document.body,
  );
}
export function ProfileField({
  kind,
  initial,
  close,
  save,
  error,
  busy,
}: {
  kind: 'name' | 'title' | 'description' | 'username';
  initial: string;
  close: () => void;
  save: (value: string) => Promise<boolean>;
  error: string;
  busy: boolean;
}) {
  const [draft, set] = useState(initial),
    [emoji, toggle] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const description = kind === 'description',
    title = kind === 'title',
    name = kind === 'name';
  const heading = {
    name: 'Nombre',
    title: 'Nombre del grupo',
    description: 'Descripción del grupo',
    username: 'Cambiar nombre de usuario',
  }[kind];
  const limit = description ? 1000 : title ? 100 : name ? Math.max(initial.length, 25) : 32;
  const back = () => {
    if (!busy) close();
  };
  useMobileBack(true, back, 64);
  useEffect(() => {
    if (title) ref.current?.select();
  }, []);
  return createPortal(
    <section role="dialog" aria-modal="true" aria-label={heading} className="pv pv-field">
      <header>
        <button aria-label="Volver" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>{heading}</h2>
      </header>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!busy && (await save(draft.trim()))) close();
        }}
      >
        <div className="pv-line">
          <fieldset>
            {(name || kind === 'username') && <legend>{name ? 'Tu nombre' : 'Nombre de usuario'}</legend>}
            <textarea
              autoFocus
              rows={description ? 5 : 1}
              ref={ref}
              maxLength={limit}
              aria-label={heading}
              disabled={busy}
              value={draft}
              placeholder={
                description
                  ? 'Ayuda a los miembros actuales y futuros a saber de qué trata este grupo. Puedes compartir normas y añadir enlaces a información útil.'
                  : ''
              }
              onChange={(e) => set(description ? e.target.value : e.target.value.replace(/[\r\n]/g, ''))}
              onKeyDown={(e) => {
                if (!description && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
          </fieldset>
          {title && <small>{limit - draft.length}</small>}
          {kind !== 'username' && (
            <button type="button" aria-label="Emojis" onClick={() => toggle(true)}>
              <Smile />
            </button>
          )}
        </div>
        {name && (
          <small>
            {draft.length}/{limit}
          </small>
        )}
        {name && <p>Tu nombre será visible para las personas con las que compartas grupos en Nexus Chat.</p>}
        {description && (
          <p>La descripción del grupo es visible para sus miembros y las personas invitadas a él.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {title && (
            <button type="button" onClick={back}>
              Cancelar
            </button>
          )}
          <button disabled={busy || (!description && !draft.trim())}>{title ? 'Aceptar' : 'Guardar'}</button>
        </footer>
      </form>
      {emoji && (
        <EmojiPicker
          onClose={() => toggle(false)}
          onSelect={(v) => {
            const el = ref.current;
            if (el) {
              const next = draft.slice(0, el.selectionStart) + v + draft.slice(el.selectionEnd);
              if (next.length <= limit) set(next);
            }
            toggle(false);
          }}
        />
      )}
    </section>,
    document.body,
  );
}
