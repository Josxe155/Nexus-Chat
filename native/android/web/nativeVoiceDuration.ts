// Read only the locally recorded file's metadata. Never download another user's recording.
export function wavDurationMs(header:ArrayBuffer,fileSize:number):number|undefined{
 const v=new DataView(header),text=(offset:number,count:number)=>String.fromCharCode(...new Uint8Array(header,offset,count));
 if(header.byteLength<44||text(0,4)!=='RIFF'||text(8,8)!=='WAVEfmt '||v.getUint32(16,true)!==16||v.getUint16(20,true)!==1||text(36,4)!=='data')return;
 const rate=v.getUint32(28,true),size=v.getUint32(40,true);
 if(!rate||!size||size+44!==fileSize)return;
 const value=Math.round(size*1000/rate);
 return value>0&&value<=300000?value:undefined;
}
export async function nativeVoiceDuration(file:File):Promise<number|undefined>{
 try{
  if(file.size>=44&&(/wav/i.test(file.type)||/\.wav$/i.test(file.name))){
   const exact=wavDurationMs(await file.slice(0,44).arrayBuffer(),file.size);if(exact!==undefined)return exact;
  }
  if(typeof Audio==='undefined')return;
  return await new Promise(resolve=>{
   const audio=new Audio(),url=URL.createObjectURL(file);let done=false;
   const finish=(value?:number)=>{if(done)return;done=true;clearTimeout(timer);audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);resolve(value);};
   const timer=setTimeout(()=>finish(),1200);
   audio.preload='metadata';audio.onloadedmetadata=()=>{const ms=Math.round(audio.duration*1000);finish(Number.isFinite(ms)&&ms>0&&ms<=300000?ms:undefined);};
   audio.onerror=()=>finish();audio.src=url;
  });
 }catch{return undefined;}
}
