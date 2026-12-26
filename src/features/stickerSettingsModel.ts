import {useEffect,useState} from 'react';
import {readBrowserValue,writeBrowserValue} from './browserStorage';

export const QUICK_REACTIONS=[
 ['❤️','Corazón rojo'],['👍','Pulgar hacia arriba'],['👎','Pulgar hacia abajo'],['🔥','Fuego'],
 ['🥰','Sonrisa con corazones'],['👏','Manos aplaudiendo'],['😁','Cara sonriendo'],['🤔','Cara pensativa'],
 ['🤯','Cabeza explotando'],['😱','Cara gritando'],['😂','Cara llorando de risa'],['😢','Cara llorando'],['🎉','Fiesta'],['🙏','Manos juntas']
] as const;
export const stickerSamplePack={
 id:'telegram-sample',name:'Paquete de muestra de Telegram',
 source:'https://github.com/DrKLO/TelegramStickersImport',
 stickers:['Gato sorprendido','Perro alegre','Rana seria','Gato riendo','Cachorro feliz','Gato curioso','Mapache','Perro tranquilo','Perro sorprendido'].map((name,i)=>({id:'telegram-sample-'+i,name,url:'/stickers/telegram-samples/sticker'+(i+1)+'.webp'}))
};
type PackStatus='installed'|'archived'|'removed';
export type StickerEmojiPreferences={quickReaction:string;largeEmoji:boolean;samplePack:PackStatus};
const key=(uid:string)=>'nexus-sticker-settings:'+uid;
export function getStickerEmojiPreferences(uid:string):StickerEmojiPreferences{
 try{const v=JSON.parse(readBrowserValue(key(uid))||'{}');return {
 quickReaction:QUICK_REACTIONS.some(([emoji])=>emoji===v?.quickReaction)?v.quickReaction:'❤️',
 largeEmoji:typeof v?.largeEmoji==='boolean'?v.largeEmoji:true,
 samplePack:['installed','archived','removed'].includes(v?.samplePack)?v.samplePack:'installed'
 };}catch{return {quickReaction:'❤️',largeEmoji:true,samplePack:'installed'};}
}
export function saveStickerEmojiPreferences(uid:string,patch:Partial<StickerEmojiPreferences>){
 writeBrowserValue(key(uid),JSON.stringify({...getStickerEmojiPreferences(uid),...patch}));
 window.dispatchEvent(new CustomEvent('nexus:sticker-settings',{detail:uid}));
}
export function useStickerEmojiPreferences(uid:string){
 const [state,setState]=useState(()=>getStickerEmojiPreferences(uid));
 useEffect(()=>{const refresh=()=>setState(getStickerEmojiPreferences(uid));refresh();window.addEventListener('nexus:sticker-settings',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('nexus:sticker-settings',refresh);window.removeEventListener('storage',refresh);};},[uid]);
 return state;
}
