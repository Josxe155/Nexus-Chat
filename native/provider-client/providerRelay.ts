import config from '../public-services.json';
import {auth} from '../firebase';
import {createRelayClient,validRelayUrl} from './relayCore';
export {encodeAudio,decodeRelayImage} from './relayCore';
const relayUrl=(config as Record<string,unknown>).relayUrl;
export const providerRelayReady=()=>validRelayUrl(relayUrl);
export const providerRelay=createRelayClient({url:typeof relayUrl==='string'?relayUrl:'',currentUser:()=>auth.currentUser});
