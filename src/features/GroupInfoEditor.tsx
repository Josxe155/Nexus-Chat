import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Bold, Italic, Link2, List, ListOrdered, Smile } from 'lucide-react';
import { useMobileBack } from './useMobileBack';
import EmojiPicker from './EmojiPicker';
import { formatDescription, type Style } from './groupInfoModel';

const tools = [
  ['bold', 'Negrita', Bold],
  ['italic', 'Cursiva', Italic],
  ['link', 'Enlace', Link2],
  ['list', 'Lista con viñetas', List],
  ['number', 'Lista numerada', ListOrdered],
] as const;
export type GroupField = 'title' | 'description' | 'alias';
export default function GroupInfoEditor({
  kind,
  initial,
  close,
  save,
  error,
  busy,
}: {
  kind: GroupField;
  initial: string;
  close: () => void;
  save: (value: string) => Promise<boolean>;
  error: string;
  busy: boolean;
}) {
  const [value, set] = useState(initial),
    [emoji, pick] = useState(false),
    [overflow, warn] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const desc = kind === 'description',
    title = kind === 'title';
  const label = desc ? 'Descripción del grupo' : title ? 'Nombre del grupo' : 'Etiqueta de miembro';
  const limit = desc ? 1000 : title ? 100 : 32;
  const back = () => {
    if (!busy) {
      if (emoji) pick(false);
      else close();
    }
  };
  useMobileBack(true, back, 70);
  function replace(next: string, start: number, end: number) {
    if (next.length > limit) {
      warn(true);
      return;
    }
    warn(false);
    set(next);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(start, end);
    });
  }
  function style(id: Style) {
    const el = ref.current;
    if (!el) return;
    const next = formatDescription(value, el.selectionStart, el.selectionEnd, id);
    replace(next.value, next.start, next.end);
  }
  return createPortal(
    <section className="gi-edit" role="dialog" aria-modal="true" aria-label={label}>
      <header>
        <button aria-label="Volver" disabled={busy} onClick={back}>
          <ArrowLeft />
        </button>
        <h2>{label}</h2>
      </header>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!busy && (!title || value.trim()) && (await save(value.trim()))) close();
        }}
      >
        <main>
          <div className="gi-input">
            <textarea
              ref={ref}
              disabled={busy}
              aria-label={label}
              autoFocus
              rows={desc ? 5 : 1}
              value={value}
              maxLength={limit}
              onFocus={(e) => {
                if (title && e.currentTarget.value === initial) e.currentTarget.select();
              }}
              placeholder={
                desc
                  ? 'Ayuda a los miembros actuales y futuros a saber de qué trata este grupo. Puedes compartir normas y añadir enlaces a información útil.'
                  : ''
              }
              onChange={(e) => {
                warn(false);
                set(desc ? e.target.value : e.target.value.replace(/[\r\n]/g, ''));
              }}
              onKeyDown={(e) => {
                if (!desc && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {!desc && <small>{limit - value.length}</small>}
            <button type="button" disabled={busy} aria-label="Emojis" onClick={() => pick(true)}>
              <Smile />
            </button>
          </div>
          {desc && (
            <p>La descripción del grupo es visible para sus miembros y las personas invitadas a él.</p>
          )}
          {kind === 'alias' && <p>Esta etiqueta será visible para los miembros de este grupo.</p>}
          {(error || overflow) && (
            <p role="alert">{overflow ? 'El texto supera el límite de ' + limit + ' caracteres.' : error}</p>
          )}
        </main>
        <footer>
          {!desc && (
            <button type="button" disabled={busy} onClick={back}>
              Cancelar
            </button>
          )}
          <button disabled={busy || (title && !value.trim())}>{desc ? 'Guardar' : 'Aceptar'}</button>
        </footer>
        {desc && (
          <div className="gi-format">
            {tools.map(([id, text, Icon]) => (
              <button
                type="button"
                key={id}
                aria-label={text}
                disabled={busy}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => style(id)}
              >
                <Icon />
              </button>
            ))}
          </div>
        )}
      </form>
      {emoji && (
        <EmojiPicker
          onClose={() => pick(false)}
          onSelect={(v) => {
            pick(false);
            const el = ref.current;
            if (el) {
              const pos = el.selectionStart + v.length;
              replace(value.slice(0, el.selectionStart) + v + value.slice(el.selectionEnd), pos, pos);
            }
          }}
        />
      )}
    </section>,
    document.body,
  );
}
