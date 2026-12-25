import {avatar,DEFAULT_AVATAR} from './avatar';
const colors=[['#64c6de','#299ac9'],['#ef7776','#df4746'],['#67a9ea','#438ecc'],['#f2bb69','#e99442'],['#91cf6c','#4caa4b'],['#ad8ae8','#8564d4'],['#ed8dab','#d75c82']];
export default function TelegramAvatar({name,photo,seed}: {name:string;photo?:string;seed?:string}){
 const src=avatar(photo);
 if(src!==DEFAULT_AVATAR)return <img src={src} alt="" referrerPolicy="no-referrer"/>;
 const hash=Array.from(seed||name).reduce((value,ch)=>(Math.imul(value,31)+ch.codePointAt(0)!)>>>0,0);
 const initials=name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase('es')||'•';
 const [top,bottom]=colors[hash%colors.length];
 return <span className="telegram-initial-avatar" aria-hidden="true" style={{background:`linear-gradient(${top},${bottom})`}}>{initials}</span>;
}
