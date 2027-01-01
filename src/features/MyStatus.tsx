import { useEffect, useState, useRef } from 'react';
import { ArrowLeft, MoreVertical, List, X, Heart, Lock, MessageSquareText, Plus, Users } from 'lucide-react';
import { onSnapshot, collection } from 'firebase/firestore';
import { db } from '../firebase';
import type { StatusRecord } from './StatusExperience';
import type { UserProfile } from '../types';
import { statusUpdateTime } from './messengerReferenceModel';
import { avatar } from './avatar';
import { statusFontStyle } from './statusStyle';
import { sendStatusMessage, statusFile } from './statusActions';
import { useMobileBack } from './useMobileBack';
import ChannelStatusCard from './ChannelStatusCard';
import './status-studio.css';
type View = { uid: string; at: number; emoji: string };
type Props = {
  items: StatusRecord[];
  current: StatusRecord;
  user: UserProfile;
  users: UserProfile[];
  photo: string;
  urls: Record<string, string>;
  open: (s: StatusRecord) => void;
  close: () => void;
  create: () => void;
  remove: (s: StatusRecord) => Promise<void>;
  contact?: (uid: string) => void;
};
export default function MyStatus({
  items,
  current,
  user,
  users,
  photo,
  urls,
  open,
  close,
  create,
  remove,
  contact,
}: Props) {
  const [page, show] = useState<'watch' | 'views' | 'manage'>('watch'),
    [menu, setMenu] = useState<'options' | 'delete' | 'forward'>(),
    [target, pick] = useState<StatusRecord>(),
    [views, setViews] = useState<Record<string, View[]>>({}),
    [error, fail] = useState(''),
    [busy, setBusy] = useState(false),
    [hold, pause] = useState(false),
    [progress, set] = useState(0);
  const video = useRef<HTMLMediaElement | null>(null),
    start = useRef([0, 0, 0]),
    clock = useRef(0);
  const id = current.id,
    index = items.findIndex((s) => s.id === id),
    url = urls[id],
    item = target || current;
  const people = (s: StatusRecord) => (user.privacy?.readReceipts === false ? [] : views[s.id] || []),
    name = (uid: string) => users.find((u) => u.uid === uid);
  const frozen = !!menu || page !== 'watch' || hold || busy || !!error;
  useEffect(() => {
    if (target && !items.some((s) => s.id === target.id)) {
      setMenu(undefined);
      pick(undefined);
    }
  }, [items, target]);
  const back = () => {
    if (busy) return;
    fail('');
    if (menu) setMenu(undefined);
    else if (page === 'manage') show('views');
    else if (page === 'views') show('watch');
    else close();
  };
  useMobileBack(true, back, 88);
  const ids = JSON.stringify(items.map((s) => s.id));
  useEffect(() => {
    if (user.privacy?.readReceipts === false) return;
    const stops = items.map((s) =>
      onSnapshot(
        collection(db, 'statuses', s.id, 'reactions'),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...d.data(), uid: d.id }) as View).sort((a, b) => b.at - a.at);
          setViews((old) => ({ ...old, [s.id]: list }));
        },
        () => fail('No se pudieron consultar las visualizaciones.'),
      ),
    );
    return () => stops.forEach((stop) => stop());
  }, [ids, user.privacy?.readReceipts]);
  function next(delta = 1) {
    const entry = items[index + delta];
    if (entry) open(entry);
    else if (delta > 0) close();
    else {
      clock.current = 0;
      if (video.current) video.current.currentTime = 0;
    }
  }
  useEffect(() => {
    clock.current = 0;
    set(0);
    pause(false);
  }, [id]);
  useEffect(() => {
    const m = video.current;
    if (frozen || (current.fileUrl && !url)) {
      m?.pause();
      return;
    }
    if (m) m.play().catch(() => pause(true));
    const t = setInterval(() => {
      if (document.hidden) return;
      if (m) {
        if (Number.isFinite(m.duration)) set(m.currentTime / m.duration);
        return;
      }
      clock.current += 60;
      set(Math.min(1, clock.current / 7000));
      if (clock.current >= 7000) next();
    }, 60);
    return () => clearInterval(t);
  }, [frozen, id, url, ids]);
  const options = (s: StatusRecord) => {
    pick(s);
    setMenu('options');
  };
  const thumb = (s: StatusRecord) => (
    <span className="ss-thumb" style={{ background: s.style?.background || '#183c36' }}>
      {urls[s.id] ? (
        s.mediaType === 'image' ? (
          <img src={urls[s.id]} alt="" />
        ) : s.mediaType === 'video' ? (
          <video muted playsInline src={urls[s.id]} />
        ) : (
          '♫'
        )
      ) : (
        s.text.slice(0, 36)
      )}
    </span>
  );
  async function act(action: string, to?: string) {
    if (busy) return;
    setBusy(true);
    fail('');
    try {
      if (action === 'delete') {
        await remove(item);
        if (item.id === id) {
          const other = items.find((s) => s.id !== id);
          if (other) open(other);
          else close();
        }
      } else if (to) {
        await sendStatusMessage(
          user.uid,
          to,
          item.text,
          item.fileUrl ? await statusFile(item, urls[item.id]) : undefined,
        );
      } else {
        const file = await statusFile(item, urls[item.id]);
        if (action === 'share') {
          const payload = item.fileUrl ? { text: item.text, files: [file] } : { text: item.text };
          if (!navigator.share || (navigator.canShare && !navigator.canShare(payload)))
            throw Error('Este navegador no permite compartir este formato. Usa Guardar.');
          await navigator.share(payload);
        } else {
          const a = document.createElement('a');
          a.download = file.name;
          a.href = URL.createObjectURL(file);
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        }
      }
      setMenu(undefined);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        fail(
          e instanceof Error && e.message.startsWith('Este navegador')
            ? e.message
            : 'No se pudo completar la acción. Inténtalo de nuevo.',
        );
    } finally {
      setBusy(false);
    }
  }
  const rows = [...items].reverse(),
    counts = (s: StatusRecord) => (
      <>
        Visto por {user.privacy?.readReceipts === false ? '—' : people(s).length}{' '}
        {people(s).some((v) => v.emoji) && <Heart size={14} fill="#21cf6a" color="#21cf6a" />}
      </>
    );
  const footer = (
    <small className="ss-note">
      <Lock size={12} /> Tus estados desaparecen en 24 horas.
    </small>
  );
  return (
    <section className="ss ss-owner" role="dialog" aria-label="Mi estado">
      <div
        className="ss-display"
        style={{ background: current.mediaType ? 'black' : current.style?.background || '#183c36' }}
        onPointerDown={(e) => {
          start.current = [e.clientX, e.clientY, Date.now()];
          e.currentTarget.setPointerCapture(e.pointerId);
          pause(true);
        }}
        onPointerCancel={() => pause(false)}
        onPointerUp={(e) => {
          if (video.current?.paused) void video.current.play().catch(() => {});
          pause(false);
          if (start.current[1] - e.clientY > 48) show('views');
          else if (e.clientY - start.current[1] > 65) close();
          else if (Date.now() - start.current[2] < 280) next(e.clientX < innerWidth * 0.3 ? -1 : 1);
        }}
      >
        {current.mediaType === 'image' && url ? (
          <img src={url} alt="Mi estado" />
        ) : current.mediaType && url ? (
          <video
            key={id}
            playsInline
            ref={(e) => {
              video.current = e;
            }}
            onEnded={() => next()}
            onError={() => fail('No se pudo reproducir el archivo.')}
            src={url}
          />
        ) : current.fileUrl ? (
          <progress />
        ) : current.style?.channel ? (
          <ChannelStatusCard channel={current.style.channel} interactive />
        ) : (
          <p style={statusFontStyle(current.style?.font)}>{current.text}</p>
        )}
        {current.fileUrl && current.text && <aside>{current.text}</aside>}
      </div>
      <div className="ss-track">
        {items.map((s, i) => (
          <i key={s.id}>
            <b style={{ width: (i < index ? 100 : i === index ? progress * 100 : 0) + '%' }} />
          </i>
        ))}
      </div>
      <header>
        <button aria-label="Cerrar estado" onClick={close}>
          <ArrowLeft />
        </button>
        <img src={photo} alt="" />
        <div>
          Mi estado<small>{statusUpdateTime(current.createdAt)}</small>
        </div>
        <button aria-label="Opciones de mi estado" onClick={() => options(current)}>
          <MoreVertical />
        </button>
      </header>
      <button className="ss-count" onClick={() => show('views')}>
        {people(current)
          .slice(0, 3)
          .map((v) => (
            <img key={v.uid} src={avatar(name(v.uid)?.foto)} alt="" />
          ))}
        {counts(current)}
      </button>
      {page !== 'watch' && (
        <div className="ss-panel">
          <header>
            <button aria-label="Volver" onClick={back}>
              {page === 'manage' ? <ArrowLeft /> : <X />}
            </button>
            <div>{page === 'manage' ? 'Administra los estados' : ''}</div>
            {page === 'views' && (
              <button aria-label="Administrar estados" onClick={() => show('manage')}>
                <List />
              </button>
            )}
          </header>
          {page === 'views' ? (
            <>
              <div className="ss-strip">
                {items.map((s) => (
                  <button
                    key={s.id}
                    aria-pressed={id === s.id}
                    aria-label={'Ver ' + statusUpdateTime(s.createdAt)}
                    onClick={() => open(s)}
                  >
                    {thumb(s)}
                  </button>
                ))}
                <button
                  onClick={() => {
                    close();
                    create();
                  }}
                >
                  <img src={photo} alt="" />
                  <Plus />
                  Añadir estado
                </button>
              </div>
              <div className="ss-row">
                <Users size={16} /> {current.audienceIds?.length ?? 0} destinatarios
                <div />
                <button aria-label="Opciones" onClick={() => options(current)}>
                  <MoreVertical />
                </button>
              </div>
              <small>
                {user.privacy?.readReceipts === false
                  ? 'Las confirmaciones de lectura están desactivadas.'
                  : people(current).length + ' visualizaciones'}
              </small>
              {people(current).map((v) => (
                <div key={v.uid} className="ss-row">
                  <img src={avatar(name(v.uid)?.foto)} alt="" />
                  <div>
                    {name(v.uid)?.nombre || 'Contacto'} {v.emoji}
                    <small>{statusUpdateTime(v.at)}</small>
                  </div>
                  {contact && (
                    <button
                      aria-label="Mensaje"
                      onClick={() => {
                        close();
                        contact(v.uid);
                      }}
                    >
                      <MessageSquareText size={18} />
                    </button>
                  )}
                </div>
              ))}
            </>
          ) : (
            rows.map((s) => (
              <div className="ss-row" key={s.id}>
                {thumb(s)}
                <button
                  className="ss-grow"
                  onClick={() => {
                    open(s);
                    show('watch');
                  }}
                >
                  {counts(s)}
                  <small>
                    {statusUpdateTime(s.createdAt)} · {s.audienceIds?.length ?? 0} destinatarios
                  </small>
                </button>
                <button aria-label="Más opciones" onClick={() => options(s)}>
                  <MoreVertical />
                </button>
              </div>
            ))
          )}
          {footer}
        </div>
      )}
      {menu && (
        <div className="ss-mask" onClick={back}>
          <div className={menu === 'options' ? 'ss-menu' : 'ss-box'} onClick={(e) => e.stopPropagation()}>
            {menu === 'options' ? (
              <>
                <button onClick={() => setMenu('forward')}>Reenviar</button>
                <button onClick={() => act('save')}>Guardar</button>
                {page === 'manage' && <button onClick={() => act('share')}>Compartir...</button>}
                <button onClick={() => setMenu('delete')}>Eliminar</button>
              </>
            ) : menu === 'delete' ? (
              <>
                ¿Eliminar este estado para todos?
                <footer>
                  <button onClick={back}>Cancelar</button>
                  <button onClick={() => act('delete')}>Eliminar</button>
                </footer>
              </>
            ) : (
              <>
                <h3>Reenviar a</h3>
                {users
                  .filter(
                    (u) =>
                      u.uid !== user.uid &&
                      user.privacy?.contactIds?.includes(u.uid) &&
                      !user.privacy?.blockedIds?.includes(u.uid),
                  )
                  .map((u) => (
                    <button key={u.uid} onClick={() => act('send', u.uid)}>
                      {u.nombre}
                    </button>
                  ))}
                {!user.privacy?.contactIds?.length && <p>No hay contactos guardados.</p>}
                <button onClick={back}>Cancelar</button>
              </>
            )}
            {busy && <progress />}
          </div>
        </div>
      )}
      {error && (
        <button className="ss-error" onClick={() => fail('')}>
          {error}
        </button>
      )}
    </section>
  );
}
