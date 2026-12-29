import type {Chat} from '../types';
// WhatsApp Help Center 1426887324388733: the badge counts chats, not messages.
export function archiveBadgeCount(chats:Chat[],uid:string,keepArchived=true,manuallyUnreadIds:string[]=[]){return keepArchived?chats.filter(chat=>(chat.unreadCount?.[uid]||0)>0||manuallyUnreadIds.includes(chat.id)).length:chats.length;}
export function statusUpdateTime(stamp:number,now=Date.now()){const value=new Date(stamp),today=new Date(now),yesterday=new Date(now);yesterday.setDate(today.getDate()-1);const time=value.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',hour12:false});return value.toDateString()===today.toDateString()?'Hoy, '+time:value.toDateString()===yesterday.toDateString()?'Ayer, '+time:value.toLocaleDateString('es')+', '+time;}

export function statusListTime(stamp:number,now=Date.now()){const age=Math.max(0,now-stamp);if(age<60000)return 'hace un momento';if(age<3600000){const minutes=Math.floor(age/60000);return 'hace '+minutes+(minutes===1?' minuto':' minutos');}return new Date(stamp).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',hour12:false});}

export function groupMemberLabel(count:number){return count+" "+(count===1?"miembro":"miembros");}

// Never surface cleared, hidden, expired, or pre-membership history in inbox search and previews.
export function inboxMessagePreview(chat:Chat,uid:string,clearedAt=0,hidden=false,now=Date.now()){
 const last=chat.lastMessage; if(!last||last.timestamp<=clearedAt||last.timestamp<(chat.historyStartsAt?.[uid]||0))return {text:'',search:'',timestamp:0,receipt:false};
 if(hidden)return {text:'Mensaje eliminado',search:'',timestamp:last.timestamp,receipt:false};
 if(last.expiresAt&&last.expiresAt<=now)return {text:'Mensaje temporal caducado',search:'',timestamp:last.timestamp,receipt:false};
 return {text:last.content,search:last.content,timestamp:last.timestamp,receipt:last.senderId===uid};
}
export function inboxDateLabel(stamp:number,now=Date.now(),desktop=false){
 if(!Number.isFinite(stamp)||stamp<=0)return '';const date=new Date(stamp),today=new Date(now),yesterday=new Date(now);yesterday.setDate(today.getDate()-1);
 if(date.toDateString()===today.toDateString())return date.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',...(desktop?{}:{hour12:false})});
 if(date.toDateString()===yesterday.toDateString())return 'Ayer';
 return date.toLocaleDateString('es',{day:'2-digit',month:'2-digit',...(date.getFullYear()===today.getFullYear()?{}:{year:'2-digit'})});
}
export function inboxSearchMatch(name:string,preview:string,query:string){const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');return normalize(name+' '+preview).includes(normalize(query.trim()));}
