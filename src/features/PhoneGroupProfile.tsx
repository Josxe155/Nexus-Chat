import StorageData from './StorageData';
import { localMediaKeys } from './mediaCache';
import { PhoneReferencePage } from './PhoneReference';
import { ContactRound } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  MoreVertical,
  MessageSquareText,
  Video,
  ChevronDown,
  Phone,
  UserPlus,
  Users,
  Search,
  Images,
  Bell,
  Lock,
  Timer,
  LockKeyhole,
  Heart,
  ListPlus,
  Download,
  CircleMinus,
  LogOut,
  ThumbsDown,
  Shield,
  ChevronRight,
  CirclePlus,
} from 'lucide-react';
import type { Chat, Message, UserProfile } from '../types';
import { PhotoSheet, PhotoView, ProfileField } from './ProfileViews';
import { avatar } from './avatar';
import { uploadMedia } from './mediaTransfer';
import { updateGroup } from './groupService';
import { useMobileBack } from './useMobileBack';
import { isChatRestricted, useRestrictionRevision } from './chatRestrictions';
import GroupPeople from './GroupPeople';

type Props = {
  chat: Chat;
  user: UserProfile;
  users: UserProfile[];
  photo: string;
  media: Message[];
  urls: Record<string, string>;
  muted: boolean;
  favorite: boolean;
  duration: string;
  close: () => void;
  group: (page: string) => void;
  action: (id: string) => void;
  view: (id: string) => void;
  image: (id: string) => void;
  call: (video: boolean) => void;
  clear: () => void;
  error: string;
};
type Editor = 'title' | 'description';
export default function PhoneGroupProfile({
  chat,
  user,
  users,
  photo,
  media,
  urls,
  muted,
  favorite,
  duration,
  close,
  group,
  action,
  view,
  image,
  call,
  clear,
  error,
}: Props) {
  const [menu, setMenu] = useState<'more' | 'calls'>(),
    [field, edit] = useState<Editor>(),
    [viewer, see] = useState(false),
    [sheet, select] = useState(false),
    [busy, wait] = useState(false),
    [problem, fail] = useState('');
  const [expanded, expand] = useState(false),
    [search, find] = useState(false),
    [query, setQuery] = useState('');
  const scroll = useRef<HTMLDivElement>(null),
    tabs = useRef<HTMLDivElement>(null);
  const [compact, collapse] = useState(false),
    [tab, setTab] = useState(0);
  const [picker, setPicker] = useState<'members' | 'similar' | 'contacts'>();
  const [storage, manage] = useState<Set<string>>();

  function launch(id: 'members' | 'similar') {
    setPicker(id);
  }

  const admin = !!chat.admins?.includes(user.uid),
    canEdit = admin || chat.membersCanEdit,
    canAdd = admin || chat.membersCanAdd;
  const people = new Map(users.map((u) => [u.uid, u]));
  people.set(user.uid, user);
  const label = (uid: string) => (uid === user.uid ? 'Tú' : people.get(uid)?.nombre || 'Usuario Nexus');
  const members = [...chat.participants]
    .sort((a, b) => Number(b === user.uid) - Number(a === user.uid))
    .filter((id) =>
      (label(id) + ' ' + (people.get(id)?.username || '') + ' ' + (chat.aliases?.[id] || ''))
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  const preview = media.filter((m) => m.type === 'image' && urls[m.id]).slice(-4);
  useRestrictionRevision();
  const restricted = isChatRestricted(user.uid, chat.id);
  function back() {
    if (menu) setMenu(undefined);
    else if (search) {
      find(false);
      setQuery('');
    } else close();
  }
  useMobileBack(!!menu || search, back, 48);
  function track() {
    const el = scroll.current,
      nav = tabs.current;
    if (!el || !nav) return;
    collapse(el.scrollTop > 140);
    const y = nav.getBoundingClientRect().bottom + 3;
    setTab(
      el.scrollTop + el.clientHeight >= el.scrollHeight - 2
        ? 2
        : Array.from(el.querySelectorAll('section')).filter((s) => s.getBoundingClientRect().top <= y)
            .length - 1,
    );
  }
  function jump(i: number) {
    const el = scroll.current,
      nav = tabs.current;
    if (!el || !nav) return;
    const target = el.querySelectorAll('section')[i];
    el.scrollTo({
      top:
        el.scrollTop +
        target.getBoundingClientRect().top -
        el.getBoundingClientRect().top -
        nav.offsetHeight -
        56,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  async function change(patch: Partial<Chat>, file?: File) {
    if (!canEdit || busy) return false;
    wait(true);
    fail('');
    try {
      if (file) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 ** 2)
          throw Error('Elige una foto JPG, PNG o WebP de hasta 5 MB.');
        patch.photoURL = (await uploadMedia(file, { scope: 'group', chatId: chat.id })).fileUrl;
      }
      await updateGroup(chat, user, patch);
      if (patch.photoURL === '') see(false);
      return true;
    } catch (e) {
      fail(
        e instanceof Error && !e.message.includes('Firebase')
          ? e.message
          : 'No se pudo actualizar el grupo. Comprueba tu conexión y tus permisos.',
      );
      return false;
    } finally {
      wait(false);
    }
  }
  const show = (key: Editor) => {
    fail('');
    edit(key);
  };
  const pick = () => {
    fail('');
    select(true);
  };
  const option = (text: string, fn: () => void) => (
    <button
      role="menuitem"
      onClick={() => {
        setMenu(undefined);
        fn();
      }}
    >
      {text}
    </button>
  );
  const row = (icon: ReactNode, title: string, fn: () => void, detail?: string) => (
    <button className="pg-row" onClick={fn}>
      {icon}
      <span>
        {title}
        {detail && <small>{detail}</small>}
      </span>
    </button>
  );
  const title = chat.title || 'Grupo Nexus';
  return (
    <aside className="pv pg" role="dialog" aria-label="Información del grupo" aria-modal="true">
      <header className={compact ? 'pg-solid' : ''}>
        <button aria-label="Volver" onClick={back}>
          <ArrowLeft />
        </button>
        {compact && <img src={photo} alt="" />}
        <h2>{compact ? title : ''}</h2>
        <button aria-label="Más opciones del grupo" onClick={() => setMenu('more')}>
          <MoreVertical />
        </button>
      </header>
      {menu && (
        <>
          <button aria-label="Cerrar menú" className="pg-mask" onClick={() => setMenu(undefined)} />
          <div role="menu" className={'pg-menu ' + menu}>
            {menu === 'more' ? (
              <>
                {canAdd && option('Añadir miembros', () => launch('members'))}
                {canEdit && option('Editar nombre', () => show('title'))}
                {canEdit && option('Editar descripción', () => show('description'))}
                {option('Crear un grupo similar', () => launch('similar'))}
                {option('Exportar chat', () => action('export'))}
              </>
            ) : (
              <>
                {option('Llamada de voz', () => call(false))}
                {option('Videollamada', () => call(true))}
              </>
            )}
          </div>
        </>
      )}
      <div className="pg-scroll" ref={scroll} onScroll={track}>
        <div className="pg-hero">
          <button
            className="pg-photo"
            aria-label="Imagen del grupo"
            disabled={!canEdit && !chat.photoURL}
            onClick={() => (chat.photoURL ? see(true) : pick())}
          >
            <img src={photo} alt="" />
          </button>
          <h1>{title}</h1>
          <p>Grupo · {chat.participants.length} miembros</p>
          <div className="pg-actions">
            <button onClick={close}>
              <span>
                <MessageSquareText />
              </span>
              Mensaje
            </button>
            <button onClick={() => setMenu('calls')}>
              <span>
                <Video />
                <ChevronDown />
              </span>
              Llamar
            </button>
            <button onClick={() => window.dispatchEvent(new Event('nexus:status-picker'))}>
              <span>
                <CirclePlus />
              </span>
              Estado
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="pg-desc">
          {canEdit ? (
            <button onClick={() => show('description')}>
              {chat.description || 'Añadir descripción del grupo'}
            </button>
          ) : (
            chat.description
          )}
          <small>
            {chat.createdBy ? 'Creado por ' + label(chat.createdBy) : 'Grupo creado'}
            {chat.createdAt ? ', ' + new Date(chat.createdAt).toLocaleDateString('es') : ''}
          </small>
        </div>
        <div className="pg-tabs" ref={tabs}>
          {['Miembros', 'Contenido multimedia', 'Ajustes'].map((s, i) => (
            <button key={s} aria-pressed={Math.max(0, tab) === i} onClick={() => jump(i)}>
              {s}
            </button>
          ))}
        </div>
        <section>
          <div className="pg-label">
            {search ? (
              <input
                autoFocus
                placeholder="Buscar miembro"
                aria-label="Buscar miembro"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            ) : (
              chat.participants.length + ' miembros'
            )}
            <button
              aria-label={search ? 'Cerrar búsqueda' : 'Buscar miembro'}
              onClick={() => (search ? back() : find(true))}
            >
              {search ? <ArrowLeft /> : <Search />}
            </button>
          </div>
          {canAdd &&
            !search &&
            row(<UserPlus className="pg-green" />, 'Añadir miembros', () => launch('members'))}
          {!search &&
            row(<ContactRound className="pg-green" />, 'Añadir miembros a contactos', () =>
              setPicker('contacts'),
            )}
          {members.slice(0, expanded || search ? undefined : 7).map((id) => (
            <div className="pg-row" key={id}>
              <img loading="lazy" src={avatar(people.get(id)?.foto)} alt="" />
              <span>
                {label(id)}
                {id === user.uid ? (
                  <button className="pg-alias" onClick={() => group('alias')}>
                    {chat.aliases?.[id] || 'Añadir etiqueta de miembro'}
                  </button>
                ) : (
                  chat.aliases?.[id] && <small>{chat.aliases[id]}</small>
                )}
              </span>
              {chat.admins?.includes(id) && <em>Admin. del grupo</em>}
            </div>
          ))}
          {search && !members.length && <p>No se encontraron miembros.</p>}
          {!search && !expanded && members.length > 7 && (
            <button className="pg-link" onClick={() => expand(true)}>
              Ver todos ({members.length - 7} más)
            </button>
          )}
          <button className="pg-link" onClick={() => group('history')}>
            Ver cambios en los miembros
          </button>
        </section>
        <section>
          <button className="pg-label" onClick={() => view('files')}>
            <span>Archivos multimedia, enlaces y documentos</span>
            {media.length}
            <ChevronRight />
          </button>
          {!!preview.length && (
            <div className="pg-strip">
              {preview.map((m) => (
                <button key={m.id} onClick={() => image(m.id)}>
                  <img src={urls[m.id]} alt="Imagen compartida" />
                </button>
              ))}
            </div>
          )}
          {row(<Images />, 'Administrar almacenamiento', () =>
            manage(new Set(media.flatMap(localMediaKeys))),
          )}
        </section>
        <section>
          <div className="pg-label">Ajustes</div>
          {row(<Bell />, 'Notificaciones', () => action('mute'), muted ? 'Silenciadas' : 'Activadas')}
          {admin && row(<Shield />, 'Permisos del grupo', () => group('permissions'))}
          {admin && row(<Users />, 'Enlace de invitación al grupo', () => group('invite'))}
          <hr />
          {row(
            <Lock />,
            'Cifrado',
            () => view('security'),
            chat.e2ee === 'v1' ? 'Los mensajes están cifrados de extremo a extremo.' : undefined,
          )}
          {canEdit && row(<Timer />, 'Mensajes temporales', () => action('temporary'), duration)}
          {row(
            <LockKeyhole />,
            'Restringir chat',
            () => action('restrict'),
            restricted ? 'Activado' : 'Restringe y oculta este chat en este dispositivo.',
          )}
          <hr />
          {row(
            <Users className="pg-green" />,
            'Crear un grupo similar',
            () => launch('similar'),
            'Empieza con los mismos miembros. Luego, podrás quitarlos y añadir nuevos.',
          )}
          <hr />
          {row(<Heart />, favorite ? 'Quitar de Favoritos' : 'Añadir a Favoritos', () => action('favorite'))}
          {row(<ListPlus />, 'Añadir a la lista', () => action('lists'))}
          {row(<Download />, 'Exportar chat', () => action('export'))}
          <div className="pg-danger">
            {row(<CircleMinus />, 'Vaciar chat', clear)}
            <hr />
            {row(<LogOut />, 'Abandonar grupo', () => group('leave'))}
            {row(<ThumbsDown />, 'Reportar grupo', () => action('report'))}
          </div>
        </section>
      </div>
      {storage && (
        <PhoneReferencePage className="pg-storage" title="Administrar almacenamiento" onBack={() => manage(undefined)}>
          <StorageData
            uid={user.uid}
            manage
            phone
            scope={storage}
            onManage={() => {}}
            onQuality={() => {}}
            onDownloads={() => {}}
          />
        </PhoneReferencePage>
      )}
      {picker && (
        <GroupPeople mode={picker} user={user} users={users} chat={chat} close={() => setPicker(undefined)} />
      )}
      {field && (
        <ProfileField
          kind={field}
          initial={chat[field] || ''}
          close={() => edit(undefined)}
          save={(value) => change({ [field]: value })}
          busy={busy}
          error={problem}
        />
      )}
      {viewer && (
        <PhotoView
          title="Imagen del grupo"
          src={photo}
          close={() => see(false)}
          edit={canEdit ? pick : undefined}
        />
      )}
      {sheet && (
        <PhotoSheet
          group
          title="Imagen del grupo"
          close={() => select(false)}
          exists={!!chat.photoURL}
          busy={busy}
          error={problem}
          save={(file) => (file ? change({}, file) : change({ photoURL: '' }))}
        />
      )}
    </aside>
  );
}
