// Android status-only overlay. Run AFTER apply-native-web.mjs in disposable build checkout.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
function editStatus(file,changes){
 const full=path.join(root,'src/features',file);let source=fs.readFileSync(full,'utf8');
 for(const [from,to] of changes){if(!source.includes(from))throw Error('No coincide galería de estados: '+file+': '+from.slice(0,100));source=source.replace(from,to);}
 fs.writeFileSync(full,source);
}
if(process.env.VITE_NEXUS_NATIVE!=='1')throw Error('Esta transformación solo se ejecuta en compilaciones Android.');
editStatus('StatusComposer.tsx',[
  [
    "import {NativeGallery} from './NativeGallery';",
    "import {NativeStatusGallery} from './NativeStatusGallery';\nimport {NativeStatusMusicDialog} from './NativeStatusMusic';"
  ],
  [
    " const [choice,setChoice]=useState<StatusChoice>();",
    " const [choice,setChoice]=useState<StatusChoice>();\n const [nativeMusicOpen,setNativeMusicOpen]=useState(false);"
  ],
  [
    "label:'Música',icon:Music,run:()=>audioPicker.current?.click()",
    "label:'Música',icon:Music,run:()=>mobile&&nativeAvailable()?setNativeMusicOpen(true):audioPicker.current?.click()"
  ],
  [
    "</section>{editingPhoto&&file&&",
    "</section>{nativeMusicOpen&&<NativeStatusMusicDialog onClose={()=>setNativeMusicOpen(false)} onSelect={file=>{setNativeMusicOpen(false);choose(file);}} onLocal={()=>{setNativeMusicOpen(false);audioPicker.current?.click();}}/>}{editingPhoto&&file&&"
  ],
  [
    "[mode,setMode]=useState<StatusMode>(initialMode)",
    "[mode,setMode]=useState<StatusMode>(mobile&&nativeAvailable()&&initialMode==='media'?'picker':initialMode)"
  ],
  [
    "const displayed=recentKind?recents.filter(item=>item.blob.type.startsWith(recentKind)):recents;",
    "const displayed=recentKind?recents.filter(item=>item.blob.type.startsWith(recentKind)):recents;\n const nativeStatus=mobile&&nativeAvailable();"
  ],
  [
    "<div className=\"status-recents-heading\">",
    "{nativeStatus?<><button className=\"status-camera-tile\" onClick={()=>setMode('camera')}><Camera size={34}/><span>Cámara</span></button><NativeStatusGallery onSelect={choose} onFallback={kind=>{if(picker.current){picker.current.accept=kind==='image'?'image/*':'video/*';picker.current.click();}}}/></>:<><div className=\"status-recents-heading\">"
  ],
  [
    "{mobile&&nativeAvailable()&&recentKind!=='audio/'&&<NativeGallery kind={recentKind==='image/'?'image':recentKind==='video/'?'video':'all'} onSelect={choose} onFallback={()=>picker.current?.click()}/>} {(!mobile||!nativeAvailable()||recentKind==='audio/')&&!displayed.length&&",
    "{!displayed.length&&"
  ],
  [
    "Puedes elegir varios archivos para verlos aquí como recientes.</small></div>}</>",
    "Puedes elegir varios archivos para verlos aquí como recientes.</small></div>}</>}</>"
  ],
  [
    "className=\"status-file-choice\" onClick={()=>picker.current?.click()}",
    "className=\"status-file-choice\" onClick={()=>nativeStatus?setMode('picker'):picker.current?.click()}"
  ]
]);
editStatus('PhoneStatusComposer.tsx',[
  [
    "import {NativeGalleryDialog} from './NativeGallery';",
    "import {NativeStatusGalleryDialog} from './NativeStatusGallery';"
  ],
  [
    "<NativeGalleryDialog kind={nativeGallery} onClose={()=>setNativeGallery(null)} onSelect={choose} onFallback={()=>nativeGallery==='image'?image.current?.click():video.current?.click()}/>",
    "<NativeStatusGalleryDialog initialKind={nativeGallery} onClose={()=>setNativeGallery(null)} onSelect={choose} onFallback={kind=>kind==='image'?image.current?.click():video.current?.click()}/>"
  ]
]);


// The 26.152 web release now includes a full mobile status studio. Android's
// device gallery and free music catalog are injected into its local build only.
editStatus('StatusStudio.tsx',[
 [
  "import './status-studio.css';",
  "import {NativeStatusGallery} from './NativeStatusGallery';\nimport {NativeStatusMusicCatalog} from './NativeStatusMusic';\nimport './status-studio.css';"
 ],
 [
  "  const task = useRef(new AbortController()),",
  "  const [nativeMusicSource,setNativeMusicSource]=useState<'catalog'|'local'>('catalog');\n  const task = useRef(new AbortController()),"
 ],
 [
  "    play(undefined);\n    checkpoint.current",
  "    play(undefined);\n    if(v==='music')setNativeMusicSource('catalog');\n    checkpoint.current"
 ],
 [
  `          <div className="ss-grid">
            {recents.map((r) => (
              <button
                key={r.url}
                onClick={() => {
                  choose(new File([r.blob], r.name, { type: r.blob.type }));
                  open();
                }}
              >
                {r.blob.type.startsWith('video/') ? (
                  <video muted src={r.url} />
                ) : (
                  <img alt={r.name} src={r.url} />
                )}
              </button>
            ))}
          </div>`,
  "          <NativeStatusGallery onSelect={next=>{choose(next);open();}} onFallback={kind=>{if(pick.current){pick.current.accept=kind==='image'?'image/*':'video/*';pick.current.click();}}}/>"
 ],
 [
  'aria-label="Añadir audio" onClick={() => music.current?.click()}',
  "aria-label=\"Añadir audio\" onClick={() => {setNativeMusicSource('local');music.current?.click();}}"
 ],
 [
  "          <button className=\"ss-confirm\" onClick={() => music.current?.click()}>\n            Elegir música del dispositivo",
  "          <div className=\"nx-music-source-tabs\"><button type=\"button\" aria-pressed={nativeMusicSource==='catalog'} onClick={()=>{play(undefined);setNativeMusicSource('catalog');}}>Biblioteca</button><button type=\"button\" aria-pressed={nativeMusicSource==='local'} onClick={()=>setNativeMusicSource('local')}>Dispositivo</button></div>\n          {nativeMusicSource==='catalog'?<NativeStatusMusicCatalog query={query} onSelect={next=>{setTrack(next);open();}}/>:<><button className=\"ss-confirm\" onClick={() => music.current?.click()}>\n            Elegir música del dispositivo"
 ],
 [
  "          ))}\n        </div>\n      )}\n      {panel === 'stickers' && (",
  "          ))}</>}\n        </div>\n      )}\n      {panel === 'stickers' && ("
 ]
]);
