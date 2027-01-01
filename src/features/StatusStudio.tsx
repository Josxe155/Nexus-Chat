import { useState, useRef, useEffect, type PointerEvent } from 'react';
import {
  ArrowLeft,
  AtSign,
  Check,
  Crop,
  Heart,
  ImagePlus,
  Music,
  Pencil,
  Plus,
  RotateCw,
  Search,
  SendHorizontal,
  Sticker,
  Undo2,
  X,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Lock,
  MessageSquare,
  Eye,
  Star,
  ArrowRight,
  Play,
  Pause,
} from 'lucide-react';
import type { UserProfile } from '../types';
import { DraftAudience, type StatusChoice } from './StatusAudience';
import { statusAudience, type PrivacyOptions } from './privacy';
import { avatar } from './avatar';
import { STATUS_FONTS, statusFontStyle } from './statusStyle';
import { useMobileBack } from './useMobileBack';
import { paint, renderPhoto, soundtrack, full, resizeRect, type Mark, type Rect } from './statusCanvas';
import { sendStatusMessage } from './statusActions';
import { canMentionGroup } from './statusRecipients';
import { isChatRestricted } from './chatRestrictions';
import { enqueueMessage } from './Outbox';
import { savedStickers, recentStickers, savedStickerBlob, type SavedSticker } from './stickerLibrary';
import './status-studio.css';

type Panel =
  | 'crop'
  | 'pen'
  | 'label'
  | 'stickers'
  | 'music'
  | 'mentions'
  | 'gallery'
  | 'discard'
  | 'filters'
  | 'friends';
