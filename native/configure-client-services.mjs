// Build-time configuration for distributable clients. No private AI keys are bundled.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const template=fileURLToPath(new URL('../src/public-services.example.json',import.meta.url));
const target=fileURLToPath(new URL('../src/public-services.json',import.meta.url));
const config=JSON.parse(readFileSync(template,'utf8'));
const environment=process.env;
const value=(name)=>{const result=environment[name]?.trim();if(!result||result.length>512||/\s/.test(result))throw Error('Falta una configuración de cliente válida: '+name);return result;};
config.giphyKey=value('NEXUS_GIPHY_CLIENT_KEY');
config.klipyKey=value('NEXUS_KLIPY_CLIENT_KEY');
config.meteredHost=value('NEXUS_METERED_HOST');
config.meteredKey=value('NEXUS_METERED_CREDENTIAL_KEY');
if(!/^[A-Za-z0-9_-]+\.metered\.live$/.test(config.meteredHost))throw Error('Servidor TURN no válido');
const relay=value('NEXUS_PROVIDER_RELAY_URL');
if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(relay))throw Error('URL del intermediario no válida');
config.relayUrl=relay;
for(const key of ['groq','openrouter','pollinationsKey','geminiKey']) config[key]='';
writeFileSync(target,JSON.stringify(config,null,2)+'\n',{mode:0o600});
console.log('Configuración de cliente preparada; claves privadas de IA excluidas.');
