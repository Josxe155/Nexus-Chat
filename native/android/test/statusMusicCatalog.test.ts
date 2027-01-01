import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statusSongs,findStatusSongs,songSource,songTime,checkedSong,fetchStatusSong,makeWavClip} from '../web/statusMusicCatalog.ts';
const track=statusSongs[0];
const meta=()=>({query:{pages:[{pageid:track.id,title:'File:'+track.file,ns:6,imagerepository:'local',imageinfo:[{size:track.bytes,mime:'application/ogg',sha1:track.sha1,url:'https://upload.wikimedia.org/wikipedia/commons/8/89/Thoughtness.ogg?utm_source=commons',extmetadata:{LicenseShortName:{value:'CC0'},AttributionRequired:{value:'false'},LicenseUrl:{value:'http://creativecommons.org/publicdomain/zero/1.0/deed.en'}}}]}]}});
test('real curated catalog is locally searchable with no network or account',()=>{
 assert.ok(statusSongs.length>=7);
 assert.equal(new Set(statusSongs.map(s=>s.id)).size,statusSongs.length);
 assert.equal(findStatusSongs('  ELECTRONICA  ')[0].title,'Arpeggio Dreamer');
 assert.equal(findStatusSongs('Kian Moretz')[0].title,'Thoughtness');
 assert.equal(findStatusSongs('no-match-zxyz').length,0);
 assert.equal(songTime(65),'1:05');assert.equal(songSource(track),'https://commons.wikimedia.org/wiki/File:Thoughtness.ogg');
 for(const s of statusSongs){assert.match(s.sha1,/^[a-f0-9]{40}$/);assert.ok(s.bytes>0&&s.bytes<20*1024**2);}
});
test('allow only the exact curated work, CC0 statement, type and original hash',()=>{
 const valid=checkedSong(track.id,meta());assert.equal(valid.mime,'audio/ogg');assert.equal(valid.url,'https://upload.wikimedia.org/wikipedia/commons/8/89/Thoughtness.ogg');
 for(const alter of [
  (x:any)=>x.query.pages[0].imageinfo[0].extmetadata.LicenseShortName.value='CC BY-NC-ND',
  (x:any)=>x.query.pages[0].imageinfo[0].extmetadata.AttributionRequired.value='true',
  (x:any)=>x.query.pages[0].imageinfo[0].extmetadata.LicenseUrl.value='https://lookalike.example/publicdomain/zero/1.0/',
  (x:any)=>x.query.pages[0].imageinfo[0].sha1='0'.repeat(40),
  (x:any)=>x.query.pages[0].imageinfo[0].size=track.bytes+1,
  (x:any)=>x.query.pages[0].imageinfo[0].url='https://upload.wikimedia.org.evil.example/wikipedia/commons/8/89/Thoughtness.ogg',
  (x:any)=>x.query.pages[0].imageinfo[0].url='https://upload.wikimedia.org/wikipedia/commons/8/89/other.ogg',
  (x:any)=>x.query.pages[0].imageinfo[0].mime='video/webm',
  (x:any)=>x.query.pages[0].title='File:Different.ogg',
  (x:any)=>x.query.pages[0].pageid=0,
  (x:any)=>x.query.pages[0].missing=true
 ]){const m=meta();alter(m);assert.throws(()=>checkedSong(track.id,m));}
 assert.throws(()=>checkedSong(0,meta()));
});
test('no audio download when metadata fails and no credentials forwarded',async()=>{
 let calls=0;
 const request=async (input:RequestInfo|URL,opts?:RequestInit)=>{
  calls++;assert.match(String(input),/^https:\/\/commons\.wikimedia\.org\/w\/api\.php\?/);
  assert.equal(opts?.credentials,'omit');assert.equal(opts?.redirect,'error');assert.equal(opts?.referrerPolicy,'no-referrer');
  const m=meta();m.query.pages[0].imageinfo[0].extmetadata.LicenseShortName.value='CC BY';
  return new Response(JSON.stringify(m));
 };
 await assert.rejects(fetchStatusSong(track.id,new AbortController().signal,request as typeof fetch));assert.equal(calls,1);
});
test('reject truncated or substituted media after CC0 metadata',async()=>{
 for(const length of [4,track.bytes,track.bytes+1]){
  let calls=0;
  const request=async(input:RequestInfo|URL)=>{
   calls++;if(calls===1)return new Response(JSON.stringify(meta()));
   assert.equal(String(input),'https://upload.wikimedia.org/wikipedia/commons/8/89/Thoughtness.ogg');
   return new Response(new Uint8Array(length),{headers:{'Content-Type':'application/ogg'}});
  };
  await assert.rejects(fetchStatusSong(track.id,new AbortController().signal,request as typeof fetch));assert.equal(calls,2);
 }
});
test('clip is a standard WAV bounded to 15 seconds, with selected offset',()=>{
 const rate=8000,channel=new Float32Array(rate*30);channel.fill(.5,rate*4,rate*20);
 const out=makeWavClip({sampleRate:rate,numberOfChannels:1,length:channel.length,getChannelData:()=>channel},4);
 const view=new DataView(out);assert.equal(out.byteLength,44+rate*15*2);assert.equal(view.getUint16(22,true),1);assert.equal(view.getUint32(24,true),rate);
 assert.equal(view.getInt16(44,true),16383);assert.equal(view.getUint32(40,true),rate*15*2);
});
