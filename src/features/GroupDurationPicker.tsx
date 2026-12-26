import {useState} from 'react';
import {Clock,SlidersHorizontal} from 'lucide-react';
import FloatingMenu from './FloatingMenu';
import {SettingsDialog} from './MobileSettingsControls';
import {allDisappearingDurations,DAY_MS,disappearingLabel,validDisappearingDuration} from './disappearingDurations';

export default function GroupDurationPicker({value,disabled,onChange}:{value:number;disabled:boolean;onChange:(value:number)=>void}){
 const [at,setAt]=useState<{x:number;y:number}|null>(null),[custom,setCustom]=useState(false),[draft,setDraft]=useState(value);
 const choose=(duration:number)=>{if(validDisappearingDuration(duration)){onChange(duration);setAt(null);setCustom(false);}};
 return <><button type="button" className="pcm-group-option group-duration-trigger" aria-label={'Autoeliminar mensajes: '+disappearingLabel(value)} aria-haspopup="menu" aria-expanded={!!at} disabled={disabled} onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();setAt({x:rect.right-244,y:rect.bottom+4});}}><Clock/><strong>Autoeliminar mensajes</strong><span>{value===0?'No':disappearingLabel(value)}</span></button>
 <p className="group-duration-note">Los mensajes nuevos se autoeliminarán para los participantes después del plazo seleccionado.</p>
 {at&&<FloatingMenu at={at} label="Autoeliminar mensajes" onClose={()=>setAt(null)} className="group-duration-menu">{[0,DAY_MS,7*DAY_MS,30*DAY_MS].map(ms=><button role="menuitemradio" aria-checked={value===ms} key={ms} onClick={()=>choose(ms)}><Clock size={20}/>{ms===0?'No':disappearingLabel(ms)}</button>)}<button role="menuitem" onClick={()=>{setDraft(value);setAt(null);setCustom(true);}}><SlidersHorizontal size={20}/>Tiempo personalizado…</button></FloatingMenu>}
 {custom&&<SettingsDialog title="Autoeliminar en…" onClose={()=>setCustom(false)} backPriority={110} className="group-duration-dialog" actions={<><button type="button" onClick={()=>setCustom(false)}>Cancelar</button><button type="button" onClick={()=>choose(draft)}>{draft===0?'Desactivar autoeliminación':'Autoeliminar en '+disappearingLabel(draft)}</button></>}><p>Elige entre 1 día y 1 año, o desactiva el temporizador.</p><select aria-label="Mensajes temporales del nuevo grupo" size={5} value={draft} onChange={e=>setDraft(Number(e.target.value))}>{allDisappearingDurations.map(([ms,label])=><option key={ms} value={ms}>{ms===0?'No':label}</option>)}</select></SettingsDialog>}
 </>;
}
