import assert from 'node:assert/strict';
import {test} from 'node:test';
import {captureAndroidMedia} from '../web/nativeMediaCapture';
function track(kind:string){return {kind,readyState:'live',stopped:false,stop(){this.stopped=true;this.readyState='ended';}};}
class Stream{
 constructor(private tracks:ReturnType<typeof track>[]){}
 getTracks(){return this.tracks;}
 getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio');}
 getVideoTracks(){return this.tracks.filter(t=>t.kind==='video');}
}
Object.defineProperty(globalThis,'MediaStream',{value:Stream,configurable:true});
const media=(...tracks:ReturnType<typeof track>[])=>new Stream(tracks) as unknown as MediaStream;
const fail=(name:string)=>new DOMException(name,name);
function fake(...steps:(MediaStream|Error)[]){
 const calls:MediaStreamConstraints[]=[];
 return {calls,devices:{async getUserMedia(c:MediaStreamConstraints){calls.push(c);const next=steps.shift();if(next instanceof Error)throw next;if(!next)throw Error('Unexpected attempt');return next;}}};
}
test('photo capture never requests audio',async()=>{const video=track('video'),{calls,devices}=fake(media(video));const result=await captureAndroidMedia(devices,{video:true,audio:false});assert.equal(result.getVideoTracks().length,1);assert.deepEqual(calls,[{video:true,audio:false}]);});
test('denied permission is not retried',async()=>{const {calls,devices}=fake(fail('NotAllowedError'));await assert.rejects(captureAndroidMedia(devices,{audio:true}),{name:'NotAllowedError'});assert.equal(calls.length,1);});
test('hardware retry preserves selected microphone and facing camera',async()=>{const audio=track('audio'),video=track('video'),{calls,devices}=fake(fail('NotReadableError'),media(audio,video));const constraints={audio:{deviceId:{exact:'preferred'},echoCancellation:false},video:{facingMode:{exact:'environment'},width:{ideal:640}}};const result=await captureAndroidMedia(devices,constraints);assert.equal(result.getAudioTracks().length,1);assert.deepEqual(calls[1],{audio:{deviceId:{exact:'preferred'}},video:{facingMode:{exact:'environment'}}});});
test('split request requires both tracks and cleans failed video',async()=>{const video=track('video'),{calls,devices}=fake(fail('NotReadableError'),fail('AbortError'),media(video),fail('NotReadableError'));await assert.rejects(captureAndroidMedia(devices,{video:true,audio:true}));assert.equal(calls.length,4);assert.equal(video.stopped,true);});
test('split request combines audio and video',async()=>{const video=track('video'),audio=track('audio'),{devices}=fake(fail('NotReadableError'),fail('NotReadableError'),media(video),media(audio));const result=await captureAndroidMedia(devices,{video:true,audio:true});assert.equal(result.getAudioTracks().length,1);assert.equal(result.getVideoTracks().length,1);});
test('combined fallback rejects partial native capture instead of recording muted',async()=>{const incomplete=track('video'),completeVideo=track('video'),{devices}=fake(fail('NotReadableError'),media(incomplete),media(completeVideo),fail('NotAllowedError'));await assert.rejects(captureAndroidMedia(devices,{video:true,audio:true}),{name:'NotAllowedError'});assert.equal(incomplete.stopped,true);assert.equal(completeVideo.stopped,true);});
