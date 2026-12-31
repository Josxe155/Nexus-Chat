import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Delete, Phone, Video } from 'lucide-react';
import { auth } from '../firebase';
import { normalizeContactNumber, type ResolvedContact } from './contactDraft';
import { resolveRegisteredContact } from './contactResolution';
import type { Mode } from './callDirectoryModel';

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const legends = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''];

export default function PhoneDialer({
  uid,
  back,
  onCall,
}: {
  uid: string;
  back: () => void;
  onCall: (id: string, mode: Mode) => Promise<void>;
}) {
  const [digits, setDigits] = useState(''),
    [found, setFound] = useState<ResolvedContact>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const hold = useRef<number | undefined>(undefined),
    long = useRef(false),
    active = useRef(true),
    lock = useRef(false);
  function stop() {
    clearTimeout(hold.current);
  }
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stop();
    };
  }, []);
  function edit(text: string) {
    if (lock.current) return;
    setDigits(text.replace(/[^+*#0-9]/g, '').slice(0, 16));
    setFound(undefined);
    setError('');
  }
  function press(key: string) {
    long.current = false;
    stop();
    if (key === '0' || key === 'delete')
      hold.current = window.setTimeout(() => {
        long.current = true;
        edit(key === 'delete' ? '' : digits || '+');
      }, 480);
  }
  async function submit(mode: Mode) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (auth.currentUser?.uid !== uid) throw Error('Vuelve a iniciar sesión.');
      if (found?.uid) {
        await onCall(found.uid, mode);
        return;
      }
      if (!/^\+?\d{7,15}$/.test(digits)) throw Error('Escribe un número de Nexus con código de país.');
      const phone = normalizeContactNumber('OTHER', '+' + digits.replace(/^\+/, ''));
      const value = await resolveRegisteredContact({ phone });
      if (!active.current || auth.currentUser?.uid !== uid) return;
      if (!value.found || !value.uid) throw Error('No se encontró este número en Nexus.');
      if (value.uid === uid) throw Error('Este es tu propio número.');
      setFound(value);
    } catch (e) {
      if (active.current) setError(e instanceof Error ? e.message : 'No se pudo buscar el número.');
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="cd-pad">
      <button className="cd-icon" aria-label="Volver" disabled={busy} onClick={back}>
        <ArrowLeft />
      </button>
      <div className="cd-number">
        {found && <strong>{found.nombre || found.username || 'Contacto de Nexus'}</strong>}
        <input
          aria-label="Número de Nexus"
          inputMode="none"
          type="tel"
          autoFocus
          autoComplete="off"
          disabled={busy}
          value={digits}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit('audio');
          }}
        />
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="cd-keys">
        {keys.map((key, i) => (
          <button
            disabled={busy}
            key={key}
            aria-label={key}
            onPointerDown={() => press(key)}
            onPointerCancel={stop}
            onPointerLeave={stop}
            onPointerUp={stop}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (!long.current) edit(digits + key);
              long.current = false;
            }}
          >
            {key}
            <small>{legends[i]}</small>
          </button>
        ))}
        {found ? (
          <button aria-label="Videollamar" disabled={busy} onClick={() => void submit('video')}>
            <Video />
          </button>
        ) : (
          <span />
        )}
        <button
          aria-label={found ? 'Llamar' : 'Buscar número'}
          className="cd-dial"
          disabled={busy}
          onClick={() => void submit('audio')}
        >
          <Phone fill="currentColor" />
        </button>
        {digits && (
          <button
            aria-label="Borrar dígito"
            disabled={busy}
            onPointerDown={() => press('delete')}
            onPointerCancel={stop}
            onPointerUp={stop}
            onPointerLeave={stop}
            onClick={() => {
              if (!long.current) edit(digits.slice(0, -1));
              long.current = false;
            }}
          >
            <Delete />
          </button>
        )}
      </div>
    </div>
  );
}
