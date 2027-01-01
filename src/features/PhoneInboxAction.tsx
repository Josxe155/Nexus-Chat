import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronRight, Heart, Plus, X } from 'lucide-react';
import type { Chat, UserProfile } from '../types';
import { useMobileBack } from './useMobileBack';
import { usePersonal, changeConversation } from './PersonalState';
import { setContactBlocked } from './contactBlocking';
import { leaveGroup } from './groupService';
import {
  periods,
  muteDeadline,
  mediaNames,
  chooseEntries,
  type Entry,
  type ChatList,
  type MediaType,
} from './inboxActionsModel';
import { reviewEntries, clearSelected, checkAccount, saveLists } from './inboxActionStore';
import '../interface/inbox-action.css';

export type InboxPrompt = {
  kind: 'mute' | 'remove' | 'clear' | 'new-list' | 'leave' | 'block';
  chats: Chat[];
};
type Props = {
  onUserChange?: (user: UserProfile) => void;
  request: InboxPrompt;
  user: UserProfile;
  users: UserProfile[];
  lists: ChatList[];
  onDelete: (id: string) => void | Promise<void>;
  close: (done: boolean) => void;
};
const types = Object.keys(mediaNames) as MediaType[];
const amount = (items: Entry[]) => {
  const bytes = items.reduce((sum, v) => sum + v.size, 0);
  return bytes >= 1048576
    ? (bytes / 1048576).toLocaleString('es', { maximumFractionDigits: 1 }) + ' MB'
    : bytes
      ? Math.ceil(bytes / 1024) + ' KB'
      : String(items.length);
};
export default function PhoneInboxAction({
  request,
  user,
  users,
  lists,
  onDelete,
  close,
  onUserChange,
}: Props) {
  const { kind, chats } = request,
    chat = chats[0],
    uid = user.uid,
    personal = usePersonal();
  const dialog = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [period, setPeriod] = useState(0);
  const [detail, setDetail] = useState(false),
    [changes, setChanges] = useState<Record<string, boolean>>({}),
    [favorite, setFavorite] = useState<boolean>(),
    [name, setName] = useState('');
  const [items, setItems] = useState<Entry[]>(),
    [retry, setRetry] = useState(0),
    [stars, setStars] = useState(false),
    [selected, setSelected] = useState<MediaType[]>(types);
  const [exit, setExit] = useState(kind === 'leave'),
    [successor, setSuccessor] = useState('');
  const group = chats.length === 1 && chat.kind === 'group',
    needAdmin = exit && chat.participants.length > 1 && !(chat.admins || []).some((id) => id !== uid);
  const sheet = kind === 'new-list' || kind === 'clear';
  const back = () => {
    if (lock.current) return;
    if (detail) {
      setDetail(false);
      setError('');
      return;
    }
    close(false);
  };
  useMobileBack(true, back, 130);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const snapshot = useRef(personal);
  snapshot.current = personal;
  useEffect(() => {
    if (kind !== 'clear' || !personal.loaded) return;
    const controller = new AbortController(),
      state = snapshot.current;
    setItems(undefined);
    setError('');
    reviewEntries(uid, chat, state.conversations[chat.id] || {}, state.flags, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setItems(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('No se pudo revisar el historial. Comprueba la conexión e inténtalo de nuevo.');
      });
    return () => controller.abort();
  }, [uid, chat, kind, personal.loaded, retry]);
  const run = async (task: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      checkAccount(uid);
      await task();
      close(true);
    } catch (e) {
      setError(
        e instanceof Error && !('code' in e)
          ? e.message
          : 'No se pudo completar la acción. Revisa la conexión y vuelve a intentarlo.',
      );
      lock.current = false;
      setBusy(false);
    }
  };
  const leave = (remove: boolean) =>
    run(async () => {
      await leaveGroup(chat, user, successor, remove);
      window.dispatchEvent(new Event('nexus:close-chat'));
    });
  const remove = () =>
    exit
      ? leave(true)
      : run(async () => {
          for (const c of chats) {
            checkAccount(uid);
            await onDelete(c.id);
          }
        });
  const eligible = chooseEntries(items || [], null, stars);
  const files = chooseEntries(eligible, types, true);
  const targets = detail ? chooseEntries(files, selected, true) : eligible;
  const peer = chat.participants.find((id) => id !== uid),
    blocked = !!peer && user.privacy?.blockedIds?.includes(peer);
  const blockLabel = blocked ? 'Desbloquear' : 'Bloquear';
  const title =
    kind === 'block'
      ? '¿' + blockLabel + ' a ' + (users.find((u) => u.uid === peer)?.nombre || 'este contacto') + '?'
      : kind === 'mute'
        ? 'Silenciar notificaciones de mensajes'
        : kind === 'clear'
          ? 'Vaciar chat'
          : kind === 'new-list'
            ? detail
              ? 'Nueva lista'
              : 'Selecciona una lista'
            : kind === 'leave'
              ? '¿Quieres salir de «' + (chat.title || 'Grupo') + '»?'
              : group
                ? '¿Deseas eliminar este grupo?'
                : chats.length === 1
                  ? '¿Quieres eliminar este chat?'
                  : '¿Quieres eliminar ' + chats.length + ' chats?';
  const cancel = (
    <button type="button" onClick={back}>
      Cancelar
    </button>
  );
  const administrator = needAdmin && (
    <label className="ia-admin">
      Nuevo administrador
      <select value={successor} onChange={(e) => setSuccessor(e.target.value)}>
        <option value="">Elige una persona</option>
        {chat.participants
          .filter((id) => id !== uid)
          .map((id, i) => (
            <option value={id} key={id}>
              {users.find((p) => p.uid === id)?.nombre || 'Miembro ' + (i + 1)}
            </option>
          ))}
      </select>
    </label>
  );
  return createPortal(
    <dialog
      ref={dialog}
      className="ia-prompt"
      data-sheet={sheet}
      aria-labelledby="ia-title"
      aria-busy={busy}
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) back();
      }}
    >
      <fieldset disabled={busy}>
        <header>
          {sheet && (
            <button type="button" aria-label={detail ? 'Volver' : 'Cerrar'} onClick={back}>
              {detail ? <ArrowLeft /> : <X />}
            </button>
          )}
          <h2 id="ia-title">{title}</h2>
        </header>
        {kind === 'block' && (
          <>
            <p>
              {blocked
                ? 'Este contacto podrá volver a enviarte mensajes.'
                : 'Este contacto no podrá enviarte mensajes directos. Puedes desbloquearlo más adelante.'}
            </p>
            <footer>
              {cancel}
              <button
                onClick={() =>
                  void run(async () => {
                    if (!peer || group || chat.kind === 'channel') throw Error('Elige un contacto.');
                    const updated = await setContactBlocked(user, peer, !blocked, chat.id);
                    onUserChange?.(updated);
                  })
                }
              >
                {blockLabel}
              </button>
            </footer>
          </>
        )}
        {kind === 'mute' && (
          <>
            <p>
              Los demás participantes no sabrán que silenciaste{' '}
              {chats.length === 1 ? 'este chat' : 'estos chats'}.
            </p>
            {periods.map(([label], i) => (
              <label key={label}>
                <input type="radio" name="duration" checked={period === i} onChange={() => setPeriod(i)} />
                {label}
              </label>
            ))}
            <footer>
              {cancel}
              <button
                onClick={() =>
                  void run(async () => {
                    const mutedUntil = muteDeadline(period, Date.now());
                    for (const c of chats) {
                      checkAccount(uid);
                      await changeConversation(uid, c.id, { mutedUntil });
                    }
                  })
                }
              >
                Aceptar
              </button>
            </footer>
          </>
        )}
        {kind === 'remove' && (
          <>
            <p>El historial se eliminará solo para ti. Los demás conservarán sus mensajes.</p>
            {group && (
              <label>
                <input type="checkbox" checked={exit} onChange={(e) => setExit(e.target.checked)} />
                También abandonar el grupo
              </label>
            )}
            {exit && chat.participants.length === 1 && <p>Si sales, se eliminará el grupo porque eres su último miembro.</p>}
            {administrator}
            <footer>
              {cancel}
              <button disabled={needAdmin && !successor} onClick={() => void remove()}>
                {group ? 'Eliminar grupo' : chats.length === 1 ? 'Eliminar' : 'Eliminar todos'}
              </button>
            </footer>
          </>
        )}
        {kind === 'leave' && (
          <>
            <p>Dejarás de recibir mensajes y de tener acceso a los archivos del grupo.</p>
            {exit && chat.participants.length === 1 && <p>Si sales, se eliminará el grupo porque eres su último miembro.</p>}
            {administrator}
            <footer className="ia-column">
              <button disabled={needAdmin && !successor} onClick={() => void leave(false)}>
                Abandonar el grupo
              </button>
              {cancel}
              <button
                className="ia-danger"
                disabled={needAdmin && !successor}
                onClick={() => void leave(true)}
              >
                Salir y eliminar para mí
              </button>
            </footer>
          </>
        )}
        {kind === 'new-list' && (
          <>
            {detail ? (
              <input
                type="text"
                autoFocus
                aria-label="Nombre de la lista"
                placeholder="Nombre de la lista"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            ) : (
              <>
                <button className="ia-add" onClick={() => setDetail(true)}>
                  <Plus />
                  Nueva lista
                </button>
                <label>
                  <Heart />
                  Favoritos
                  <input
                    className="ia-end"
                    type="checkbox"
                    checked={favorite ?? !!personal.conversations[chat.id]?.favorite}
                    onChange={(e) => setFavorite(e.target.checked)}
                  />
                </label>
                {lists.map((l) => (
                  <label key={l.id}>
                    {l.name}
                    <input
                      className="ia-end"
                      type="checkbox"
                      checked={changes[l.id] ?? l.chats.includes(chat.id)}
                      onChange={(e) => setChanges({ ...changes, [l.id]: e.target.checked })}
                    />
                  </label>
                ))}
              </>
            )}
            <button
              className="ia-primary"
              disabled={detail && !name.trim()}
              onClick={() =>
                void run(() => saveLists(uid, chat.id, changes, favorite, detail ? name.trim() : ''))
              }
            >
              {detail ? 'Crear y añadir' : 'OK'}
            </button>
          </>
        )}
        {kind === 'clear' && (
          <>
            {!items ? (
              error || personal.error ? (
                <button className="ia-add" onClick={() => setRetry((i) => i + 1)}>
                  Reintentar
                </button>
              ) : (
                <div role="status" aria-label="Revisando mensajes" className="ia-spin" />
              )
            ) : !items.length ? (
              <p>No hay mensajes para vaciar.</p>
            ) : (
              <>
                {!detail ? (
                  <>
                    <label>
                      <input type="radio" checked readOnly />
                      Todos los mensajes ({eligible.length})
                    </label>
                    <button className="ia-files" disabled={!files.length} onClick={() => setDetail(true)}>
                      <i />
                      Solo los archivos multimedia ({amount(files)})<ChevronRight />
                    </button>
                  </>
                ) : (
                  types.map((type) => {
                    const rows = files.filter((v) => v.type === type);
                    if (!rows.length) return null;
                    return (
                      <label key={type}>
                        <input
                          type="checkbox"
                          checked={selected.includes(type)}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked ? [...selected, type] : selected.filter((t) => t !== type),
                            )
                          }
                        />
                        {mediaNames[type]}
                        <small>{amount(rows)}</small>
                      </label>
                    );
                  })
                )}
                <hr />
                <label>
                  <input type="checkbox" checked={stars} onChange={(e) => setStars(e.target.checked)} />
                  Incluir {detail ? 'archivos destacados' : 'mensajes destacados'}
                </label>
                <p>
                  Se quitarán solo de tu historial de Nexus. Los archivos guardados en el dispositivo se
                  conservarán.
                </p>
                <button
                  className="ia-primary ia-danger"
                  disabled={!targets.length}
                  onClick={() => void run(() => clearSelected(uid, chat.id, targets, stars, !detail))}
                >
                  {detail ? 'Quitar archivos' : 'Vaciar chat'} ({targets.length})
                </button>
              </>
            )}
          </>
        )}
        {busy && <div role="status" aria-label="Guardando" className="ia-spin" />}
        {(error || (kind === 'clear' && personal.error)) && <p role="alert">{error || personal.error}</p>}
      </fieldset>
    </dialog>,
    document.body,
  );
}
