import {useEffect,useRef,type RefObject} from 'react';
import type {Message} from '../types';
export type ArrivalSnapshot={ids:Set<string>;newest:number};
export function arrivalSnapshot(messages:Pick<Message,'id'|'timestamp'>[]):ArrivalSnapshot{return {ids:new Set(messages.map(m=>m.id)),newest:messages.reduce((max,m)=>Math.max(max,m.timestamp),0)};}
/** Only new outgoing tail messages animate, never initial or paged history. */
export function outgoingArrivals(previous:ArrivalSnapshot|null,messages:Message[],uid:string,openedAt=Infinity){if(!previous)return [];return messages.filter(m=>(previous.ids.size>0||m.localState==='queued'||m.timestamp>=openedAt)&&m.senderId===uid&&!previous.ids.has(m.id)&&m.timestamp>=previous.newest&&!m.deletedAt&&m.localState!=='failed').slice(-10);}
export function useMessageArrivalMotion(container:RefObject<HTMLDivElement|null>,chatId:string,messages:Message[],uid:string){
 const previous=useRef<{chat:string;snapshot:ArrivalSnapshot;openedAt:number}|null>(null);
 useEffect(()=>{const prior=previous.current?.chat===chatId?previous.current:null;const openedAt=prior?.openedAt??Date.now();const arrivals=outgoingArrivals(prior?.snapshot??null,messages,uid,openedAt);previous.current={chat:chatId,snapshot:arrivalSnapshot(messages),openedAt};const root=container.current;if(!root||window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='off')return;
 for(const message of arrivals){const row=document.getElementById('message-'+message.id);const bubble=row?.querySelector<HTMLElement>('.message-bubble');if(!bubble||!root.contains(bubble))continue;const type=message.type==='sticker'?'sticker':'message';if(type==='sticker'&&document.documentElement.dataset.stickerMotion==='off')continue;bubble.dataset.arrival=type;const clear=()=>{delete bubble.dataset.arrival;};bubble.addEventListener('animationend',clear,{once:true});window.setTimeout(clear,500);}
 },[chatId,messages,uid,container]);
}
