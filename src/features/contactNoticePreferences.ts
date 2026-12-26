export type ContactNoticePreferences={preview?:boolean;quiet?:boolean;tone?:number;vibration?:'off'|'default'|'short'|'long';popup?:boolean};
const key=(uid:string,chatId:string)=>'nexus-contact-notices:'+encodeURIComponent(uid)+':'+encodeURIComponent(chatId);
export function normalizeContactNoticePreferences(raw:unknown):ContactNoticePreferences{
 const source=raw&&typeof raw==='object'?raw as ContactNoticePreferences:{};
 return {...(typeof source.preview==='boolean'?{preview:source.preview}:{}),...(typeof source.quiet==='boolean'?{quiet:source.quiet}:{}),...(Number.isInteger(source.tone)&&source.tone!>=0&&source.tone!<=10?{tone:source.tone}:{}),...(['off','default','short','long'].includes(source.vibration||'')?{vibration:source.vibration}:{}),...(typeof source.popup==='boolean'?{popup:source.popup}:{})};
}
export function contactNoticePreferences(uid:string,chatId:string){try{return normalizeContactNoticePreferences(JSON.parse(localStorage.getItem(key(uid,chatId))||'{}'));}catch{return {}}}
export function saveContactNoticePreferences(uid:string,chatId:string,prefs:ContactNoticePreferences){
 const value=normalizeContactNoticePreferences(prefs);
 if(Object.keys(value).length)localStorage.setItem(key(uid,chatId),JSON.stringify(value));else localStorage.removeItem(key(uid,chatId));
 return value;
}
