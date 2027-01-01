import { useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, AtSign, Cake, MoreVertical, Phone, Store, User } from 'lucide-react';
import type { UserProfile } from '../types';
import { useMobileBack } from './useMobileBack';
import { useContactNames, useContactNumbers, saveContact, removeSavedContact } from './contacts';
import GoogleContactSync, { useGoogleContactSync } from './GoogleContactSync';
import { SettingsDialog } from './MobileSettingsControls';
export default function ContactEditPage({
  user,
  person,
  close,
}: {
  user: UserProfile;
  person: UserProfile;
  close: () => void;
}) {
  const names = useContactNames(user.uid),
    numbers = useContactNumbers(user.uid);
  const name = names[person.uid],
    number = numbers[person.uid],
    saved = user.privacy?.contactIds?.includes(person.uid) || !!name || !!number;
  const [first, setFirst] = useState<string>(),
    [last, setLast] = useState<string>(),
    [company, setCompany] = useState<string>(),
    [birthday, setBirthday] = useState<string>(),
    [draft, date] = useState('');
  const [mode, open] = useState<'options' | 'confirm' | 'birthday'>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const lock = useRef(false),
    sync = useGoogleContactSync(user.uid, fail),
    disabled = busy || sync.connecting;
  const back = () => {
    if (lock.current || sync.connecting) return;
    if (mode) open(undefined);
    else close();
  };
  useMobileBack(true, back, 85);
  const data = {
    first: first ?? name?.first ?? person.nombre,
    last: last ?? name?.last ?? '',
    company,
    birthday,
  };
  const birth = birthday ?? name?.birthday ?? '';
  async function submit(remove: boolean) {
    if (lock.current || disabled) return;
    lock.current = true;
    wait(true);
    fail('');
    open(undefined);
    try {
      if (!remove) await sync.reserve();
      const updated = remove
        ? await removeSavedContact(user, person.uid)
        : await saveContact(user, person, data);
      window.dispatchEvent(new CustomEvent('nexus:profile-update', { detail: updated }));
      if (!remove) {
        try {
          await sync.sync({
            uid: person.uid,
            first: data.first,
            last: data.last,
            username: person.username,
            phone: number || '',
          });
        } catch {
          fail('El contacto se guardó en Nexus. No se pudo sincronizar con Google.');
          return;
        }
      }
      close();
    } catch {
      fail(
        remove
          ? 'No se pudo eliminar el contacto.'
          : 'No se pudo guardar el contacto. Revisa los datos y la conexión.',
      );
    } finally {
      if (!remove) sync.release();
      lock.current = false;
      wait(false);
    }
  }
  const title = saved ? 'Edita el contacto' : 'Añadir contacto';
  return createPortal(
    <section className="nexus-contact-card cc-edit" role="dialog" aria-modal="true" aria-label={title}>
      <header>
        <button aria-label="Cerrar editor de contacto" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>{title}</h2>
        {saved && (
          <button disabled={disabled} aria-label="Más opciones de edición" onClick={() => open('options')}>
            <MoreVertical />
          </button>
        )}
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
      >
        <div className="cc-fields">
          <User />
          <fieldset>
            <legend>Nombre</legend>
            <input
              required
              disabled={disabled}
              aria-label="Nombre"
              value={data.first}
              maxLength={80}
              onChange={(e) => setFirst(e.target.value)}
            />
          </fieldset>
          <fieldset>
            <legend>Apellido</legend>
            <input
              disabled={disabled}
              aria-label="Apellido"
              value={data.last}
              maxLength={80}
              onChange={(e) => setLast(e.target.value)}
            />
          </fieldset>
          <Store />
          <fieldset>
            <legend>Nombre de empresa</legend>
            <input
              disabled={disabled}
              aria-label="Nombre de empresa"
              value={company ?? name?.company ?? ''}
              maxLength={100}
              onChange={(e) => setCompany(e.target.value)}
            />
          </fieldset>
          {number && (
            <>
              <Phone />
              <fieldset>
                <legend>Teléfono</legend>
                <input readOnly aria-label="Teléfono" value={number} />
              </fieldset>
            </>
          )}
          {person.username && (
            <div className="cc-pill">
              <AtSign />
              {person.username}
            </div>
          )}
          <button
            type="button"
            className="cc-pill"
            disabled={disabled}
            onClick={() => {
              date(birth || new Date().toLocaleDateString('sv-SE'));
              open('birthday');
            }}
          >
            <Cake />
            {birth ? new Date(birth + 'T12:00:00').toLocaleDateString('es') : 'Añadir cumpleaños'}
          </button>
          <GoogleContactSync sync={sync} disabled={disabled} />
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="cc-save" type="submit" disabled={disabled || sync.loading || !data.first.trim()}>
          Guardar
        </button>
      </form>
      {mode === 'options' && (
        <>
          <button className="cc-dim" aria-label="Cerrar menú" onClick={back} />
          <button className="cc-remove" onClick={() => open('confirm')}>
            Eliminar contacto
          </button>
        </>
      )}
      {mode === 'confirm' && (
        <SettingsDialog
          title="¿Quieres eliminar el contacto?"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cancelar</button>
              <button onClick={() => void submit(true)}>Eliminar</button>
            </>
          }
        >
          <p>
            Se eliminará de tus contactos de Nexus Chat. Se conservarán los mensajes y la agenda del teléfono.
          </p>
        </SettingsDialog>
      )}
      {mode === 'birthday' && (
        <SettingsDialog
          title="Cumpleaños"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cancelar</button>
              <button
                disabled={!!draft && draft > new Date().toLocaleDateString('sv-SE')}
                onClick={() => {
                  setBirthday(draft);
                  open(undefined);
                }}
              >
                Aceptar
              </button>
            </>
          }
        >
          <Birthday value={draft} change={date} />
        </SettingsDialog>
      )}
    </section>,
    document.body,
  );
}

