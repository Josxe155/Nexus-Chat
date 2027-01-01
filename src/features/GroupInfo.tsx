import { useState, useEffect, useLayoutEffect, useRef, useMemo, type ReactNode } from 'react';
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
  ContactRound,
  CircleFadingPlus,
  ShieldHalf,
  ThumbsUp,
  Image as Photo,
  Link2,
  Diamond,
  X,
} from 'lucide-react';
import { doc, FieldPath, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { Chat, Message, UserProfile } from '../types';
import { useContactNames, useContactNumbers } from './contacts';
import { usePersonal, visibleMessage } from './PersonalState';
import { localMediaKeys } from './mediaCache';
import StorageData, { sizeLabel } from './StorageData';
import { PhotoSheet, PhotoView } from './ProfileViews';
import { PhoneReferencePage } from './PhoneReference';
import { SettingsDialog } from './MobileSettingsControls';
import { OfferPage } from './PhoneOptions';
import { avatar } from './avatar';
import { uploadMedia, useMediaURLs } from './mediaTransfer';
import { isChatRestricted, useRestrictionRevision } from './chatRestrictions';
import { updateGroup } from './groupService';
import { useMobileBack } from './useMobileBack';
import GroupPeople from './GroupPeople';
import { exportConversation } from './ConversationActions';
import GroupInfoEditor, { type GroupField } from './GroupInfoEditor';
import { groupRoster, groupAccess, eligibleMedia, groupBytes } from './groupInfoModel';
import RichText from './RichText';
import './group-info.css';

type InfoProps = {
  chat: Chat;
  user: UserProfile;
  users: UserProfile[];
  photo: string;
  media: Message[];
  urls: Record<string, string>;
  muted: boolean;
  favorite: boolean;
  duration: string;
  error: string;
  close: () => void;
  group: (page: string) => void;
  action: (id: string) => void;
  view: (id: string) => void;
  image: (id: string) => void;
  call: (video: boolean) => void;
  clear: () => void;
};
type Overlay =
  | 'more'
  | 'calls'
  | 'members'
  | 'contacts'
  | 'similar'
  | 'storage'
  | 'export'
  | 'gallery'
  | 'limited'
  | 'reactions'
  | 'photo'
  | GroupField;
const sections = ['Miembros', 'Contenido multimedia', 'Ajustes'];
function Action({
  icon,
  title,
  note,
  run,
  end,
}: {
  icon: ReactNode;
  title: string;
  note?: string;
  run?: () => void;
  end?: ReactNode;
}) {
  return (
    <button type="button" className="gi-action" disabled={!run} onClick={run}>
      <i>{icon}</i>
      <span>
        {title}
        {note && <small>{note}</small>}
      </span>
      {end}
    </button>
  );
}
export default function GroupInfo(p: InfoProps) {
  const { chat, user, users, photo, group, action, close } = p;
  const uid = user.uid,
    access = groupAccess(chat, uid);
  const names = useContactNames(uid),
    numbers = useContactNumbers(uid);
  const [overlay, setOverlay] = useState<Overlay>(),
    [sheet, setSheet] = useState(false),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const [query, changeQuery] = useState(''),
    [search, setSearch] = useState(false),
    [expanded, expand] = useState(false);
  const [tab, setTab] = useState(0),
    [compact, shrink] = useState(false),
    [size, setSize] = useState<number>();
  const root = useRef<HTMLDivElement>(null),
    header = useRef<HTMLElement>(null),
    tabs = useRef<HTMLElement>(null);
  const roster = useMemo(
    () => groupRoster(chat, user, users, names, numbers, query),
    [chat, user, users, names, numbers, query],
  );
  const faces = useMediaURLs(
    roster
      .slice(0, expanded || search ? 20 : 7)
      .map((m) => ({ id: m.id, fileUrl: m.person?.foto, fileSize: 1, force: true })),
    uid,
  );
  const title = chat.title || 'Grupo Nexus';
  const creator =
    chat.createdBy &&
    (chat.createdBy === uid
      ? 'ti'
      : users.find((u) => u.uid === chat.createdBy)?.nombre || numbers[chat.createdBy]);
  const personal = usePersonal();
  useRestrictionRevision();
  const restricted = isChatRestricted(uid, chat.id);
  const media = p.media.filter(
    (m) => eligibleMedia(m) && visibleMessage(m, personal.conversations[chat.id], personal.flags),
  );
  const images = media.filter((m) => m.type === 'image' && p.urls[m.id]).slice(-4);
  const signature = JSON.stringify(media.flatMap(localMediaKeys));
  const keys = useMemo(() => new Set<string>(JSON.parse(signature)), [signature]);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    let live = true;
    if (overlay === 'storage') return;
    const measure = () =>
      groupBytes(uid, keys)
        .then((n) => {
          if (live) setSize(n);
        })
        .catch(() => {
          if (live) setSize(undefined);
        });
    void measure();
    window.addEventListener('nexus:media-resolved', measure);
    return () => {
      live = false;
      window.removeEventListener('nexus:media-resolved', measure);
    };
  }, [uid, keys, overlay === 'storage']);
  function open(next?: Overlay) {
    fail('');
    setOverlay(next);
  }
  function cancelSearch() {
    setSearch(false);
    changeQuery('');
  }
  function back() {
    if (busy) return;
    if (sheet) setSheet(false);
    else if (overlay) open();
    else if (search) cancelSearch();
    else close();
  }
  useMobileBack(!!overlay || search || sheet, back, 49);
  function update() {
    const el = root.current,
      nav = tabs.current;
    if (!el || !nav) return;
    shrink(el.scrollTop > 125);
    const edge = nav.getBoundingClientRect().bottom + 3;
    const panels = el.querySelectorAll<HTMLElement>('[data-gi-section]');
    setTab(
      panels[2].getBoundingClientRect().top <= edge
        ? 2
        : panels[1].getBoundingClientRect().top <= edge
          ? 1
          : 0,
    );
  }
  useLayoutEffect(() => {
    const el = root.current!;
    const observer = new ResizeObserver(update);
    for (const child of Array.from(el.children)) observer.observe(child);
    update();
    return () => observer.disconnect();
  }, []);
  function jump(index: number) {
    const el = root.current!,
      nav = tabs.current!;
    const panel = el.querySelectorAll<HTMLElement>('[data-gi-section]')[index];
    const start = el.getBoundingClientRect().top + header.current!.offsetHeight + nav.offsetHeight;
    el.scrollTo({
      top: el.scrollTop + panel.getBoundingClientRect().top - start,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  async function save(field: GroupField | 'photo', value: string | File | null) {
    if (!access.member || busy || (field !== 'alias' && !access.edit)) return false;
    wait(true);
    fail('');
    try {
      if (field === 'alias')
        await updateDoc(
          doc(db, 'chats', chat.id),
          new FieldPath('aliases', uid),
          String(value).trim().slice(0, 32),
        );
      else if (field === 'photo') {
        let photoURL = '';
        if (value instanceof File) {
          if (!/^image\/(jpeg|png|webp)$/.test(value.type) || value.size > 5 * 1024 ** 2) {
            fail('Elige una imagen JPG, PNG o WebP de hasta 5 MB.');
            return false;
          }
          photoURL = (await uploadMedia(value, { scope: 'group', chatId: chat.id })).fileUrl;
        }
        await updateGroup(chat, user, { photoURL });
        if (!photoURL) open();
      } else await updateGroup(chat, user, { [field]: value });
      return true;
    } catch {
      fail('No se pudo guardar. Revisa tu conexión y los permisos del grupo.');
      return false;
    } finally {
      wait(false);
    }
  }
  async function download(files: boolean) {
    if (busy || !access.member) return;
    const task = new AbortController();
    controller.current = task;
    wait(true);
    fail('');
    try {
      await exportConversation(chat, user, users, personal, files, task.signal);
      open();
    } catch (e) {
      fail(
        e instanceof Error && e.message.includes('48 MB')
          ? e.message
          : 'No se pudo exportar el chat. Revisa tu conexión e inténtalo de nuevo.',
      );
    } finally {
      controller.current = null;
      wait(false);
    }
  }
  const field = overlay === 'title' || overlay === 'description' || overlay === 'alias' ? overlay : undefined;
  const item = (text: string, fn: () => void) => (
    <button
      role="menuitem"
      onClick={() => {
        open();
        fn();
      }}
    >
      {text}
    </button>
  );
  const pickPhoto = () => {
    fail('');
    setSheet(true);
  };
  const describe = () => {
    if (access.edit) open('description');
  };
  return (
    <aside className="gi" role="dialog" aria-modal="true" aria-label="Info. del grupo">
      <header ref={header} data-compact={compact}>
        <button aria-label="Volver" onClick={back}>
          <ArrowLeft />
        </button>
        {compact && <img src={photo} alt="" />}
        <h2>{compact ? title : ''}</h2>
        <button
          aria-label="Más opciones del grupo"
          aria-expanded={overlay === 'more'}
          onClick={() => open('more')}
        >
          <MoreVertical />
        </button>
      </header>
      <div className="gi-scroll" ref={root} onScroll={update}>
        <div className="gi-hero">
          <button
            className="gi-picture"
            aria-label="Imagen del grupo"
            disabled={!chat.photoURL && !access.edit}
            onClick={() => (chat.photoURL ? open('photo') : pickPhoto())}
          >
            <img src={photo} alt="" />
          </button>
          <h1>{title}</h1>
          <p>
            Grupo · {chat.participants.length} {chat.participants.length === 1 ? 'miembro' : 'miembros'}
          </p>
          <div className="gi-actions">
            <button onClick={close}>
              <span>
                <MessageSquareText />
              </span>
              Mensaje
            </button>
            <button onClick={() => open('calls')}>
              <span>
                <Video />
                <ChevronDown />
              </span>
              Llamar
            </button>
            <button onClick={() => window.dispatchEvent(new Event('nexus:status-picker'))}>
              <span>
                <CircleFadingPlus />
              </span>
              Estado
            </button>
          </div>
        </div>
        {p.error && <p role="alert">{p.error}</p>}
        <div className="gi-description">
          {chat.description ? (
            <div
              role={access.edit ? 'button' : undefined}
              tabIndex={access.edit ? 0 : undefined}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.target === e.currentTarget) describe();
              }}
              onClick={(e) => {
                if (!(e.target as Element).closest('a')) describe();
              }}
            >
              <RichText text={chat.description} />
            </div>
          ) : (
            access.edit && <button onClick={describe}>Añadir descripción del grupo</button>
          )}
          <small>
            {creator ? 'Creado por ' + creator : 'Grupo creado'}
            {chat.createdAt ? ', ' + new Date(chat.createdAt).toLocaleDateString('es') : ''}
          </small>
        </div>
        <nav aria-label="Secciones del grupo" ref={tabs}>
          {sections.map((name, i) => (
            <button key={name} aria-current={tab === i ? 'location' : undefined} onClick={() => jump(i)}>
              {name}
            </button>
          ))}
        </nav>
        <section data-gi-section="members">
          <div className="gi-heading">
            {search ? (
              <input
                aria-label="Buscar miembro"
                autoFocus
                type="search"
                placeholder="Buscar miembro"
                value={query}
                onChange={(e) => changeQuery(e.target.value)}
              />
            ) : (
              chat.participants.length + (chat.participants.length === 1 ? ' miembro' : ' miembros')
            )}
            <button
              aria-label={search ? 'Cerrar búsqueda' : 'Buscar miembro'}
              onClick={() => {
                if (search) cancelSearch();
                else {
                  setSearch(true);
                  jump(0);
                }
              }}
            >
              {search ? <X /> : <Search />}
            </button>
          </div>
          {!search && access.add && (
            <Action icon={<UserPlus />} title="Añadir miembros" run={() => open('members')} />
          )}
          {!search && (
            <Action
              icon={<ContactRound />}
              title="Añadir miembros a contactos"
              run={() => open('contacts')}
            />
          )}
          {roster.slice(0, expanded || search ? undefined : 7).map((m) => (
            <div className="gi-member" key={m.id}>
              <img loading="lazy" src={faces[m.id] || avatar(m.person?.foto)} alt="" />
              <div>
                <span>{m.label}</span>
                {m.me ? (
                  <button className="gi-tag" onClick={() => open('alias')}>
                    {m.tag || 'Añadir etiqueta de miembro'}
                  </button>
                ) : (
                  m.tag && <small>{m.tag}</small>
                )}
              </div>
              {m.number && <small>{m.number}</small>}
              {m.admin && <em>Admin. del grupo</em>}
            </div>
          ))}
          {search && !roster.length && <p>No se encontraron miembros.</p>}
          {!search && !expanded && roster.length > 7 && (
            <button className="gi-link" onClick={() => expand(true)}>
              Ver todos ({roster.length - 7} más)
            </button>
          )}
          {!search && (
            <button className="gi-link" onClick={() => group('history')}>
              Ver cambios en los miembros
            </button>
          )}
        </section>
        <section data-gi-section="media">
          <button className="gi-heading" onClick={() => p.view('files')}>
            <span>Archivos multimedia, enlaces y documentos</span>
            {media.length.toLocaleString('es')}
            <ChevronRight />
          </button>
          {!!images.length && (
            <div className="gi-images">
              {images.map((m) => (
                <button key={m.id} onClick={() => p.image(m.id)}>
                  <img src={p.urls[m.id]} alt="Imagen compartida" />
                </button>
              ))}
            </div>
          )}
          <Action
            icon={<Images />}
            title="Administrar almacenamiento"
            note={size !== undefined ? sizeLabel(size) : undefined}
            run={() => open('storage')}
          />
        </section>
        <section data-gi-section="settings">
          <div className="gi-heading">Ajustes</div>
          <Action
            icon={<Bell />}
            title="Notificaciones"
            note={p.muted ? 'Silenciadas' : 'Activadas'}
            run={() => action('mute')}
          />
          <Action
            icon={<ThumbsUp />}
            title="Reacciones del grupo"
            end={<Diamond />}
            run={() => open('reactions')}
          />
          <Action icon={<Photo />} title="Visibilidad de archivos multimedia" run={() => open('gallery')} />
          {access.admin && (
            <>
              <Action icon={<Shield />} title="Permisos del grupo" run={() => group('permissions')} />
              <Action icon={<Link2 />} title="Enlace de invitación al grupo" run={() => group('invite')} />
            </>
          )}
          <hr />
          <Action
            icon={<Lock />}
            title="Cifrado"
            run={() => p.view('security')}
            note={
              chat.e2ee === 'v1'
                ? 'Los mensajes están cifrados de extremo a extremo. Más información'
                : 'Consultar la seguridad de este grupo'
            }
          />
          <Action
            icon={<Timer />}
            title="Mensajes temporales"
            run={access.edit ? () => action('temporary') : undefined}
            note={
              access.edit
                ? p.duration
                : p.duration + ' · Solo los administradores pueden cambiar esta opción.'
            }
            end={!access.edit ? <Lock size={15} /> : undefined}
          />
          <Action
            icon={<LockKeyhole />}
            title="Restringir chat"
            run={() => action('restrict')}
            note="Restringe y oculta este chat en este dispositivo."
            end={<i className="gi-toggle" data-on={restricted} />}
          />
          <Action
            icon={<ShieldHalf />}
            title="Chat limitado"
            note="Desactivado"
            run={() => open('limited')}
          />
          <hr />
          <Action
            icon={<Users className="gi-green" />}
            title="Crear un grupo similar"
            note="Empieza con los mismos miembros. Luego, podrás quitarlos y añadir nuevos."
            run={() => open('similar')}
          />
          <hr />
          <Action
            icon={<Heart />}
            title={p.favorite ? 'Quitar de Favoritos' : 'Añadir a Favoritos'}
            run={() => action('favorite')}
          />
          <Action icon={<ListPlus />} title="Añadir a la lista" run={() => action('lists')} />
          <Action icon={<Download />} title="Exportar chat" run={() => open('export')} />
          <div className="gi-danger">
            <Action icon={<CircleMinus />} title="Vaciar chat" run={p.clear} />
            <hr />
            <Action icon={<LogOut />} title="Abandonar grupo" run={() => group('leave')} />
            <Action icon={<ThumbsDown />} title="Reportar grupo" run={() => action('report')} />
          </div>
        </section>
      </div>
      {(overlay === 'more' || overlay === 'calls') && (
        <>
          <button className="gi-mask" aria-label="Cerrar menú" onClick={back} />
          <div role="menu" className={'gi-pop gi-' + overlay}>
            {overlay === 'more' ? (
              <>
                {access.add && item('Añadir miembros', () => open('members'))}
                {access.edit && item('Editar nombre', () => open('title'))}
                {access.edit && item('Editar descripción', () => open('description'))}
                {item('Crear un grupo similar', () => open('similar'))}
                {item('Exportar chat', () => open('export'))}
              </>
            ) : (
              <>
                {item('Llamada de voz', () => p.call(false))}
                {item('Videollamada', () => p.call(true))}
              </>
            )}
          </div>
        </>
      )}
      {field && (
        <GroupInfoEditor
          kind={field}
          initial={field === 'alias' ? chat.aliases?.[uid] || '' : chat[field] || ''}
          close={() => open()}
          save={(v) => save(field, v)}
          busy={busy}
          error={error}
        />
      )}
      {overlay === 'photo' && (
        <PhotoView
          title="Imagen del grupo"
          src={photo}
          close={() => open()}
          edit={access.edit ? pickPhoto : undefined}
        />
      )}
      {sheet && (
        <PhotoSheet
          group
          title="Imagen del grupo"
          exists={!!chat.photoURL}
          close={() => setSheet(false)}
          save={(f) => save('photo', f)}
          error={error}
          busy={busy}
        />
      )}
      {overlay === 'storage' && (
        <PhoneReferencePage className="pg-storage" title="Administrar almacenamiento" onBack={back}>
          <StorageData
            uid={uid}
            manage
            phone
            scope={keys}
            onManage={() => {}}
            onQuality={() => {}}
            onDownloads={() => {}}
          />
        </PhoneReferencePage>
      )}
      {(overlay === 'members' || overlay === 'contacts' || overlay === 'similar') && (
        <GroupPeople user={user} users={users} chat={chat} mode={overlay} close={() => open()} />
      )}
      {overlay === 'limited' && <OfferPage kind="limited" uid={uid} close={back} />}
      {overlay === 'export' && (
        <SettingsDialog
          title="Exportar chat"
          className="gi-export"
          onClose={back}
          actions={
            <>
              <button disabled={busy} onClick={() => void download(false)}>
                Sin archivos
              </button>
              <button disabled={busy} onClick={() => void download(true)}>
                Incluir archivos
              </button>
            </>
          }
        >
          <p>
            Si añades archivos multimedia, aumentará el tamaño de exportación del chat. Solo se incluirán las
            copias disponibles en este navegador.
          </p>
          {busy && <progress aria-label="Exportando chat" />}
          {error && <p role="alert">{error}</p>}
        </SettingsDialog>
      )}
      {(overlay === 'gallery' || overlay === 'reactions') && (
        <SettingsDialog
          title={overlay === 'gallery' ? 'Visibilidad de archivos multimedia' : 'Reacciones del grupo'}
          onClose={back}
          actions={<button onClick={back}>Aceptar</button>}
        >
          <p>
            {overlay === 'gallery'
              ? 'El navegador no permite guardar automáticamente en la galería del teléfono. Puedes descargar los archivos desde Contenido multimedia.'
              : 'La personalización de reacciones del grupo todavía no está disponible en Nexus Chat.'}
          </p>
        </SettingsDialog>
      )}
    </aside>
  );
}
