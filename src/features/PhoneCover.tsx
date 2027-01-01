import { useState } from 'react';
import { Camera } from 'lucide-react';
import { PhotoSheet, PhotoView } from './ProfileViews';
const storageKey = (uid: string) => 'nexus-profile-cover:' + uid;
export function coverStyle(uid: string) {
  try {
    const data = localStorage.getItem(storageKey(uid));
    if (data && /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(data))
      return { backgroundImage: 'url("' + data + '")' };
  } catch {}
  return undefined;
}
export function PhoneCover({ uid }: { uid: string }) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [editing, edit] = useState(false);
  const image = coverStyle(uid);
  async function save(file: File | null) {
    setBusy(true);
    setError('');
    try {
      if (!file) {
        localStorage.removeItem(storageKey(uid));
        setOpen(false);
        return true;
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
        throw Error();
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 540;
        const c = canvas.getContext('2d');
        if (!c) throw Error();
        const scale = Math.max(960 / bitmap.width, 540 / bitmap.height);
        const w = bitmap.width * scale,
          h = bitmap.height * scale;
        c.drawImage(bitmap, (960 - w) / 2, (540 - h) / 2, w, h);
        localStorage.setItem(storageKey(uid), canvas.toDataURL('image/jpeg', 0.82));
      } finally {
        bitmap.close();
      }
      return true;
    } catch {
      setError(
        'No se pudo guardar. Usa una foto JPG, PNG o WebP de hasta 10 MB y comprueba el espacio disponible.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  const start = () => {
    setError('');
    edit(true);
  };
  return (
    <>
      <button
        className="pv-banner"
        style={image ? { ...image, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
        aria-label="Ver foto de portada"
        onClick={() => (image ? setOpen(true) : start())}
      />
      <button className="nx-cover-edit" aria-label="Editar portada" onClick={start}>
        <Camera size={16} />
        Editar
      </button>
      {open && image && (
        <PhotoView
          title="Foto de portada"
          src={image.backgroundImage.slice(5, -2)}
          close={() => setOpen(false)}
          edit={start}
        />
      )}
      {editing && (
        <PhotoSheet
          title="Foto de portada"
          close={() => edit(false)}
          save={save}
          exists={!!image}
          busy={busy}
          error={error}
        />
      )}
    </>
  );
}
