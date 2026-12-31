// Android only; run after apply-native-web.mjs. The published web remains unchanged.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
if(process.env.VITE_NEXUS_NATIVE!=='1')throw Error('La adaptación de ubicación solo corresponde a Android.');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
for(const [name,adapter] of [['LocationComposer.tsx','nativeGeolocation'],['LiveLocation.tsx','nativeGeolocation'],['countryLocation.ts','nativeCountryGeolocation']]){
 const file=path.join(root,'src/features',name);let source=fs.readFileSync(file,'utf8');
 if(!source.includes('navigator.geolocation'))throw Error('No coincide ubicación nativa: '+name);
 fs.writeFileSync(file,"import {"+adapter+"} from './nativeGeolocation';\n"+source.replaceAll('navigator.geolocation',adapter).replaceAll('!isSecureContext||','').replaceAll('||!isSecureContext','').replace('Para usar tu ubicación necesitas HTTPS y permiso del navegador.', 'Permite la ubicación de Android para usar esta función.').replace('Abre Nexus desde su dirección publicada y permite el acceso a tu ubicación.', 'Permite la ubicación de Android para usar esta función.').replace('y el navegador permita el seguimiento','y el permiso de Android siga activo'));
}
