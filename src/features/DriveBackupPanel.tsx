import {useEffect, useRef, useState} from 'react';
import {Cloud, CloudUpload, Download, LogOut, RefreshCw} from 'lucide-react';
import type {Chat, UserProfile} from '../types';
import {auth} from '../firebase';
import {SettingsDialog, SettingsHero, SettingsRow} from './MobileSettingsControls';
import {usePersonal} from './PersonalState';
import {isChatRestricted} from './chatRestrictions';
import {buildChatBackup} from './chatBackup';
import {
  connectDrive, disconnectDrive, downloadDriveBackup, listDriveBackups,
  prepareDriveConnection, uploadDriveBackup,
} from './driveBackup';
import {sizeLabel} from './StorageData';

type Backup = {id:string; createdTime:string; size:string};

export default function DriveBackupPanel({user, chats}:{user:UserProfile; chats:Chat[]}) {
  const {uid} = user;
  const personal = usePersonal();
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [files, setFiles] = useState<Backup[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const running = useRef(false);
  const active = useRef(false);

  function checkSession() {
    if (!active.current || auth.currentUser?.uid !== uid) throw Error('Se cerró la sesión de la copia.');
  }

  async function run(label:string, task:()=>Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(label);
    setNotice('');
    try {
      await task();
    } catch (error) {
      if (active.current) {
        setNotice(error instanceof Error ? error.message : 'Vuelve a intentarlo.');
      }
    } finally {
      running.current = false;
      setBusy('');
    }
  }

  function prepare() {
    return run('Preparando Google Drive…', async () => {
      await prepareDriveConnection();
      setReady(true);
    });
  }

  useEffect(() => {
    active.current = true;
    void prepare();
    return () => {
      active.current = false;
      disconnectDrive();
    };
  }, []);

  async function refresh() {
    const items = await listDriveBackups(uid);
    checkSession();
    setFiles(items);
    setConnected(true);
  }

  function connect() {
    return run('Consultando copias…', async () => {
      await connectDrive(uid);
      checkSession();
      await refresh();
    });
  }

  function save() {
    setConfirm(false);
    return run('Preparando y guardando tus chats…', async () => {
      await connectDrive(uid);
      checkSession();
      const included = chats.filter(chat => !isChatRestricted(uid, chat.id));
      const backup = await buildChatBackup(user, included, personal);
      checkSession();
      if (!backup.chats.length) throw Error('No hay chats disponibles para guardar.');
      if (backup.chats.some(chat => isChatRestricted(uid, chat.id))) {
        throw Error('Cambió la privacidad de tus chats. Crea la copia de nuevo.');
      }
      const result = await uploadDriveBackup(uid, backup);
      try {
        await refresh();
        setNotice('Copia guardada en Google Drive · ' + sizeLabel(result.size));
      } catch {
        setNotice('Copia guardada. Actualiza la lista para verla.');
      }
    });
  }

  function download(file:Backup) {
    return run('Descargando copia…', async () => {
      await connectDrive(uid);
      checkSession();
      const data = await downloadDriveBackup(uid, file.id);
      checkSession();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}));
      link.download = 'nexus-chats-' + file.createdTime.slice(0,10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      setNotice('Descarga solicitada. Consulta las descargas del navegador.');
    });
  }

  function disconnect() {
    disconnectDrive();
    setConnected(false);
    setFiles([]);
    setNotice('');
  }

  return <>
    <SettingsHero icon={Cloud} title="Tus copias en Drive"
      detail="Elige una cuenta de Google. Nexus solo accede a su carpeta privada. Las copias se guardan al solicitarlas y ocupan espacio en tu Drive."/>
    {(busy || notice) && <p role="status" className="phone-setting-section-title">{busy || notice}</p>}
    {!busy && <section className="phone-settings-group">
      {!ready ? <SettingsRow label="Reintentar conexión" icon={RefreshCw} onClick={prepare}/>
        : !connected ? <SettingsRow label="Conectar Google Drive" icon={Cloud} onClick={connect}/>
        : <>
          <SettingsRow label="Crear copia" detail="Texto y enlaces a archivos · Hasta 40 MB" icon={CloudUpload} onClick={()=>setConfirm(true)}/>
          <SettingsRow label="Actualizar lista" icon={RefreshCw} onClick={connect}/>
          <SettingsRow label="Desconectar" detail="Cierra la conexión de esta pantalla" icon={LogOut} onClick={disconnect}/>
          <h3 className="phone-setting-section-title">{files.length ? 'Copias recientes · Descargar JSON' : 'Aún no tienes copias en esta cuenta'}</h3>
          {files.map(file => <SettingsRow key={file.id} icon={Download}
            label={new Date(file.createdTime).toLocaleString('es')}
            detail={sizeLabel(Number(file.size))} onClick={()=>download(file)}/>)}
        </>}
    </section>}
    {confirm && <SettingsDialog title="¿Guardar una copia en Drive?" onClose={()=>setConfirm(false)}
      actions={<><button onClick={()=>setConfirm(false)}>Cancelar</button><button onClick={save}>Guardar copia</button></>}>
      <p>El archivo JSON contiene tu perfil, mensajes legibles y enlaces a archivos. Quedan fuera los chats restringidos, los canales y el contenido de una sola vista.</p>
      <p>Podrás descargarlo para consultarlo. La restauración automática aún no está disponible.</p>
    </SettingsDialog>}
  </>;
}