function Birthday({ value, change }: { value: string; change: (v: string) => void }) {
  const [year, month, day] = value.split('-').map(Number);
  const now = new Date().getFullYear();
  const count = (y: number, m: number) => new Date(y, m, 0).getDate();
  const update = (y: number, m: number, d: number) =>
    change([y, String(m).padStart(2, '0'), String(Math.min(count(y, m), d)).padStart(2, '0')].join('-'));
  return (
    <div className="cc-birthday">
      <Wheel
        title="Día"
        start={1}
        count={count(year, month)}
        value={day}
        select={(v) => update(year, month, v)}
      />
      <Wheel title="Mes" start={1} count={12} value={month} select={(v) => update(year, v, day)} />
      <Wheel
        title="Año"
        start={Math.min(1900, year)}
        count={now - Math.min(1900, year) + 1}
        value={year}
        select={(v) => update(v, month, day)}
      />
    </div>
  );
}
function Wheel({
  title,
  start,
  count,
  value,
  select,
}: {
  title: string;
  start: number;
  count: number;
  value: number;
  select: (v: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = list.current!;
    el.scrollTop = (value - start) * 44;
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const n = start + Math.round(el.scrollTop / 44);
        if (n !== value && n >= start && n < start + count) select(n);
      }, 120);
    };
    el.addEventListener('scroll', settle);
    return () => {
      el.removeEventListener('scroll', settle);
      clearTimeout(timer);
    };
  }, [value, count, start, select]);
  return (
    <div ref={list} role="listbox" aria-label={title}>
      {Array.from({ length: count }, (_, i) => i + start).map((n) => (
        <button key={n} role="option" aria-selected={n === value} type="button" onClick={() => select(n)}>
          {title === 'Mes' ? new Date(2000, n - 1, 1).toLocaleString('es', { month: 'short' }) : n}
        </button>
      ))}
    </div>
  );
}
