/** Nexus PNG audio stickers are ordinary PNG images with one private ancillary
 * nxAu chunk holding bounded PCM WAV audio. Other image viewers remain silent. */
export const SOUND_STICKER_PREFIX='nexus-sonoro-';
export const SOUND_STICKER_LIMIT=128*1024;
export const SOUND_STICKER_PNG_LIMIT=2*1024*1024;
const signature=[137,80,78,71,13,10,26,10];
const ascii=(bytes:Uint8Array,start:number,length:number)=>String.fromCharCode(...bytes.subarray(start,start+length));
export function isSoundStickerName(name:string|undefined):boolean{
 return /^nexus-sonoro-[a-z0-9-]{1,48}\.png$/i.test(name||'');
}
export function soundStickerName(id:string){return SOUND_STICKER_PREFIX+id.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,48);}
function crc32(data:Uint8Array):number{let crc=0xffffffff;for(const value of data){crc^=value;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function validWave(bytes:Uint8Array){
 if(bytes.length<44||bytes.length>SOUND_STICKER_LIMIT||ascii(bytes,0,4)!=='RIFF'||ascii(bytes,8,4)!=='WAVE'||ascii(bytes,12,4)!=='fmt '||ascii(bytes,36,4)!=='data')return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),sampleRate=view.getUint32(24,true),dataSize=view.getUint32(40,true);
 return view.getUint32(4,true)===bytes.length-8&&view.getUint32(16,true)===16&&view.getUint16(20,true)===1&&view.getUint16(22,true)===1&&sampleRate>=8000&&sampleRate<=24000&&view.getUint16(34,true)===16&&view.getUint16(32,true)===2&&view.getUint32(28,true)===sampleRate*2&&dataSize===bytes.length-44&&dataSize>0&&dataSize%2===0&&dataSize/(sampleRate*2)<=2.5;
}
export function extractSoundSticker(png:Uint8Array):Uint8Array|null{
 if(png.length<20||png.length>SOUND_STICKER_PNG_LIMIT||!signature.every((value,i)=>png[i]===value))return null;
 const view=new DataView(png.buffer,png.byteOffset,png.byteLength);let found:Uint8Array|null=null;
 for(let cursor=8;cursor+12<=png.length;){
  const len=view.getUint32(cursor),end=cursor+12+len;if(end>png.length)return null;
  const type=ascii(png,cursor+4,4);
  if(type==='nxAu'){if(found||len>SOUND_STICKER_LIMIT||crc32(png.subarray(cursor+4,end-4))!==view.getUint32(end-4))return null;found=png.slice(cursor+8,end-4);if(!validWave(found))return null;}
  if(type==='IEND')return len===0&&end===png.length?found:null;
  cursor=end;
 }
 return null;
}
