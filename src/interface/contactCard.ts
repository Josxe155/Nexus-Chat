// Keep the code square and unscaled, including the four-module quiet zone.
export async function makeShareCard(qr:string,name:string){
 const image=new Image();
 image.src=qr;
 await image.decode();
 const logo=new Image();
 logo.src='/icons/nexus-192.png';
 await logo.decode().catch(()=>{});
 const canvas=document.createElement('canvas');
 canvas.width=840;canvas.height=1120;
 const c=canvas.getContext('2d');
 if(!c)return qr;
 const bg=c.createLinearGradient(0,0,820,1100);
 bg.addColorStop(0,'#dcfce9');bg.addColorStop(1,'#9ce8c6');
 c.fillStyle=bg;c.fillRect(0,0,840,1120);
 const panel=(x:number,y:number,w:number,h:number,r:number,color:string)=>{
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
 };
 panel(54,54,732,1012,58,'#ffffff');
 if(logo.naturalWidth)c.drawImage(logo,374,96,92,92);
 c.textAlign='center';
 c.fillStyle='#086a46';c.font='bold 32px system-ui';
 c.fillText('Nexus Chat',420,234);
 c.fillStyle='#122820';
 let size=48;
 const label=name.trim()||'Contacto de Nexus Chat';
 do{c.font='bold '+size+'px system-ui';size-=2}while(size>26&&c.measureText(label).width>644);
 let shown=label;
 if(c.measureText(label).width>644){
  const chars=Array.from(label);
  while(chars.length&&c.measureText(chars.join('')+'…').width>644)chars.pop();
  shown=chars.join('')+'…';
 }
 c.fillText(shown,420,314);
 c.font='28px system-ui';c.fillStyle='#506861';
 c.fillText('Contacto de Nexus Chat',420,362);
 panel(160,404,520,520,38,'#d9f7e7');
 panel(166,410,508,508,32,'#ffffff');
 c.imageSmoothingEnabled=false;
 c.drawImage(image,180,424,480,480);
 c.font='500 27px system-ui';
 c.fillText('Escanea el código para abrir el contacto',420,1001,650);
 return canvas.toDataURL('image/png');
}
