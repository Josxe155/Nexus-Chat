import ContactEditor from './ContactEditor';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Grid3X3, X } from 'lucide-react';
import type { Chat, UserProfile } from '../types';
import { SettingsDialog } from './MobileSettingsControls';
import { useMobileBack } from './useMobileBack';
import { avatar } from './avatar';
import { useContactNames, useContactNumbers } from './contacts';
import { personalContacts } from './contactMenuModel';
import { ProfileField } from './ProfileViews';
import { createSimilarGroup, updateGroup } from './groupService';

export default function GroupPeople({
  chat,
  user,
  users,
  mode,
  close,
}: {
  chat: Chat;
  user: UserProfile;
  users: UserProfile[];
  mode: 'members' | 'similar' | 'contacts';
  close: () => void;
}) {
  const choosing = mode === 'contacts';
  const [person, choose] = useState<UserProfile>();
  const similar = mode === 'similar',
    admin = chat.admins?.includes(user.uid),
    canShare = admin && chat.e2ee !== 'v1';
  const [selected, set] = useState(() => (similar ? chat.participants.filter((id) => id !== user.uid) : [])),
    [query, search] = useState(''),
    [numeric, dial] = useState(false),
    [dialog, open] = useState<'discard' | 'add' | 'name'>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [history, amount] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const names = useContactNames(user.uid),
    numbers = useContactNumbers(user.uid);
  const directory = new Map(users.map((person) => [person.uid, person]));
  const contacts = personalContacts(user, users, names, query, numbers).filter(
    (person) =>
      person.uid !== user.uid &&
      !user.privacy?.blockedIds?.includes(person.uid) &&
      (similar || !chat.participants.includes(person.uid)),
  );
  const matches =
    similar || choosing
      ? chat.participants.filter((id) => {
          const person = directory.get(id);
          return (
            (!choosing || (person && !names[id] && !user.privacy?.contactIds?.includes(id))) &&
            id !== user.uid &&
            !user.privacy?.blockedIds?.includes(id) &&
            (person?.nombre + ' ' + person?.username).toLowerCase().includes(query.trim().toLowerCase())
          );
        })
      : [];
  const ids = choosing ? matches : [...new Set([...matches, ...contacts.map((p) => p.uid)])];
  const max = similar ? 99 : Math.min(admin ? 99 : 10, 100 - chat.participants.length);
  function toggle(id: string) {
    if (choosing) {
      choose(directory.get(id));
      return;
    }
    fail('');
    if (selected.includes(id)) set(selected.filter((v) => v !== id));
    else if (selected.length >= max)
      fail(max > 0 ? 'Puedes seleccionar hasta ' + max + ' personas.' : 'El grupo está completo.');
    else set([...selected, id]);
  }
  function back() {
    if (similar) open('discard');
    else close();
  }
  useMobileBack(!dialog, back, 58);
  const dismiss = () => {
    if (!busy) {
      open(undefined);
      fail('');
    }
  };
  async function submit(title?: string) {
    if (busy || !selected.length) return false;
    wait(true);
    fail('');
    try {
      if (similar && title) {
        const id = await createSimilarGroup(chat, user, title, selected);
        close();
        window.dispatchEvent(new CustomEvent('nexus:select-chat', { detail: id }));
      } else if (!similar) {
        await updateGroup(
          chat,
          user,
          { participants: [...new Set([...chat.participants, ...selected])] },
          canShare ? history : 0,
          true,
        );
        close();
      }
      return true;
    } catch {
      fail('No se pudo actualizar el grupo. Revisa tu conexión y los permisos del grupo.');
      return false;
    } finally {
      wait(false);
    }
  }
  const name = (id: string) => directory.get(id)?.nombre || 'Usuario Nexus';
  if (person)
    return createPortal(
      <ContactEditor person={person} user={user} users={users} onClose={() => choose(undefined)} />,
      document.body,
    );
  return createPortal(
    <section className="pv gp" aria-label="Elegir miembros" role="dialog" aria-modal="true">
      <header>
        <button aria-label="Volver" onClick={back}>
          <ArrowLeft />
        </button>
        <input
          ref={input}
          aria-label="Buscar miembros"
          inputMode={numeric ? 'tel' : 'text'}
          value={query}
          placeholder="Nombre, número o nombre de usuario"
          onChange={(e) => search(e.target.value)}
        />
        <button
          aria-label={numeric ? 'Usar teclado de texto' : 'Usar teclado numérico'}
          onClick={() => {
            dial(!numeric);
            input.current?.focus();
          }}
        >
          <Grid3X3 />
        </button>
      </header>
      {!!selected.length && (
        <div className="gp-selected">
          {selected.map((id) => (
            <button key={id} aria-label={'Quitar a ' + name(id)} onClick={() => toggle(id)}>
              <img src={avatar(directory.get(id)?.foto)} alt="" />
              <X />
              <span>{name(id).split(' ')[0]}</span>
            </button>
          ))}
        </div>
      )}
      <main>
        {ids.map((id, i) => (
          <div key={id}>
            {!i && <p>{matches.length ? 'De este grupo' : 'Contactos en Nexus Chat'}</p>}
            {!!matches.length && i === matches.length && <p>Contactos en Nexus Chat</p>}
            <button className="gp-row" onClick={() => toggle(id)} aria-pressed={selected.includes(id)}>
              <img loading="lazy" src={avatar(directory.get(id)?.foto)} alt="" />
              <span>{name(id)}</span>
              {!choosing && <i>{selected.includes(id) && <Check />}</i>}
            </button>
          </div>
        ))}
        {!ids.length && <p>No hay contactos disponibles.</p>}
      </main>
      {!dialog && error && <p role="alert">{error}</p>}
      {!choosing && (
        <button
          className="gp-next"
          disabled={!selected.length}
          aria-label="Continuar"
          onClick={() => {
            fail('');
            open(similar ? 'name' : 'add');
          }}
        >
          <ArrowRight />
        </button>
      )}
      {dialog === 'discard' && (
        <SettingsDialog
          title="¿Quieres descartar el grupo?"
          onClose={dismiss}
          actions={
            <>
              <button onClick={dismiss}>Cancelar</button>
              <button onClick={close}>Descartar grupo</button>
            </>
          }
        >
          <p>Tus cambios no se guardarán si sales antes de crear el grupo.</p>
        </SettingsDialog>
      )}
      {dialog === 'name' && (
        <ProfileField
          kind="title"
          initial={chat.title || ''}
          save={submit}
          busy={busy}
          error={error}
          close={dismiss}
        />
      )}
      {dialog === 'add' && (
        <SettingsDialog
          title="Añadir miembros"
          onClose={dismiss}
          actions={
            <>
              <button disabled={busy} onClick={dismiss}>
                Cancelar
              </button>
              <button disabled={busy} onClick={() => void submit()}>
                Añadir
              </button>
            </>
          }
        >
          <p>{selected.map(name).join(', ')}</p>
          {canShare && (
            <label>
              Historial para nuevos miembros
              <select value={history} onChange={(e) => amount(Number(e.target.value))}>
                {[0, 25, 50, 75, 100].map((n) => (
                  <option key={n} value={n}>
                    {n ? 'Hasta ' + n + ' mensajes anteriores' : 'Solo mensajes nuevos'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
        </SettingsDialog>
      )}
    </section>,
    document.body,
  );
}
