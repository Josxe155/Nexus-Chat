// Android status-only catalog. Curated Commons files explicitly dedicated to CC0
// by their creators. A title, original recording hash and page ID are pinned; we
// fail closed if Commons removes the file, changes its license or replaces it.
export type StatusSong={id:number;file:string;title:string;artist:string;genre:string;seconds:number;bytes:number;sha1:string};
export const statusSongs:readonly StatusSong[]=[
 {id:36670663,file:'Thoughtness.ogg',title:'Thoughtness',artist:'Kian Moretz',genre:'Instrumental',seconds:46,bytes:1148202,sha1:'eeb6576c9f1ec1667dabca85bb7a5dc385c773b1'},
 {id:175246889,file:'Smells Like Rain.ogg',title:'Smells Like Rain',artist:'Thecolororangeiscool',genre:'Independiente',seconds:180,bytes:2150460,sha1:'4e5c9d19d3059c0bf5056ba7aec57ee7a23f1454'},
 {id:127143563,file:'Impro Spinetto Metzner.ogg',title:'Improvisación de espineta',artist:'Ulrich Metzner',genre:'Instrumental',seconds:69,bytes:1453408,sha1:'e904b8b79714ec9965a801e58710ace2d0552fa2'},
 {id:128193099,file:'Arpeggio Dreamer.ogg',title:'Arpeggio Dreamer',artist:'dolphinana',genre:'Electrónica',seconds:342,bytes:6910571,sha1:'741e0bddb3c3fb541e69605723fdba2a366a4add'},
 {id:144974781,file:'Lo-Res Legend.wav',title:'Lo-Res Legend',artist:'NenhumaFênix',genre:'Chiptune',seconds:27,bytes:7257644,sha1:'e2eeb0976cf3db9c14be56a6da46d6bfb4a403f9'},
 {id:178580400,file:'Wikipedia guitar solo.ogg',title:'Wikipedia guitar solo',artist:'Leechfoot',genre:'Guitarra',seconds:42,bytes:558882,sha1:'1a97d0ee955dbb2173a781c67b2e301e05daf5d7'},
 {id:17687586,file:'Mendelssohn.Venetianisches.Gondellied.opus.30.6.ogg',title:'Canción de góndola veneciana',artist:'Felix Mendelssohn · Membeth',genre:'Clásica',seconds:185,bytes:3342218,sha1:'8829563bdbcdd38dadd05637dbf7915df32ac9df'},
 {id:71387012,file:'Careful palindromes (disquiet0344).ogg',title:'Careful palindromes',artist:'Mesostic',genre:'Ambiental',seconds:560,bytes:19188036,sha1:'6404931564894a9d7ac57782b21a643d75f57222'}
];
const LIMIT=20*1024*1024;
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function findStatusSongs(query:string){const terms=normalize(query).split(/\s+/).filter(Boolean);return statusSongs.filter(s=>terms.every(t=>normalize(s.title+' '+s.artist+' '+s.genre).includes(t)));}
export const songSource=(s:StatusSong)=>'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(s.file.replaceAll(' ','_'));
export const songTime=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
function pinned(id:number){return statusSongs.find(song=>song.id===id);}
const unavailable=()=>Error('No se pudo verificar la licencia de esta canción. Elige otra.');
type Value={value?:string};
type CommonsInfo={size?:number;mime?:string;sha1?:string;url?:string;duration?:number;extmetadata?:Record<string,Value>};
type CommonsPage={pageid?:number;title?:string;ns?:number;missing?:boolean;imagerepository?:string;imageinfo?:CommonsInfo[]};
export function checkedSong(id:number,data:unknown){
 const song=pinned(id),pages=(data as {query?:{pages?:CommonsPage[]}})?.query?.pages;
 if(!song||!Array.isArray(pages)||pages.length!==1)throw unavailable();
 const page=pages[0],info=page?.imageinfo?.[0],meta=info?.extmetadata;
 const mime=song.file.endsWith('.ogg')?'audio/ogg':'audio/wav';
 if(!page||page.missing||page.pageid!==song.id||page.ns!==6||page.title!=='File:'+song.file||page.imagerepository!=='local'||!info||info.size!==song.bytes||info.size>LIMIT||info.sha1!==song.sha1||!meta||meta.LicenseShortName?.value!=='CC0'||meta.AttributionRequired?.value!=='false'||!/^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/(?:deed\.[A-Za-z-]+)?$/.test(meta.LicenseUrl?.value||'')||!(mime==='audio/ogg'?['application/ogg','audio/ogg'].includes(info.mime||''):['audio/wav','audio/x-wav'].includes(info.mime||'')))throw unavailable();
 let url:URL;try{url=new URL(info.url||'');}catch{throw unavailable();}
 if(url.origin!=='https://upload.wikimedia.org'||url.username||url.password||!/^\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/[^/]+$/i.test(url.pathname))throw unavailable();
 try{if(decodeURIComponent(url.pathname.split('/').pop()||'')!==song.file.replaceAll(' ','_'))throw unavailable();}catch{throw unavailable();}
 url.search='';url.hash='';
 return {song,url:url.href,mime};
}
export async function fetchStatusSong(id:number,signal:AbortSignal,request:typeof fetch=fetch):Promise<File>{
 const song=pinned(id);if(!song)throw unavailable();
 const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',prop:'imageinfo',pageids:String(id),iiprop:'url|mime|size|sha1|extmetadata',iiextmetadatafilter:'LicenseShortName|LicenseUrl|AttributionRequired'});
 const options:RequestInit={credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal};
 const metadata=await request('https://commons.wikimedia.org/w/api.php?'+params,options);
 if(!metadata.ok)throw unavailable();
 const verified=checkedSong(id,await metadata.json());
 // No audio network request until identity, format, size, digest and CC0 pass.
 const response=await request(verified.url,options);
 const contentType=response.headers.get('content-type')?.split(';')[0]?.toLowerCase();
 if(!response.ok||!response.body||!contentType||!(verified.mime==='audio/ogg'?['audio/ogg','application/ogg'].includes(contentType):['audio/wav','audio/x-wav','audio/wave'].includes(contentType)))throw Error('No se pudo descargar la canción.');
 const declared=response.headers.get('content-length');
 if(declared!==null&&Number(declared)!==song.bytes)throw Error('La descarga no coincide con el archivo verificado.');
 const bytes=new Uint8Array(song.bytes);let used=0;const reader=response.body.getReader();
 try{
  while(true){const {done,value}=await reader.read();if(done)break;if(signal.aborted)throw new DOMException('Cancelado','AbortError');if(used+value.length>bytes.length)throw Error('La descarga excede el tamaño verificado.');bytes.set(value,used);used+=value.length;}
 }finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
 if(used!==song.bytes||!globalThis.crypto?.subtle)throw Error('La descarga está incompleta o no se puede verificar.');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==song.sha1||signal.aborted)throw Error('La descarga no coincide con el archivo verificado.');
 return new File([bytes],song.title+(verified.mime==='audio/ogg'?'.ogg':'.wav'),{type:verified.mime});
}
// WAV clip is a conventional media file; photo soundtrack uses the existing
// StatusStudio render path and standalone music uses the same native status upload.
export function makeWavClip(input:Pick<AudioBuffer,'sampleRate'|'numberOfChannels'|'length'|'getChannelData'>,start:number,maxSeconds=15){
 const rate=input.sampleRate,channels=Math.min(2,input.numberOfChannels),first=Math.max(0,Math.min(input.length-1,Math.floor(Math.max(0,Number.isFinite(start)?start:0)*rate))),frames=Math.min(input.length-first,Math.floor(maxSeconds*rate));
 if(!Number.isFinite(rate)||rate<8000||rate>192000||channels<1||frames<1||!Number.isSafeInteger(frames)||frames*channels*2>LIMIT)throw Error('Este audio no se pudo recortar.');
 const bytes=new ArrayBuffer(44+frames*channels*2),view=new DataView(bytes),write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
 write(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,frames*channels*2,true);
 const arrays=Array.from({length:channels},(_,index)=>input.getChannelData(index));
 for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){const sample=Math.max(-1,Math.min(1,arrays[ch][first+i]||0));view.setInt16(44+(i*channels+ch)*2,sample<0?sample*0x8000:sample*0x7fff,true);}
 return bytes;
}
export async function clipStatusSong(file:File,start:number,signal:AbortSignal){
 if(!window.AudioContext||signal.aborted)throw Error('No se pudo preparar el fragmento.');
 const context=new AudioContext();
 try{const decoded=await context.decodeAudioData(await file.arrayBuffer());if(signal.aborted)throw Error('Cancelado');return new File([makeWavClip(decoded,start)],file.name.replace(/\.[^.]+$/,'')+'.wav',{type:'audio/wav'});}finally{void context.close().catch(()=>{});}
}
