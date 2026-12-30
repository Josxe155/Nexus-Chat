import {useEffect,useRef,useState} from 'react';
import {searchKey} from './phoneInboxModel';

const pack=[
 ['JAJAJA','laugh','#ffbc50','risa divertido feliz'],
 ['¿QUÉ?','shock','#a3ccff','sorpresa duda'],
 ['TE QUIERO','heart','#ff94b6','amor corazón'],
 ['¡SÍ!','wink','#74e8ac','bien ok vale'],
 ['NOOO','cry','#88d8ff','llorar triste'],
 ['EN FIN…','flat','#c2a7ff','serio cansado'],
 ['BUEN DÍA','sun','#ffdb65','hola buenos días'],
 ['UPS','oops','#ff9a79','perdón error'],
] as const;
type Meme=typeof pack[number];

// Draw the same transparent artwork for the thumbnail and the outgoing sticker.
function draw(canvas:HTMLCanvasElement,[text,mood,color]:Meme){
 const c=canvas.getContext('2d');
 if(!c)return;
 canvas.width=canvas.height=512;
 c.scale(2,2);
 const ink='#182530';
 c.lineJoin='round';c.lineCap='round';
 function shape(path:string,fill:string,stroke=ink,width=6){
  const p=new Path2D(path);
  if(fill){c.fillStyle=fill;c.fill(p);}
  c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);
 }
 const body='M36 108 Q28 25 125 24 Q215 15 220 96 Q228 172 150 179 L81 209 L88 175 Q39 169 36 108Z';
 shape(body,color,'white',16);shape(body,color);
 c.save();c.translate(128,96);c.rotate(mood==='oops' ? .12 : -.055);
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  c.fillStyle='#e4546755';c.beginPath();c.ellipse(57,25,15,8,0,0,Math.PI*2);c.fill();
  if(mood==='heart')shape('M35 11L16 -9C3 -26 27 -34 35 -21C48 -36 69 -22 54 -6Z','#ff365d',ink,4);
  else if(mood==='laugh')shape('M51 -22L23 -10L52 0','');
  else if(mood==='sun'||(mood==='wink'&&side===1))shape('M20 -5Q35 -28 51 -6','');
  else if(mood==='flat')shape('M20 -8H51','');
  else{
   c.fillStyle=ink;c.beginPath();c.ellipse(35,-10,8,mood==='shock'?17:12,0,0,Math.PI*2);c.fill();
   c.fillStyle='white';c.beginPath();c.arc(33,-15,3,0,Math.PI*2);c.fill();
   if(mood==='cry')shape('M29 3Q12 42 30 45Q52 48 41 3Z','#67c7ff',ink,3);
  }
  c.restore();
 }
 if(mood==='shock'||mood==='oops')shape('M-12 28C-12 4 14 4 14 28S-12 54 -12 28Z','#ef7979');
 else if(mood==='flat')shape('M-17 26H17','');
 else if(mood==='cry')shape('M-15 33Q0 13 15 33','');
 else if(mood==='wink'||mood==='heart')shape('M-18 16Q0 44 18 16','');
 else shape('M-30 13Q0 19 30 13Q5 77 -30 13Z','#ff7080');
 c.restore();
 c.translate(128,221);c.rotate(-.05);c.textAlign='center';c.font='900 36px sans-serif';
 c.strokeStyle='white';c.lineWidth=10;c.strokeText(text,0,0,216);
 c.fillStyle=ink;c.fillText(text,0,0,216);
}
function Tile({item,disabled,send}:{item:Meme;disabled:boolean;send:(canvas:HTMLCanvasElement,label:string)=>void}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{if(ref.current)draw(ref.current,item);},[item]);
 return <button type="button" disabled={disabled} aria-label={'Enviar sticker '+item[0]} onClick={()=>ref.current&&send(ref.current,item[0])}>
  <canvas ref={ref} aria-hidden="true"/>
 </button>;
}
export default function PhoneMemes({query,onSend}:{query:string;onSend:(url:string,name:string,type:'sticker')=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const matches=pack.filter(([text,,,tags])=>searchKey(text+' '+tags).includes(searchKey(query)));
 const send=async(canvas:HTMLCanvasElement,label:string)=>{
  if(busy)return;
  setBusy(true);setError(false);
  let url='';
  try{
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',.95));
   if(!blob)throw Error();
   url=URL.createObjectURL(blob);
   await onSend(url,label.replace(/[^\p{L} ]/gu,''),'sticker');
  }catch{setError(true);}finally{if(url)URL.revokeObjectURL(url);setBusy(false);}
 };
 return <>
  {error&&<p role="alert">No se pudo enviar el sticker. Vuelve a intentarlo.</p>}
  {!matches.length&&<p role="status">No hay memes que coincidan.</p>}
  <div className="phone-memes">{matches.map(item=><Tile key={item[1]} item={item} disabled={busy} send={send}/>)}</div>
 </>;
}
