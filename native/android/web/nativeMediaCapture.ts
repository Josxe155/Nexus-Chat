// Installed Android WebView capture only. Never retry a denied permission or choose another explicitly selected device.
const hardwareFailure=(error:unknown)=>['NotReadableError','AbortError'].includes((error as Error)?.name);
const stop=(stream:MediaStream)=>stream.getTracks().forEach(track=>track.stop());
const simplify=(kind:MediaTrackConstraints|boolean|undefined,video=false):MediaTrackConstraints|boolean|undefined=>{
 if(!kind||typeof kind!=='object')return kind;
 const preferred:MediaTrackConstraints={};
 if(kind.deviceId!==undefined)preferred.deviceId=kind.deviceId;
 if(video&&kind.facingMode!==undefined)preferred.facingMode=kind.facingMode;
 return Object.keys(preferred).length?preferred:true;
};
const complete=(stream:MediaStream,requested:MediaStreamConstraints)=>{
 if((requested.audio&&!stream.getAudioTracks().some(track=>track.readyState==='live'))||(requested.video&&!stream.getVideoTracks().some(track=>track.readyState==='live'))){
  stop(stream);throw new DOMException('Android no pudo iniciar todos los dispositivos solicitados.','NotReadableError');
 }
 return stream;
};
export async function captureAndroidMedia(devices:Pick<MediaDevices,'getUserMedia'>,constraints:MediaStreamConstraints){
 try{return await devices.getUserMedia(constraints);}catch(first){
  if(!hardwareFailure(first))throw first;
  const simplified={audio:simplify(constraints.audio),video:simplify(constraints.video,true)};
  // Android may still be releasing a previous recording; avoid repeated rapid attempts.
  await new Promise(resolve=>setTimeout(resolve,180));
  try{return complete(await devices.getUserMedia(simplified),constraints);}catch(next){
   if(!hardwareFailure(next)||!constraints.audio||!constraints.video)throw next;
   // A combined request may fail on some devices. Require both tracks, without allowing silent video.
   let camera:MediaStream|undefined,microphone:MediaStream|undefined;
   try{
    camera=complete(await devices.getUserMedia({video:simplified.video,audio:false}),{video:true});
    microphone=complete(await devices.getUserMedia({audio:simplified.audio,video:false}),{audio:true});
    return new MediaStream([...camera.getVideoTracks(),...microphone.getAudioTracks()]);
   }catch(error){if(camera)stop(camera);if(microphone)stop(microphone);throw error;}
  }
 }
}
