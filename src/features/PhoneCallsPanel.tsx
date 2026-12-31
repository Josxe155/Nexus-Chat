import { setContactBlocked } from './contactBlocking';
import { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Copy,
  Grip,
  Heart,
  Info,
  Link2,
  MessageSquare,
  MoreVertical,
  Phone,
  QrCode,
  Search,
  Send,
  Share2,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  setDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Chat, UserProfile } from '../types';
import { usePersonal, changeConversation } from './PersonalState';
import { useRealtime } from './RealtimeProvider';
import { avatar } from './avatar';
import { useMediaURLs } from './mediaTransfer';
import { useContactNumbers } from './contacts';
import { callDate, callResult, type CallBundle, type CallRecord } from './callHistoryModel';
import {
  phoneHistory,
  callMatch,
  frequentIds,
  recentRecipients,
  selectablePeople,
  maxGuests,
  temporaryRoom,
  localMinute,
  validatePlan,
  callLink,
  type Plan,
  type Mode,
} from './callDirectoryModel';
import { copyText } from './copyText';
import { useMobileBack } from './useMobileBack';
import { ensureDirectContactChat } from './directContactChat';
import { uuid } from './uuid';
import { calendarURL } from './phoneTools';
import { enqueueMessage } from './Outbox';
import ActionMenu from './ActionMenu';
import ContactQrOverlay from './ContactQrOverlay';
import PhoneContactForm from './PhoneContactForm';
import ConversationReport from './ConversationReport';
import PhoneDialer from './PhoneDialer';

type Page =
  | 'home'
  | 'picker'
  | 'groups'
  | 'favorites'
  | 'dialer'
  | 'details'
  | 'events'
  | 'plan'
  | 'link'
  | 'send'
  | 'calendar';
type Dialog = 'block' | 'clear' | 'remove' | 'cancelPlan' | 'intro' | 'mode' | 'about' | 'approval';
type Props = {
  user: UserProfile;
  users: UserProfile[];
  chats: Chat[];
  calls: CallRecord[];
  openSettings?: (page: string) => void;
};
const title: Record<Page, string> = {
  home: 'Llamadas',
  picker: 'Nueva llamada',
  groups: 'Llamada de grupo',
  favorites: 'Favoritos',
  dialer: 'Teclado',
  details: 'Info. de la llamada',
  events: 'Eventos',
  plan: 'Programar llamada',
  link: 'Crea un enlace de llamada',
  send: 'Enviar a…',
  calendar: 'Añadir al calendario',
};
const audio = 'audio',
  video = 'video';
const byName = (a: UserProfile, b: UserProfile) => a.nombre.localeCompare(b.nombre, 'es');
function iconButton(label: string, icon: ReactNode, action: () => void, disabled = false) {
  return (
    <button type="button" className="cd-icon" aria-label={label} onClick={action} disabled={disabled}>
      {icon}
    </button>
  );
}
function actionRow(label: string, icon: ReactNode, action: () => void, detail?: string) {
  return (
    <button className="cd-action" onClick={action}>
      {icon}
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
    </button>
  );
}
function introNeeded(uid: string) {
  try {
    return !localStorage.getItem('nexus-link-help:' + uid);
  } catch {
    return true;
  }
}

