import {useEffect,useRef} from 'react';
import type {PointerEvent} from 'react';
export function useChatPress(open:(id:string,x:number,y:number)=>void){
 const press=useRef<{id:string;x:number;y:number;timer:ReturnType<typeof setTimeout>}|undefined>(undefined);
 const blocked=useRef({id:'',until:0});
 const cancel=()=>{if(press.current)clearTimeout(press.current.timer);press.current=undefined;};
 const suppress=(id:string)=>{blocked.current={id,until:Infinity};};
 const release=()=>{cancel();if(blocked.current.id)blocked.current.until=Date.now()+350;};
 useEffect(()=>()=>cancel(),[]);
 return {
  down:(event:PointerEvent,id:string)=>{
   if(event.pointerType==='mouse'||event.button!==0)return;
   cancel();blocked.current={id:'',until:0};const {clientX:x,clientY:y}=event;
   press.current={id,x,y,timer:setTimeout(()=>{suppress(id);open(id,x,y);press.current=undefined;},500)};
  },
  move:(event:PointerEvent)=>{if(press.current&&Math.hypot(event.clientX-press.current.x,event.clientY-press.current.y)>10)cancel();},
  cancel:release,
  suppress:(id:string)=>{cancel();blocked.current={id,until:Date.now()+350};},
  consume:(id:string)=>{if(blocked.current.id!==id||blocked.current.until<Date.now())return false;blocked.current={id:'',until:0};return true;}
 };
}
