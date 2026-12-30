import { useState } from 'react';
import { AtSign, Pencil, ShieldBan, ChevronRight } from 'lucide-react';
import type { UserProfile } from '../types';
import { SettingsDialog } from './MobileSettingsControls';
import { usernameAvailableAt } from './profileIdentity';
import CopyIdentity from './CopyIdentity';
import './account-reference.css';

type Props = {
  user: UserProfile;
  go: (page: string) => void;
  busy: boolean;
  error: string;
  onSave: (value: string) => Promise<boolean>;
};
export default function AccountUsernamePage({ user, go, busy, error, onSave }: Props) {
  const [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(''),
    [submitted, setSubmitted] = useState(false);
  const available = usernameAvailableAt(user.usernameChangedAt),
    locked = available > Date.now();
  const handle = draft.trim().replace(/^@/, '').toLowerCase();
  const valid = /^[a-z0-9_.]{3,32}$/.test(handle) && handle !== user.username;
  function edit() {
    if (!locked) {
      setSubmitted(false);
      setDraft(user.username || '');
      setEditing(true);
    }
  }
  return (
    <div className="reference-account-page reference-username-page">
      <AtSign className="reference-username-art" />
      <h3>{user.username ? '@' + user.username : 'Elige tu nombre de usuario'}</h3>
      <p>
        {locked
          ? 'Podrás cambiarlo el ' +
            new Date(available).toLocaleDateString('es', { dateStyle: 'long' }) +
            '.'
          : 'Permite que otras personas te encuentren en Nexus Chat.'}
      </p>
      <div className="identity-actions">
        {user.username && <CopyIdentity value={'@' + user.username} label="Copiar" />}
        {!locked && (
          <button onClick={edit}>
            <Pencil />
            Editar
          </button>
        )}
      </div>
      <button className="reference-icon-row" onClick={() => go('accountUsernameContact')}>
        <ShieldBan />
        <span>Quién puede contactarme</span>
        <ChevronRight />
      </button>
      {editing && (
        <SettingsDialog
          title="Nombre de usuario"
          onClose={() => {
            if (!busy) setEditing(false);
          }}
          actions={
            <>
              <button disabled={busy} onClick={() => setEditing(false)}>
                Cancelar
              </button>
              <button form="edit-handle" type="submit" disabled={!valid || busy}>
                {busy ? 'Guardando…' : 'Guardar'}
              </button>
            </>
          }
        >
          <form
            className="identity-form"
            id="edit-handle"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!valid || busy) return;
              setSubmitted(true);
              if (await onSave(handle)) setEditing(false);
            }}
          >
            <input
              autoFocus
              aria-label="Nombre de usuario"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              maxLength={33}
              disabled={busy}
              value={draft}
              onChange={(e) => {
                setSubmitted(false);
                setDraft(e.target.value);
              }}
            />
            <p>
              Usa de 3 a 32 letras sin tildes, números, puntos o guiones bajos. Después de guardar,
              tendrás que esperar 30 días para volver a cambiarlo.
            </p>
            {submitted && error && <p role="alert">{error}</p>}
          </form>
        </SettingsDialog>
      )}
    </div>
  );
}
export function AccountUsernameContact({ go }: Pick<Props, 'go'>) {
  return (
    <div className="reference-account-page reference-username-contact-page">
      <ShieldBan className="reference-username-art" />
      <h3>Quién puede contactarme</h3>
      <p>
        Si conocen tu nombre de usuario, otras personas pueden buscarte en Nexus Chat. Bloquea a una
        persona para dejar de recibir sus mensajes directos y llamadas.
      </p>
      <button className="reference-icon-row" onClick={() => go('blocked')}>
        <ShieldBan />
        <span>Contactos bloqueados</span>
        <ChevronRight />
      </button>
    </div>
  );
}
