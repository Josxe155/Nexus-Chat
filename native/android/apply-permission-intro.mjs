// Android permission introduction: apply only to the disposable APK build copy, after apply-native-web.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
if(process.env.VITE_NEXUS_NATIVE!=='1')throw Error('Solo compilación Android.');
const file=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../src/features/PermissionReview.tsx');
let source=fs.readFileSync(file,'utf8');
for(const [from,to] of [
  [
    "import {nativeRequest} from './nativeBridge';\n",
    ""
  ],
  [
    "import {reviewBrowserPermissions,type ReviewedPermissionState}",
    "import {reviewBrowserPermissions,requestAndroidPermissions,type ReviewedPermissionState}"
  ],
  [
    "const [settingsError,setSettingsError]=useState('');",
    "const [prompted,setPrompted]=useState(false);"
  ],
  [
    "setReviewed(false);setSettingsError('');void request();",
    "setReviewed(false);setPrompted(false);void request();"
  ],
  [
    "const request=async()=>{",
    "const request=async(prompt=false)=>{"
  ],
  [
    "const result=await reviewBrowserPermissions(",
    "const result=await (prompt?requestAndroidPermissions:reviewBrowserPermissions)("
  ],
  [
    "active.current=null;setReviewed(true);setSlow(result.timedOut);setBusy(false);",
    "active.current=null;setReviewed(true);if(prompt)setPrompted(true);setSlow(result.timedOut);setBusy(false);"
  ],
  [
    "La revisión está tardando. Puedes volver a intentar o continuar y activar los permisos cuando los necesites.",
    "La revisión está tardando. Puedes continuar y activar los permisos cuando los necesites."
  ],
  [
    "Sin respuesta todavía · puedes volver a intentarlo",
    "Sin respuesta todavía"
  ],
  [
    "No permitido · puedes cambiarlo en los ajustes de Android",
    "No permitido"
  ],
  [
    "  {permissions.some(({id})=>states[id]==='denied')&&<button type=\"button\" className=\"permission-secondary\" onClick={()=>{setSettingsError('');void nativeRequest('permissions.settings').catch(()=>setSettingsError('No se pudieron abrir los ajustes. Puedes entrar desde la configuración de Android.'));}}>Abrir ajustes de Android</button>}\n  {settingsError&&<p className=\"permission-recovery\" role=\"status\">{settingsError}</p>}\n",
    ""
  ],
  [
    "  <div className=\"permission-buttons\">{reviewed&&!slow?<><button className=\"permission-primary\" onClick={close}>Continuar a Nexus Chat</button><button className=\"permission-secondary\" onClick={()=>void request()} disabled={busy}>{busy?'Revisando permisos…':'Volver a intentar'}</button></>:<><button className=\"permission-primary\" onClick={()=>void request()} disabled={busy}>{busy?'Revisando permisos…':reviewed?'Volver a intentar':'Revisar permisos'}</button><button className=\"permission-secondary\" onClick={close}>{busy?'Cerrar y continuar':reviewed?'Continuar a Nexus Chat':'Continuar sin revisar'}</button></>}</div>",
    "  <div className=\"permission-buttons\"><button className=\"permission-primary\" onClick={()=>{if(prompted)close();else void request(true);}} disabled={busy}>{busy?'Revisando permisos…':'Continuar a Nexus Chat'}</button>{prompted&&reviewed?<button className=\"permission-secondary\" onClick={()=>void request()} disabled={busy}>Volver a intentar</button>:null}<button className=\"permission-secondary\" onClick={close}>Continuar sin revisar</button></div>"
  ]
]){
 if(!source.includes(from))throw Error('No coincide permiso de Android: '+from.slice(0,100));
 source=source.replace(from,to);
}
fs.writeFileSync(file,source);
