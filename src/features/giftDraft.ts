import {readDraft,writeDraft} from './PersonalState';

export const GIFT_DRAFT_EVENT='nexus:gift-draft';
export type GiftDraftDetail={uid:string;chatId:string;text:string;handled:boolean;error:string};
export function mergeGiftDraft(previous:string,text:string){
 const next=[previous,text].filter(Boolean).join('\n');
 if(next.length>20000)throw Error('El borrador está lleno. Copia el regalo y abre el chat manualmente.');
 return next;
}
export function addGiftDraft(uid:string,chatId:string,text:string){
 const detail:GiftDraftDetail={uid,chatId,text,handled:false,error:''};
 // When the composer is mounted, append using its latest in-memory text rather
 // than a possibly stale local draft. The matching composer handles this once.
 window.dispatchEvent(new CustomEvent<GiftDraftDetail>(GIFT_DRAFT_EVENT,{detail}));
 if(detail.error)throw Error(detail.error);
 if(!detail.handled)writeDraft(uid,chatId,mergeGiftDraft(readDraft(uid,chatId),text));
}
