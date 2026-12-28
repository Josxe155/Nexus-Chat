import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Flashlight, FlashlightOff, Images, X} from 'lucide-react';
import {parseContactCode} from './contactCode';
import './phone-qr-reference115.css';

type TorchCapabilities = MediaTrackCapabilities & {torch?: boolean};

export default function PhoneContactScanner({paused, onCode, onClose}: {paused: boolean; onCode: (token: string) => void; onClose:()=>void}) {
  const video = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const camera = useRef<MediaStreamTrack | undefined>(undefined);
  const readingFile = useRef(false);
  const lastCameraCode = useRef('');
  const mounted = useRef(false);
  useEffect(()=>{mounted.current=true;const before=document.activeElement as HTMLElement|null;closeButton.current?.focus({preventScroll:true});return()=>{mounted.current=false;if(before?.isConnected)before.focus({preventScroll:true});};},[]);
  const callback = useRef(onCode);
  callback.current = onCode;
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<'pending'|'ready'|'failed'>('pending');
  const ready = cameraStatus === 'ready';
  const [torch, setTorch] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [visible, setVisible] = useState(()=>document.visibilityState==='visible');

  useEffect(()=>{
    const update=()=>setVisible(document.visibilityState==='visible');
    document.addEventListener('visibilitychange',update);
    return()=>document.removeEventListener('visibilitychange',update);
  },[]);

  useEffect(() => {
    if (paused||!visible) return;
    const player = video.current;
    if (!player) return;
    let alive = true, stream: MediaStream | undefined, timer: ReturnType<typeof setInterval> | undefined;
    setCameraStatus('pending');
    setHasTorch(false);
    setTorch(false);
    setError('');
    async function start() {
      const {default: decode} = await import('jsqr');
      if (!alive) return;
      stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
      if (!alive) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      camera.current = stream.getVideoTracks()[0];
      const capabilities=camera.current?.getCapabilities?.() as TorchCapabilities | undefined;
      setHasTorch(!!capabilities?.torch);
      player!.srcObject = stream;
      await player!.play();
      if (!alive) return;
      setCameraStatus('ready');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      if (!ctx) throw Error('No se pudo iniciar el escáner.');
      timer = setInterval(() => {
        if (readingFile.current||player!.readyState < 2 || !player!.videoWidth) return;
        const width=Math.min(560,player!.videoWidth);
        const height=Math.max(1,Math.round(width*player!.videoHeight/player!.videoWidth));
        if(canvas.width!==width||canvas.height!==height){
          canvas.width=width;canvas.height=height;
        }
        ctx.drawImage(player!, 0, 0, canvas.width, canvas.height);
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = decode(frame.data, canvas.width, canvas.height, {inversionAttempts: 'dontInvert'});
        if (!code) {lastCameraCode.current='';return;}
        if(code.data===lastCameraCode.current)return;
        lastCameraCode.current=code.data;
        const token = parseContactCode(code.data);
        if (!token) {
          setError('Escanea un código de contacto de Nexus Chat.');
          return;
        }
        clearInterval(timer);
        callback.current(token);
      }, 180);
    }
    void start().catch(() => {
      stream?.getTracks().forEach(track => track.stop());
      if (alive) setCameraStatus('failed');
    });
    return () => {
      alive = false;
      clearInterval(timer);
      camera.current = undefined;
      stream?.getTracks().forEach(track => track.stop());
      player.srcObject = null;
    };
  }, [paused, retry, visible]);

  async function scanImage(file: File) {
    if(paused||readingFile.current)return;
    readingFile.current=true;
    setError('');
    try {
      if (file.size > 12 * 1024 ** 2) throw Error('Elige una imagen de hasta 12 MB.');
      const {default: decode} = await import('jsqr');
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      try {
        if (!ctx) throw Error('No se pudo leer la imagen.');
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      } finally {
        bitmap.close();
      }
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = decode(pixels.data, canvas.width, canvas.height);
      const token = code && parseContactCode(code.data);
      if (!token) throw Error('No se encontró un código de contacto de Nexus Chat en esta imagen.');
      if(mounted.current)callback.current(token);
    } catch (error) {
      if(mounted.current)setError(error instanceof Error ? error.message : 'No se pudo leer la imagen.');
    } finally {
      readingFile.current=false;
    }
  }

  return createPortal(<section ref={dialog} className="nexus-qr-scanner" role="dialog" aria-modal="true" aria-label="Escanear código QR" aria-hidden={paused||undefined} onKeyDown={event=>{
    if(paused)return;
    if(event.key==='Escape'){event.stopPropagation();onClose();return;}
    if(event.key==='Tab'){
      const controls=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')||[]);
      if(controls.length&&((event.shiftKey&&document.activeElement===controls[0])||(!event.shiftKey&&document.activeElement===controls.at(-1)))){
        event.preventDefault();(event.shiftKey?controls.at(-1):controls[0])?.focus();
      }
    }
  }}>
    <video className="nexus-qr-video" ref={video} muted autoPlay playsInline aria-label="Vista de la cámara"/>
    <header className="nexus-qr-scanner-header">
      <button ref={closeButton} className="nexus-qr-control" type="button" aria-label="Cerrar escáner" onClick={onClose}><X size={26}/></button>
      <h2>Escanear código QR</h2>
    </header>
    <div className="nexus-qr-scanner-body">
      <div className="nexus-qr-frame" aria-hidden="true"><i/><i/><i/><i/></div>
      <div className="nexus-qr-controls-stack">
        <div className="nexus-qr-scanner-actions">
          <label className="nexus-qr-control"><Images size={25}/><span className="sr-only">Escanear desde la galería</span><input type="file" accept="image/*" aria-label="Escanear desde la galería" disabled={paused} onChange={event=>{
            const file=event.target.files?.[0];event.target.value='';if(file)void scanImage(file);
          }}/></label>
          <button className="nexus-qr-control" type="button" aria-label={torch?'Apagar linterna':'Encender linterna'} disabled={!hasTorch||paused||!visible||!ready} onClick={async()=>{
            try {
              await camera.current?.applyConstraints({advanced:[{torch:!torch} as MediaTrackConstraintSet]});
              setTorch(!torch);
            } catch {setError('No se pudo usar la linterna.');}
          }}>{torch?<Flashlight size={25}/>:<FlashlightOff size={25}/>}</button>
        </div>
        {cameraStatus!=='ready'&&<p className="nexus-qr-scanner-description" role={cameraStatus==='failed'?'alert':'status'}>
          {cameraStatus==='failed'?'No se pudo abrir la cámara. Revisa el permiso o elige una imagen.':'Esperando acceso a la cámara. También puedes elegir una imagen.'}
        </p>}
        {error&&<p className="nexus-qr-scanner-description" role="alert">{error}</p>}
        {ready&&!error&&<p className="nexus-qr-scanner-description">Escanea un código QR de Nexus Chat</p>}
        {cameraStatus==='failed'&&<button type="button" className="nexus-qr-retry" disabled={paused} onClick={()=>setRetry(value=>value+1)}>Reintentar cámara</button>}
      </div>
    </div>
  </section>,document.body);
}
