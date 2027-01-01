import { usePhoneExpressions } from './PhoneExpressionSheet';
import { useMobileBack } from './useMobileBack';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Send,
  Square,
  Trash2,
  Sparkles,
  ImagePlus,
  Search,
  X,
  Download,
  Lightbulb,
  PenLine,
  Compass,
  MessageCircle,
  Info,
} from 'lucide-react';
import { auth } from '../firebase';
import { apiFetch } from './api';
import RichText from './RichText';
import { createAIImage, imageCreationReady, saveAIImage, readAIImage, clearAIImages } from './aiImages';
import './nexus-ai-studio.css';
type AIQuote = { sender: string; content: string; chatId: string; messageId: string };
function readQuote(uid: string): AIQuote | undefined {
  try {
    const q = JSON.parse(sessionStorage.getItem('nexus-ai-quote:' + uid) || 'null');
    if (q && typeof q.sender === 'string' && typeof q.content === 'string')
      return { ...q, content: q.content.slice(0, 8000) };
  } catch {}
  return undefined;
}
import {
  activeThread,
  threadList,
  threadMessages,
  readTurns,
  memoryChat,
  type Turn,
  type Lifetime,
} from './assistantThreads';
import PhoneAssistant from './PhoneAssistant';
import { uuid } from './uuid';
const temporaryChat = memoryChat();
let retention: Lifetime = 'exit';
let owner = '';
function resetMemory() {
  temporaryChat.clear();
  retention = 'exit';
}
window.addEventListener('nexus:monthly-cleanup', resetMemory);
window.addEventListener('pagehide', resetMemory);
auth.onAuthStateChanged((user) => {
  if (user?.uid !== owner) {
    resetMemory();
    owner = user?.uid || '';
  }
});
type Options = { lists?: { id: string; name: string }[]; uid: string; name?: string; onBack?: () => void };
export default function NexusAssistant({ uid, name, onBack, lists }: Options) {
  const phone = usePhoneExpressions();
  const [temporary, setTemporary] = useState(false);
  return (
    <AssistantSession
      key={uid + String(temporary)}
      lists={lists}
      name={name}
      onBack={onBack}
      uid={uid}
      temporary={temporary}
      toggle={phone || temporary ? () => setTemporary(!temporary) : undefined}
    />
  );
}
function AssistantSession({
  uid,
  name,
  lists,
  onBack,
  temporary,
  toggle,
}: Options & { temporary: boolean; toggle?: () => void }) {
  const [lifetime, setLifetime] = useState<Lifetime>(() => (owner === uid ? retention : 'exit'));

  const [quote, setQuote] = useState<AIQuote | undefined>(() => (temporary ? undefined : readQuote(uid)));
  const key = 'nexus-ai-history:' + uid,
    [history, setHistory] = useState<Turn[]>(() => {
      if (temporary) return temporaryChat.read(uid);
      try {
        return readTurns(localStorage.getItem(key) || '[]');
      } catch {
        return [];
      }
    }),
    [topic, setTopic] = useState(() => {
      if (!temporary) {
        try {
          return localStorage.getItem('nexus-ai-topic:' + uid) ?? history.at(-1)?.topic ?? '';
        } catch {}
      }
      return history.at(-1)?.topic || '';
    }),
    turns = activeThread(history, topic),
    [draft, setDraft] = useState(() => {
      if (temporary) return '';
      try {
        return localStorage.getItem('nexus-ai-draft:' + uid) || '';
      } catch {
        return '';
      }
    }),
    [images, setImages] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [creating, setCreating] = useState(false),
    [imageMode, setImageMode] = useState(false),
    [error, setError] = useState(''),
    [showInfo, setShowInfo] = useState(false),
    [search, setSearch] = useState(''),
    [searching, setSearching] = useState(false),
    [view, setView] = useState('');
  const locked = useRef(false),
    controller = useRef<AbortController | undefined>(undefined),
    input = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null),
    epoch = useRef(0),
    viewer = useRef<HTMLDivElement>(null);
  const setTurns = (next: Turn[]) =>
    setHistory((old) =>
      [...old.filter((t) => (t.topic || '') !== topic), ...next.map((t) => ({ ...t, topic }))].slice(-100),
    );
  const last = useRef({ history, lifetime });
  last.current = { history, lifetime };
  useEffect(() => {
    if (!temporary) return;
    temporaryChat.clear();
    return () => {
      if (auth.currentUser?.uid === uid) temporaryChat.save(uid, last.current.history, last.current.lifetime);
    };
  }, [uid, temporary]);
  useEffect(() => {
    try {
      if (!temporary) {
        localStorage.setItem(key, JSON.stringify(history));
        localStorage.setItem('nexus-ai-topic:' + uid, topic);
      }
    } catch {}
    if (turns.length || busy)
      end.current?.scrollIntoView({
        block: 'end',
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      });
  }, [history, topic, key, busy]);
  useEffect(() => {
    try {
      if (!temporary) localStorage.setItem('nexus-ai-draft:' + uid, draft);
    } catch {}
  }, [uid, draft]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    Promise.all(
      turns
        .filter((t) => t.assetId)
        .map(async (t) => {
          const blob = await readAIImage(uid, t.assetId!).catch(() => undefined);
          if (!blob || !live) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          return [t.assetId!, url] as const;
        }),
    ).then((rows) => {
      if (live) setImages(Object.fromEntries(rows.filter(Boolean) as [string, string][]));
    });
    return () => {
      live = false;
      urls.forEach(URL.revokeObjectURL);
    };
  }, [history, topic, uid]);
  useMobileBack(!!view, () => setView(''), 120);
  useEffect(() => {
    if (view && !images[view]) setView('');
  }, [view, images]);
  useEffect(() => {
    if (!view) return;
    const prior = document.activeElement as HTMLElement | null,
      focus = () => viewer.current?.querySelector<HTMLButtonElement>('button')?.focus(),
      key = (event: KeyboardEvent) => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Escape') setView('');
          else focus();
        }
      };
    focus();
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('keydown', key, true);
      if (prior?.isConnected) prior.focus({ preventScroll: true });
    };
  }, [view]);
  useEffect(() => {
    if (temporary) return;
    const receive = (e: Event) => {
      const q = (e as CustomEvent).detail;
      if (q && typeof q.sender === 'string' && typeof q.content === 'string') {
        setQuote({ ...q, content: q.content.slice(0, 8000) });
        input.current?.focus();
      }
    };
    window.addEventListener('nexus:ai-quote', receive);
    return () => window.removeEventListener('nexus:ai-quote', receive);
  }, []);
  const clearCurrent = () => {
    setTurns([]);
    setView('');
    setSearch('');
    setSearching(false);
    setError('');
    if (!temporary)
      void clearAIImages(
        uid,
        history.length === turns.length ? undefined : turns.flatMap((t) => (t.assetId ? [t.assetId] : [])),
      ).catch(() => {});
  };
  const clear = () => {
    if (!busy && confirm('¿Borrar la conversación de Nexus AI en este navegador?')) clearCurrent();
  };
  useEffect(() => {
    const info = () => setShowInfo(true),
      find = () => setSearching(true),
      clean = () => {
        epoch.current++;
        controller.current?.abort();
        setHistory([]);
        setDraft('');
        setTopic('');
        setQuote(undefined);
        setView('');
        if (!temporary) void clearAIImages(uid).catch(() => {});
      },
      exportText = () => {
        const url = URL.createObjectURL(
            new Blob(
              [turns.map((t) => (t.role === 'user' ? 'Tú' : 'Nexus AI') + ': ' + t.content).join('\n\n')],
              { type: 'text/plain;charset=utf-8' },
            ),
          ),
          a = document.createElement('a');
        a.href = url;
        a.download = 'nexus-ai.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    window.addEventListener('nexus:ai-info', info);
    window.addEventListener('nexus:ai-search', find);
    window.addEventListener('nexus:ai-clear', clear);
    window.addEventListener('nexus:ai-export', exportText);
    window.addEventListener('nexus:monthly-cleanup', clean);
    return () => {
      window.removeEventListener('nexus:ai-info', info);
      window.removeEventListener('nexus:ai-search', find);
      window.removeEventListener('nexus:ai-clear', clear);
      window.removeEventListener('nexus:ai-export', exportText);
      window.removeEventListener('nexus:monthly-cleanup', clean);
    };
  }, [history, topic, busy]);
  const send = async () => {
    const question = draft.trim();
    if (!question || locked.current) return;
    const text = quote
      ? 'Mensaje de ' + quote.sender + ':\n' + quote.content + '\n\nMi consulta: ' + question
      : question;
    setQuote(undefined);
    try {
      if (!temporary) sessionStorage.removeItem('nexus-ai-quote:' + uid);
    } catch {}
    locked.current = true;
    setBusy(true);
    setError('');
    const generation = epoch.current,
      makeImage =
        !temporary &&
        (imageMode ||
          /^(?:genera(?:me)?|crea(?:me)?|dibuja)\b.*\b(?:imagen|foto|ilustraci[oó]n|dibujo)\b/i.test(
            question,
          )),
      next: Turn[] = [...turns, { role: 'user', content: text }];
    setCreating(makeImage);
    setTurns(next);
    setDraft('');
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(() => abort.abort(), makeImage ? 120000 : 65000);
    try {
      if (makeImage) {
        const blob = await createAIImage(text, abort.signal);
        if (generation !== epoch.current || abort.signal.aborted) return;
        const id = await saveAIImage(uid, blob);
        if (generation !== epoch.current || abort.signal.aborted) return;
        setTurns([
          ...next,
          { role: 'assistant', content: 'Imagen creada a partir de tu idea.', assetId: id },
        ]);
      } else {
        const token = await auth.currentUser?.getIdToken();
        if (!token || auth.currentUser?.uid !== uid) throw Error('Vuelve a iniciar sesión.');
        const response = await apiFetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({
            messages: threadMessages([...turns, { role: 'user', content: text, topic }], topic),
          }),
          signal: abort.signal,
        });
        const result = await response.json();
        if (!response.ok || typeof result.text !== 'string' || !result.text.trim())
          throw Error('No se pudo completar la respuesta. Inténtalo más tarde.');
        if (abort.signal.aborted) throw Error();
        if (generation === epoch.current) setTurns([...next, { role: 'assistant', content: result.text }]);
      }
    } catch (e) {
      if (generation !== epoch.current) return;
      setError(
        abort.signal.aborted
          ? 'Solicitud detenida.'
          : e instanceof Error
            ? e.message
            : 'No se pudo completar la solicitud.',
      );
      setDraft((previous) => previous || question);
      if (quote) setQuote((previous) => previous || quote);
      setTurns(next.slice(0, -1));
    } finally {
      clearTimeout(timer);
      locked.current = false;
      setBusy(false);
      setCreating(false);
      controller.current = undefined;
      input.current?.focus();
    }
  };
  const conversation = (
    <>
      <div className="nx-ai-history" role="log" aria-label="Mensajes de Nexus AI">
        {searching &&
          !turns.some((t) => t.content.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) && (
            <p className="ai-empty" role="status">
              {turns.length ? 'Sin coincidencias en esta conversación.' : 'Aún no hay mensajes para buscar.'}
            </p>
          )}
        {!toggle && !turns.length && !searching && (
          <div className="nx-ai-welcome">
            <span className="nx-ai-symbol">
              <Sparkles size={32} />
            </span>
            <h2>{temporary ? 'Chat temporal' : '¿En qué te ayudo?'}</h2>
            <p>
              {temporary
                ? 'Al salir se eliminará este chat del navegador.'
                : 'Escribe una pregunta o elige una idea para empezar.'}
            </p>
            <div className="nx-ai-suggestions">
              {[
                {
                  icon: PenLine,
                  title: 'Redactar un mensaje',
                  prompt: 'Ayúdame a escribir un mensaje para ',
                },
                { icon: Lightbulb, title: 'Generar ideas', prompt: 'Dame cinco ideas para ' },
                { icon: Compass, title: 'Explicar un tema', prompt: 'Explícame con un ejemplo sencillo ' },
                !temporary && imageCreationReady()
                  ? { icon: ImagePlus, title: 'Crear una imagen', prompt: 'Una ilustración de ', image: true }
                  : {
                      icon: MessageCircle,
                      title: 'Traducir un texto',
                      prompt: 'Traduce al inglés este texto: ',
                    },
              ].map(({ icon: Icon, title, prompt, image }) => (
                <button
                  key={title}
                  onClick={() => {
                    setImageMode(!!image);
                    setDraft(prompt);
                    input.current?.focus();
                  }}
                >
                  <Icon size={21} />
                  <span>{title}</span>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </div>
          </div>
        )}
        {turns
          .filter(
            (t) =>
              !searching ||
              !search.trim() ||
              t.content.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
          )
          .map((turn, index) => (
            <article key={index} className={'nx-ai-turn ' + turn.role}>
              <small>{turn.role === 'user' ? 'Tú' : 'Nexus AI'}</small>
              {turn.assetId ? (
                <>
                  {images[turn.assetId] ? (
                    <div className="nx-ai-image">
                      <button aria-label="Ampliar imagen generada" onClick={() => setView(turn.assetId!)}>
                        <img src={images[turn.assetId]} alt={turn.content} />
                      </button>
                      <a
                        href={images[turn.assetId]}
                        download="nexus-imagen"
                        aria-label="Guardar imagen generada"
                      >
                        <Download size={18} />
                        Guardar imagen
                      </a>
                    </div>
                  ) : (
                    <p>Esta imagen ya no está guardada en este navegador.</p>
                  )}
                </>
              ) : (
                <RichText text={turn.content} />
              )}
            </article>
          ))}
        {busy && (
          <div className="nx-ai-thinking" role="status">
            <span />
            <span />
            <span />
            {creating ? 'Dando forma a tu imagen…' : 'Preparando una respuesta…'}
          </div>
        )}
        <div ref={end} />
      </div>
      {error && (
        <p className="nx-ai-error" role="alert">
          {error}
        </p>
      )}
      <div className="nx-ai-compose-area">
        {quote && (
          <div className="nx-ai-quote">
            <span>
              <strong>{quote.sender}</strong>
              <span>{quote.content}</span>
            </span>
            <button
              type="button"
              aria-label="Quitar mensaje citado"
              onClick={() => {
                setQuote(undefined);
                try {
                  if (!temporary) sessionStorage.removeItem('nexus-ai-quote:' + uid);
                } catch {}
              }}
            >
              <X size={20} />
            </button>
          </div>
        )}
        {!toggle && !temporary && imageCreationReady() && (
          <div className="nx-ai-modes">
            <button aria-pressed={!imageMode} onClick={() => setImageMode(false)}>
              <MessageCircle size={15} />
              Conversar
            </button>
            <button
              aria-pressed={imageMode}
              onClick={() => {
                setImageMode(true);
                input.current?.focus();
              }}
            >
              <ImagePlus size={15} />
              Crear imagen
            </button>
          </div>
        )}
        <form
          className={toggle ? 'pa-composer' : 'nx-ai-composer'}
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <textarea
            ref={input}
            aria-label="Mensaje para Nexus AI"
            placeholder={
              imageMode
                ? 'Describe la imagen que imaginas…'
                : toggle
                  ? temporary
                    ? 'Pregunta en incógnito…'
                    : 'Mensaje'
                  : 'Pregunta lo que tengas en mente…'
            }
            rows={toggle ? 1 : 2}
            maxLength={8000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          />
          {busy ? (
            <button type="button" aria-label="Detener respuesta" onClick={() => controller.current?.abort()}>
              <Square size={19} />
            </button>
          ) : (
            <button type="submit" aria-label="Enviar consulta" disabled={!draft.trim()}>
              <Send size={21} />
            </button>
          )}
        </form>
      </div>
    </>
  );
  const preview = view && images[view] && (
    <div
      ref={viewer}
      className="nx-ai-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Imagen generada"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setView('');
        } else if (event.key === 'Tab') {
          event.preventDefault();
          viewer.current?.querySelector<HTMLButtonElement>('button')?.focus();
        }
      }}
      onClick={() => setView('')}
    >
      <button aria-label="Cerrar imagen generada" onClick={() => setView('')}>
        <X />
      </button>
      <img
        src={images[view]}
        alt="Imagen generada"
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  );
  const legacy = toggle ? null : (
    <section className="nexus-assistant nx-ai-studio" aria-label="Conversación con Nexus AI">
      <nav className="nx-ai-top" aria-label="Opciones de Nexus AI">
        <button aria-label="Información de Nexus AI" onClick={() => setShowInfo(!showInfo)}>
          <Info size={19} />
          <span>Información</span>
        </button>
        <button aria-label="Buscar en Nexus AI" onClick={() => setSearching(!searching)}>
          <Search size={19} />
          <span>Buscar</span>
        </button>
        <button
          aria-label="Exportar conversación de Nexus AI"
          disabled={!turns.length}
          onClick={() => window.dispatchEvent(new Event('nexus:ai-export'))}
        >
          <Download size={19} />
          <span>Exportar</span>
        </button>
        <button
          aria-label="Borrar conversación con Nexus AI"
          disabled={busy || !turns.length}
          onClick={clear}
        >
          <Trash2 size={19} />
          <span>Vaciar</span>
        </button>
      </nav>
      {showInfo && (
        <aside className="nx-ai-info">
          <button aria-label="Cerrar información de Nexus AI" onClick={() => setShowInfo(false)}>
            <X />
          </button>
          <strong>Nexus AI</strong>
          <p>
            Escribe, explora ideas y crea imágenes. Las respuestas pueden contener errores. Revisa la
            información importante.
          </p>
          <p>
            Tu historial se conserva en este navegador. Tus solicitudes se procesan para generar respuestas.
          </p>
        </aside>
      )}
      {searching && (
        <label className="nx-ai-search">
          <Search size={18} />
          <input
            aria-label="Buscar en Nexus AI"
            placeholder="Buscar en tu conversación"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            aria-label="Cerrar búsqueda en Nexus AI"
            onClick={() => {
              setSearching(false);
              setSearch('');
            }}
          >
            <X size={18} />
          </button>
        </label>
      )}
      {conversation}
      <small className="nx-ai-note">Nexus AI puede equivocarse. Comprueba lo importante.</small>
      {preview}
    </section>
  );

  if (!toggle) return legacy;
  return (
    <PhoneAssistant
      uid={uid}
      lists={lists}
      name={name}
      onBack={onBack}
      temporary={temporary}
      toggle={toggle}
      lifetime={lifetime}
      setLifetime={(v) => {
        retention = v;
        setLifetime(v);
      }}
      busy={busy}
      turns={turns}
      topics={threadList(history)}
      topic={topic}
      choose={(id) => {
        setQuote(undefined);
        setDraft('');
        try {
          sessionStorage.removeItem('nexus-ai-quote:' + uid);
        } catch {}
        setTopic(id ?? uuid());
        setError('');
        setSearch('');
        setSearching(false);
        setImageMode(false);
      }}
      draft={draft}
      setDraft={setDraft}
      input={input}
      search={search}
      setSearch={setSearch}
      searching={searching}
      setSearching={setSearching}
      imageMode={imageMode}
      setImageMode={setImageMode}
      clear={clearCurrent}
      images={images}
      viewImage={setView}
      preview={preview}
      showInfo={showInfo}
      dismissInfo={() => setShowInfo(false)}
    >
      {conversation}
    </PhoneAssistant>
  );
}
