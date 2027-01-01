import { ProfileField } from './ProfileViews';
import { Link2 } from 'lucide-react';
import { PhoneCover } from './PhoneCover';
import { useState } from 'react';
import { AtSign, Camera, Info, LockKeyhole, Phone, User } from 'lucide-react';
import type { UserProfile } from '../types';
import { SettingsDialog } from './MobileSettingsControls';
import { usernameAvailableAt } from './profileIdentity';
import { copyText } from './copyText';

function SettingsRow({
  label,
  detail,
  icon: Icon,
  onClick,
}: {
  label: string;
  detail?: string;
  icon: typeof User;
  onClick: () => void;
}) {
  return (
    <button className="pv-personal" onClick={onClick}>
      <Icon />
      <span>
        {label}
        {detail && <small data-empty={detail === 'Completar sección Info.'}>{detail}</small>}
      </span>
    </button>
  );
}
type EditField = 'name' | 'username';

export default function PhoneProfile({
  user,
  photo,
  bio,
  number,
  busy,
  error,
  go,
  onIdentity,
}: {
  user: UserProfile;
  photo: string;
  bio: string;
  number: string;
  busy: boolean;
  error: string;
  go: (next: string) => void;
  onIdentity: (field: EditField, value: string) => Promise<boolean>;
}) {
  const [field, setField] = useState<EditField>();

  const [numberOpen, setNumberOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const available = usernameAvailableAt(user.usernameChangedAt);
  const locked = available > Date.now();
  const edit = (next: EditField) => {
    setField(next);
  };
  return (
    <div className="pv-profile">
      <PhoneCover uid={user.uid} />
      <div className="phone-profile-photo">
        <button
          type="button"
          className="phone-profile-image-button"
          aria-label="Ver foto del perfil"
          onClick={() => go('profilePhoto')}
        >
          <img src={photo} alt="Foto del perfil" />
        </button>
        <button
          type="button"
          className="phone-profile-camera"
          aria-label="Cambiar foto del perfil"
          onClick={() => go('profilePhotoEdit')}
        >
          <Camera size={22} />
        </button>
      </div>
      <SettingsRow label="Nombre" detail={user.nombre} icon={User} onClick={() => edit('name')} />
      <SettingsRow
        label="Info."
        detail={bio || 'Completar sección Info.'}
        icon={Info}
        onClick={() => go('info')}
      />
      <SettingsRow
        label="Nombre de usuario"
        detail={user.username ? '@' + user.username : ''}
        icon={AtSign}
        onClick={() => edit('username')}
      />
      <SettingsRow
        label="Número de Nexus"
        detail={number || 'Número todavía no asignado'}
        icon={Phone}
        onClick={() => {
          setNumberOpen(true);
          setCopied(false);
        }}
      />
      <SettingsRow label="Enlaces" icon={Link2} onClick={() => go('links')} />

      {field === 'name' && (
        <ProfileField
          kind="name"
          initial={user.nombre}
          close={() => setField(undefined)}
          busy={busy}
          error={error}
          save={(v) => onIdentity('name', v)}
        />
      )}
      {field === 'username' && (
        <Username
          user={user}
          close={() => setField(undefined)}
          go={go}
          busy={busy}
          error={error}
          locked={locked}
          available={available}
          save={(v) => onIdentity('username', v)}
        />
      )}
      {numberOpen && (
        <SettingsDialog
          title="Número de Nexus"
          onClose={() => setNumberOpen(false)}
          actions={
            <>
              <button type="button" onClick={() => setNumberOpen(false)}>
                Cerrar
              </button>
              <button
                type="button"
                disabled={!number}
                onClick={() =>
                  void copyText(number)
                    .then(() => setCopied(true))
                    .catch(() => setCopied(false))
                }
              >
                Copiar
              </button>
            </>
          }
        >
          <p>{number || 'Número todavía no asignado'}</p>
          {copied && <p role="status">Número copiado.</p>}
        </SettingsDialog>
      )}
    </div>
  );
}

import { createPortal } from 'react-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useMobileBack } from './useMobileBack';
function Username({
  user,
  close,
  go,
  locked,
  available,
  busy,
  error,
  save,
}: {
  user: UserProfile;
  close: () => void;
  go: (id: string) => void;
  locked: boolean;
  available: number;
  busy: boolean;
  error: string;
  save: (v: string) => Promise<boolean>;
}) {
  const [mode, set] = useState('view');
  const back = () => (mode === 'view' ? close() : set('view'));
  useMobileBack(mode !== 'edit', back, 61);
  if (mode === 'edit')
    return (
      <ProfileField
        kind="username"
        initial={user.username}
        close={back}
        save={save}
        busy={busy}
        error={error}
      />
    );
  return createPortal(
    <section className="pv pv-user" role="dialog" aria-label="Nombre de usuario">
      <header>
        <button aria-label="Volver" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>Nombre de usuario</h2>
        <button disabled={locked} onClick={() => set('menu')}>
          Editar
        </button>
      </header>
      <AtSign />
      <strong>{user.username}</strong>
      <p>
        {locked
          ? 'Podrás cambiar tu usuario el ' + new Date(available).toLocaleDateString('es') + '.'
          : 'Puedes cambiar tu nombre de usuario cada 30 días.'}
      </p>
      <button
        className="pv-key"
        onClick={() => {
          close();
          go('usernameKey');
        }}
      >
        <LockKeyhole />
        Clave de nombre de usuario
      </button>
      {mode === 'menu' && (
        <div className="pv pv-mask" onClick={back}>
          <section>
            <div className="pv-grip" />
            <h2>Edita el nombre de usuario</h2>
            <button
              className="pv-key"
              onClick={(e) => {
                e.stopPropagation();
                set('edit');
              }}
            >
              <Pencil />
              Cambiar nombre de usuario
            </button>
          </section>
        </div>
      )}
    </section>,
    document.body,
  );
}
