import { useEffect, useState, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  MoreVertical,
  LockKeyhole,
  TimerOff,
  Timer,
  Search,
  Plus,
  ChevronRight,
  Info,
  Bug,
  Share2,
  Download,
  Trash2,
  ListPlus,
  BellOff,
  Bell,
  Vibrate,
  Heart,
  Settings,
  ImagePlus,
  Paperclip,
  Smile,
  Mic,
  Square,
  X,
  NotebookText,
  BookOpen,
  Wallet,
  PenLine,
  Leaf,
  MessageCircle,
  FileText,
  Images,
  Link2,
  Clock,
  ShieldCheck,
  EyeOff,
  ArrowUpRight,
  Check,
} from 'lucide-react';
import { useMobileBack } from './useMobileBack';
import { AssistantBloom } from './InboxStories';
import { PhonePlanner } from './PhonePlanner';
import { SettingsDialog } from './MobileSettingsControls';
import { copyText } from './copyText';
import { imageCreationReady } from './aiImages';
import { greeting, temporaryLabel, type Lifetime, type Turn } from './assistantThreads';
import MobileSettingsHelp from './MobileSettingsHelp';
import EmojiPicker from './EmojiPicker';
import './phone-assistant.css';

type Props = {
  lists?: { id: string; name: string }[];
  uid: string;
  name?: string;
  onBack?: () => void;
  temporary: boolean;
  toggle: () => void;
  lifetime: Lifetime;
  setLifetime: (v: Lifetime) => void;
  busy: boolean;
  turns: Turn[];
  topics: { id: string; title: string }[];
  topic: string;
  choose: (id?: string) => void;
  draft: string;
  setDraft: (v: string) => void;
  images: Record<string, string>;
  viewImage: (id: string) => void;
  input: RefObject<HTMLTextAreaElement | null>;
  search: string;
  setSearch: (v: string) => void;
  searching: boolean;
  setSearching: (v: boolean) => void;
  imageMode: boolean;
  setImageMode: (v: boolean) => void;
  clear: () => void;
  preview: ReactNode;
  showInfo: boolean;
  dismissInfo: () => void;
  children: ReactNode;
};
type Page = 'chat' | 'info' | 'feedback' | 'privacy' | 'media' | 'threads' | 'tools' | 'lists';
type Layer =
  'options' | 'more' | 'how' | 'clear' | 'switch' | 'replace' | 'shortcut' | 'exit' | 'attachments';
