import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Camera,Check,ImagePlus,Images,MoreVertical,Smile,X} from 'lucide-react';
import {SettingsDialog} from './MobileSettingsControls';
import './profile-photo-picker.css';

type Props={busy:boolean;onClose:()=>void;onPhoto:(file:File|null)=>Promise<boolean>};
type Choice={file:File;url:string;id:number};
const ACCEPT='image/jpeg,image/png,image/webp,image/avif';
const VALID=/^image\/(jpeg|png|webp|avif)$/;
const PHOTO_LIMIT=5*1024**2;
const MAX_PREVIEWS=30;
const PROFILE_EMOJIS=[['😀','Sonrisa'],['😎','Gafas de sol'],['🤩','Ojos de estrella'],['🥳','Fiesta'],['💙','Corazón azul'],['⭐','Estrella'],['🚀','Cohete'],['🌈','Arcoíris'],['🐱','Gato'],['🐶','Perro'],['🌻','Girasol'],['🦋','Mariposa']] as const;
const EMOJI_BACKGROUNDS=[['#3187ca','Azul'],['#2e987a','Verde'],['#8965cf','Violeta'],['#eb8d48','Naranja'],['#d05b88','Rosa'],['#219fb3','Turquesa']] as const;
async function emojiProfileFile(emoji:string,background:string):Promise<File>{
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('El navegador no pudo crear la imagen.');
 const gradient=ctx.createLinearGradient(0,0,512,512);gradient.addColorStop(0,background);gradient.addColorStop(1,'#233e66');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,512,512);ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='270px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';ctx.fillText(emoji,256,265);
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('No se pudo crear la foto.');
 return new File([blob],'perfil-emoji.png',{type:'image/png'});
}

