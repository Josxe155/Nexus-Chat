import config from '../public-services.json';
import {auth} from '../firebase';
import {createRelayClient,validRelayUrl} from './relayCore';
export {encodeAudio,decodeRelayImage} from './relayCore';
const relayUrl=(config as Record<string,unknown>).relayUrl??'https://script.google.com/macros/s/AKfycbwXYK-sVAuUumr-LvF0Z3fw8WX59WEsSgB-55jYviQbSPs9oWbdv3zBXqJmfKKnk0F6/exec';
export const providerRelayReady=()=>validRelayUrl(relayUrl);
export const providerRelay=createRelayClient({url:typeof relayUrl==='string'?relayUrl:'',currentUser:()=>auth.currentUser});
