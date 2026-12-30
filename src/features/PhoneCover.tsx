import {useRef,useState} from 'react';
import {ImagePlus,Pencil,Trash2,Share2,Download} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';

const storageKey=(uid:string)=>'nexus-profile-cover:'+uid;
export function coverStyle(uid:string){
 try{
  const data=localStorage.getItem(storageKey(uid));
  if(data&&/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(data))return {backgroundImage:'url("'+data+'")'};
 }catch{}
 return undefined;
}
export function PhoneCover({uid}:{uid:string}){
 const [open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const picker=useRef<HTMLInputElement>(null);
 const image=coverStyle(uid);
 async function save(file:File){
  setBusy(true);setError('');
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error();
   const bitmap=await createImageBitmap(file);
   try{
    const canvas=document.createElement('canvas');
    canvas.width=960;canvas.height=540;
    const c=canvas.getContext('2d');if(!c)throw Error();
    const scale=Math.max(960/bitmap.width,540/bitmap.height);
    const w=bitmap.width*scale,h=bitmap.height*scale;
    c.drawImage(bitmap,(960-w)/2,(540-h)/2,w,h);
    if(picker.current)localStorage.setItem(storageKey(uid),canvas.toDataURL('image/jpeg',.82));
   }finally{bitmap.close()}
  }catch{setError('No se pudo guardar. Usa una foto JPG, PNG o WebP de hasta 10 MB y comprueba el espacio disponible.')}
  finally{setBusy(false)}
 }
 async function share(){
  try{
   const data=localStorage.getItem(storageKey(uid));if(!data)return;
   const file=new File([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))],'portada-nexus.jpg',{type:'image/jpeg'});
   if(navigator.share&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
   else{const a=document.createElement('a');a.download=file.name;a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
  }catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError('No se pudo compartir la imagen.')}
 }
 return <>
  {image&&<div aria-hidden="true" className="nx-custom-cover" style={image}/>}
  <button className="nx-cover-edit" aria-label="Editar portada" onClick={()=>{setError('');setOpen(true)}}><Pencil size={15}/>Editar</button>
  {open&&<PhoneReferencePage title="Foto de portada" className="nx-cover-editor" onBack={()=>setOpen(false)}>
   <div className="nx-cover-preview" style={image}/>
   <p>La portada solo se muestra en tu perfil y en Ajustes en este navegador.</p>
   <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void save(file);e.target.value=''}}/>
   <button disabled={busy} onClick={()=>picker.current?.click()}><ImagePlus/>Elegir una foto</button>
   {image&&<button disabled={busy} onClick={()=>void share()}>{typeof navigator.share==='function'?<><Share2/>Compartir o guardar foto</>:<><Download/>Guardar foto</>}</button>}
   {image&&<button disabled={busy} onClick={()=>{try{localStorage.removeItem(storageKey(uid));setOpen(false)}catch{setError('No se pudo quitar la portada.')}}}><Trash2/>Restablecer portada</button>}
   {busy&&<p role="status">Guardando…</p>}{error&&<p role="alert">{error}</p>}
  </PhoneReferencePage>}
 </>
}