const suggestions = [
  'Ideas para entrenar desde cero',
  'Consejos de fotografía de naturaleza',
  'Recetas saludables con queso',
  'Organiza un día de spa en casa',
  'Consejos para grabar en cámara lenta',
  'Ideas para un video de caligrafía',
  'Explícame cómo estacionar en paralelo',
  '¿Qué es la conciencia?',
  'Pasos para diseñar un jardín',
];
const privateIdeas = [
  'Quiero preparar preguntas para mi consulta médica',
  'Ayúdame a organizar mis ahorros',
  'Ayúdame a afrontar una conversación difícil',
  'Ideas para relajarme sin gastar dinero',
  'Quiero escribir algo especial para un cumpleaños',
];
const symbols = [BookOpen, Wallet, MessageCircle, Leaf, PenLine];
const historyOptions: { id: Lifetime; label: string }[] = [
  { id: 'exit', label: 'Cuando salga' },
  { id: 'hour', label: '1 hora después de que salga' },
  { id: 'tab', label: 'Hasta que cierre o recargue la pestaña' },
];
const appURL = () => location.origin + '/?assistant=1';
function icon(label: string, glyph: ReactNode, click: () => void, disabled = false) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={click}>
      {glyph}
    </button>
  );
}
export default function PhoneAssistant(p: Props) {
  const temporary = p.temporary;
  const [planner, setPlanner] = useState(false);
  const [stack, setStack] = useState<Page[]>(['chat']),
    page = stack.at(-1)!;
  const [layer, setLayer] = useState<Layer>(),
    [notice, setNotice] = useState(''),
    [pending, setPending] = useState(''),
    [next, setNext] = useState<string>();
  const [members, setMembers] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem('nexus-ai-lists:' + p.uid) || '[]');
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  });
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('nexus-ai-muted:' + p.uid) === '1';
    } catch {
      return false;
    }
  });
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (temporary || muted || planner || page !== 'chat') return;
    const check = () => {
      try {
        const tasks = JSON.parse(localStorage.getItem('nexus-local-planner:' + p.uid) || '[]');
        setReady(
          tasks.filter((t: { when: number }) => Number.isFinite(t?.when) && t.when <= Date.now()).length,
        );
      } catch {
        setReady(0);
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [p.uid, temporary, muted, planner, page]);
  const muteLabel = muted ? 'Activar notificaciones' : 'Silenciar notificaciones';
  function mute() {
    try {
      localStorage.setItem('nexus-ai-muted:' + p.uid, muted ? '0' : '1');
      setMuted(!muted);
    } catch {
      setNotice('No se pudo guardar el ajuste.');
    }
  }
  function toggleList(id?: string) {
    try {
      if (id === undefined) {
        localStorage.setItem('nexus-ai-star:' + p.uid, favorite ? '0' : '1');
        setFavorite(!favorite);
      } else {
        const ids = members.includes(id) ? members.filter((v) => v !== id) : [...members, id];
        localStorage.setItem('nexus-ai-lists:' + p.uid, JSON.stringify(ids));
        setMembers(ids);
      }
      window.dispatchEvent(new Event('nexus:assistant-favorite'));
    } catch {
      setNotice('No se pudo actualizar la lista.');
    }
  }
  const [favorite, setFavorite] = useState(() => {
    try {
      return localStorage.getItem('nexus-ai-star:' + p.uid) === '1';
    } catch {
      return false;
    }
  });
  const [emoji, setEmoji] = useState(false),
    [listening, setListening] = useState(false),
    [target, setTarget] = useState<HTMLElement | null>(null);
  const mic = useRef<{ abort: () => void } | null>(null),
    file = useRef<HTMLInputElement>(null),
    main = useRef<HTMLDivElement>(null);
  const empty = !p.turns.length && !p.searching;
  const firstName = p.name?.trim().split(/\s+/)[0];
  const go = (v: Page) => {
    setLayer(undefined);
    setStack((s) => [...s, v]);
  };
  const [shake, setShake] = useState(false);
  async function changeShake() {
    if (shake) {
      setShake(false);
      return;
    }
    try {
      const sensor = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted') throw Error();
      setShake(true);
    } catch {
      setNotice('No se pudo acceder al sensor de movimiento.');
    }
  }
  useEffect(() => {
    if (!shake || page !== 'chat' || layer || planner || emoji || p.preview) return;
    let last = 0;
    const motion = (event: DeviceMotionEvent) => {
      const a = event.acceleration;
      if (document.hidden || !a || Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) < 16) return;
      const now = Date.now();
      if (now - last < 120) return;
      if (now - last < 700) go('feedback');
      last = now;
    };
    window.addEventListener('devicemotion', motion);
    return () => window.removeEventListener('devicemotion', motion);
  }, [shake, page, layer, planner, emoji, p.preview]);
  const reset = () => {
    setStack(['chat']);
    setLayer(undefined);
    p.setSearch('');
    p.setSearching(false);
  };
  function back() {
    if (layer) return setLayer(layer === 'more' ? 'options' : undefined);
    if (page !== 'chat') return setStack((s) => s.slice(0, -1));
    if (p.searching) {
      p.setSearch('');
      p.setSearching(false);
      return;
    }
    if (temporary) {
      setLayer('exit');
      return;
    }
    p.onBack?.();
  }
  useMobileBack(true, back, 52);
  useEffect(() => {
    if (p.showInfo) {
      go('info');
      p.dismissInfo();
    }
  }, [p.showInfo]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 3600);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    setTarget(p.input.current?.closest('form') || null);
    return () => {
      mic.current?.abort();
      mic.current = null;
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !emoji &&
        !p.preview &&
        !document.querySelector('.phone-reference-page,.phone-settings-dialog')
      ) {
        e.preventDefault();
        back();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  useEffect(() => {
    const input = p.input.current;
    if (input) {
      input.style.height = 'auto';
      input.style.height = Math.min(116, input.scrollHeight) + 'px';
    }
  }, [p.draft]);
  function put(text: string) {
    reset();
    p.setImageMode(false);
    p.setDraft(text);
    requestAnimationFrame(() => p.input.current?.focus());
  }
  function suggest(text: string) {
    if (p.draft.trim() && p.draft !== text) {
      setPending(text);
      setLayer('replace');
    } else put(text);
    return true;
  }
  function change(id?: string) {
    if (p.busy) return;
    if (p.draft.trim()) {
      setNext(id);
      setLayer('switch');
      return;
    }
    p.choose(id);
    reset();
  }
  const search = () => {
    reset();
    p.setSearching(true);
  };
  function row(title: string, mark: ReactNode, click: () => void, detail?: string, disabled = false) {
    return (
      <button type="button" key={title} className="pa-row" onClick={click} disabled={disabled}>
        {mark}
        <span>
          {title}
          {detail && <small>{detail}</small>}
        </span>
      </button>
    );
  }
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Nexus AI', url: appURL() });
      else {
        await copyText(appURL());
        setNotice('Enlace copiado.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNotice('No se pudo compartir el enlace.');
    }
  };
  function dictate() {
    if (mic.current) {
      mic.current.abort();
      return;
    }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) {
      setNotice('Usa el micrófono del teclado para dictar en este navegador.');
      p.input.current?.focus();
      return;
    }
    try {
      const service = new Recognition();
      service.lang = 'es';
      service.interimResults = false;
      service.onresult = (e: any) => {
        if (mic.current !== service) return;
        const field = p.input.current;
        if (field) p.setDraft((field.value + ' ' + e.results[0][0].transcript).trim().slice(0, 8000));
      };
      service.onend = () => {
        if (mic.current === service) {
          mic.current = null;
          setListening(false);
        }
      };
      service.onerror = (e: any) => {
        if (e.error !== 'aborted') setNotice('No se pudo dictar. Revisa el permiso del micrófono.');
      };
      mic.current = service;
      service.start();
      setListening(true);
    } catch {
      mic.current = null;
      setListening(false);
      setNotice('No se pudo iniciar el dictado.');
    }
  }
  function menu(text: string, fn: () => void, disabled = false, mark?: ReactNode) {
    return (
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={() => {
          setLayer(undefined);
          fn();
        }}
      >
        {mark}
        {text}
      </button>
    );
  }
  const more = (
    <>
      {menu('Vaciar chat', () => setLayer('clear'), p.busy || !p.turns.length, <Trash2 />)}
      {menu(
        'Exportar chat',
        () => window.dispatchEvent(new Event('nexus:ai-export')),
        !p.turns.length || p.busy,
        <Download />,
      )}
      {!temporary && menu('Crear acceso directo', () => setLayer('shortcut'), false, <Link2 />)}
      {!temporary && page !== 'info' && menu('Añadir a lista', () => go('lists'), false, <ListPlus />)}
    </>
  );
  const title = {
    chat: 'Nexus AI',
    lists: 'Añadir a lista',
    info: 'Información',
    feedback: 'Enviar comentarios',
    privacy: 'Ajustes',
    media: 'Archivos multimedia y enlaces',
    threads: 'Otros chats',
    tools: 'Herramientas',
  }[page];
  const currentLinks = [...new Set(p.turns.flatMap((t) => t.content.match(/https?:\/\/[^\s<>"']+/gi) || []))];
  const imageTurns = p.turns.filter((t) => t.assetId);
  const pageBody =
    page === 'info' ? (
      <>
        <div className="pa-profile">
          <AssistantBloom />
          <h2>Nexus AI</h2>
          <div>
            <button onClick={() => void share()}>
              <Share2 />
              Compartir
            </button>
            <button onClick={search}>
              <Search />
              Buscar
            </button>
          </div>
        </div>
        <div className="pa-disclaimer">
          <Info />
          <span>
            Las respuestas se generan con IA y pueden contener errores. Comprueba los datos importantes.
          </span>
        </div>
        {!temporary && (
          <>
            <h3>Otros chats</h3>
            {row('Crear nuevo chat', <Plus className="pa-plus" />, () => change(), undefined, p.busy)}
            {row(
              'Mis conversaciones',
              <MessageCircle />,
              () => go('threads'),
              p.topics.length + ' en este navegador',
            )}
            <PhonePlanner uid={p.uid} onOpen={suggest} />
            {row(muteLabel, muted ? <Bell /> : <BellOff />, mute, 'Avisos de consultas listas en Nexus AI')}
            {row('Añadir a lista', <ListPlus />, () => go('lists'))}
            {row('Herramientas', <ImagePlus />, () => go('tools'), 'Crear imágenes, adjuntar texto y dictar')}
            {row('Archivos multimedia y enlaces', <Images />, () => go('media'))}
            {row(
              favorite ? 'Quitar de Favoritos' : 'Añadir a Favoritos',
              <Heart fill={favorite ? 'currentColor' : 'none'} />,
              () => toggleList(),
            )}
          </>
        )}
        {row('Buscar mensajes', <Search />, search)}
        {row('Enviar comentarios', <Bug />, () => go('feedback'))}
        <div className="pa-danger">
          {row('Vaciar chat', <Trash2 />, () => setLayer('clear'), undefined, !p.turns.length || p.busy)}
        </div>
      </>
    ) : page === 'feedback' ? (
      <>
        <MobileSettingsHelp assistant page="helpFeedback" uid={p.uid} go={() => {}} />
        <label className="pa-row">
          <Vibrate />
          <span>
            Agita el teléfono para abrir los comentarios
            <small>
              {'DeviceMotionEvent' in window
                ? 'Solo mientras estés en Nexus AI. No se envía nada automáticamente.'
                : 'No disponible en este navegador.'}
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            disabled={!('DeviceMotionEvent' in window)}
            checked={shake}
            onChange={() => void changeShake()}
          />
        </label>
      </>
    ) : page === 'privacy' ? (
      <>
        <h3>Historial de chat incógnito</h3>
        <p>¿Cuándo quieres eliminar los mensajes de este chat?</p>
        {historyOptions.map((o) => (
          <label key={o.id} className="pa-row">
            <input
              type="radio"
              name="lifetime"
              checked={o.id === p.lifetime}
              onChange={() => p.setLifetime(o.id)}
            />
            {o.label}
          </label>
        ))}
        <p className="pa-disclaimer">
          Los mensajes temporales solo se mantienen en la memoria de esta pestaña. El borrador se descarta al
          salir. Tus consultas se envían al proveedor para procesarlas. Esta preferencia no cambia sus
          políticas de conservación.
        </p>
      </>
    ) : page === 'lists' ? (
      <>
        <p>Elige dónde mostrar Nexus AI en este navegador.</p>
        {[{ name: 'Favoritos', id: undefined }, ...(p.lists || [])].map((list) => (
          <label className="pa-row" key={list.id ?? 'star'}>
            <input
              type="checkbox"
              checked={list.id === undefined ? favorite : members.includes(list.id)}
              onChange={() => toggleList(list.id)}
            />
            {list.name}
          </label>
        ))}
      </>
    ) : page === 'threads' ? (
      <>
        {row('Crear nuevo chat', <Plus className="pa-plus" />, () => change(), undefined, p.busy)}
        <h3>En este navegador</h3>
        <p>Se conservan los últimos 100 mensajes entre todos tus chats habituales.</p>
        {p.topics.map((t) => (
          <button
            key={t.id}
            className="pa-row"
            disabled={p.busy}
            onClick={() => (t.id === p.topic ? reset() : change(t.id))}
          >
            <MessageCircle />
            <span>{t.title}</span>
            {t.id === p.topic && <Check />}
          </button>
        ))}
      </>
    ) : page === 'media' ? (
      <>
        <h3>Imágenes</h3>
        {!imageTurns.length && <p>No hay imágenes en este chat.</p>}
        {imageTurns.map((t, i) => (
          <button
            className="pa-row"
            key={t.assetId}
            disabled={!p.images[t.assetId!]}
            onClick={() => {
              reset();
              p.viewImage(t.assetId!);
            }}
          >
            <Images />
            Imagen {i + 1}
            {!p.images[t.assetId!] && ' · No disponible'}
          </button>
        ))}
        <h3>Enlaces</h3>
        {!currentLinks.length && <p>No hay enlaces en este chat.</p>}
        {currentLinks.map((v) => (
          <a className="pa-row" key={v} href={v} target="_blank" rel="noopener noreferrer">
            <ArrowUpRight />
            <span>{v}</span>
          </a>
        ))}
      </>
    ) : page === 'tools' ? (
      <>
        {row(
          'Crear imagen',
          <ImagePlus />,
          () => {
            reset();
            p.setImageMode(true);
            p.input.current?.focus();
          },
          undefined,
          !imageCreationReady(),
        )}
        {row(
          'Adjuntar texto',
          <FileText />,
          () => file.current?.click(),
          'Se añade al borrador antes de enviarlo.',
        )}
        {row(
          'Dictar mensaje',
          <Mic />,
          () => {
            reset();
            dictate();
          },
          'El reconocimiento de voz depende de tu navegador.',
        )}
      </>
    ) : null;
  const output = (
    <section className="pa-shell" aria-label="Nexus AI" data-private={temporary}>
      <header className="pa-bar">
        {icon('Volver', <ArrowLeft />, back)}
        {page === 'chat' && p.searching ? (
          <input
            autoFocus
            type="search"
            aria-label="Buscar en Nexus AI"
            placeholder="Buscar en este chat"
            value={p.search}
            onChange={(e) => p.setSearch(e.target.value)}
          />
        ) : page === 'chat' ? (
          <>
            <button className="pa-identity" onClick={() => go('info')}>
              <AssistantBloom />
              <span>Nexus AI{temporary && <small>Chat incógnito</small>}</span>
            </button>
            {temporary
              ? icon('Enviar comentarios', <Bug />, () => go('feedback'))
              : icon('Chat temporal', <Timer />, () => p.toggle(), p.busy)}
          </>
        ) : (
          <h1>{page === 'info' ? '' : title}</h1>
        )}
        {((page === 'chat' && !p.searching) || page === 'info') &&
          icon('Más opciones de Nexus AI', <MoreVertical />, () => setLayer('options'))}
      </header>
      <div ref={main} className="pa-room" hidden={page !== 'chat'}>
        {empty && (
          <div className="pa-welcome">
            <div className="pa-hello">
              {temporary ? (
                <>
                  <LockKeyhole />
                  <h2>Chat incógnito</h2>
                  <button onClick={() => setLayer('how')}>Cómo funciona</button>
                  <small>
                    {temporaryLabel(p.lifetime)} <button onClick={() => go('privacy')}>Ver ajustes</button>
                  </small>
                </>
              ) : (
                <>
                  <AssistantBloom />
                  <h2>
                    {greeting(new Date().getHours())}
                    {firstName && (
                      <>
                        , <em>{firstName}</em>
                      </>
                    )}
                  </h2>
                </>
              )}
            </div>
            <div className="pa-suggestions">
              {(temporary ? privateIdeas : suggestions).map((v, i) => {
                const Icon = temporary ? symbols[i] : NotebookText;
                return (
                  <button key={v} onClick={() => suggest(v)}>
                    <Icon />
                    {v}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {!temporary && !muted && ready > 0 && !p.searching && (
          <button className="pa-tag" onClick={() => setPlanner(true)}>
            <Bell size={16} />
            {ready === 1 ? 'Una consulta lista para revisar' : ready + ' consultas listas para revisar'}
          </button>
        )}
        {p.imageMode && (
          <div className="pa-tag">
            Crear imagen{icon('Volver a texto', <X />, () => p.setImageMode(false))}
          </div>
        )}
        {p.children}
      </div>
      {page !== 'chat' && (
        <main className="pa-page" key={page}>
          {pageBody}
        </main>
      )}
      {notice && (
        <div className="pa-toast" role="status">
          {notice}
        </div>
      )}
      <input
        type="file"
        ref={file}
        hidden
        accept=".txt,.md,.csv,text/plain"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            if (f.size > 32000) throw Error();
            const text = await f.text();
            const next = [p.input.current?.value, text].filter(Boolean).join('\n');
            if (!text.trim() || next.length > 8000 || text.includes('\0')) throw Error();
            put(next);
          } catch {
            setNotice('Elige un archivo de texto que quepa en el borrador de 8000 caracteres.');
          }
        }}
      />
      {target &&
        createPortal(
          <>
            {icon('Emojis', <Smile />, () => setEmoji(!emoji))}
            {icon('Adjuntar', <Paperclip />, () => setLayer('attachments'), p.busy)}
            {!p.draft.trim() &&
              !p.busy &&
              icon(
                listening ? 'Detener dictado' : 'Dictar mensaje',
                listening ? <Square /> : <Mic />,
                dictate,
              )}
          </>,
          target,
        )}
      {emoji && (
        <EmojiPicker
          onClose={() => setEmoji(false)}
          onSelect={(v) => {
            if ((p.draft + v).length <= 8000) p.setDraft(p.draft + v);
            setEmoji(false);
            p.input.current?.focus();
          }}
        />
      )}
      {(layer === 'options' || layer === 'more') && (
        <>
          <button aria-label="Cerrar menú" className="pa-mask" onClick={() => setLayer(undefined)} />
          <div className="pa-menu" role="menu">
            {page === 'info' || layer === 'more' ? (
              more
            ) : temporary ? (
              <>
                {menu('Cómo funciona', () => setLayer('how'))}
                {menu('Ajustes', () => go('privacy'))}
                {menu('Buscar', search)}
                {menu('Cerrar chat incógnito', () => setLayer('exit'), p.busy, <TimerOff />)}
              </>
            ) : (
              <>
                {menu('Crear nuevo chat', () => change(), p.busy)}
                {menu('Ver contacto', () => go('info'))}
                {menu('Archivos multimedia y enlaces', () => go('media'))}
                {menu('Buscar', search)}
                {menu(muteLabel, mute)}
                {menu('Tareas programadas', () => setPlanner(true))}
                <button role="menuitem" onClick={() => setLayer('more')}>
                  Más
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
        </>
      )}
      {(layer === 'how' || layer === 'attachments') && (
        <>
          <button aria-label="Cerrar" className="pa-mask" onClick={() => setLayer(undefined)} />
          <div className="pa-sheet" role="dialog" aria-modal="true">
            {layer === 'how' ? (
              <>
                <h2>Cómo funciona</h2>
                <p>El chat incógnito está separado de tu historial habitual. No incluyas datos sensibles.</p>
                <div className="pa-row">
                  <EyeOff />
                  {temporaryLabel(p.lifetime)}
                </div>
                <div className="pa-row">
                  <ShieldCheck />
                  Tu consulta se envía al proveedor de IA y puede estar sujeta a su política de conservación.
                </div>
                <button className="pa-primary" onClick={() => go('privacy')}>
                  Ajustes del historial
                </button>
              </>
            ) : (
              <>
                {row(
                  'Adjuntar texto',
                  <FileText />,
                  () => {
                    setLayer(undefined);
                    file.current?.click();
                  },
                  'TXT, Markdown o CSV',
                )}
                {!temporary &&
                  row(
                    'Crear imagen',
                    <ImagePlus />,
                    () => {
                      reset();
                      p.setImageMode(true);
                      p.input.current?.focus();
                    },
                    undefined,
                    !imageCreationReady(),
                  )}
                {!temporary &&
                  row('Programar consulta', <Clock />, () => {
                    setLayer(undefined);
                    setPlanner(true);
                  })}
              </>
            )}
          </div>
        </>
      )}
      {layer === 'clear' && (
        <SettingsDialog
          title="¿Vaciar este chat?"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cancelar</button>
              <button
                onClick={() => {
                  p.clear();
                  reset();
                }}
              >
                Vaciar chat
              </button>
            </>
          }
        >
          <p>Se borrarán los mensajes de esta conversación en el navegador.</p>
        </SettingsDialog>
      )}
      {layer === 'shortcut' && (
        <SettingsDialog
          title="Crear acceso directo"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cerrar</button>
              <button
                onClick={async () => {
                  try {
                    await copyText(appURL());
                    back();
                    setNotice('Enlace copiado.');
                  } catch {
                    setNotice('No se pudo copiar.');
                  }
                }}
              >
                Copiar enlace
              </button>
            </>
          }
        >
          <p>Abre este enlace y usa «Añadir a pantalla de inicio» en tu navegador.</p>
          <p>{appURL()}</p>
        </SettingsDialog>
      )}
      {layer === 'exit' && (
        <SettingsDialog
          title="¿Cerrar el chat incógnito?"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cancelar</button>
              <button onClick={p.toggle} disabled={p.busy}>
                Cerrar chat
              </button>
            </>
          }
        >
          <p>{temporaryLabel(p.lifetime)}</p>
        </SettingsDialog>
      )}
      {(layer === 'switch' || layer === 'replace') && (
        <SettingsDialog
          title="¿Reemplazar el borrador?"
          onClose={back}
          actions={
            <>
              <button onClick={back}>Cancelar</button>
              <button
                onClick={() => {
                  if (layer === 'switch') {
                    p.setDraft('');
                    p.choose(next);
                    reset();
                  } else put(pending);
                }}
              >
                Continuar
              </button>
            </>
          }
        />
      )}
      {planner && <PhonePlanner active onDismiss={() => setPlanner(false)} uid={p.uid} onOpen={suggest} />}
      {p.preview}
    </section>
  );
  return createPortal(output, document.body);
}