export default function ProfilePhotoPicker({busy,onClose,onPhoto}:Props){
 const camera=useRef<HTMLInputElement>(null),gallery=useRef<HTMLInputElement>(null),urls=useRef<string[]>([]),sequence=useRef(0),savingLock=useRef(false);
 const [choices,setChoices]=useState<Choice[]>([]),[selected,setSelected]=useState<number|null>(null),[menu,setMenu]=useState(false);
 const [emojiOpen,setEmojiOpen]=useState(false),[emoji,setEmoji]=useState<string>(PROFILE_EMOJIS[0][0]),[background,setBackground]=useState<string>(EMOJI_BACKGROUNDS[0][0]);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const locked=busy||saving;
 useEffect(()=>()=>{urls.current.forEach(URL.revokeObjectURL);urls.current=[]},[]);
 const close=()=>{if(!locked){if(menu)setMenu(false);else onClose();}};
 const chosen=choices.find(choice=>choice.id===selected);
 const openGallery=()=>{if(locked)return;setMenu(false);gallery.current?.click()};
 const clear=()=>{if(locked)return;urls.current.forEach(URL.revokeObjectURL);urls.current=[];setChoices([]);setSelected(null);setMenu(false);setError('')};
 const addFiles=(files:File[])=>{
  if(locked||!files.length)return;
  const next:Choice[]=[];let invalid=0,limited=0;
  for(const file of files){
   if(!VALID.test(file.type)||file.size<=0||file.size>PHOTO_LIMIT){invalid++;continue;}
   if(choices.length+next.length>=MAX_PREVIEWS){limited++;continue;}
   const id=++sequence.current,url=URL.createObjectURL(file);urls.current.push(url);next.push({file,url,id});
  }
  if(next.length){setChoices(previous=>[...previous,...next]);setSelected(next[0].id)}
  setError([invalid&&'Solo se admiten fotos JPEG, PNG, WebP o AVIF de hasta 5 MB.',limited&&`Puedes previsualizar hasta ${MAX_PREVIEWS} fotos a la vez.`].filter(Boolean).join(' '));
 };
 const save=async(getFile:()=>Promise<File>|File)=>{
  if(locked||savingLock.current)return;
  savingLock.current=true;setSaving(true);setError('');
  try{const file=await getFile();if(await onPhoto(file))onClose();else setError('No se pudo guardar la foto. Inténtalo de nuevo.');}
  catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar la foto.');}
  finally{savingLock.current=false;setSaving(false)}
 };
 if(emojiOpen)return <SettingsDialog key="emoji" title="Usar un emoji" className="nexus-emoji-avatar-dialog" backPriority={92} onClose={()=>{if(!locked){setEmojiOpen(false);setError('')}}} actions={<>
  <button type="button" disabled={locked} onClick={()=>{setEmojiOpen(false);setError('')}}>Cancelar</button><button type="button" disabled={locked} className="nexus-profile-apply" onClick={()=>void save(()=>emojiProfileFile(emoji,background))}>Establecer foto</button>
 </>}>
  <div className="nexus-emoji-avatar-preview" style={{'--emoji-background':background} as CSSProperties} aria-label="Vista previa del avatar">{emoji}</div>
  <h4>Emoji</h4><div className="nexus-emoji-avatar-grid" role="group" aria-label="Emojis de perfil">{PROFILE_EMOJIS.map(([value,label])=><button type="button" key={value} aria-label={label} aria-pressed={emoji===value} onClick={()=>setEmoji(value)} disabled={locked}>{value}</button>)}</div>
  <h4>Fondo</h4><div className="nexus-emoji-background-grid" role="group" aria-label="Fondos del avatar">{EMOJI_BACKGROUNDS.map(([value,label])=><button type="button" key={value} aria-label={label} aria-pressed={background===value} style={{'--swatch':value} as CSSProperties} onClick={()=>setBackground(value)} disabled={locked}>{background===value&&<Check size={18}/>}</button>)}</div>
  {error&&<p role="alert">{error}</p>}
 </SettingsDialog>;
 return <SettingsDialog key="picker" title="Elige una foto o video" className="nexus-profile-photo-picker" backPriority={91} onClose={close} actions={<>
  <button type="button" disabled={locked} onClick={onClose}>Cancelar</button>
  <button type="button" className="nexus-photo-picker-save" disabled={!chosen||locked} onClick={()=>chosen&&void save(async()=>{const image=new Image();image.src=chosen.url;try{await image.decode()}catch{throw Error('No se pudo abrir esta imagen. Elige otra foto.')}return chosen.file})}>{locked?'Guardando…':'Establecer foto'}</button>
 </>}>
  <div className="nexus-photo-picker-toolbar">
   <button type="button" className="nexus-photo-picker-close" aria-label="Cerrar selector de foto" onClick={onClose} disabled={locked}><X size={22}/></button>
   <button type="button" className="nexus-photo-picker-more" aria-label="Opciones del selector" aria-expanded={menu} aria-haspopup="menu" disabled={locked} onClick={()=>setMenu(!menu)}><MoreVertical size={23}/></button>
   {menu&&<div className="nexus-photo-picker-menu" role="menu">
    <button type="button" role="menuitem" onClick={openGallery}><Images size={19}/> Abrir galería del dispositivo</button>
    {!!choices.length&&<button type="button" role="menuitem" onClick={clear}><X size={19}/> Quitar archivos seleccionados</button>}
   </div>}
  </div>
  <div className="nexus-photo-picker-body">
   <div className="nexus-photo-picker-grid" aria-label="Opciones y fotos de perfil">
    <button type="button" className="nexus-photo-picker-camera" disabled={locked} onClick={()=>camera.current?.click()}><Camera size={34}/><span>Tomar una foto</span></button>
    <button type="button" className="nexus-photo-picker-emoji" disabled={locked} onClick={()=>{setMenu(false);setError('');setEmojiOpen(true)}}><Smile size={36}/><span>Usar un emoji</span></button>
    <button type="button" className="nexus-photo-picker-gallery" disabled={locked} onClick={openGallery}><ImagePlus size={30}/><span>Elegir de la galería</span></button>
    {choices.map(choice=><button key={choice.id} type="button" className="nexus-photo-picker-preview" disabled={locked} aria-label={'Seleccionar '+choice.file.name} aria-pressed={selected===choice.id} onClick={()=>{setSelected(choice.id);setError('')}}><img src={choice.url} alt="" draggable={false}/><span className="nexus-photo-picker-check">{selected===choice.id&&<Check size={17}/>}</span></button>)}
   </div>
   <input ref={camera} type="file" accept={ACCEPT} capture="user" aria-label="Tomar foto" hidden disabled={locked} onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';addFiles(files)}}/>
   <input ref={gallery} type="file" accept={ACCEPT} multiple aria-label="Elegir foto de la galería" hidden disabled={locked} onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';addFiles(files)}}/>
   {!choices.length?<div className="nexus-photo-picker-empty"><Images size={32}/><strong>Tus fotos</strong><p>Abre la galería del dispositivo y selecciona las fotos que quieras ver aquí. No se accede a otros archivos.</p></div>:<div className="nexus-photo-picker-meta"><strong>Fotos seleccionadas</strong><span>{choices.length} · {chosen?.file.name||''}</span></div>}
   <p className="nexus-photo-picker-note">Solo subiremos la foto que confirmes. Los vídeos de perfil todavía no están disponibles.</p>
   {error&&<p className="nexus-photo-picker-error" role="alert">{error}</p>}
  </div>
 </SettingsDialog>;
}
