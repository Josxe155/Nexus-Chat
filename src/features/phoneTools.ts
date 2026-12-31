import type {Chat} from '../types';

export function phoneTargets(uid:string,chats:Chat[],blocked:string[],restricted:(owner:string,id:string)=>boolean){
 const excluded=new Set([uid,...blocked]);
 for(const chat of chats){
  if((!chat.kind||chat.kind==='direct')&&chat.participants.includes(uid)&&restricted(uid,chat.id))
   chat.participants.forEach(id=>excluded.add(id));
 }
 return (id:string)=>!!id&&!excluded.has(id)&&!restricted(uid,encodeURIComponent(JSON.stringify([uid,id].sort())));
}

export function calendarURL(service:'google'|'outlook',event:{name:string;start:number;end:number;description:string;place:string;link:string}){
 if(!event.name.trim()||!Number.isFinite(event.start)||!Number.isFinite(event.end)||event.end<=event.start)throw Error('Completa el nombre y revisa las fechas del evento.');
 const start=new Date(event.start).toISOString(),end=new Date(event.end).toISOString();
 const compact=(v:string)=>v.replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const details=[event.description,event.link].filter(Boolean).join('\n');
 const target=new URL(service==='google'?'https://calendar.google.com/calendar/render':'https://outlook.live.com/calendar/0/deeplink/compose');
 if(service==='google')target.search=new URLSearchParams({action:'TEMPLATE',text:event.name,dates:compact(start)+'/'+compact(end),details,location:event.place}).toString();
 else target.search=new URLSearchParams({subject:event.name,startdt:start,enddt:end,body:details,location:event.place}).toString();
 return target.href;
}

import type {PrivacyOptions} from './privacy';
export function strictPatch(current:PrivacyOptions){
 const next:Partial<PrivacyOptions>={};
 for(const key of ['photoAudience','infoAudience','groupAudience'] as const)
  if(current[key]==='everyone')next[key]='contacts';
 if(current.lastSeenAudience!=='nobody')next.lastSeenAudience='nobody';
 if(current.onlineAudience!=='lastSeen')next.onlineAudience='lastSeen';
 if(current.readReceipts)next.readReceipts=false;
 if(!current.relayCalls)next.relayCalls=true;
 if(!current.silenceUnknown)next.silenceUnknown=true;
 return next;
}
// Oculta los perfiles externos retirados sin modificar los enlaces enviados en chats.
export function hiddenProfileLink(text:string){
 try{
  const host=new URL(text.trim()).hostname.replace(/\.+$/,'');
  return /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|instagr\.am|ig\.me)$/.test(host);
 }catch{return false}
}
export function safeProfileLink(text:string){
 try{
  const url=new URL(text.trim());
  return url.protocol==='https:'&&!url.username&&!url.password&&url.href.length<=512&&!hiddenProfileLink(url.href)?url.href:'';
 }catch{return ''}
}
