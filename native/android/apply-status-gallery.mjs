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
    "import {NativeStatusGallery} from './NativeStatusGallery';"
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