type Props = {
  chats?: import('../types').Chat[];
  file: File;
  preview: string;
  uid: string;
  contacts: UserProfile[];
  privacy: PrivacyOptions;
  recents: { name: string; blob: Blob; url: string }[];
  initial: string;
  choose: (file: File) => void;
  close: () => void;
  send: (caption: string, file: File, choice?: StatusChoice) => Promise<void>;
  choice?: StatusChoice;
  select: (choice: StatusChoice) => void;
  bottom: number;
};
const filters = ['none', 'grayscale(1)', 'sepia(.8)', 'saturate(1.8)', 'contrast(1.35)', 'brightness(1.3)'];
const filterNames = ['Ninguno', 'Blanco y negro', 'Sepia', 'Intenso', 'Contraste', 'Luz'];
function LocalSticker({ sticker, place }: { sticker: SavedSticker; place: (img: HTMLImageElement) => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true,
      url = '';
    if (sticker.blobId)
      savedStickerBlob(sticker.blobId)
        .then((blob) => {
          if (blob && live) {
            url = URL.createObjectURL(blob);
            setSrc(url);
          }
        })
        .catch(() => {});
    else if (sticker.url.startsWith('data:') || sticker.url.startsWith('blob:')) setSrc(sticker.url);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [sticker.id]);
  return src ? (
    <button
      onClick={(e) => {
        const img = e.currentTarget.querySelector('img');
        if (img?.naturalWidth) place(img);
      }}
    >
      <img src={src} alt={sticker.name} />
    </button>
  ) : null;
}
const shapes = ['↗', '◯', '□', '💭', '🗨', '💬'];
const emojis = [
  '😀',
  '😂',
  '🥹',
  '😍',
  '🤩',
  '😎',
  '🥳',
  '🤗',
  '🔥',
  '💚',
  '❤️',
  '🎉',
  '✨',
  '🌙',
  '🌸',
  '👍',
];
const readImage = async (file: File) => {
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
};
export default function StatusStudio({
  chats = [],
  file,
  preview,
  uid,
  contacts,
  privacy,
  recents,
  initial,
  choose,
  close,
  send,
  choice,
  select,
  bottom,
}: Props) {
  const image = file.type.startsWith('image/'),
    canvas = useRef<HTMLCanvasElement>(null),
    photo = useRef<HTMLInputElement>(null),
    pick = useRef<HTMLInputElement>(null),
    music = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<Panel>(),
    [caption, setCaption] = useState(initial),
    [base, setBase] = useState<HTMLImageElement>(),
    [marks, draw] = useState<Mark[]>([]),
    [filter, setFilter] = useState(0),
    [rect, crop] = useState(full),
    [size, brush] = useState(0.014),
    [color, tint] = useState('white'),
    [label, type] = useState(''),
    [font, face] = useState('bold'),
    [align, justify] = useState<'left' | 'center' | 'right'>('center'),
    [box, fill] = useState(false);
  const [help, info] = useState(false),
    [query, find] = useState(''),
    [mentions, mention] = useState<string[]>([]),
    [friends, setFriends] = useState<string[]>(choice?.statusIncluded || privacy.statusIncluded),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [track, setTrack] = useState<File>(),
    [songs, addSongs] = useState<File[]>([]),
    [playing, play] = useState<File>(),
    [starred, star] = useState<File[]>([]),
    [tab, switchTab] = useState<'stickers' | 'emoji'>('stickers');
  const task = useRef(new AbortController()),
    drag = useRef<{ x: number; y: number; rect: Rect; corner: string; index: number } | undefined>(undefined),
    checkpoint = useRef(0),
    swipe = useRef(0),
    saved = useRef<{ base: HTMLImageElement; marks: Mark[]; filter: number } | undefined>(undefined);
  const allowed = statusAudience({ ...privacy, ...choice }, uid),
    people = contacts.filter(
      (u) => u.uid !== uid && privacy.contactIds.includes(u.uid) && !privacy.blockedIds.includes(u.uid),
    ),
    matching = people.filter(
      (u) =>
        (panel === 'friends' || allowed.includes(u.uid)) &&
        u.nombre.toLowerCase().includes(query.toLowerCase()),
    );
  const [groups, chooseGroups] = useState<string[]>([]);
  const available = chats.filter((c) => canMentionGroup(c, uid, allowed) && !isChatRestricted(uid, c.id));
  const drawing = panel === 'pen' || panel === 'crop' || panel === 'label';
  useEffect(() => {
    if (!choice) return;
    mention((old) => old.filter((id) => allowed.includes(id)));
    chooseGroups((old) => old.filter((id) => available.some((c) => c.id === id)));
  }, [choice]);
  const open = (v?: Panel) => {
    fail('');
    find('');
    info(false);
    play(undefined);
    checkpoint.current = marks.length;
    setPanel(v);
  };
  function back() {
    if (busy) return;
    if (help) {
      info(false);
      return;
    }
    if (!panel) {
      open('discard');
      return;
    }
    if (panel === 'pen') draw(marks.slice(0, checkpoint.current));
    if (panel === 'crop' && saved.current) {
      setBase(saved.current.base);
      draw(saved.current.marks);
      setFilter(saved.current.filter);
      crop(full);
    }
    if (panel === 'label') type('');
    open();
  }
  useMobileBack(true, back, 100);
  useEffect(() => {
    const ctrl = new AbortController();
    task.current = ctrl;
    return () => ctrl.abort();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.status-people')) back();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  useEffect(() => {
    if (!image) return;
    let live = true;
    readImage(file)
      .then((img) => {
        if (live) setBase(img);
      })
      .catch(() => {
        if (live) fail('No se pudo abrir la foto.');
      });
    return () => {
      live = false;
    };
  }, [file]);
  useEffect(() => {
    if (canvas.current && base) paint(canvas.current, base, marks, filters[filter]);
  }, [base, marks, filter]);
  useEffect(() => {
    if (!playing) return;
    const url = URL.createObjectURL(playing),
      audio = new Audio(url);
    audio.onended = () => play(undefined);
    audio.play().catch(() => {
      fail('No se pudo reproducir este audio.');
      play(undefined);
    });
    return () => {
      audio.pause();
      URL.revokeObjectURL(url);
    };
  }, [playing]);
  const add = (text: string, icon = false, img?: HTMLImageElement) => {
    draw([
      ...marks,
      {
        kind: img ? 'photo' : 'label',
        text,
        image: img,
        points: [[0.5, 0.5]],
        size: img ? 0.34 : icon ? 0.16 : 0.082,
        face: font,
        color: icon ? '#21dc79' : color,
        align,
        box: !icon && box,
      },
    ]);
    type('');
    open();
  };
  function point(e: PointerEvent) {
    const r = canvas.current!.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    ];
  }
  function down(e: PointerEvent) {
    if (!base || busy) return;
    const [x, y] = point(e);
    let index = -1;
    if (panel === 'pen') {
      index = marks.length;
      draw([...marks, { kind: 'line', points: [[x, y]], size, color }]);
    } else if (!panel)
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i];
        if (
          m.kind !== 'line' &&
          Math.abs(x - m.points[0][0]) < Math.max(0.19, m.size) &&
          Math.abs(y - m.points[0][1]) < Math.max(0.11, m.size)
        ) {
          index = i;
          break;
        }
      }
    drag.current = { x, y, rect, corner: (e.target as HTMLElement).dataset.corner || '', index };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const [x, y] = point(e);
    if (panel === 'crop') crop(resizeRect(d.rect, x - d.x, y - d.y, d.corner));
    else if (d.index >= 0)
      draw((prev) =>
        prev.map((m, i) =>
          i === d.index ? { ...m, points: m.kind === 'line' ? [...m.points, [x, y]] : [[x, y]] } : m,
        ),
      );
  }
  async function applyCrop(turn = false) {
    if (busy) return;
    wait(true);
    try {
      setBase(await readImage(await renderPhoto(canvas.current!, rect, turn)));
      crop(full);
      draw([]);
      setFilter(0);
      if (!turn) open();
    } catch {
      fail('No se pudo recortar la imagen.');
    } finally {
      wait(false);
    }
  }
  async function publish() {
    if (busy || (image && !base)) return;
    wait(true);
    fail('');
    const signal = task.current.signal;
    try {
      if (
        groups.some((id) => !available.some((c) => c.id === id)) ||
        mentions.some((id) => !allowed.includes(id))
      )
        throw Error('Revisa las menciones. Algún contacto está fuera del público elegido.');
      const output = track
        ? await soundtrack(canvas.current!, track, signal)
        : image && (marks.length || filter || base !== original.current)
          ? await renderPhoto(canvas.current!)
          : file;
      if (signal.aborted) return;
      if (output.size > 20 * 1024 ** 2) throw Error('El archivo supera los 20 MB.');
      await send(caption.trim(), output, choice);
      let failed = false;
      for (const id of mentions)
        try {
          await sendStatusMessage(uid, id, 'Te mencioné en mi estado.');
        } catch {
          failed = true;
        }
      for (const chat of available.filter((c) => groups.includes(c.id)))
        try {
          await enqueueMessage(chat, uid, 'Mencioné a este grupo en mi estado.');
        } catch {
          failed = true;
        }
      if (failed) window.dispatchEvent(new CustomEvent('nexus:status-mention-error'));
    } catch (e) {
      fail(
        e instanceof Error && e.message && !e.message.includes('Firebase')
          ? e.message
          : 'No se pudo publicar. Prueba sin música.',
      );
    } finally {
      wait(false);
    }
  }
  const original = useRef<HTMLImageElement | undefined>(undefined);
  useEffect(() => {
    if (base && !original.current) original.current = base;
  }, [base]);
  const toggle = (id: string, list: string[]) =>
    list.includes(id) ? list.filter((i) => i !== id) : [...list, id];
  const undo = (
    <button aria-label="Deshacer" onClick={() => draw(marks.slice(0, -1))}>
      <Undo2 />
    </button>
  );
  const songList = songs
    .filter((f) => f.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(starred.includes(b)) - Number(starred.includes(a)));
  return (
    <section className="ss ss-studio" role="dialog" aria-label="Editar estado" style={{ bottom }}>
      <input
        hidden
        type="file"
        accept="image/*,video/*"
        ref={pick}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (!f.size || f.size > 20 * 1024 ** 2 || !/^(image|video)\//.test(f.type))
              fail('Elige una imagen o video de hasta 20 MB.');
            else choose(f);
          }
          e.target.value = '';
        }}
      />
      <input
        hidden
        type="file"
        accept="image/*"
        ref={photo}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f)
            try {
              add('', true, await readImage(f));
            } catch {
              fail('No se pudo añadir esa foto.');
            }
        }}
      />
      <input
        hidden
        type="file"
        accept="audio/*"
        multiple
        ref={music}
        onChange={(e) => {
          addSongs([...songs, ...Array.from(e.target.files || [])]);
          e.target.value = '';
        }}
      />
      <div
        className="ss-display"
        onPointerDown={(e) => (swipe.current = e.clientY)}
        onPointerUp={(e) => {
          if (!panel && image && swipe.current - e.clientY > 70 && (drag.current?.index ?? -1) < 0)
            open('filters');
          drag.current = undefined;
        }}
        onPointerCancel={() => (drag.current = undefined)}
      >
        {image ? (
          <div className="ss-picture" onPointerDown={down} onPointerMove={move}>
            <canvas ref={canvas} />
            {panel === 'crop' && (
              <div
                className="ss-crop"
                style={{
                  left: rect.x * 100 + '%',
                  top: rect.y * 100 + '%',
                  width: rect.w * 100 + '%',
                  height: rect.h * 100 + '%',
                }}
              >
                {['tl', 'tr', 'bl', 'br'].map((c) => (
                  <i key={c} data-corner={c} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <video src={preview} playsInline controls />
        )}
      </div>
      {!drawing && (
        <>
          <header>
            <button aria-label="Cerrar edición" onClick={back}>
              <X />
            </button>
            <div />
            {image && base && (
              <>
                {marks.length > 0 && undo}
                <button aria-label="Música" onClick={() => open('music')}>
                  <Music />
                </button>
                <button
                  aria-label="Recortar"
                  onClick={() => {
                    saved.current = { base, marks, filter };
                    open('crop');
                  }}
                >
                  <Crop />
                </button>
                <button aria-label="Stickers" onClick={() => open('stickers')}>
                  <Sticker />
                </button>
                <button aria-label="Añadir texto" onClick={() => open('label')}>
                  Aa
                </button>
                <button aria-label="Dibujar" onClick={() => open('pen')}>
                  <Pencil />
                </button>
              </>
            )}
          </header>
          <div className="ss-bottom">
            {track && <button onClick={() => setTrack(undefined)}>♫ {track.name} ×</button>}
            {image && (
              <button className="ss-hint" onClick={() => open('filters')}>
                ⌃<br />
                Desliza hacia arriba para ver filtros.
              </button>
            )}
            <div className="ss-input">
              <button aria-label="Recientes" onClick={() => open('gallery')}>
                <ImagePlus />
              </button>
              <input
                maxLength={1000}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                aria-label="Comentario del estado"
                placeholder="Añade un comentario..."
              />
              <button aria-label="Añade menciones" onClick={() => open('mentions')}>
                <AtSign />
                {mentions.length + groups.length || ''}
              </button>
            </div>
            <footer>
              <DraftAudience
                uid={uid}
                privacy={{ ...privacy, ...choice }}
                contacts={contacts}
                onSave={async (c) => {
                  select(c);
                  return true;
                }}
              />
              <button className="ss-friends" onClick={() => open('friends')}>
                <Heart size={15} fill="#ac6cf9" color="#ac6cf9" />
                Mejores amigos
              </button>
              <button
                className="ss-send"
                aria-label="Publicar estado"
                disabled={busy || (image && !base)}
                onClick={publish}
              >
                <SendHorizontal />
              </button>
            </footer>
          </div>
        </>
      )}
      {panel === 'crop' && (
        <footer className="ss-tools">
          <button onClick={back}>Cancelar</button>
          <button aria-label="Rotar" onClick={() => applyCrop(true)}>
            <RotateCw />
          </button>
          <button onClick={() => applyCrop()}>OK</button>
        </footer>
      )}
      {(panel === 'label' || panel === 'pen') && (
        <div className={'ss-edit ' + panel}>
          <header>
            <button onClick={() => (panel === 'pen' || !label.trim() ? open() : add(label))}>OK</button>
            <div />
            {panel === 'label' ? (
              <>
                <button
                  aria-label="Alineación"
                  onClick={() => justify(align === 'left' ? 'center' : align === 'center' ? 'right' : 'left')}
                >
                  {align === 'left' ? <AlignLeft /> : align === 'right' ? <AlignRight /> : <AlignCenter />}
                </button>
                <button aria-label="Fondo de texto" onClick={() => fill(!box)}>
                  A
                </button>
              </>
            ) : (
              marks.length > checkpoint.current && undo
            )}
            <div />
          </header>
          <input
            className="ss-hue"
            defaultValue="0"
            aria-label="Color"
            type="range"
            min="0"
            max="380"
            onChange={(e) =>
              tint(
                +e.target.value < 10
                  ? 'white'
                  : +e.target.value > 370
                    ? 'black'
                    : 'hsl(' + e.target.value + ' 92% 55%)',
              )
            }
          />
          {panel === 'label' && (
            <textarea
              data-box={box}
              autoFocus
              aria-label="Texto de la foto"
              value={label}
              placeholder="Añade texto"
              maxLength={240}
              style={{
                ...statusFontStyle(font),
                textAlign: align,
                color,
                background: box ? '#0009' : 'transparent',
              }}
              onChange={(e) => type(e.target.value)}
            />
          )}
          <footer className="ss-tools">
            {panel === 'label'
              ? STATUS_FONTS.map((f) => (
                  <button
                    style={statusFontStyle(f)}
                    key={f}
                    aria-pressed={font === f}
                    onClick={() => face(f)}
                  >
                    Aa
                  </button>
                ))
              : [0.006, 0.014, 0.035].map((v) => (
                  <button
                    key={v}
                    aria-label={'Grosor ' + v}
                    aria-pressed={size === v}
                    onClick={() => brush(v)}
                  >
                    <Pencil strokeWidth={v * 190} />
                  </button>
                ))}
          </footer>
        </div>
      )}
      {panel === 'filters' && (
        <div className="ss-filters">
          {filters.map((f, i) => (
            <button
              key={f}
              aria-pressed={i === filter}
              onClick={() => {
                setFilter(i);
                open();
              }}
            >
              <img style={{ filter: f }} src={base?.src?.startsWith('data:') ? base.src : preview} alt="" />
              {filterNames[i]}
            </button>
          ))}
        </div>
      )}
      {panel === 'discard' && (
        <div className="ss-mask" onClick={back}>
          <div className="ss-box" onClick={(e) => e.stopPropagation()}>
            ¿Deseas descartar {image ? 'la foto' : 'el video'}?
            <footer>
              <button onClick={back}>Cancelar</button>
              <button onClick={close}>Descartar</button>
            </footer>
          </div>
        </div>
      )}
      {panel === 'gallery' && (
        <div className="ss-panel">
          <header>
            <button onClick={back}>
              <X />
            </button>
            <div>Recientes ⌄</div>
            <button aria-label="Elegir del dispositivo" onClick={() => pick.current?.click()}>
              <Plus />
            </button>
          </header>
          <div className="ss-grid">
            {recents.map((r) => (
              <button
                key={r.url}
                onClick={() => {
                  choose(new File([r.blob], r.name, { type: r.blob.type }));
                  open();
                }}
              >
                {r.blob.type.startsWith('video/') ? (
                  <video muted src={r.url} />
                ) : (
                  <img alt={r.name} src={r.url} />
                )}
              </button>
            ))}
          </div>
          <footer>
            {image ? <img src={preview} alt="" /> : <video muted width="44" src={preview} />}
            <button className="ss-send" onClick={back}>
              <Check />
            </button>
          </footer>
        </div>
      )}
      {(panel === 'mentions' || panel === 'friends') && (
        <div className="ss-panel">
          <header>
            <button onClick={back}>
              <ArrowLeft />
            </button>
            <div>
              {panel === 'mentions' ? 'Añade menciones' : 'Mejores amigos'}
              <small>
                {panel === 'mentions' ? mentions.length + groups.length : friends.length} seleccionados
              </small>
            </div>
            <Search />
          </header>
          <input placeholder="Buscar contactos" value={query} onChange={(e) => find(e.target.value)} />
          {panel === 'mentions' && (
            <p>
              Menciona a contactos o grupos de tu público para que reciban una notificación.{' '}
              <button className="ss-link" onClick={() => info(true)}>
                Cómo funcionan las menciones
              </button>
            </p>
          )}
          <small>Contactos frecuentes</small>
          {matching.map((u) => (
            <button
              key={u.uid}
              className="ss-row"
              aria-pressed={(panel === 'mentions' ? mentions : friends).includes(u.uid)}
              onClick={() =>
                panel === 'mentions' ? mention(toggle(u.uid, mentions)) : setFriends(toggle(u.uid, friends))
              }
            >
              <img src={avatar(u.foto)} alt="" />
              <div>{u.nombre}</div>
              {(panel === 'mentions' ? mentions : friends).includes(u.uid) && <Check />}
            </button>
          ))}
          {panel === 'mentions' && available.length > 0 && (
            <>
              <small>Chats recientes</small>
              {available
                .filter((c) => c.title?.toLowerCase().includes(query.toLowerCase()))
                .map((c) => (
                  <button
                    className="ss-row"
                    key={c.id}
                    aria-pressed={groups.includes(c.id)}
                    onClick={() => chooseGroups(toggle(c.id, groups))}
                  >
                    <img src={avatar(c.photoURL)} alt="" />
                    <div>{c.title}</div>
                    {groups.includes(c.id) && <Check />}
                  </button>
                ))}
            </>
          )}
          {!matching.length && (panel === 'friends' || !available.length) && (
            <p>No hay contactos disponibles.</p>
          )}
          <footer>
            <button
              className="ss-send"
              disabled={panel === 'friends' && !friends.length}
              onClick={() => {
                if (panel === 'friends')
                  select({ statusAudience: 'only', statusIncluded: friends, statusExcluded: [] });
                open();
              }}
            >
              <Check />
            </button>
          </footer>
          {help && (
            <div className="ss-mask" onClick={() => info(false)}>
              <div className="ss-sheet">
                <AtSign size={54} color="#22ce69" />
                <Lock />
                <h3>Cuando mencionas personas o grupos</h3>
                <p>
                  <MessageSquare /> El contacto o grupo recibe un mensaje cuando publicas el estado.
                </p>
                <p>
                  <Eye /> Pueden ver tu estado según el público seleccionado.
                </p>
                <button className="ss-confirm" onClick={() => info(false)}>
                  Aceptar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {panel === 'music' && (
        <div className="ss-panel">
          <header>
            <button onClick={back}>
              <ArrowLeft />
            </button>
            <input placeholder="Buscar música" value={query} onChange={(e) => find(e.target.value)} />
            <button aria-label="Añadir audio" onClick={() => music.current?.click()}>
              <Plus />
            </button>
          </header>
          <button className="ss-confirm" onClick={() => music.current?.click()}>
            Elegir música del dispositivo
          </button>
          {songList.map((f, i) => (
            <div className="ss-row" key={i}>
              <button aria-label="Reproducir" onClick={() => play(playing === f ? undefined : f)}>
                {playing === f ? <Pause /> : <Play />}
              </button>
              <div>{f.name}</div>
              <button
                onClick={() => star(starred.includes(f) ? starred.filter((s) => s !== f) : [...starred, f])}
              >
                <Star fill={starred.includes(f) ? 'white' : 'none'} />
              </button>
              <button
                aria-label="Usar audio"
                onClick={() => {
                  setTrack(f);
                  open();
                }}
              >
                <ArrowRight />
              </button>
            </div>
          ))}
        </div>
      )}
      {panel === 'stickers' && (
        <div className="ss-panel ss-stickers">
          <header>
            <button onClick={back}>
              <ArrowLeft />
            </button>
            <div />
            <button onClick={() => switchTab('emoji')}>☺</button>
            <button onClick={() => switchTab('stickers')}>
              <Sticker />
            </button>
          </header>
          {tab === 'stickers' ? (
            <>
              <div className="ss-chips">
                <button
                  onClick={() => {
                    type('Tu turno: ');
                    open('label');
                  }}
                >
                  Tu turno
                </button>
                <button
                  onClick={() =>
                    add(new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }))
                  }
                >
                  {new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                </button>
                <button onClick={() => photo.current?.click()}>＋ Foto</button>
                <button
                  onClick={() => {
                    type('📍 ');
                    open('label');
                  }}
                >
                  Ubicación
                </button>
                <button
                  onClick={() => {
                    type('¿?');
                    open('label');
                  }}
                >
                  Pregunta
                </button>
                <button onClick={() => switchTab('emoji')}>Reacción</button>
                <button onClick={() => open('music')}>♫ Música</button>
              </div>
              <small>Formas</small>
              <div className="ss-symbols">
                {shapes.map((s) => (
                  <button key={s} onClick={() => add(s, true)}>
                    {s}
                  </button>
                ))}
              </div>
              {[recentStickers(uid), savedStickers(uid)].map(
                (stickers, i) =>
                  stickers.length > 0 && (
                    <div key={i}>
                      <small>{i ? 'Stickers' : 'Recientes'}</small>
                      <div className="ss-symbols">
                        {stickers.slice(0, 25).map((s) => (
                          <LocalSticker key={s.id} sticker={s} place={(img) => add('', true, img)} />
                        ))}
                      </div>
                    </div>
                  ),
              )}
            </>
          ) : null}
          <div className="ss-symbols">
            {emojis.map((e) => (
              <button key={e} onClick={() => add(e, true)}>
                {e}
              </button>
            ))}
          </div>
        </div>
      )}
      {busy && (
        <div className="ss-mask">
          <progress aria-label="Preparando estado" />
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
