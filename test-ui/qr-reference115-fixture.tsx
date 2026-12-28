import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import PhoneContactCode from '../src/features/PhoneContactCode';
import PhoneContactScanner from '../src/features/PhoneContactScanner';
import type {UserProfile} from '../src/types';
import '../src/workspaceStyles';
import '../src/features/mobile-settings.css';
import '../src/features/phone-settings-profile.css';
const query=new URLSearchParams(location.search),mode=query.get('theme')==='light'?'light':'dark',scenario=query.get('scenario')||'own';
const token='0123456789abcdef0123456789abcdef';
const account:UserProfile={uid:'qr-test',nombre:'Persona de prueba',username:'nexus_fixture',foto:'',bio:'',estado:'Disponible',online:true,lastSeen:Date.now(),createdAt:Date.now()};
let cameraCalls=0,stops=0,torchChanges=0;
Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async(constraints:MediaStreamConstraints)=>{
 cameraCalls++;
 if(query.get('camera')==='pending')await new Promise(()=>{});
 if(query.get('camera')==='denied')throw new DOMException('denied','NotAllowedError');
 if(!constraints.video||constraints.audio)throw Error('Unexpected capture constraints');
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
 const context=canvas.getContext('2d')!;context.fillStyle='#253229';context.fillRect(0,0,320,240);
 const timer=setInterval(()=>context.fillRect(0,0,320,240),100);
 const stream=canvas.captureStream(10),track=stream.getVideoTracks()[0],stop=track.stop.bind(track);
 Object.defineProperty(track,'getCapabilities',{value:()=>({torch:query.get('camera')==='torch'})});
 Object.defineProperty(track,'applyConstraints',{value:async()=>{torchChanges++;}});
 track.stop=()=>{stops++;clearInterval(timer);stop();};
 return stream;
}});
Object.assign(window,{qrCounts:()=>({cameraCalls,stops,torchChanges})});
let currentToken=token;
const listeners=new Set<(token:string)=>void>();
const service={
 update:async(_uid:string,reset=false)=>{if(reset)currentToken='fedcba9876543210fedcba9876543210';for(const emit of listeners)emit(currentToken);return currentToken;},
 watch:(_uid:string,emit:(token:string)=>void,_fail:()=>void)=>{listeners.add(emit);emit(currentToken);return ()=>listeners.delete(emit);},
};
function Fixture(){
 const [open,setOpen]=useState(true),[decoded,setDecoded]=useState('');
 useEffect(()=>{Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:mode,nexusSurface:'workspace',nexusPalette:'blue'});document.documentElement.classList.toggle('dark',mode==='dark');},[]);
 return <div className="nexus-workspace" style={{height:'100dvh'}}><button onClick={()=>setOpen(true)}>Abrir prueba</button><output aria-label="Código decodificado">{decoded}</output>
 {open&&(scenario==='scanner'?<PhoneContactScanner paused={!!decoded} onCode={setDecoded} onClose={()=>setOpen(false)}/>:<PhoneContactCode initialScan={scenario==='initial-scan'} user={account} photo="" codeService={service} onBack={()=>setOpen(false)} onContact={async()=>{}}/>)}
 </div>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
