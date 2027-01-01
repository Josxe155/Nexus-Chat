import { useState, useEffect } from 'react';
import { arrayUnion, arrayRemove, setDoc, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { SettingsDialog } from './MobileSettingsControls';
import { readAlert, storeAlert, type AlertChannel, type ContactAlert } from './contactAlerts';
import { changeConversation } from './PersonalState';
import { TONE_NAMES } from './Sounds';
import { vibrationPattern, type NoticeVibration } from './mobileSettingsModel';
const modes = { off: 'Desactivada', default: 'Predeterminada', short: 'Corta', long: 'Larga' };
export default function ContactAlertsPage({
  uid,
  id,
  contact,
  muted,
}: {
  uid: string;
  id: string;
  contact?: string;
  muted: boolean;
}) {
  const [hidden, hide] = useState<boolean>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const [pick, choose] = useState<{ channel: AlertChannel; key: keyof ContactAlert }>(),
    [value, set] = useState('');
  const [alerts, apply] = useState(() => ({
    messages: readAlert(uid, id, 'messages'),
    calls: readAlert(uid, id, 'calls'),
  }));
  const prefs = () => doc(db, 'users', uid, 'private', 'status-preferences');
  useEffect(() => {
    if (!contact || contact === uid) return;
    const timer = setTimeout(() => fail('No se pudo consultar el silencio de estados.'), 8000);
    const stop = onSnapshot(
      prefs(),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.fromCache && !snap.exists()) return;
        clearTimeout(timer);
        hide((snap.data()?.hiddenOwners || []).includes(contact));
        fail('');
      },
      () => {
        clearTimeout(timer);
        fail('No se pudo consultar el silencio de estados.');
      },
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [uid, contact]);
  async function change(fn: () => Promise<unknown>) {
    wait(true);
    fail('');
    try {
      await fn();
    } catch {
      fail('No se pudo guardar la preferencia.');
    } finally {
      wait(false);
    }
  }
  function select(channel: AlertChannel, key: keyof ContactAlert) {
    set(String(alerts[channel][key] ?? ''));
    choose({ channel, key });
  }
  const tone = pick?.key === 'tone';
  function save() {
    if (!pick) return;
    const next = {
      ...alerts[pick.channel],
      [pick.key]: value === '' ? undefined : tone ? Number(value) : value,
    };
    try {
      storeAlert(uid, id, pick.channel, next);
      apply({ ...alerts, [pick.channel]: next });
      choose(undefined);
    } catch {
      choose(undefined);
      fail('No se pudo guardar la preferencia en el navegador.');
    }
  }
  const options = tone
    ? ['Predeterminado', 'Silencio', ...TONE_NAMES].map((label, i) => [i ? String(i - 1) : '', label])
    : Object.entries(modes).map(([k, label]) => [k === 'default' ? '' : k, label]);
  return (
    <>
      {(['messages', 'calls'] as const).map((channel) => {
        const item = alerts[channel],
          message = channel === 'messages';
        return (
          <section key={channel}>
            <h3>{message ? 'Mensaje' : 'Llamada'}</h3>
            {message && (
              <label className="cc-switch">
                Silenciar
                <input
                  type="checkbox"
                  role="switch"
                  disabled={busy}
                  checked={muted}
                  onChange={(e) =>
                    void change(() =>
                      changeConversation(uid, id, {
                        mutedUntil: e.target.checked ? Date.now() + 36500 * 86400000 : 0,
                      }),
                    )
                  }
                />
              </label>
            )}
            <button className="cc-entry" onClick={() => select(channel, 'tone')}>
              {message ? 'Tono de notificación' : 'Tono'}
              <small>
                {item.tone === undefined
                  ? 'Predeterminado'
                  : item.tone === 0
                    ? 'Silencio'
                    : TONE_NAMES[item.tone - 1]}
              </small>
            </button>
            <button className="cc-entry" onClick={() => select(channel, 'vibration')}>
              Vibración<small>{modes[item.vibration || 'default']}</small>
            </button>
          </section>
        );
      })}
      {contact && contact !== uid && (
        <section>
          <h3>Estados</h3>
          <label className="cc-switch">
            Silenciar
            <input
              role="switch"
              type="checkbox"
              disabled={busy || hidden === undefined}
              checked={!!hidden}
              onChange={(e) => {
                const on = e.target.checked;
                void change(() =>
                  setDoc(
                    prefs(),
                    { hiddenOwners: on ? arrayUnion(contact) : arrayRemove(contact) },
                    { merge: true },
                  ),
                );
              }}
            />
          </label>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {pick && (
        <SettingsDialog
          title={tone ? (pick.channel === 'calls' ? 'Tono de llamada' : 'Tono de notificación') : 'Vibración'}
          onClose={() => choose(undefined)}
          actions={
            <>
              <button onClick={() => choose(undefined)}>Cancelar</button>
              <button onClick={save}>Guardar</button>
            </>
          }
        >
          {options.map(([key, label]) => (
            <label className="cc-choice" key={key}>
              <input
                type="radio"
                name="contact-alert"
                checked={value === key}
                onChange={() => {
                  set(key);
                  if (!tone && key) navigator.vibrate?.(vibrationPattern(key as NoticeVibration));
                }}
              />
              {label}
            </label>
          ))}
        </SettingsDialog>
      )}
    </>
  );
}
