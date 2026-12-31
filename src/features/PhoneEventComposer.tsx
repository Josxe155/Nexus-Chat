import {OfferPage} from './PhoneOptions';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, CalendarDays, MapPin, User, Video, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../types';
import { uuid } from './uuid';
import { calendarEvent } from './calendarEvent';
import { useMobileBack } from './useMobileBack';
const localDate = (time: number) => {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export default function PhoneEventComposer({
  user,
  onClose,
  onSend,
}: {
  user?: UserProfile;
  onClose: () => void;
  onSend: (file: File) => Promise<void>;
}) {
  const [calendar,setCalendar]=useState(false);
  const [name, setName] = useState(''),
    [description, setDescription] = useState(''),
    [start, setStart] = useState(localDate(Math.ceil((Date.now() + 3600000) / 3600000) * 3600000)),
    [end, setEnd] = useState(''),
    [hasEnd, setHasEnd] = useState(false),
    [place, setPlace] = useState(''),
    [showPlace, setShowPlace] = useState(false),
    [link, setLink] = useState(''),
    [remind, setRemind] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false),
    id = useRef(uuid());
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 3000);
    return () => clearTimeout(timer);
  }, [error]);
  useMobileBack(
    !calendar,
    () => {
      if(calendar)setCalendar(false);else if (!lock.current) onClose();
    },
    90,
  );
  return (
    <form
      className="pcm-page pcm-event"
      role="dialog"
      aria-modal="true"
      aria-label="Crea un evento"
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
          const at = new Date(start).getTime(),
            until = hasEnd ? new Date(end).getTime() : at + 3600000,
            content = calendarEvent({
              id: id.current,
              name,
              description,
              start: at,
              end: until,
              location: place,
              organizer: user?.nombre || '',
              remind,
              link,
            });
          await onSend(
            new File(
              [content],
              (name
                .trim()
                .replace(/[^\p{L}\p{N} _-]/gu, '')
                .slice(0, 70) || 'Evento') + '.ics',
              { type: 'text/calendar' },
            ),
          );
          onClose();
        } catch (cause) {
          if (!(cause instanceof DOMException && cause.name === 'AbortError'))
            setError(cause instanceof Error ? cause.message : 'No se pudo crear el evento.');
        } finally {
          lock.current = false;
          setBusy(false);
        }
      }}
    >
      <header>
        <button type="button" aria-label="Cerrar evento" disabled={busy} onClick={onClose}>
          <ArrowLeft />
        </button>
        <h2>Crea un evento</h2>
        <button type="button" aria-label="Calendarios conectados" onClick={()=>setCalendar(true)}><CalendarDays/></button>
        {calendar&&<OfferPage kind="calendar" close={()=>setCalendar(false)} event={{name,start:Date.parse(start),end:hasEnd?Date.parse(end):Date.parse(start)+3600000,description,place,link}}/>}
      </header>
      <main>
        <div className="event-preview">
          <CalendarDays />
          <div>
            <strong>{name.trim() || 'Nuevo evento'}</strong>
            <time>
              {Number.isFinite(Date.parse(start))
                ? new Date(start).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })
                : 'Elige la fecha y la hora'}
            </time>
          </div>
        </div>
        <label>
          <span className="pcm-sr-only">Nombre del evento</span>
          <input
            aria-label="Nombre del evento"
            placeholder="Nombre del evento"
            required
            maxLength={120}
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span className="pcm-sr-only">Descripción del evento</span>
          <textarea
            aria-label="Descripción del evento"
            placeholder="Descripción (opcional)"
            maxLength={2000}
            value={description}
            disabled={busy}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="pcm-event-row">
          <CalendarDays />
          <input
            aria-label="Fecha del evento"
            type="date"
            required
            disabled={busy}
            value={start.slice(0, 10)}
            onChange={(e) => setStart(e.target.value + 'T' + start.slice(11, 16))}
          />
          <input
            aria-label="Hora del evento"
            type="time"
            required
            disabled={busy}
            value={start.slice(11, 16)}
            onChange={(e) => setStart(start.slice(0, 10) + 'T' + e.target.value)}
          />
        </label>
        <label className="pcm-event-end">
          <input
            type="checkbox"
            checked={hasEnd}
            disabled={busy}
            onChange={(e) => {
              setHasEnd(e.target.checked);
              if (!end && Number.isFinite(Date.parse(start)))
                setEnd(localDate(new Date(start).getTime() + 3600000));
            }}
          />
          Incluir hora de finalización
        </label>
        {hasEnd && (
          <input
            aria-label="Finalización del evento"
            required
            type="datetime-local"
            value={end}
            disabled={busy}
            onChange={(e) => setEnd(e.target.value)}
          />
        )}
        <div className="pcm-event-row">
          <MapPin />
          {showPlace ? (
            <input
              autoFocus
              aria-label="Ubicación del evento"
              placeholder="Incluir ubicación"
              maxLength={250}
              value={place}
              disabled={busy}
              onChange={(e) => setPlace(e.target.value)}
            />
          ) : (
            <button type="button" disabled={busy} onClick={() => setShowPlace(true)}>
              Incluir ubicación
            </button>
          )}
        </div>
        <label className="pcm-event-row">
          <Video />
          <input
            type="url"
            maxLength={2048}
            aria-label="Enlace de videollamada"
            placeholder="Enlace de videollamada (https)"
            disabled={busy}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </label>
        <label className="pcm-event-row">
          <Bell />
          <span>
            Recordatorio<small>1 hora antes</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={remind}
            disabled={busy}
            onChange={(e) => setRemind(e.target.checked)}
          />
        </label>
        <div className="pcm-event-row">
          <User />
          <span>
            Organizado por<small>{user?.nombre || 'Tú'}</small>
            <small>El evento se comparte como archivo de calendario.</small>
          </span>
        </div>
        <div className="pcm-event-row">
          <ShieldCheck />
          <small>
            Quien reciba el archivo de calendario podrá ver los detalles del evento que hayas incluido.
          </small>
        </div>
      </main>
      <footer>
        {error && <p role="alert">{error}</p>}
        <button className="pcm-primary" disabled={busy || !name.trim()}>
          {busy ? 'Preparando…' : 'Compartir evento'}
        </button>
      </footer>
    </form>
  );
}
