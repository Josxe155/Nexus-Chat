import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import {AtSign, Camera, Images, Info, Phone, Trash2, User, Settings, Pencil, QrCode, MoreVertical, Palette, Link2, Check, Sparkles, Star, Heart, Moon, Sun, CircleSlash, Zap, Download, ChevronUp, ChevronRight, ArrowLeft, RotateCcw, Music, Flower2, Cloud, Diamond, Smile, Coffee, Gamepad2, Rocket, Leaf, Shield, Waves, CircleDot, Mountain, Archive as ArchiveIcon} from 'lucide-react';
import type {UserProfile} from '../types';
import {SettingsDialog, SettingsRow} from './MobileSettingsControls';
import {usernameProfileURL} from './profileLinks';
import {contactCodeURL,updateContactCode} from './contactCode';
import {readBrowserValue,writeBrowserValue,removeBrowserValue} from './browserStorage';
import {copyText} from './copyText';
import {useStatuses,type StatusGroup} from './StatusExperience';
import {DEFAULT_AVATAR} from './avatar';
import {useMobileBack} from './useMobileBack';
import './telegram-profile-editor.css';

type EditField = 'name' | 'username';
type ColorOption=readonly [primary:string,label:string,secondary?:string,tertiary?:string];
const PROFILE_COLORS:readonly ColorOption[] = [
  ['#d24c50','Rojo'],['#e28142','Naranja'],['#8965cf','Violeta'],['#2e987a','Verde'],
  ['#219fb3','Turquesa'],['#218bcf','Azul'],['#d05b88','Rosa'],['#727b89','Gris'],
  ['#8a61db','Lavanda y azul','#429bdb'],['#16a69c','Esmeralda y azul','#4765cb'],
  ['#ed8d55','Naranja y rosa','#d04c92'],['#5474d7','Azul y morado','#873ed0'],
  ['#45a779','Verde y turquesa','#2c9fb0'],['#d14f70','Fucsia y violeta','#854cbc'],
  ['#c89950','Ámbar y coral','#df7458'],['#597695','Acero y marino','#283c63'],
];
const NAME_COLORS:readonly ColorOption[]=[
  ...PROFILE_COLORS.slice(0,7),
  ['#ca7553','Cobre y rojo','#de4c5c'],['#c79238','Dorado y naranja','#ec9451'],
  ['#4ab58d','Menta y verde','#21896f'],['#2f94be','Cian y azul','#4e69d6'],
  ['#8565c7','Lavanda y fucsia','#d65a9c'],['#d05d7f','Rosa y coral','#ed966a'],
  ['#526b97','Azul y acero','#7e98b1'],['#d34f58','Rojo, dorado y rosa','#dba84d','#de70aa'],
  ['#ba7b3d','Ámbar, menta y coral','#5ea980','#ed8662'],['#3ea88c','Verde, cian y azul','#4b9dcc','#5f6dd0'],
  ['#4d91d2','Azul, violeta y rosa','#8c67d6','#d76da7'],['#9873d8','Violeta, rosa y naranja','#df6fad','#ed9466'],
  ['#dd719d','Rosa, turquesa y lavanda','#4aa6b1','#9b78d3'],['#69839f','Acero, azul y esmeralda','#5871ca','#3ea995'],
];
const PROFILE_PATTERNS = [
  {id:'none',label:'Sin icono',Icon:CircleSlash},{id:'sparkles',label:'Destellos',Icon:Sparkles},
  {id:'star',label:'Estrella',Icon:Star},{id:'heart',label:'Corazón',Icon:Heart},
  {id:'moon',label:'Luna',Icon:Moon},{id:'sun',label:'Sol',Icon:Sun},{id:'zap',label:'Rayo',Icon:Zap},
  {id:'flower',label:'Flor',Icon:Flower2},{id:'cloud',label:'Nube',Icon:Cloud},{id:'music',label:'Música',Icon:Music},
  {id:'diamond',label:'Diamante',Icon:Diamond},{id:'smile',label:'Sonrisa',Icon:Smile},{id:'coffee',label:'Café',Icon:Coffee},
  {id:'gamepad',label:'Mando',Icon:Gamepad2},{id:'rocket',label:'Cohete',Icon:Rocket},{id:'leaf',label:'Hoja',Icon:Leaf},
  {id:'shield',label:'Escudo',Icon:Shield},{id:'waves',label:'Ondas',Icon:Waves},{id:'dot',label:'Círculo',Icon:CircleDot},
  {id:'mountain',label:'Montañas',Icon:Mountain},
] as const;
const DEFAULT_COLOR='#218bcf';
const getOption=(colors:readonly ColorOption[],value:string|null)=>colors.find(([hex])=>hex===value)||colors[5];
const swatchStyle=(option:ColorOption)=>option[3]?`conic-gradient(from 45deg,${option[0]} 0 33.33%,${option[2]} 33.33% 66.66%,${option[3]} 66.66% 100%)`:option[2]?`linear-gradient(135deg,${option[0]} 0 50%,${option[2]} 50% 100%)`:option[0];
type ColorDesign={color:string|null;pattern:string};
const emptyDesign:ColorDesign={color:null,pattern:'none'};
function readDesign(uid:string,mode:'profile'|'name'):ColorDesign{
 const prefix=mode==='profile'?'nexus-profile':'nexus-profile-name';
 const color=readBrowserValue(prefix+'-color:'+uid),pattern=readBrowserValue(prefix+'-pattern:'+uid);
 return {color:(mode==='profile'?PROFILE_COLORS:NAME_COLORS).some(([hex])=>hex===color)?color:null,pattern:PROFILE_PATTERNS.some(item=>item.id===pattern)?pattern!:'none'};
}
export function getLocalProfileNameDesign(uid:string){return readDesign(uid,'name');}
function persistDesign(uid:string,mode:'profile'|'name',design:ColorDesign){
 const prefix=mode==='profile'?'nexus-profile':'nexus-profile-name';
 if(design.color)writeBrowserValue(prefix+'-color:'+uid,design.color);else removeBrowserValue(prefix+'-color:'+uid);
 if(design.pattern!=='none')writeBrowserValue(prefix+'-pattern:'+uid,design.pattern);else removeBrowserValue(prefix+'-pattern:'+uid);
}
export async function copyOwnProfileLink(uid:string,username?:string,provisional?:boolean) {
 const url=username&&!provisional?usernameProfileURL(username):null;
 if(url){await copyText(url);return;}
 const token=await updateContactCode(uid);
 await copyText(contactCodeURL(token));
}
async function downloadProfileImage(photo:string) {
 // Browsers save a file through their download UI, not directly to the device gallery.
 const response=await fetch(photo);
 if(!response.ok)throw Error('No se pudo abrir tu foto.');
 const blob=await response.blob();
 const extensions:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','image/gif':'gif'};
 const extension=extensions[blob.type];
 if(!extension)throw Error('Formato de foto no disponible para descargar.');
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download='perfil-nexus.'+extension;document.body.appendChild(anchor);anchor.click();anchor.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
function ProfilePattern({pattern}:{pattern:string}) {
 const Icon=PROFILE_PATTERNS.find(item=>item.id===pattern)?.Icon;
 if(!Icon||pattern==='none')return null;
 return <span className="nexus-profile-pattern" aria-hidden="true">{Array.from({length:9},(_,index)=><Icon key={index}/>)}</span>;
}

function useProfileDesign(uid:string) {
  const [profile,setProfile]=useState(()=>readDesign(uid,'profile')),[name,setName]=useState(()=>readDesign(uid,'name'));
  const [draftProfile,setDraftProfile]=useState(profile),[draftName,setDraftName]=useState(name);
  const [colorPicker,setColorPicker]=useState(false);
  const openColor=()=>{setDraftProfile(profile);setDraftName(name);setColorPicker(true);};
  const applyColor=()=>{
   setProfile(draftProfile);setName(draftName);persistDesign(uid,'profile',draftProfile);persistDesign(uid,'name',draftName);
   window.dispatchEvent(new CustomEvent('nexus:profile-appearance',{detail:{uid}}));setColorPicker(false);
  };
  const profileColor=profile.color||DEFAULT_COLOR,profileSecondary=getOption(PROFILE_COLORS,profileColor)[2]||profileColor;
  return {profileColor,profileSecondary,profilePattern:profile.pattern,customized:!!profile.color||profile.pattern!=='none',name,draftProfile,draftName,colorPicker,setColorPicker,openColor,applyColor,setDraftProfile,setDraftName};
}
type ProfileDesign=ReturnType<typeof useProfileDesign>;
function ProfileColorEditor({user,photo,design}:{user:UserProfile;photo:string;design:ProfileDesign}){
 const [tab,setTab]=useState<'profile'|'name'>('profile'),[previewDark,setPreviewDark]=useState(()=>document.documentElement.dataset.nexusMode!=='light'),[iconsOpen,setIconsOpen]=useState(false);
 const editorScroll=useRef<HTMLDivElement>(null);
 const draft=tab==='profile'?design.draftProfile:design.draftName,setDraft=tab==='profile'?design.setDraftProfile:design.setDraftName;
 const option=getOption(tab==='profile'?PROFILE_COLORS:NAME_COLORS,draft.color),[color,,secondary]=option;
 const selectedIcon=PROFILE_PATTERNS.find(item=>item.id===draft.pattern)||PROFILE_PATTERNS[0],ChosenIcon=selectedIcon.Icon;
 const switchTab=(next:'profile'|'name')=>{setTab(next);setIconsOpen(false);editorScroll.current?.scrollTo(0,0);};
 return <SettingsDialog title="Color del perfil" className="nexus-profile-color-dialog" onClose={()=>design.setColorPicker(false)} actions={<><button onClick={()=>design.setColorPicker(false)}>Cancelar</button><button className="nexus-profile-apply" aria-label="Aplicar cambios" onClick={design.applyColor}>Aplicar color e icono</button></>}>
   <div ref={editorScroll} className="nexus-profile-editor-content" data-editor-tab={tab}>
    <div className="nexus-profile-editor-toolbar"><button type="button" className="nexus-profile-editor-back" aria-label="Cancelar" onClick={()=>design.setColorPicker(false)}><ArrowLeft size={24}/></button><div role="tablist" aria-label="Personalización de colores" className="nexus-profile-editor-tabs">
      <button type="button" role="tab" aria-selected={tab==='profile'} onClick={()=>switchTab('profile')}>Perfil</button><button type="button" role="tab" aria-selected={tab==='name'} onClick={()=>switchTab('name')}>Nombre</button>
    </div><button type="button" className="nexus-profile-preview-theme" aria-label={previewDark?'Vista previa diurna':'Vista previa nocturna'} onClick={()=>setPreviewDark(!previewDark)}>{previewDark?<Sun size={21}/>:<Moon size={21}/>}</button></div>
    <div className="nexus-color-preview-area" data-preview-mode={previewDark?'dark':'light'}>
     {tab==='profile'?<div className="nexus-profile-color-preview" style={{'--preview-color':color,'--preview-secondary':secondary||color} as CSSProperties}>
       <ProfilePattern pattern={draft.pattern}/><img src={photo} alt=""/><strong>{user.nombre}</strong><small>{user.online?'en línea':'Vista previa del perfil'}</small>
     </div>:<div className="nexus-name-preview" aria-label="Vista previa de nombre y respuestas" style={{'--preview-color':color} as CSSProperties}>
       <article><img src={photo} alt=""/><div><strong>{user.nombre}</strong><p>¿Nos vemos luego?</p><small>12:00</small></div></article>
       <article className="nexus-name-preview-reply"><div><div className="nexus-name-preview-quote"><ProfilePattern pattern={draft.pattern}/><strong>{user.nombre}</strong><p>¿Nos vemos luego?</p></div><p>¡Claro! Mira este enlace.</p><span className="nexus-name-preview-link">{location.host}</span><small>12:01 ✓✓</small></div></article>
     </div>}
    </div>
    <h4>{tab==='profile'?'Color del perfil':'Color del nombre'}</h4>
    <div className={'nexus-profile-palette '+(tab==='profile'?'is-profile-palette':'is-name-palette')} role="group" aria-label={tab==='profile'?'Colores del perfil':'Colores del nombre'}>
     {(tab==='profile'?PROFILE_COLORS:NAME_COLORS).map((value)=><button key={value[0]} style={{'--swatch':swatchStyle(value)} as CSSProperties} aria-label={value[1]} title={value[1]} aria-pressed={(draft.color||DEFAULT_COLOR)===value[0]} onClick={()=>setDraft({...draft,color:value[0]})}>{(draft.color||DEFAULT_COLOR)===value[0]&&<Check size={19}/>}</button>)}
    </div>
    <button type="button" className="nexus-profile-icon-picker" aria-expanded={iconsOpen} aria-label={tab==='profile'?'Icono del fondo':'Iconos en las respuestas'} onClick={()=>setIconsOpen(!iconsOpen)}><span>{tab==='profile'?'Icono del fondo':'Iconos en las respuestas'}</span><ChosenIcon size={21}/><ChevronRight size={18}/></button>
    {iconsOpen&&<div className="nexus-profile-pattern-popover"><h4>Elige un icono</h4><div className="nexus-profile-pattern-options" role="group" aria-label="Iconos del fondo">{PROFILE_PATTERNS.map(({id,label,Icon})=><button key={id} aria-label={label} title={label} aria-pressed={draft.pattern===id} onClick={()=>{setDraft({...draft,pattern:id});setIconsOpen(false);editorScroll.current?.scrollTo(0,0);}}><Icon size={21}/></button>)}</div></div>}
    <button type="button" className="nexus-profile-reset" onClick={()=>setDraft({...emptyDesign})}><RotateCcw size={17}/>Restablecer {tab==='profile'?'perfil':'nombre'}</button>
    <p>{tab==='profile'?'Personaliza tu perfil gratis. Los colores e iconos se guardan en este dispositivo.':'El color personaliza tu nombre en este perfil. Los ejemplos de respuestas y enlaces son una vista previa; los demás usuarios no ven estos cambios.'}</p>
   </div>
 </SettingsDialog>;
}
function ProfileMenu({user,photo,design,onQr,onUsername,onCopyLink=copyOwnProfileLink,expanded=false,onDownload,onDeletePhoto,busy=false,collapsed=false,storyCount=0}:{user:UserProfile;photo:string;design:ProfileDesign;onQr:()=>void;onUsername:()=>void;onCopyLink?:(uid:string,username?:string,provisional?:boolean)=>Promise<void>;expanded?:boolean;onDownload?:()=>Promise<void>;onDeletePhoto?:()=>void;busy?:boolean;collapsed?:boolean;storyCount?:number}) {
 const {colorPicker,openColor}=design;
 const [menu,setMenu]=useState(false),[linkError,setLinkError]=useState('');
 useMobileBack(menu,()=>setMenu(false),65);
 useEffect(()=>{setMenu(false);},[expanded]);
 useEffect(()=>{if(!menu)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopPropagation();setMenu(false);}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[menu]);
 return <>
    <div className="telegram-profile-menu-row"><button aria-label="Código QR" type="button" onClick={onQr}><QrCode/></button>{collapsed&&<span className="nexus-profile-toolbar-title"><strong>{user.nombre}</strong><small>{storyCount?storyCount+' '+(storyCount===1?'historia':'historias'):'Sin historias'}</small></span>}<button type="button" aria-label="Opciones del perfil" aria-expanded={menu} onClick={()=>setMenu(!menu)}><MoreVertical/></button></div>
    {menu&&<><button type="button" className="nexus-profile-menu-dismiss" aria-label="Cerrar opciones del perfil" onClick={()=>setMenu(false)}/><div className="telegram-profile-menu" role="menu"><button role="menuitem" type="button" onClick={()=>{setMenu(false);openColor();}}><Palette/>Cambiar color del perfil</button><button type="button" role="menuitem" onClick={()=>{setMenu(false);onUsername();}}><AtSign/>Cambiar nombre de usuario</button><button type="button" role="menuitem" onClick={async()=>{setMenu(false);setLinkError('');try{await onCopyLink(user.uid,user.username,user.usernameProvisional);}catch{setLinkError('No se pudo copiar el enlace. Inténtalo de nuevo.');}}}><Link2/>Copiar enlace al perfil</button>{expanded&&onDownload&&<button type="button" role="menuitem" title="El navegador descarga la foto en tu dispositivo" disabled={busy} onClick={async()=>{setMenu(false);setLinkError('');try{await onDownload();}catch{setLinkError('No se pudo descargar la foto. Inténtalo de nuevo.');}}}><Download/>Guardar en galería</button>}{expanded&&onDeletePhoto&&<button type="button" role="menuitem" className="nexus-profile-delete-option" disabled={busy} onClick={()=>{setMenu(false);onDeletePhoto();}}><Trash2/>Eliminar foto</button>}</div></>}
    {colorPicker&&<ProfileColorEditor user={user} photo={photo} design={design}/>}
    {linkError&&<p className="nexus-profile-copy-error" role="alert">{linkError}</p>}
 </>;
}
export function DesktopProfileAppearance({user,photo,onQr,onUsername}:{user:UserProfile;photo:string;onQr:()=>void;onUsername:()=>void}) {
 const design=useProfileDesign(user.uid);
 return <div className="telegram-profile-page desktop-profile-appearance" style={{'--profile-color':design.profileColor,'--profile-secondary':design.profileSecondary,'--profile-name-color':design.name.color||'inherit'} as CSSProperties}>
   <ProfileMenu user={user} photo={photo} design={design} onQr={onQr} onUsername={onUsername}/>
   {design.customized&&<div className="nexus-profile-hero is-customized"><ProfilePattern pattern={design.profilePattern}/><h2 className="telegram-profile-name">{user.nombre}</h2></div>}
 </div>;
}

export default function PhoneProfile({user, photo, bio, number, busy, error, go, onIdentity, onCopyLink=copyOwnProfileLink, onPhoto}: {
  user: UserProfile; photo: string; bio: string; number: string; busy: boolean; error: string; go: (next: string) => void;
  onIdentity: (field: EditField, value: string) => Promise<boolean>;
  onCopyLink?: (uid:string,username?:string,provisional?:boolean)=>Promise<void>;
  onPhoto?: (file:File|null)=>Promise<boolean>;
}) {
  const statuses=useStatuses();
  const own=statuses?.groups?.find((group:StatusGroup)=>group.owner===user.uid) as StatusGroup|undefined;
  const design=useProfileDesign(user.uid);
  const {profileColor,profileSecondary,profilePattern,customized,name:nameDesign}=design;
  const [field, setField] = useState<EditField>();
  const [draft, setDraft] = useState('');
  const [numberOpen, setNumberOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [postsTab,setPostsTab]=useState<'posts'|'archived'>('posts'),[scrolled,setScrolled]=useState(false);
  const hasPhoto=!!user.foto&&photo!==DEFAULT_AVATAR;
  const [expanded,setExpanded]=useState(false),[deleteOpen,setDeleteOpen]=useState(false),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
  const profilePage=useRef<HTMLDivElement>(null);
  const gesture=useRef<{id:number;x:number;y:number}|null>(null),suppressClick=useRef(false);
  const expandedPhoto=expanded&&hasPhoto;
  useEffect(()=>{if(!hasPhoto){setExpanded(false);setDeleteOpen(false);}},[hasPhoto]);
  useMobileBack(expandedPhoto,()=>setExpanded(false),55);
  useEffect(()=>{
   const scroller=profilePage.current?.closest('.settings-scroll');if(!scroller)return;
   const update=()=>{const header=profilePage.current?.querySelector('.nexus-profile-head'),identity=profilePage.current?.querySelector('.nexus-profile-identity');const moved=scroller.scrollTop>65;const identityHidden=!header||!identity||identity.getBoundingClientRect().bottom<=Math.max(header.getBoundingClientRect().bottom,scroller.getBoundingClientRect().top+54)+3;setScrolled(moved&&identityHidden);if(moved)setExpanded(false);};
   scroller.addEventListener('scroll',update,{passive:true});update();
   return()=>scroller.removeEventListener('scroll',update);
  },[]);

  // On phones a pull can also begin on profile information below the photo.
  // Only intercept downward movement at the top of the scroll pane. Ordinary
  // upward scrolling and all gestures below that point stay native.
  useEffect(()=>{
   const page=profilePage.current;
   if(!page||!hasPhoto||expandedPhoto)return;
   const scroller=page.closest('.settings-scroll');
   let pull:{x:number;y:number;dy:number;accepted:boolean}|null=null;
   const start=(event:TouchEvent)=>{
    if(event.touches.length!==1||(scroller?.scrollTop||0)>1||(event.target as Element).closest('.nexus-profile-top')){pull=null;return;}
    const touch=event.touches[0];pull={x:touch.clientX,y:touch.clientY,dy:0,accepted:false};
   };
   const move=(event:TouchEvent)=>{
    if(!pull||event.touches.length!==1)return;
    const touch=event.touches[0],dy=touch.clientY-pull.y,dx=touch.clientX-pull.x;
    if(!pull.accepted&&(dy<-6||Math.abs(dx)>Math.max(8,dy))){pull=null;return;}
    if(dy>6&&dy>1.2*Math.abs(dx)){pull.accepted=true;pull.dy=dy;if(event.cancelable)event.preventDefault();}
   };
   const end=(event:TouchEvent)=>{if(pull?.accepted&&pull.dy>40){if(event.cancelable)event.preventDefault();setExpanded(true);}pull=null;};
   const cancel=()=>{pull=null;};
   page.addEventListener('touchstart',start,{passive:true});page.addEventListener('touchmove',move,{passive:false});
   page.addEventListener('touchend',end,{passive:false});page.addEventListener('touchcancel',cancel);
   return()=>{page.removeEventListener('touchstart',start);page.removeEventListener('touchmove',move);page.removeEventListener('touchend',end);page.removeEventListener('touchcancel',cancel);};
  },[hasPhoto,expandedPhoto]);
  const startDrag=(event:ReactPointerEvent<HTMLElement>)=>{
   if(!hasPhoto||event.button!==0||((event.target as HTMLElement).closest('.phone-profile-camera')))return;
   gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY};suppressClick.current=false;
  };
  const moveDrag=(event:ReactPointerEvent<HTMLElement>)=>{
   const start=gesture.current;if(!start||start.id!==event.pointerId)return;
   if(Math.abs(event.clientY-start.y)>10&&Math.abs(event.clientY-start.y)>Math.abs(event.clientX-start.x)){
    if(!event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.setPointerCapture(event.pointerId);
   }
  };
  const finishDrag=(event:ReactPointerEvent<HTMLElement>)=>{
   const start=gesture.current;gesture.current=null;if(!start||start.id!==event.pointerId)return;
   const dy=event.clientY-start.y,dx=event.clientX-start.x;
   if(Math.abs(dy)>35&&Math.abs(dy)>1.2*Math.abs(dx)){
    suppressClick.current=true;event.preventDefault();setExpanded(dy>0);window.setTimeout(()=>{suppressClick.current=false;},0);
   }
  };
  const openPhoto=()=>{if(suppressClick.current){suppressClick.current=false;return;}if(!hasPhoto){go('profilePhotoEdit');return;}if(expandedPhoto)go('profilePhoto');else setExpanded(true);};
  const edit = (next: EditField) => {if(next==='username'){go('accountUsername');return;}setDraft(user.nombre);setField('name');};
  const profileActions=<div className="telegram-profile-actions"><button onClick={()=>go('profilePhotoEdit')}><Camera/>Establecer foto</button><button onClick={()=>edit('name')}><Pencil/>Editar info.</button><button onClick={()=>window.dispatchEvent(new CustomEvent('nexus:navigate',{detail:{screen:'settings',fromProfile:true}}))}><Settings/>Ajustes</button></div>;
  return <div ref={profilePage} className={'phone-profile-page telegram-profile-page'+(expandedPhoto?' is-photo-expanded':'')} style={{'--profile-color':profileColor,'--profile-secondary':profileSecondary,'--profile-name-color':nameDesign.color||'inherit'} as CSSProperties} data-name-customized={!!nameDesign.color}>
    <div className={'nexus-profile-head'+(scrolled&&!expandedPhoto?' is-profile-scrolled':'')}>
      <ProfileMenu user={user} photo={photo} design={design} onQr={()=>go('contactQr')} onUsername={()=>edit('username')} onCopyLink={onCopyLink}
        expanded={expandedPhoto} busy={busy||deleteBusy} collapsed={scrolled&&!expandedPhoto} storyCount={own?.items.length||0}
        onDownload={hasPhoto?()=>downloadProfileImage(photo):undefined}
        onDeletePhoto={hasPhoto&&onPhoto?()=>{setDeleteError('');setDeleteOpen(true);}:undefined}/>
    </div>
    <div className="nexus-profile-top">
      <div className={'nexus-profile-hero'+(customized?' is-customized':'')+(hasPhoto?' has-profile-photo':'')}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={()=>{gesture.current=null;}}
        onPointerLeave={event=>{if(!event.currentTarget.hasPointerCapture(event.pointerId))gesture.current=null;}}>
        <ProfilePattern pattern={customized&&!expandedPhoto?profilePattern:'none'}/>
        <div className="phone-profile-photo">
          <button type="button" className="phone-profile-image-button" aria-label={!hasPhoto?'Establecer foto del perfil':expandedPhoto?'Ver foto del perfil':'Expandir foto del perfil'} aria-expanded={hasPhoto?expandedPhoto:undefined} onClick={openPhoto}><img src={photo} alt="Foto del perfil" draggable={false}/></button>
        </div>
        <div className="nexus-profile-identity"><h2 className="telegram-profile-name">{user.nombre}</h2>{user.online&&<p className="telegram-profile-online">en línea</p>}</div>
      </div>
      {expandedPhoto&&<button type="button" className="nexus-profile-collapse" aria-label="Contraer foto del perfil" onClick={()=>setExpanded(false)}><ChevronUp size={22}/></button>}
      {profileActions}
    </div>
    <div className="telegram-profile-fields">
      <button className="telegram-profile-field" onClick={()=>{setNumberOpen(true);setCopied(false);}}><strong>{number||'Número todavía no asignado'}</strong><small>Número de Nexus</small></button>
      <button className="telegram-profile-field" onClick={()=>go('info')}><strong>{bio||'Añadir biografía'}</strong><small>Biografía</small></button>
      <button className="telegram-profile-field" onClick={()=>edit('username')}><strong className="nexus-profile-username-accent">{user.username?'@'+user.username:'Añadir nombre de usuario'}{nameDesign.pattern!=='none'&&(()=>{const Icon=PROFILE_PATTERNS.find(item=>item.id===nameDesign.pattern)?.Icon;return Icon?<Icon size={18} aria-hidden="true"/>:null;})()}</strong><small>Nombre de usuario</small></button>
    </div>
    <section className={'telegram-profile-posts'+(scrolled?' is-posts-pinned':'')} aria-label="Historias del perfil">
      <div className="nexus-profile-post-tabs" role="tablist" aria-label="Publicaciones del perfil"><button role="tab" type="button" aria-selected={postsTab==='posts'} onClick={()=>setPostsTab('posts')}>Posts</button><button role="tab" type="button" aria-selected={postsTab==='archived'} onClick={()=>setPostsTab('archived')}>Posts archivados</button></div>
      {postsTab==='posts'?<div className="nexus-profile-post-content" role="tabpanel" aria-label="Posts">{own?.items.length?<button onClick={()=>statuses.openGroup(own)}>{own.items.length} {own.items.length===1?'historia activa':'historias activas'}</button>:<p>Aún no hay historias...</p>}</div>:<div className="nexus-profile-post-content" role="tabpanel" aria-label="Posts archivados"><ArchiveIcon size={32} aria-hidden="true"/><p>Archivo de posts</p><small>El archivo de historias todavía no está disponible en Nexus. Las historias activas duran 24 horas.</small></div>}
    </section>
    {postsTab==='posts'&&statuses?.create&&<div className="nexus-profile-post-action"><button className="telegram-profile-post-button" onClick={()=>statuses.create('camera')}><Camera size={20}/>Añadir un post</button></div>}
    {deleteOpen&&<SettingsDialog title="¿Eliminar foto del perfil?" className="nexus-profile-delete-dialog" onClose={()=>{if(!deleteBusy&&!busy)setDeleteOpen(false);}} actions={<>
      <button type="button" disabled={deleteBusy||busy} onClick={()=>setDeleteOpen(false)}>Cancelar</button>
      <button type="button" className="nexus-profile-delete-option" disabled={deleteBusy||busy} onClick={async()=>{
        if(!onPhoto||deleteBusy||busy)return;
        setDeleteBusy(true);setDeleteError('');
        try{if(await onPhoto(null)){setDeleteOpen(false);setExpanded(false);}else setDeleteError('No se pudo eliminar la foto. Inténtalo de nuevo.');}
        catch{setDeleteError('No se pudo eliminar la foto. Inténtalo de nuevo.');}
        finally{setDeleteBusy(false);}
      }}>Eliminar</button>
    </>}><p>Se quitará la foto actual de tu perfil. Tu cuenta y tus conversaciones no se eliminarán.</p>{(deleteError||error)&&<p role="alert">{deleteError||error}</p>}</SettingsDialog>}
    {field==='name'&&<SettingsDialog title="Editar nombre" onClose={()=>{if(!busy)setField(undefined);}} actions={<>
      <button type="button" disabled={busy} onClick={()=>setField(undefined)}>Cancelar</button>
      <button type="button" disabled={busy||!draft.trim()} onClick={async()=>{if(await onIdentity('name',draft))setField(undefined);}}>Guardar</button>
    </>}>
      <input className="phone-profile-edit-input" aria-label="Nombre" value={draft} disabled={busy} maxLength={128} onChange={event=>setDraft(event.target.value)}/>
      {error&&<p role="alert">{error}</p>}
    </SettingsDialog>}
    {numberOpen&&<SettingsDialog title="Número de Nexus" onClose={()=>setNumberOpen(false)} actions={<>
      <button type="button" onClick={()=>setNumberOpen(false)}>Cerrar</button>
      <button type="button" disabled={!number} onClick={()=>void copyText(number).then(()=>setCopied(true)).catch(()=>setCopied(false))}>Copiar</button>
    </>}><p>{number||'Número todavía no asignado'}</p>{copied&&<p role="status">Número copiado.</p>}</SettingsDialog>}
  </div>;
}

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
export function PhoneProfilePhotoActions({busy, onPhoto}: {
  hasPhoto: boolean; busy: boolean; onPhoto: (file: File | null) => Promise<boolean>;
}) {
  const [emojiOpen,setEmojiOpen]=useState(false),[emoji,setEmoji]=useState<string>(PROFILE_EMOJIS[0][0]),[background,setBackground]=useState<string>(EMOJI_BACKGROUNDS[0][0]),[creating,setCreating]=useState(false),[error,setError]=useState('');
  const locked=busy||creating;
  return <div className="phone-profile-photo-actions nexus-profile-photo-options">
    <div className="nexus-photo-options-intro"><div><Camera size={36}/></div><h3>Establecer foto del perfil</h3><p>Elige una imagen de tu dispositivo o crea tu avatar con un emoji.</p></div>
    <div className="nexus-photo-options-card">
    <label><Camera size={23}/><span><strong>Tomar una foto</strong><small>Abre la cámara</small></span><ChevronRight size={19}/><input type="file" accept="image/*" capture="user" aria-label="Tomar foto" disabled={locked} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';if(file)void onPhoto(file);
    }}/></label>
    <label><Images size={23}/><span><strong>Elegir de la galería</strong><small>JPEG, PNG, WebP o AVIF</small></span><ChevronRight size={19}/><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Elegir foto de la galería" disabled={locked} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';if(file)void onPhoto(file);
    }}/></label>
    <button type="button" disabled={locked} onClick={()=>{setError('');setEmojiOpen(true);}}><Smile size={23}/><span><strong>Usar un emoji</strong><small>Crea una foto gratis</small></span><ChevronRight size={19}/></button>
    </div>
    {emojiOpen&&<SettingsDialog title="Usar un emoji" className="nexus-emoji-avatar-dialog" onClose={()=>{if(!locked)setEmojiOpen(false);}} actions={<>
      <button type="button" disabled={locked} onClick={()=>setEmojiOpen(false)}>Cancelar</button><button type="button" disabled={locked} className="nexus-profile-apply" onClick={async()=>{
       if(locked)return;setCreating(true);setError('');try{const file=await emojiProfileFile(emoji,background);if(await onPhoto(file))setEmojiOpen(false);else setError('No se pudo guardar la foto.');}catch(cause){setError(cause instanceof Error?cause.message:'No se pudo crear la foto.');}finally{setCreating(false);}
      }}>Establecer foto</button>
    </>}>
      <div className="nexus-emoji-avatar-preview" style={{'--emoji-background':background} as CSSProperties} aria-label="Vista previa del avatar">{emoji}</div>
      <h4>Emoji</h4><div className="nexus-emoji-avatar-grid" role="group" aria-label="Emojis de perfil">{PROFILE_EMOJIS.map(([value,label])=><button type="button" key={value} aria-label={label} aria-pressed={emoji===value} onClick={()=>setEmoji(value)} disabled={locked}>{value}</button>)}</div>
      <h4>Fondo</h4><div className="nexus-emoji-background-grid" role="group" aria-label="Fondos del avatar">{EMOJI_BACKGROUNDS.map(([value,label])=><button type="button" key={value} aria-label={label} aria-pressed={background===value} style={{'--swatch':value} as CSSProperties} onClick={()=>setBackground(value)} disabled={locked}>{background===value&&<Check size={18}/>}</button>)}</div>
      {error&&<p role="alert">{error}</p>}
    </SettingsDialog>}
  </div>;
}
