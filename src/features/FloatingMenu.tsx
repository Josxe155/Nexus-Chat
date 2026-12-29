import {useMobileBack} from './useMobileBack';
import React,{useLayoutEffect,useRef,useState,useEffect} from 'react';
import {createPortal} from 'react-dom';
export default function FloatingMenu({at,onClose,children,label='Acciones del mensaje',className=''}:{at:{x:number;y:number};onClose:()=>void;children:React.ReactNode;label?:string;className?:string}){
 useMobileBack(true,onClose,100);
 const ref=useRef<HTMLDivElement>(null),opener=useRef(document.activeElement as HTMLElement|null),[position,setPosition]=useState(at);
 useLayoutEffect(()=>{
  const element=ref.current;if(!element)return;
  const viewport=window.visualViewport;
  const fit=()=>{
   const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
   const width=viewport?.width??innerWidth,height=viewport?.height??innerHeight;
   element.style.setProperty('--menu-width', Math.max(0,width-16)+'px');
   element.style.setProperty('--menu-height', Math.max(0,height-16)+'px');
   // Layout sizes stay stable during the opening scale animation.
   setPosition({
    x:Math.max(left+8,Math.min(at.x,left+width-element.offsetWidth-8)),
    y:Math.max(top+8,Math.min(at.y,top+height-element.offsetHeight-8)),
   });
  };
  viewport?.addEventListener('resize',fit);
  viewport?.addEventListener('scroll',fit);
  fit();(element.querySelector<HTMLButtonElement>('button:not(:disabled)')||element).focus();
  const observer=new ResizeObserver(fit);observer.observe(element);window.addEventListener('resize',fit);
  return()=>{viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);observer.disconnect();window.removeEventListener('resize',fit);};
 },[at.x,at.y]);
 useEffect(()=>{const element=ref.current,prior=opener.current;return()=>{queueMicrotask(()=>{const focused=document.activeElement;if(prior?.isConnected&&(!focused||focused===document.body||focused===document.documentElement||element?.contains(focused)))prior.focus({preventScroll:true});});};},[]);
 useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[onClose]);
 return createPortal(<><button className="floating-menu-scrim" aria-label={'Cerrar '+label.toLocaleLowerCase('es')} onClick={onClose}/><div ref={ref} tabIndex={-1} className={'message-menu floating-message-menu '+className} role="menu" aria-label={label} style={{left:position.x,top:position.y}} onKeyDown={event=>{
  // A submenu rendered through a portal has its own keyboard navigation.
  if(!event.currentTarget.contains(event.target as Node)||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  event.preventDefault();const items=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));if(!items.length)return;
  const current=items.indexOf(document.activeElement as HTMLButtonElement),next=event.key==='Home'?0:event.key==='End'?items.length-1:(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus();
 }}>{children}</div></>,document.body);
}
