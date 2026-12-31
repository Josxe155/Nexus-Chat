import {nativeAvailable,nativeRequest} from './nativeBridge';
type LocationReply={latitude?:number;longitude?:number;accuracy?:number;timestamp?:number;code?:number;message?:string};
type NotifyError=PositionErrorCallback|null|undefined;
type Watch={key:string;timer?:ReturnType<typeof setTimeout>;active:boolean};
let sequence=0;
const key=()=>`geo-${Date.now().toString(36)}-${++sequence}`;
const watches=new Map<number,Watch>();
const err=(code:number,message:string):GeolocationPositionError=>({code,message,PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3});
const clamp=(value:number|undefined,defaultValue:number,min:number,max:number)=>Math.max(min,Math.min(max,Number.isFinite(value)?value!:defaultValue));
const fail=(failure:unknown):GeolocationPositionError=>{
 const value=failure as Partial<GeolocationPositionError>|undefined;
 return typeof value?.code==='number'?err(value.code,String(value.message||'No se pudo obtener tu ubicación.')):err(2,'No se pudo obtener tu ubicación.');
};
async function get(token:string,options:PositionOptions|undefined,mayRequest:boolean):Promise<GeolocationPosition>{
 if(document.hidden)throw err(2,'Abre Nexus Chat para usar la ubicación.');
 if(mayRequest){
  const state=await nativeRequest<string>('permissions.status',{permission:'location'});
  if(state==='denied'){
   const allowed=await nativeRequest<string>('permissions.request',{permission:'location'});
   if(allowed!=='granted')throw err(allowed==='denied'?1:2,'No diste permiso de ubicación.');
  }else if(state!=='granted')throw err(2,'La ubicación no está disponible.');
 }
 const value=await nativeRequest<LocationReply>('location.current',{key:token,high:!!options?.enableHighAccuracy,timeout:clamp(options?.timeout,15000,1000,25000),maximumAge:clamp(options?.maximumAge,0,0,120000)});
 if(value.code)throw err(value.code,value.message||'No se pudo obtener tu ubicación.');
 const {latitude,longitude,accuracy,timestamp}=value;
 if(typeof latitude!=='number'||typeof longitude!=='number'||typeof accuracy!=='number'||!Number.isFinite(latitude)||!Number.isFinite(longitude)||!Number.isFinite(accuracy)||Math.abs(latitude)>90||Math.abs(longitude)>180||accuracy<0)throw err(2,'No se obtuvo una ubicación válida.');
 const coordinateValues={latitude,longitude,accuracy,altitude:null,altitudeAccuracy:null,heading:null,speed:null};
 const coords:GeolocationCoordinates={...coordinateValues,toJSON:()=>coordinateValues};
 const stamp=typeof timestamp==='number'&&Number.isFinite(timestamp)?timestamp:Date.now();
 return {timestamp:stamp,coords,toJSON:()=>({timestamp:stamp,coords:coordinateValues})};
}
function current(success:PositionCallback,error:NotifyError,options:PositionOptions|undefined,mayRequest:boolean){
 if(!nativeAvailable()){error?.(err(2,'La ubicación de Android no está disponible.'));return;}
 void get(key(),options,mayRequest).then(success,e=>error?.(fail(e)));
}
function clearWatch(id:number){const watch=watches.get(id);if(!watch)return;watch.active=false;clearTimeout(watch.timer);watches.delete(id);void nativeRequest('location.cancel',{key:watch.key}).catch(()=>{});}
function watchPosition(success:PositionCallback,error?:PositionErrorCallback|null,options?:PositionOptions){
 const id=++sequence,watch:Watch={key:key(),active:true};watches.set(id,watch);
 const next=async()=>{
  if(!watch.active)return;
  if(document.hidden){clearWatch(id);error?.(err(2,'Se detuvo la ubicación en segundo plano.'));return;}
  watch.key=key();
  try{const position=await get(watch.key,options,false);if(!watch.active)return;success(position);if(watch.active)watch.timer=setTimeout(()=>void next(),5000);}
  catch(e){if(watch.active){clearWatch(id);error?.(fail(e));}}
 };
 void next();return id;
}
export const nativeGeolocation:Geolocation={getCurrentPosition:(success,error,options)=>current(success,error,options,true),watchPosition,clearWatch};
// Country suggestion never opens a second permission prompt.
export const nativeCountryGeolocation:Geolocation={...nativeGeolocation,getCurrentPosition:(success,error,options)=>current(success,error,options,false)};