export default function PhoneCallsPanel({ user, users, chats, calls, openSettings }: Props) {
  const uid = user.uid,
    rt = useRealtime(),
    personal = usePersonal(),
    numbers = useContactNumbers(uid);
  const [stack, setStack] = useState<Page[]>(['home']),
    page = stack.at(-1)!;
  const [menu, setMenu] = useState(false),
    [dialog, setDialog] = useState<Dialog>(),
    [extra, setExtra] = useState<'contact' | 'qr'>(),
    [report, setReport] = useState<Chat>();
  const [search, setSearch] = useState<string | null>(null),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('planned');
  const [picked, setPicked] = useState<string[]>([]),
    [detail, setDetail] = useState<CallBundle>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<Plan[]>([]),
    [favorites, setFavorites] = useState<string[]>([]),
    [loadError, setLoadError] = useState(false);
  const [link, setLink] = useState<Plan>(),
    [planName, setPlanName] = useState(''),
    [when, setWhen] = useState(''),
    [mode, setMode] = useState<Mode>('video'),
    [planChat, setPlanChat] = useState('');
  const [finding, setFinding] = useState(false);
  const [recipient, setRecipient] = useState(''),
    [copied, setCopied] = useState(false);
  const lock = useRef(false),
    scroll = useRef<HTMLElement>(null);
  const groups = chats.filter((c) => c.kind === 'group' && c.participants.includes(uid));
  const direct = (peer: string) =>
    chats.find(
      (c) =>
        (!c.kind || c.kind === 'direct') && c.participants.includes(peer) && c.participants.includes(uid),
    );
  const people = selectablePeople(
    uid,
    users,
    user.privacy?.contactIds || [],
    user.privacy?.blockedIds || [],
    chats,
  ).sort(byName);
  const person = (id: string) => users.find((p) => p.uid === id);
  const matches = (p: UserProfile, q: string) => callMatch(q, p.nombre, p.username, numbers[p.uid]);
  const frequent = frequentIds(calls, uid)
    .map((id) => people.find((p) => p.uid === id))
    .filter((p): p is UserProfile => !!p)
    .slice(0, 6);
  const isFavorite = (id: string) =>
    personal.conversations[direct(id)?.id || '']?.favorite ?? favorites.includes(id);
  const stars = people.filter((p) => isFavorite(p.uid));
  const starredGroups = groups.filter((c) => personal.conversations[c.id]?.favorite);
  const current = () => {
    if (auth.currentUser?.uid !== uid) throw Error('La sesión cambió. Vuelve a iniciar sesión.');
  };
  const records = calls.filter((c) => c.mode !== 'file');
  const bundles = phoneHistory(records, chats, users, uid);
  const pics = useMediaURLs(
    [...people, ...bundles.flatMap((b) => (b.person ? [b.person] : []))]
      .filter((p, i, list) => list.findIndex((x) => x.uid === p.uid) === i)
      .slice(0, 100)
      .map((p) => ({ id: p.uid, fileUrl: p.foto, force: true, fileSize: 1 })),
    uid,
  );
  const face = (p?: UserProfile) => <img alt="" src={avatar(p && (pics[p.uid] || p.foto))} />;
  const prefs = doc(db, 'users', uid, 'private', 'calling-preferences');
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'users', uid, 'private'),
        (snap) => {
          setLoadError(false);
          const saved = snap.docs.find((d) => d.id === 'calling-preferences')?.data().favorites;
          setFavorites(Array.isArray(saved) ? saved : []);
          setEvents(
            snap.docs
              .flatMap((d) => {
                if (!d.id.startsWith('scheduled-')) return [];
                const v = d.data();
                return Number.isFinite(v.when) && typeof v.title === 'string' && typeof v.url === 'string'
                  ? [{ ...v, id: d.id } as Plan]
                  : [];
              })
              .sort((a, b) => a.when - b.when),
          );
        },
        () => setLoadError(true),
      ),
    [uid],
  );
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
    setCopied(false);
  }, [page]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);
  function go(next: Page) {
    setMenu(false);
    setDialog(undefined);
    setQuery('');
    setError('');
    setStack((s) => [...s, next]);
  }
  function back() {
    if (lock.current) return;
    setError('');
    if (menu) return setMenu(false);
    if (dialog) {
      if (dialog === 'intro') setStack((s) => s.slice(0, -1));
      return setDialog(undefined);
    }
    if (report) return setReport(undefined);
    if (extra) return setExtra(undefined);
    if (page === 'home') return setSearch(null);
    if (page === 'send' && finding) {
      setFinding(false);
      setQuery('');
      return;
    }
    if (page === 'groups' && group) {
      setGroup();
      return;
    }
    if (page === 'picker' || page === 'groups') setPicked([]);
    setQuery('');
    setStack((s) => s.slice(0, -1));
  }
  const overlay = !!menu || !!dialog || page !== 'home' || search !== null;
  useMobileBack(overlay && !extra && !report, back, 55);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && overlay && !extra && !report) {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  });
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      current();
      await task();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function room(id: string) {
    if (!id || id === uid || user.privacy?.blockedIds?.includes(id))
      throw Error('Elige otro contacto disponible.');
    const existing = direct(id);
    if (existing) return existing;
    const participants = [uid, id];
    const chat: Chat = {
      id: encodeURIComponent(JSON.stringify([...participants].sort())),
      kind: 'direct',
      participants,
      createdAt: Date.now(),
      unreadCount: {},
    };
    await ensureDirectContactChat(uid, chat);
    current();
    return chat;
  }
  function home() {
    setPicked([]);
    setStack(['home']);
    setDialog(undefined);
    setMenu(false);
    setSearch(null);
    setQuery('');
  }
  async function start(target: Chat | string, kind: Mode) {
    if (!rt) throw Error('No se pudo conectar al servicio de llamadas.');
    const chat = typeof target === 'string' ? await room(target) : target;
    if (chat.participants.some((id) => user.privacy?.blockedIds?.includes(id)))
      throw Error('Selecciona participantes que no estén bloqueados.');
    if (chat.participants.length > maxGuests + 1) throw Error('Selecciona hasta cinco personas del grupo.');
    await rt.start(chat, kind);
    home();
  }
  const call = (target: Chat | string, kind: Mode) => void run(() => start(target, kind));
  function select(id: string) {
    setError('');
    if (picked.includes(id)) return setPicked(picked.filter((i) => i !== id));
    if (picked.length >= maxGuests) return setError('Puedes añadir hasta cinco personas.');
    setPicked([...picked, id]);
  }
  function callPicked(kind: Mode) {
    if (!picked.length || picked.some((id) => !people.some((p) => p.uid === id)))
      return setError('Revisa los contactos seleccionados.');
    call(picked.length === 1 ? picked[0] : temporaryRoom(uid, picked, 'Llamada de grupo'), kind);
  }
  function toggleFavorite(target: UserProfile | Chat) {
    void run(async () => {
      if ('participants' in target) {
        await changeConversation(uid, target.id, { favorite: !personal.conversations[target.id]?.favorite });
        return;
      }
      const next = !isFavorite(target.uid),
        chat = direct(target.uid);
      const batch = writeBatch(db);
      batch.set(
        prefs,
        { favorites: next ? arrayUnion(target.uid) : arrayRemove(target.uid) },
        { merge: true },
      );
      if (chat)
        batch.set(doc(db, 'users', uid, 'conversations', chat.id), { favorite: next }, { merge: true });
      await batch.commit();
    });
  }
  function openChat(chat: Chat, info = false) {
    if (info) sessionStorage.setItem('nexus-open-contact', chat.id);
    window.dispatchEvent(new CustomEvent('nexus:navigate', { detail: { screen: 'chats', chatId: chat.id } }));
    window.dispatchEvent(new CustomEvent('nexus:select-chat', { detail: chat.id }));
    if (info) window.dispatchEvent(new CustomEvent('nexus:contact-info', { detail: chat.id }));
  }
  async function remove(items: CallRecord[]) {
    const ids = items.filter((i) => i.id?.startsWith('call-') && i.mode !== 'file');
    for (let offset = 0; offset < ids.length; offset += 400) {
      current();
      const batch = writeBatch(db);
      ids.slice(offset, offset + 400).forEach((c) => batch.delete(doc(db, 'users', uid, 'private', c.id)));
      await batch.commit();
    }
    home();
  }
  function createPlan() {
    setWhen(localMinute(Date.now() + 3600000));
    setPlanName('');
    setPlanChat('');
    setMode('video');
    go('plan');
  }
  async function makeLink(kind: Mode, scheduled = false) {
    if (!rt) throw Error('No se pudo conectar al servicio de llamadas.');
    const time = scheduled ? new Date(when).getTime() : Date.now();
    if (scheduled) validatePlan(time, Date.now());
    const name = scheduled ? planName.trim() || 'Llamada de ' + user.nombre : 'Llamada de ' + user.nombre;
    const target =
      scheduled && planChat ? chats.find((c) => c.id === planChat) : temporaryRoom(uid, [], name);
    if (!target || target.participants.length > 6) throw Error('Elige un chat con hasta seis participantes.');
    const expires = Date.now() + 86400000;
    const url = await rt.link(target, scheduled ? time : undefined, kind);
    current();
    const next = {
      title: name,
      chatId: target.id,
      url,
      mode: kind,
      when: time,
      expires,
      id: scheduled ? 'scheduled-' + uuid() : '',
    };
    if (scheduled) {
      const { id, ...data } = next;
      await setDoc(doc(db, 'users', uid, 'private', id), data);
    }
    setLink(next);
    setMode(kind);
    setDialog(undefined);
    setCopied(false);
    if (scheduled) setStack((s) => [...s.slice(0, -1), 'link']);
  }
  function newLink() {
    setLink(undefined);
    setMode('video');
    go('link');
    if (introNeeded(uid)) setDialog('intro');
    else void run(() => makeLink('video'));
  }
  const url = (link && callLink(link.url, location.origin)) || '';
  const expired = !!link && Date.now() >= (link.expires || link.when + 86400000);
  const linkText = link?.title + '\n' + (link?.id ? callDate(link.when) + '\n' : '') + url;
  function copy() {
    void run(async () => {
      await copyText(url);
      setCopied(true);
    });
  }
  const ModeIcon = mode === 'video' ? Video : Phone;
  function choice(kind: Mode) {
    setDialog(undefined);
    if (kind === mode && link) return;
    if (page === 'plan') setMode(kind);
    else void run(() => makeLink(kind));
  }

  function shortcut(label: string, icon: ReactNode, click: () => void, key = label) {
    return (
      <button key={key} data-group={label === 'Grupo' || undefined} onClick={click}>
        <i>{icon}</i>
        <span>{label}</span>
      </button>
    );
  }
  function row(p: UserProfile) {
    const selected =
      page === 'favorites'
        ? isFavorite(p.uid)
        : page === 'send'
          ? recipient === 'p:' + p.uid
          : picked.includes(p.uid);
    return (
      <button
        key={p.uid}
        className="cd-person"
        aria-pressed={selected}
        onClick={() => {
          if (page === 'favorites') toggleFavorite(p);
          else if (page === 'send') setRecipient(selected ? '' : 'p:' + p.uid);
          else select(p.uid);
        }}
      >
        {face(p)}
        <span>
          {p.nombre}
          {query && <small>{numbers[p.uid] || (p.username && '@' + p.username)}</small>}
        </span>
        {page === 'favorites' ? (
          <Heart fill={selected ? 'currentColor' : 'none'} />
        ) : (
          <i>{selected && <Check size={17} />}</i>
        )}
      </button>
    );
  }
  const filtered = people.filter((p) => matches(p, query));
  const listedGroups = groups.filter((g) => callMatch(query, g.title || 'Grupo'));
  function groupRow(g: Chat) {
    const selected =
      page === 'favorites' ? personal.conversations[g.id]?.favorite : recipient === 'g:' + g.id;
    const name = g.title || 'Grupo';
    return (
      <div className="cd-record" key={g.id}>
        <button
          onClick={() => {
            if (page === 'favorites') toggleFavorite(g);
            else if (page === 'send') setRecipient(selected ? '' : 'g:' + g.id);
            else setGroup(g);
          }}
        >
          <img alt="" src={avatar(g.photoURL)} />
          <span>
            {name}
            <small>{g.participants.length} miembros</small>
          </span>
          {page === 'favorites' ? (
            <Heart fill={selected ? 'currentColor' : 'none'} />
          ) : page === 'send' ? (
            selected ? (
              <Check />
            ) : (
              <i />
            )
          ) : (
            <ChevronRight />
          )}
        </button>
      </div>
    );
  }
  const [group, setGroupState] = useState<Chat>();
  const [subset, setSubset] = useState<string[]>([]);
  function setGroup(g?: Chat) {
    setQuery('');
    setError('');
    setSubset(
      g && g.participants.length <= 6
        ? g.participants.filter(
            (id) =>
              id !== uid &&
              users.some((p) => p.uid === id && !p.moderationRemoved) &&
              !user.privacy?.blockedIds?.includes(id),
          )
        : [],
    );
    setGroupState(g);
  }
  const filteredHistory = bundles.filter((b) =>
    callMatch(search || '', b.name, b.person?.username, b.person && numbers[b.person.uid]),
  );
  function destination(b: CallBundle): Chat | string {
    if (b.chat) return b.chat;
    const ids = b.calls[0].participantIds || [];
    if (ids.length > 2)
      return temporaryRoom(
        uid,
        ids.filter((i) => i !== uid),
        b.calls[0].title || 'Grupo',
      );
    return b.person?.uid || '';
  }
  async function detailChat(b: CallBundle) {
    const to = destination(b);
    if (typeof to === 'string') return room(to);
    if (!to.id) throw Error('Esta llamada no tiene un chat asociado.');
    return to;
  }
  function recent(b: CallBundle) {
    const First = b.incoming ? ArrowDownLeft : ArrowUpRight,
      Type = b.video ? Video : Phone;
    const groupCall = b.chat?.kind === 'group' || (b.calls[0].participantIds?.length || 0) > 2;
    const name = groupCall ? b.chat?.title || b.calls[0].title || 'Grupo' : b.name;
    return (
      <div className="cd-record" data-missed={b.missed} key={b.calls[0].id}>
        <button
          onClick={() => {
            setDetail({ ...b, name });
            go('details');
          }}
        >
          {groupCall ? <img alt="" src={avatar(b.chat?.photoURL)} /> : face(b.person)}
          <span>
            <strong>
              {name}
              {b.calls.length > 1 ? ' (' + b.calls.length + ')' : ''}
            </strong>
            <small>
              <First size={17} />
              {callDate(b.calls[0].startedAt)}
            </small>
          </span>
        </button>
        {iconButton(
          (b.video ? 'Videollamar a ' : 'Llamar a ') + name,
          <Type />,
          () => call(destination(b), b.video ? video : audio),
          busy,
        )}
      </div>
    );
  }
  const detailGroup =
    detail && (detail.chat?.kind === 'group' || (detail.calls[0].participantIds?.length || 0) > 2);
  const blocked = !!detail?.person && user.privacy?.blockedIds?.includes(detail.person.uid);
  const upcoming = events.filter((e) => e.when > Date.now());
  const displayPlans = filter === 'planned' ? upcoming : events;
  const missed = bundles.filter((b) => b.missed);
  const searchBox =
    page === 'home'
      ? search !== null
      : page === 'picker' || (page === 'send' && finding) || page === 'groups' || page === 'favorites';
  const header = (
    <header>
      {(page !== 'home' || search !== null) && iconButton('Volver', <ArrowLeft />, back)}
      {searchBox ? (
        <input
          type="search"
          placeholder="Nombre, número o @"
          autoFocus={page === 'home' || page === 'send'}
          aria-label={page === 'home' ? 'Buscar en llamadas' : 'Buscar contactos'}
          value={page === 'home' ? search || '' : query}
          onChange={(e) => (page === 'home' ? setSearch(e.target.value) : setQuery(e.target.value))}
        />
      ) : (
        <h1>{title[page]}</h1>
      )}
      {page === 'home' &&
        search === null &&
        iconButton('Buscar en llamadas', <Search />, () => setSearch(''))}
      {page === 'send' && !finding && (
        <>
          {iconButton('Nuevo contacto', <UserPlus />, () => setExtra('contact'))}
          {iconButton('Buscar destinatarios', <Search />, () => setFinding(true))}
        </>
      )}
      {page === 'picker' && iconButton('Teclado', <Grip />, () => go('dialer'))}
      {page === 'home' &&
        search !== null &&
        search &&
        iconButton('Borrar búsqueda', <X />, () => setSearch(''))}
      {((page === 'home' && search === null) || page === 'details') &&
        iconButton('Más opciones de llamadas', <MoreVertical />, () => setMenu(!menu))}
    </header>
  );
  const empty = (text: string) => <p className="cd-empty">{text}</p>;
  const recentKeys = page === 'send' && !query ? recentRecipients(chats, uid, people, frequent) : [];
  const otherPeople = filtered.filter(
    (p) => query || (!frequent.includes(p) && !recentKeys.includes('p:' + p.uid)),
  );
  const otherGroups = listedGroups.filter((g) => !recentKeys.includes('g:' + g.id));
  const selectedName = recipient.startsWith('p:')
    ? people.find((p) => p.uid === recipient.slice(2))?.nombre
    : groups.find((g) => g.id === recipient.slice(2))?.title;
  const sendTo = async () => {
    if (!selectedName) throw Error('Elige un destinatario disponible.');
    if (!link || !url || expired) throw Error('El enlace ya no está disponible.');
    const dest = recipient.startsWith('p:')
      ? await room(recipient.slice(2))
      : groups.find((g) => g.id === recipient.slice(2));
    if (!dest) throw Error('Elige un chat disponible.');
    await enqueueMessage(dest, uid, linkText, 'text');
    home();
    openChat(dest);
  };
  const addButtons = (name: string, fn: (mode: Mode) => void, disabled = false) => (
    <div className="cd-call-actions">
      <button disabled={disabled || busy} onClick={() => fn(audio)}>
        <Phone />
        Llamar
      </button>
      <button aria-label={'Videollamar a ' + name} disabled={disabled || busy} onClick={() => fn(video)}>
        <Video />
        Video
      </button>
    </div>
  );
  const controls =
    page === 'groups' && group ? (
      addButtons(
        group.title || 'Grupo',
        (kind) => call({ ...group, participants: [uid, ...subset] }, kind),
        !subset.length,
      )
    ) : page === 'picker' && picked.length ? (
      addButtons('selección', callPicked)
    ) : page === 'send' && recipient && selectedName ? (
      <button className="cd-primary" disabled={busy} onClick={() => void run(sendTo)}>
        <Send />
        <span className="cd-destination">Enviar a {selectedName}</span>
      </button>
    ) : null;
  const body = (
    <div className={'cd-root' + (page === 'home' ? '' : ' cd-screen')} data-page={page} aria-busy={busy}>
      {page !== 'dialer' && header}
      {menu && (
        <>
          <button className="cd-shade" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <ActionMenu className="cd-menu" label="Opciones de llamadas" onClose={() => setMenu(false)}>
            {page === 'home' ? (
              <>
                <button role="menuitem" onClick={newLink}>
                  Nuevo enlace de llamada
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    setDialog('clear');
                  }}
                >
                  Borrar registro de llamadas
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    openSettings?.('calendar');
                  }}
                >
                  Calendarios conectados
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setFilter('planned');
                    go('events');
                  }}
                >
                  Llamadas programadas
                </button>
                <button role="menuitem" onClick={() => go('favorites')}>
                  Favoritos
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    openSettings?.('');
                  }}
                >
                  Ajustes
                </button>
              </>
            ) : (
              detail && (
                <>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenu(false);
                      setDialog('remove');
                    }}
                  >
                    Quitar del registro de llamadas
                  </button>
                  {(!detailGroup || detail.chat) && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        void run(async () => setReport(await detailChat(detail)));
                      }}
                    >
                      Reportar
                    </button>
                  )}
                  {!detailGroup && detail.person && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        setDialog('block');
                      }}
                    >
                      {blocked ? 'Desbloquear' : 'Bloquear'}
                    </button>
                  )}
                </>
              )
            )}
          </ActionMenu>
        </>
      )}
      {loadError && <p role="alert">No se pudieron cargar tus favoritos y llamadas programadas.</p>}
      {error && !dialog && (
        <button className="cd-error" role="alert" onClick={() => setError('')}>
          {error}
          <X size={17} />
        </button>
      )}
      <main key={page} ref={scroll}>
        {page === 'home' && (
          <>
            <nav hidden={!!search} aria-label="Accesos de llamadas" className="cd-rail">
              {shortcut('Llamar', <Phone />, () => go('picker'))}
              {shortcut('Programar', <CalendarDays />, createPlan)}
              {shortcut('Teclado', <Grip />, () => go('dialer'))}
              {stars.slice(0, 1).map((p) => shortcut(p.nombre, face(p), () => call(p.uid, audio), p.uid))}
              {shortcut('Grupo', <Users />, () => {
                setGroup();
                go('groups');
              })}
              {stars.slice(1).map((p) => shortcut(p.nombre, face(p), () => call(p.uid, audio), p.uid))}
              {starredGroups.map((g) =>
                shortcut(
                  g.title || 'Grupo',
                  <Users />,
                  () => {
                    setGroup(g);
                    go('groups');
                  },
                  g.id,
                ),
              )}
              {shortcut('Favoritos', <Heart />, () => go('favorites'))}
            </nav>
            {!search && upcoming.length > 0 && (
              <button
                className="cd-upcoming"
                onClick={() => {
                  setFilter('planned');
                  go('events');
                }}
              >
                <CalendarClock />
                <span>
                  {upcoming[0].title}
                  <small>{callDate(upcoming[0].when)}</small>
                </span>
                <ChevronRight />
              </button>
            )}
            <h2>Recientes</h2>
            {filteredHistory.map(recent)}
            {!filteredHistory.length &&
              empty(search ? 'No se encontraron llamadas.' : 'Aquí aparecerán tus llamadas de voz y video.')}
            {search && people.some((p) => matches(p, search)) && (
              <>
                <h3>Contactos</h3>
                {people
                  .filter((p) => matches(p, search))
                  .map((p) => (
                    <div key={p.uid} className="cd-record">
                      <button
                        onClick={() => {
                          setPicked([p.uid]);
                          go('picker');
                        }}
                      >
                        {face(p)}
                        <span>{p.nombre}</span>
                      </button>
                      {iconButton('Llamar a ' + p.nombre, <Phone />, () => call(p.uid, audio))}
                      {iconButton('Videollamar a ' + p.nombre, <Video />, () => call(p.uid, video))}
                    </div>
                  ))}
              </>
            )}
          </>
        )}
        {page === 'picker' && (
          <>
            <p className="cd-hint">
              {picked.length
                ? picked.length + ' de ' + maxGuests + ' personas'
                : 'Añade hasta cinco personas.'}
            </p>
            {picked.length > 0 && (
              <div className="cd-picks">
                {picked.map((id) => (
                  <button key={id} onClick={() => select(id)}>
                    {person(id)?.nombre}
                    <X size={14} />
                  </button>
                ))}
              </div>
            )}
            {!query && !picked.length && (
              <div className="cd-quick">
                {actionRow('Nuevo enlace de llamada', <Link2 />, newLink)}
                {actionRow('Llamar a un número', <Grip />, () => go('dialer'))}
                <div>
                  {actionRow('Nuevo contacto', <UserPlus />, () => setExtra('contact'))}
                  {iconButton('Escanear código QR', <QrCode />, () => setExtra('qr'))}
                </div>
                {actionRow('Programar llamada', <CalendarDays />, createPlan)}
              </div>
            )}
            {!query && frequent.length > 0 && (
              <>
                <h3>Contactos frecuentes</h3>
                {frequent.map(row)}
              </>
            )}
            {filtered.some((p) => query || !frequent.includes(p)) && (
              <>
                <h3>Contactos en Nexus</h3>
                {filtered.filter((p) => query || !frequent.includes(p)).map(row)}
              </>
            )}
            {!filtered.length &&
              empty(query ? 'No se encontraron contactos.' : 'Añade un contacto o marca su número de Nexus.')}
          </>
        )}
        {page === 'groups' &&
          (!group ? (
            <>
              <h2>Grupos</h2>
              {actionRow(
                'Elegir participantes',
                <UserPlus />,
                () => go('picker'),
                'Llama sin crear un grupo',
              )}
              {listedGroups.map(groupRow)}
              {!listedGroups.length && empty('No hay grupos para mostrar.')}
            </>
          ) : (
            <>
              <button
                className="cd-change"
                onClick={() => {
                  setGroup();
                  setQuery('');
                }}
              >
                Cambiar grupo
              </button>
              <h2>{group.title}</h2>
              <p className="cd-hint">
                {subset.length} de {maxGuests} participantes
              </p>
              {users
                .filter(
                  (p) =>
                    p.uid !== uid &&
                    !p.moderationRemoved &&
                    group.participants.includes(p.uid) &&
                    !user.privacy?.blockedIds?.includes(p.uid) &&
                    matches(p, query),
                )
                .map((p) => (
                  <button
                    key={p.uid}
                    className="cd-person"
                    aria-pressed={subset.includes(p.uid)}
                    onClick={() => {
                      setError('');
                      if (subset.includes(p.uid)) setSubset(subset.filter((id) => id !== p.uid));
                      else if (subset.length < maxGuests) setSubset([...subset, p.uid]);
                      else setError('Puedes elegir hasta cinco personas.');
                    }}
                  >
                    {face(p)}
                    <span>{p.nombre}</span>
                    <i>{subset.includes(p.uid) && <Check size={17} />}</i>
                  </button>
                ))}
            </>
          ))}
        {page === 'favorites' && (
          <>
            <h2>Favoritos</h2>
            <p className="cd-hint">Toca un contacto o grupo para añadirlo o quitarlo de tus favoritos.</p>
            {filtered.filter((p) => isFavorite(p.uid)).map(row)}
            {listedGroups.filter((g) => starredGroups.includes(g)).map(groupRow)}
            <h3>Contactos y grupos</h3>
            {filtered.filter((p) => !isFavorite(p.uid)).map(row)}
            {listedGroups.filter((g) => !starredGroups.includes(g)).map(groupRow)}
            {!filtered.length && !listedGroups.length && empty('No hay contactos o grupos disponibles.')}
          </>
        )}
        {page === 'dialer' && <PhoneDialer uid={uid} back={back} onCall={start} />}
        {page === 'details' && detail && (
          <>
            <div className="cd-identity">
              {detailGroup ? <img src={avatar(detail.photo)} alt="" /> : face(detail.person)}
              <h2>{detail.name}</h2>
              {addButtons(detail.name, (kind) => call(destination(detail), kind), !!blocked)}
            </div>
            {detailGroup &&
              detail.calls[0].roomId &&
              actionRow(
                'Volver a unirme a la llamada',
                <Phone />,
                () =>
                  void run(async () => {
                    if (!rt) throw Error('No hay conexión.');
                    await rt.rejoin(detail.calls[0].roomId!);
                    home();
                  }),
              )}
            {(!detailGroup || detail.chat) && (
              <>
                {actionRow(
                  'Mensaje',
                  <MessageSquare />,
                  () => void run(async () => openChat(await detailChat(detail))),
                )}
                {actionRow(
                  'Información',
                  <Info />,
                  () => void run(async () => openChat(await detailChat(detail), true)),
                )}
              </>
            )}
            <h3>{callDate(detail.calls[0].startedAt, false)}</h3>
            {detail.calls.map((c) => (
              <div className="cd-attempt" key={c.id}>
                {c.direction === 'incoming' ? <ArrowDownLeft /> : <ArrowUpRight />}
                <span>
                  {c.direction === 'incoming' ? 'Entrante' : 'Saliente'}
                  <small>
                    {new Date(c.startedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                  </small>
                </span>
                {callResult(c)}
              </div>
            ))}
          </>
        )}

        {page === 'events' && (
          <>
            <nav className="cd-tabs">
              {[
                ['all', 'Todos'],
                ['planned', 'Llamadas programadas'],
                ['missed', 'Sin respuesta'],
              ].map(([id, label]) => (
                <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </nav>
            {filter !== 'missed' &&
              displayPlans.map((item) => (
                <div className="cd-record" key={item.id}>
                  <button
                    onClick={() => {
                      setLink(item);
                      setMode(item.mode === audio ? audio : video);
                      go('link');
                    }}
                  >
                    <CalendarDays />
                    <span>
                      {item.title}
                      <small>{callDate(item.when)}</small>
                    </span>
                  </button>
                  {iconButton('Quitar ' + item.title, <Trash2 />, () => {
                    setLink(item);
                    setDialog('cancelPlan');
                  })}
                </div>
              ))}
            {filter !== 'planned' && missed.map(recent)}
            {!(filter !== 'missed' && displayPlans.length) &&
              !(filter !== 'planned' && missed.length) &&
              empty(filter === 'missed' ? 'No tienes llamadas perdidas.' : 'No hay llamadas programadas.')}
          </>
        )}
        {page === 'plan' && (
          <form
            className="cd-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => makeLink(mode, true));
            }}
          >
            <label>
              Título
              <input
                placeholder={'Llamada de ' + user.nombre}
                maxLength={90}
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
              />
            </label>
            <label>
              Fecha y hora
              <input
                required
                type="datetime-local"
                min={localMinute(Date.now())}
                max={localMinute(Date.now() + 23 * 3600000)}
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
            </label>
            <small>Selecciona una hora dentro de las próximas 23 horas.</small>
            <label>
              Tipo de llamada
              <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                <option value="video">Video</option>
                <option value="audio">Audio</option>
              </select>
            </label>
            <label>
              Conversación
              <select value={planChat} onChange={(e) => setPlanChat(e.target.value)}>
                <option value="">Solo enlace</option>
                {chats
                  .filter(
                    (c) => c.kind !== 'channel' && c.participants.length > 1 && c.participants.length <= 6,
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title || person(c.participants.find((id) => id !== uid)!)?.nombre || 'Contacto'}
                    </option>
                  ))}
              </select>
            </label>
            <p>Se guardará en tus llamadas programadas. Podrás enviar el enlace al terminar.</p>
            <button className="cd-primary" disabled={busy}>
              Programar llamada
            </button>
          </form>
        )}
        {page === 'link' && (
          <div className="cd-links">
            <p>
              Cualquier persona con el enlace y una sesión de Nexus puede unirse mientras haya espacio.
              Compártelo solo con personas de confianza.{' '}
              <button className="cd-more" onClick={() => setDialog('about')}>
                Más información
              </button>
            </p>
            {link?.id && (
              <>
                <h2>{link.title}</h2>
                <p>{callDate(link.when)}</p>
              </>
            )}
            {url && !expired ? (
              <button className="cd-address" onClick={copy}>
                <i>
                  <ModeIcon fill="currentColor" />
                </i>
                <span>{url}</span>
              </button>
            ) : expired ? (
              empty('Este enlace ha caducado.')
            ) : (
              !busy &&
              !dialog && (
                <button className="cd-primary" onClick={() => void run(() => makeLink(mode))}>
                  Crear enlace
                </button>
              )
            )}
            {link?.id ? (
              <div className="cd-action">
                <ModeIcon />
                <span>
                  Tipo de llamada<small>{mode === 'video' ? 'Video' : 'Audio'}</small>
                </span>
              </div>
            ) : (
              actionRow(
                'Tipo de llamada',
                <ModeIcon />,
                () => setDialog('mode'),
                mode === 'video' ? 'Video' : 'Audio',
              )
            )}
            <button className="cd-action" onClick={() => setDialog('approval')}>
              <Users />
              <span>
                Requerir aprobación para unirse
                <small>La aprobación manual aún no está disponible en Nexus.</small>
              </span>
              <i
                className="cd-switch"
                role="switch"
                aria-label="Aprobación manual"
                aria-checked="false"
                aria-disabled="true"
              />
            </button>
            {url && !expired && (
              <>
                {link?.id &&
                  actionRow('Unirme a la llamada', <Phone />, () => {
                    location.assign(url);
                  })}
                {actionRow('Enviar enlace por Nexus Chat', <Send />, () => {
                  setRecipient('');
                  setFinding(false);
                  go('send');
                })}
                {actionRow(copied ? 'Enlace copiado' : 'Copiar enlace', copied ? <Check /> : <Copy />, copy)}
                {actionRow('Añadir al calendario', <CalendarDays />, () => go('calendar'))}
                {actionRow('Compartir enlace', <Share2 />, () => {
                  if (navigator.share)
                    void run(() => navigator.share({ title: link?.title, text: linkText }));
                  else copy();
                })}
              </>
            )}
            <h3>Organizado por</h3>
            <div className="cd-attempt">
              {face(user)}
              <span>
                {user.nombre}
                <small>Los participantes podrán ver tu nombre y tu foto según tus ajustes.</small>
              </span>
            </div>
          </div>
        )}
        {page === 'send' && (
          <>
            {!query && frequent.length > 0 && (
              <>
                <h3>Contactos frecuentes</h3>
                {frequent.map(row)}
              </>
            )}
            {recentKeys.length > 0 && (
              <>
                <h3>Chats recientes</h3>
                {recentKeys.map((k) =>
                  k.startsWith('g:')
                    ? groupRow(groups.find((g) => g.id === k.slice(2))!)
                    : row(people.find((p) => p.uid === k.slice(2))!),
                )}
              </>
            )}
            {otherPeople.length > 0 && <h3>{query ? 'Contactos' : 'Otros contactos'}</h3>}
            {otherPeople.map(row)}
            {otherGroups.length > 0 && <h3>Grupos</h3>}
            {otherGroups.map(groupRow)}
            {!filtered.length && !listedGroups.length && empty('No hay destinatarios disponibles.')}
          </>
        )}
        {page === 'calendar' && link && (
          <>
            <h2>{link.title}</h2>
            <p className="cd-hint">{callDate(link.when)} · 1 hora</p>
            {(['google', 'outlook'] as const).map((key) => (
              <a
                className="cd-action"
                key={key}
                target="_blank"
                rel="noopener noreferrer"
                href={calendarURL(key, {
                  name: link.title,
                  start: link.when,
                  end: link.when + 3600000,
                  description: 'Llamada de Nexus Chat',
                  place: '',
                  link: url,
                })}
              >
                <CalendarDays />
                {key === 'google' ? 'Calendario de Google' : 'Microsoft Outlook'}
              </a>
            ))}
            <p className="cd-hint">Revisa la hora y guarda el evento en tu calendario.</p>
          </>
        )}
      </main>
      {controls && <footer>{controls}</footer>}
      {page === 'home' && search === null && (
        <button className="cd-fab" aria-label="Nueva llamada" onClick={() => go('picker')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 2.8 9.2 8l-2 2.2a15 15 0 0 0 6.6 6.6l2.2-2 5.2 3.2-.5 2.5q-.3 1.2-2 1.1C10.9 21 3 13.2 2.4 5.3q-.1-1.7 1.1-2Z" />
            <path stroke="currentColor" d="M18 3v8m-4-4h8" />
          </svg>
        </button>
      )}
      {page === 'events' && (
        <button className="cd-fab" aria-label="Programar llamada" onClick={createPlan}>
          <CalendarDays />
        </button>
      )}
      {busy && <progress aria-label="Procesando" />}
      {dialog && (
        <div
          className="cd-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) back();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cd-title"
            className={dialog === 'intro' ? 'cd-sheet' : ''}
          >
            {dialog === 'intro' && (
              <>
                {iconButton('Cerrar', <X />, () => {
                  if (!busy) setStack((s) => s.slice(0, -1));
                  setDialog(undefined);
                })}
                <svg
                  className="cd-invite"
                  viewBox="0 0 152 124"
                  aria-hidden="true"
                  stroke="#0b2821"
                  strokeWidth="2"
                >
                  <g transform="rotate(-10 72 55)">
                    <rect x="30" y="9" width="82" height="100" rx="10" fill="#e2ffd8" />
                    <rect x="30" y="9" width="82" height="23" rx="7" fill="#12d8a4" />
                    <path fill="#16d99b" d="M71 88C14 54 61 32 71 55C86 31 123 57 71 88Z" />
                  </g>
                  <path fill="#19d46b" d="M88 95q9-22 34-22V61l26 21-26 24V93q-21-1-34 17Z" />
                  <path fill="#beef68" d="M14 57q-17 38 32 56l8-16-15-9-7 5-11-15 7-7Z" />
                </svg>
              </>
            )}
            <h2 id="cd-title">
              {
                {
                  intro: 'Invita a personas para que se unan a llamadas con enlaces de llamada',
                  clear: '¿Borrar el registro de llamadas?',
                  remove: '¿Quitar del registro de llamadas?',
                  cancelPlan: '¿Quitar la llamada programada?',
                  block: blocked ? '¿Desbloquear al contacto?' : '¿Bloquear al contacto?',
                  mode: 'Selecciona el tipo de llamada',
                  about: 'Enlaces de llamada',
                  approval: 'Aprobación para unirse',
                }[dialog]
              }
            </h2>
            {dialog === 'mode' ? (
              <>
                {([video, audio] as const).map((m) => (
                  <button className="cd-option" key={m} onClick={() => choice(m)}>
                    <i data-on={m === mode} />
                    {m === 'video' ? 'Video' : 'Audio'}
                  </button>
                ))}
              </>
            ) : (
              <>
                <p>
                  {dialog === 'intro'
                    ? 'Comparte un enlace para que otras personas se unan desde Nexus Chat. El enlace dura 24 horas.'
                    : dialog === 'about'
                      ? 'El enlace admite hasta seis participantes y caduca 24 horas después de crearlo. Cambiar el tipo genera un nuevo enlace sin revocar el anterior.'
                      : dialog === 'approval'
                        ? 'Los enlaces actuales permiten entrar sin aprobación. Si necesitas elegir a los participantes, usa Llamar y selecciónalos directamente.'
                        : dialog === 'cancelPlan'
                          ? 'Se quitará de tu lista. Los enlaces ya compartidos seguirán activos hasta caducar.'
                          : dialog === 'block'
                            ? 'Se actualizarán también los ajustes de privacidad del chat.'
                            : 'Solo se eliminará de tu registro. Tus conversaciones se conservarán.'}
                </p>
                {dialog === 'intro' ? (
                  <button
                    className="cd-primary"
                    disabled={busy}
                    onClick={() => {
                      try {
                        localStorage.setItem('nexus-link-help:' + uid, '1');
                      } catch {}
                      setDialog(undefined);
                      void run(() => makeLink(video));
                    }}
                  >
                    Continuar
                  </button>
                ) : (
                  <div className="cd-confirm">
                    <button autoFocus onClick={back}>
                      {dialog === 'about' || dialog === 'approval' ? 'Entendido' : 'Cancelar'}
                    </button>
                    {dialog !== 'about' && dialog !== 'approval' && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            if (dialog === 'cancelPlan' && link) {
                              await deleteDoc(doc(db, 'users', uid, 'private', link.id));
                              setDialog(undefined);
                            } else if (dialog === 'block' && detail?.person) {
                              const updated = await setContactBlocked(
                                user,
                                detail.person.uid,
                                !blocked,
                                detail.chat?.id,
                              );
                              window.dispatchEvent(
                                new CustomEvent('nexus:profile-update', { detail: updated }),
                              );
                              setDialog(undefined);
                            } else if (dialog === 'clear' || dialog === 'remove')
                              await remove(dialog === 'clear' ? records : detail?.calls || []);
                          })
                        }
                      >
                        Aceptar
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
        </div>
      )}
    </div>
  );
  return (
    <>
      {page === 'home' ? body : createPortal(body, document.body)}
      {extra === 'contact' && <PhoneContactForm fromCalls user={user} onClose={() => setExtra(undefined)} />}
      {extra === 'qr' && (
        <ContactQrOverlay
          fromCalls
          user={user}
          onClose={() => setExtra(undefined)}
          onContact={async (id) => {
            const chat = await room(id);
            setExtra(undefined);
            openChat(chat);
          }}
        />
      )}
      {report && (
        <ConversationReport chat={report} user={user} messages={[]} onClose={() => setReport(undefined)} />
      )}
    </>
  );
}
