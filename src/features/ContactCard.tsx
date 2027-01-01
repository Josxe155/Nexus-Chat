import {
  MoreVertical,
  ChevronRight,
  Image as Photo,
  Ban,
  ThumbsDown,
  LockKeyhole,
  CircleMinus,
  UserPlus,
  FileImage,
} from 'lucide-react';
import { useContactNumbers } from './contacts';
import { lastSeenLabel } from './presence';
import useServerClock from './useServerClock';
import { copyText } from './copyText';
import { updateGroup } from './groupService';
import { useRestrictionRevision } from './chatRestrictions';
import { createPortal } from 'react-dom';
import './contact-card.css';
import { OfferButton } from './PhoneOptions';
import { liveMessages } from './liveMessages';
import { isChatRestricted } from './chatRestrictions';
import PhoneNewGroup from './PhoneNewGroup';
import { searchKey } from './phoneInboxModel';
import { useEffect, useState, useLayoutEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowDownWideNarrow,
  Bell,
  Bookmark,
  Check,
  Clock,
  FileText,
  Headphones,
  Heart,
  ListPlus,
  Lock,
  Phone,
  Search,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { doc, updateDoc, collection, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import type { Chat, Message, UserProfile } from '../types';
import { avatar } from './avatar';
import { usePersonal, visibleMessage } from './PersonalState';
import { isOneTimeMedia } from './viewOnce';
import { openMediaDB, removeLoadedChatMedia, localMediaKeys } from './mediaCache';
import { SettingsDialog } from './MobileSettingsControls';
import { useMobileBack } from './useMobileBack';
import EncryptionPanel from './EncryptionPanel';
import RichText from './RichText';
import ContactAlertsPage from './ContactAlertsPage';
const size = (bytes: number) =>
  bytes < 1024
    ? bytes + ' B'
    : bytes >= 1048576
      ? (bytes / 1048576).toFixed(1) + ' MB'
      : Math.round(bytes / 1024) + ' kB';
export default function ContactCard({
  chat,
  user,
  person,
  users,
  chats,
  messages,
  name,
  photo,
  onClose,
  onFiles,
  onEdit,
  onCall,
  onAction,
  urls = {},
  preview,
}: {
  chat: Chat;
  user: UserProfile;
  person?: Partial<UserProfile>;
  users: UserProfile[];
  chats: Chat[];
  messages: Message[];
  name: string;
  photo: string;
  onClose: () => void;
  onFiles: () => void;
  onEdit: () => void;
  onCall: (video: boolean) => void;
  onAction: (action: string) => void;
  urls?: Record<string, string>;
  preview?: (id: string) => void;
}) {
  const [compact, collapse] = useState(false),
    [layer, show] = useState<'options' | 'photo' | 'gallery' | 'groups' | 'restrict' | 'contact'>(),
    [adding, add] = useState<Chat>();
  const numbers = useContactNumbers(user.uid),
    now = useServerClock(30000);
  useRestrictionRevision();
  useMobileBack(
    !!layer,
    () => {
      if (!busy) {
        if (adding) add(undefined);
        else show(undefined);
      }
    },
    72,
  );
  const [keptRecords, setKeptRecords] = useState<Message[] | null>(null);
  const [page, setPage] = useState('info'),
    [sort, setSort] = useState('size'),
    [sortOpen, setSortOpen] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [cached, setCached] = useState<Map<string, number>>(new Map()),
    [search, setSearch] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const personal = usePersonal(),
    muted = (personal.conversations[chat.id]?.mutedUntil || 0) > Date.now(),
    favorite = !!personal.conversations[chat.id]?.favorite;
  const scroll = useRef<HTMLDivElement>(null),
    offset = useRef(0);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const contactId = person?.uid;
  const saved = !!contactId && (user.privacy?.contactIds?.includes(contactId) || !!numbers[contactId]);
  const canGroup =
    contactId && contactId !== user.uid && saved && !user.privacy?.blockedIds?.includes(contactId);
  const restricted = isChatRestricted(user.uid, chat.id);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    el.scrollTop = page === 'info' ? offset.current : 0;
    collapse(el.scrollTop > 128);
  }, [page]);
  const media = messages.filter(
    (m) =>
      !m.deletedAt &&
      visibleMessage(m, personal.conversations[chat.id], personal.flags) &&
      !isOneTimeMedia(m) &&
      (!m.expiresAt || m.expiresAt > Date.now()) &&
      ['image', 'video', 'audio', 'video-note', 'document', 'sticker'].includes(m.type),
  );
  const kept = (keptRecords || messages).filter(
    (m) =>
      m.keptBy &&
      visibleMessage(m, personal.conversations[chat.id], personal.flags) &&
      !m.deletedAt &&
      !isOneTimeMedia(m) &&
      (!m.expiresAt || m.expiresAt > now) &&
      searchKey(String(m.content || '')).includes(searchKey(search)),
  );
  const groups = chats.filter(
    (c) =>
      c.kind === 'group' &&
      c.participants.includes(user.uid) &&
      !!person?.uid &&
      c.participants.includes(person.uid),
  );
  const local = media.flatMap((m) => {
    const bytes = localMediaKeys(m).reduce((sum, key) => sum + (cached.get(key) || 0), 0);
    return bytes ? [{ ...m, fileSize: bytes }] : [];
  });
  const keys = JSON.stringify([...new Set(media.flatMap(localMediaKeys))]);
  const total = local.reduce((sum, m) => sum + (m.fileSize || 0), 0);
  const number = contactId ? numbers[contactId] : '';
  const blocked = !!contactId && user.privacy?.blockedIds?.includes(contactId);
  const presence =
    blocked || contactId === user.uid
      ? ''
      : person?.online
        ? 'en línea'
        : person?.lastSeen
          ? lastSeenLabel(person.lastSeen, now, true)
          : '';
  const candidates = chats.filter(
    (c) =>
      c.kind === 'group' &&
      c.participants.includes(user.uid) &&
      contactId &&
      !c.participants.includes(contactId) &&
      c.participants.length < 100 &&
      (c.admins?.includes(user.uid) || c.membersCanAdd),
  );
  const pictures = media.filter((m) => m.type === 'image' && urls[m.id]).slice(-4);
  async function share() {
    show(undefined);
    const text = [person?.nombre || name, person?.username ? '@' + person.username : '']
      .filter(Boolean)
      .join(' · ');
    try {
      if (navigator.share) await navigator.share({ title: 'Contacto de Nexus Chat', text });
      else {
        await copyText(text);
        setError('Contacto copiado.');
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError('No se pudo compartir el contacto.');
    }
  }
  const restrict = () => {
    show(undefined);
    onClose();
    onAction('restrict');
  };

  const chosen = local.filter((m) => selected.includes(m.id));
  const sorted = [...local].sort((a, b) =>
    sort === 'size'
      ? (b.fileSize || 0) - (a.fileSize || 0)
      : sort === 'recent'
        ? b.timestamp - a.timestamp
        : a.timestamp - b.timestamp,
  );
  useEffect(() => {
    if (page !== 'kept') return;
    setKeptRecords(null);
    return onSnapshot(
      liveMessages(
        collection(db, 'chats', chat.id, 'messages'),
        where('timestamp', '>=', chat.historyStartsAt?.[user.uid] || 0),
        where('keptBy', '>', ''),
        orderBy('timestamp', 'desc'),
      ),
      (snapshot) =>
        setKeptRecords(
          snapshot.docs.map((record) => ({ ...record.data(), id: record.id, chatId: chat.id }) as Message),
        ),
      () => setError('No se pudieron consultar todos los mensajes conservados.'),
    );
  }, [page, chat.id]);
  useEffect(() => {
    let active = true;
    const ids: string[] = JSON.parse(keys);
    if (!ids.length) {
      setCached(new Map());
      return;
    }
    async function measure() {
      const db = await openMediaDB(user.uid);
      try {
        const found = new Map<string, number>();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('files'),
            store = tx.objectStore('files');
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(Error());
          for (const key of ids) {
            const read = store.get(key);
            read.onsuccess = () => {
              if (read.result instanceof Blob) found.set(key, read.result.size);
            };
          }
        });
        if (active) setCached(found);
      } finally {
        db.close();
      }
    }
    void measure().catch(() => {
      if (active && page === 'storage') setError('No se pudo consultar el almacenamiento local.');
    });
    return () => {
      active = false;
    };
  }, [page, user.uid, keys]);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 3000);
    return () => clearTimeout(timer);
  }, [error]);
  const back = () => {
    if (busy) return;
    if (selected.length) {
      setSelected([]);
      return;
    }
    if (page === 'info') onClose();
    else {
      setError('');
      setSearch('');
      setPage(page === 'kept' ? 'temporary' : 'info');
    }
  };
  useMobileBack(page !== 'info' && !sortOpen && !confirmRemoval, back, 65);
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      setError('No se pudo guardar el cambio. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };
  const row = (label: string, Icon: any, action: () => void, detail?: string, danger = false) => (
    <button type="button" className={'cc-row' + (danger ? ' cc-danger' : '')} onClick={action}>
      <Icon aria-hidden="true" />
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
    </button>
  );
  if (page === 'group' && canGroup)
    return (
      <PhoneNewGroup
        user={user}
        users={users}
        chats={chats}
        initialMember={contactId}
        onBack={back}
        onCreated={(id) => {
          onClose();
          window.dispatchEvent(new CustomEvent('nexus:select-chat', { detail: id }));
        }}
      />
    );
  const titles: Record<string, string> = {
    info: 'Info. del contacto',
    notifications: 'Notificaciones',
    kept: 'Mensajes conservados',
    security: 'Cifrado',
    temporary: 'Mensajes temporales',
    limited: 'Chat limitado',
    storage: name,
  };
  return (
    <aside
      data-page={page}
      data-compact={compact}
      className="nexus-contact-card"
      role="dialog"
      aria-modal="true"
      aria-label={titles[page]}
    >
      <header>
        <button
          type="button"
          aria-label={
            page === 'info'
              ? 'Cerrar contacto'
              : selected.length
                ? 'Cancelar selección'
                : 'Volver a información del contacto'
          }
          onClick={back}
        >
          <ArrowLeft />
        </button>
        {page === 'info' && compact && <img className="cc-mini" src={photo} alt="" />}
        <h2>
          {page === 'info'
            ? compact
              ? name
              : ''
            : page === 'storage' && selected.length
              ? selected.length
              : titles[page]}
          {page === 'storage' && (
            <small>
              {size(
                (selected.length ? local.filter((m) => selected.includes(m.id)) : local).reduce(
                  (sum, m) => sum + (m.fileSize || 0),
                  0,
                ),
              )}
            </small>
          )}
        </h2>
        {page === 'info' ? (
          <button
            aria-label="Más opciones del contacto"
            aria-expanded={layer === 'options'}
            onClick={() => show('options')}
          >
            <MoreVertical />
          </button>
        ) : page === 'storage' ? (
          selected.length ? (
            <button
              aria-label="Eliminar copias locales seleccionadas"
              disabled={!chosen.length || busy}
              onClick={() => setConfirmRemoval(true)}
            >
              <Trash2 />
            </button>
          ) : (
            <button aria-label="Ordenar archivos" onClick={() => setSortOpen(true)}>
              <ArrowDownWideNarrow />
            </button>
          )
        ) : null}
      </header>
      <div
        className="cc-scroll"
        ref={scroll}
        onScroll={(e) => {
          if (page === 'info') {
            offset.current = e.currentTarget.scrollTop;
            collapse(offset.current > 128);
          }
        }}
      >
        {page === 'kept' && (
          <label className="cc-search">
            <Search size={20} />
            <input
              type="search"
              placeholder="Buscar en conservados"
              aria-label="Buscar mensajes conservados"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        )}

        {page === 'info' && (
          <>
            <div className="pc-head">
              <button aria-label="Ampliar foto del contacto" onClick={() => show('photo')}>
                <img src={photo} alt="Foto del contacto" />
              </button>
              <h2>{name}</h2>
              {(number || person?.username) && <p>{number || '@' + person?.username}</p>}
              {presence && <small>{presence}</small>}
              <div className="pc-tools">
                <button onClick={() => onCall(false)}>
                  <span>
                    <Phone />
                  </span>
                  Llamar
                </button>
                <button onClick={() => onCall(true)}>
                  <span>
                    <Video />
                  </span>
                  Video
                </button>
                <button onClick={() => onAction('search')}>
                  <span>
                    <Search />
                  </span>
                  Buscar
                </button>
              </div>
            </div>
            {person?.bio && (!person.bioExpiresAt || person.bioExpiresAt > now) && (
              <section className="pc-bio">
                <RichText text={person.bio} />
              </section>
            )}
            <section className="pc-assets">
              <button className="pc-media" onClick={onFiles}>
                <span>Archivos multimedia, enlaces y documentos</span>
                {media.length.toLocaleString('es')}
                <ChevronRight />
              </button>
              {!!pictures.length && (
                <div className="pc-images">
                  {pictures.map((m) => (
                    <button key={m.id} onClick={() => (preview ? preview(m.id) : onFiles())}>
                      <img src={urls[m.id]} alt="Abrir imagen compartida" />
                    </button>
                  ))}
                </div>
              )}
              {row('Administrar almacenamiento', FileImage, () => setPage('storage'), size(total))}
              {row('Notificaciones', Bell, () => setPage('notifications'), muted ? 'Silenciadas' : undefined)}
              {row('Visibilidad de archivos multimedia', Photo, () => show('gallery'))}
            </section>
            <section>
              {row(
                'Cifrado',
                Lock,
                () => setPage('security'),
                chat.e2ee === 'v1'
                  ? 'Los mensajes están cifrados de extremo a extremo. Toca para verificarlo.'
                  : 'Consultar la seguridad de esta conversación',
              )}
              {row(
                'Mensajes temporales',
                Clock,
                () => setPage('temporary'),
                (
                  {
                    0: 'Desactivados',
                    86400000: '24 horas',
                    604800000: '7 días',
                    7776000000: '90 días',
                  } as any
                )[chat.disappearingMs || 0],
              )}
              <button
                className="cc-row"
                role="switch"
                aria-checked={restricted}
                onClick={() => (!restricted && chat.archived?.[user.uid] ? show('restrict') : restrict())}
              >
                <LockKeyhole />
                <span>
                  Restringir chat<small>Restringe y oculta este chat en este dispositivo.</small>
                </span>
                <i className="pc-switch" />
              </button>
              <OfferButton kind="limited" />
            </section>
            {contactId && contactId !== user.uid && (
              <section className="pc-groups">
                <h3>
                  {groups.length
                    ? groups.length + (groups.length === 1 ? ' grupo en común' : ' grupos en común')
                    : 'No hay grupos en común'}
                </h3>
                {canGroup && row('Crear grupo con ' + name, Users, () => setPage('group'))}
                {!blocked &&
                  row(
                    'Añadir a grupos',
                    UserPlus,
                    () => show('groups'),
                    'Añade este contacto a los grupos a los que perteneces.',
                  )}
                {groups.map((group) => (
                  <button
                    type="button"
                    className="cc-common-group"
                    key={group.id}
                    onClick={() => {
                      onClose();
                      window.dispatchEvent(new CustomEvent('nexus:select-chat', { detail: group.id }));
                    }}
                  >
                    <img src={avatar(group.photoURL)} alt="Foto del grupo" />
                    <span>
                      <strong>{group.title || 'Grupo Nexus'}</strong>
                      <small>
                        {group.participants
                          .map((uid) =>
                            uid === user.uid ? 'Tú' : users.find((u) => u.uid === uid)?.nombre || 'Contacto',
                          )
                          .join(', ')}
                      </small>
                    </span>
                  </button>
                ))}
              </section>
            )}
            <section>
              {row(favorite ? 'Quitar de Favoritos' : 'Añadir a Favoritos', Heart, () =>
                onAction('favorite'),
              )}
              {row('Añadir a la lista', ListPlus, () => onAction('lists'))}
            </section>
            <section>
              {row('Vaciar chat', CircleMinus, () => onAction('clear'), undefined, true)}
              {contactId && contactId !== user.uid && (
                <>
                  {row(
                    (blocked ? 'Desbloquear a ' : 'Bloquear a ') + name,
                    Ban,
                    () => onAction('block'),
                    undefined,
                    !blocked,
                  )}
                  {row('Reportar a ' + name, ThumbsDown, () => onAction('report'), undefined, true)}
                </>
              )}
            </section>
          </>
        )}
        {page === 'storage' && (
          <>
            {sorted.length > 0 && (
              <div className="cc-storage-toolbar">
                <strong>
                  {sort === 'size' ? 'TAMAÑO' : sort === 'recent' ? 'MÁS RECIENTE' : 'MÁS ANTIGUO'}
                </strong>
                <label>
                  Seleccionar todos
                  <input
                    type="checkbox"
                    checked={!!sorted.length && selected.length === sorted.length}
                    onChange={(e) => setSelected(e.target.checked ? sorted.map((m) => m.id) : [])}
                  />
                </label>
              </div>
            )}
            <div className="cc-storage-grid">
              {sorted.map((m) => (
                <button
                  key={m.id}
                  aria-label={'Seleccionar ' + (m.fileName || m.type) + ' ' + size(m.fileSize || 0)}
                  aria-pressed={selected.includes(m.id)}
                  className={m.type === 'audio' ? 'cc-audio' : ''}
                  onClick={() =>
                    setSelected((ids) =>
                      ids.includes(m.id) ? ids.filter((id) => id !== m.id) : [...ids, m.id],
                    )
                  }
                >
                  <small>{size(m.fileSize || 0)}</small>
                  {selected.includes(m.id) ? <Check /> : m.type === 'audio' ? <Headphones /> : <FileText />}
                </button>
              ))}
            </div>
            {!sorted.length && (
              <p className="cc-note">No hay copias locales en los mensajes cargados de este chat.</p>
            )}
          </>
        )}
        {page === 'kept' &&
          (kept.length ? (
            <>
              <p className="cc-kept-intro">
                Estos mensajes permanecerán en el chat y todos los participantes podrán verlos.
              </p>
              {kept.map((m) => (
                <article className="cc-kept-message" key={m.id}>
                  <strong>
                    {m.senderId === user.uid
                      ? 'Tú'
                      : users.find((u) => u.uid === m.senderId)?.nombre || 'Contacto'}{' '}
                    ▸ {name}
                  </strong>
                  <div>
                    <RichText text={m.content} />
                    <Bookmark size={14} />
                    <time>
                      {new Date(m.timestamp).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <div className="cc-kept-empty">
              <Bookmark />
              <p role="status">
                {search.trim()
                  ? 'No se encontraron mensajes.'
                  : 'Mantén pulsado un mensaje temporal y elige conservarlo para que siga en el chat.'}
              </p>
            </div>
          ))}
        {page === 'security' && (
          <>
            <EncryptionPanel user={user} chat={chat} users={users} />
            <OfferButton kind="verify" />
          </>
        )}
        {page === 'temporary' && (
          <>
            <div className="cc-temporary-intro">
              <Clock />
              <h3>Activa los mensajes temporales en este chat</h3>
              <p>
                Los mensajes nuevos en este chat desaparecerán para todos los participantes después de
                transcurrido el tiempo seleccionado, a menos que se use la opción para conservarlos.
              </p>
            </div>
            <section>
              <h3>Duración de los mensajes</h3>
              {[
                [86400000, '24 horas'],
                [604800000, '7 días'],
                [7776000000, '90 días'],
                [0, 'Desactivada'],
              ].map(([value, label]) => (
                <label className="cc-radio" key={value}>
                  <input
                    type="radio"
                    name="contact-duration"
                    disabled={busy}
                    checked={(chat.disappearingMs || 0) === value}
                    onChange={() =>
                      void run(() => updateDoc(doc(db, 'chats', chat.id), { disappearingMs: value }))
                    }
                  />
                  {label}
                </label>
              ))}
              {row('Mensajes conservados', Bookmark, () => setPage('kept'))}
            </section>
          </>
        )}
        {page === 'notifications' && (
          <ContactAlertsPage uid={user.uid} id={chat.id} contact={contactId} muted={muted} />
        )}
        {confirmRemoval && (
          <SettingsDialog
            title="¿Eliminar las copias locales?"
            onClose={() => {
              if (!busy) setConfirmRemoval(false);
            }}
            actions={
              <>
                <button disabled={busy} onClick={() => setConfirmRemoval(false)}>
                  Cancelar
                </button>
                <button
                  className="cc-delete"
                  disabled={busy || !chosen.length}
                  onClick={() =>
                    void run(async () => {
                      try {
                        await removeLoadedChatMedia(user.uid, chosen);
                        const keys = new Set(chosen.flatMap(localMediaKeys));
                        setCached((prev) => new Map([...prev].filter(([key]) => !keys.has(key))));
                        setSelected([]);
                      } finally {
                        setConfirmRemoval(false);
                      }
                    })
                  }
                >
                  Eliminar
                </button>
              </>
            }
          >
            <p>
              Se quitarán las copias de {chosen.length} {chosen.length === 1 ? 'mensaje' : 'mensajes'} de este
              navegador. Los mensajes y la galería del dispositivo se conservarán. Es posible que no puedas
              volver a descargar los archivos.
            </p>
          </SettingsDialog>
        )}
        {error && (
          <p role="alert" className="cc-note">
            {error}
          </p>
        )}
      </div>
      {sortOpen && (
        <SettingsDialog
          title="Ordenar por"
          className="cc-sort-sheet"
          onClose={() => setSortOpen(false)}
          actions={null}
        >
          {[
            ['recent', 'Más reciente'],
            ['old', 'Más antiguo'],
            ['size', 'Más grande'],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => {
                setSort(value);
                setSortOpen(false);
              }}
            >
              {label}
              {sort === value && <Check />}
            </button>
          ))}
        </SettingsDialog>
      )}{' '}
      {layer === 'options' && (
        <>
          <button className="pc-mask" aria-label="Cerrar menú" onClick={() => show(undefined)} />
          <div className="pc-pop" role="menu">
            <button role="menuitem" onClick={() => void share()}>
              Compartir
            </button>
            {contactId && contactId !== user.uid && users.some((u) => u.uid === contactId) && (
              <button
                role="menuitem"
                onClick={() => {
                  show(undefined);
                  onEdit();
                }}
              >
                {saved ? 'Editar' : 'Añadir a contactos'}
              </button>
            )}
            {number && (
              <button role="menuitem" onClick={() => show('contact')}>
                Ver en la libreta de contactos
              </button>
            )}
            <button
              role="menuitem"
              onClick={() => {
                show(undefined);
                setPage('security');
              }}
            >
              Verificar código de seguridad
            </button>
          </div>
        </>
      )}
      {layer === 'contact' && (
        <SettingsDialog
          title={name}
          onClose={() => show(undefined)}
          actions={<button onClick={() => show(undefined)}>Cerrar</button>}
        >
          <p>{number}</p>
          {person?.username && <p>@{person.username}</p>}
        </SettingsDialog>
      )}
      {layer === 'photo' &&
        createPortal(
          <section className="pc-lightbox" role="dialog" aria-label="Foto del contacto">
            <header>
              <button aria-label="Volver" onClick={() => show(undefined)}>
                <ArrowLeft />
              </button>
              {name}
            </header>
            <img src={photo} alt={name} />
          </section>,
          document.body,
        )}
      {layer === 'gallery' && (
        <SettingsDialog
          title="Visibilidad de archivos multimedia"
          onClose={() => show(undefined)}
          actions={<button onClick={() => show(undefined)}>Aceptar</button>}
        >
          <p>
            El navegador no puede guardar automáticamente los archivos de este chat en la galería del
            teléfono. Puedes descargar cada archivo desde la sección multimedia.
          </p>
        </SettingsDialog>
      )}
      {layer === 'restrict' && (
        <SettingsDialog
          title="¿Restringir este chat archivado?"
          onClose={() => show(undefined)}
          actions={
            <>
              <button onClick={() => show(undefined)}>Cancelar</button>
              <button onClick={restrict}>Continuar</button>
            </>
          }
        />
      )}
      {layer === 'groups' && (
        <SettingsDialog
          title={adding ? '¿Añadir a ' + name + ' a ' + adding.title + '?' : 'Añadir a grupos'}
          onClose={() => {
            if (!busy) {
              add(undefined);
              show(undefined);
            }
          }}
          actions={
            <>
              <button
                disabled={busy}
                onClick={() => {
                  if (adding) add(undefined);
                  else show(undefined);
                }}
              >
                Cancelar
              </button>
              {adding && contactId && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await updateGroup(
                        adding,
                        user,
                        { participants: [...adding.participants, contactId] },
                        0,
                        true,
                      );
                      add(undefined);
                      show(undefined);
                    })
                  }
                >
                  Añadir
                </button>
              )}
            </>
          }
        >
          {!adding &&
            (candidates.length ? (
              candidates.map((c) => (
                <button className="pc-candidate" key={c.id} onClick={() => add(c)}>
                  <img src={avatar(c.photoURL)} alt="" />
                  {c.title}
                </button>
              ))
            ) : (
              <p>No hay grupos disponibles en los que puedas añadir a este contacto.</p>
            ))}
          {error && <p role="alert">{error}</p>}
        </SettingsDialog>
      )}
    </aside>
  );
}
