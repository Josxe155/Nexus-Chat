import {publicChatPayload,type PublicChatPayload} from './adminPublicChat';
import type {LocalCommand} from './localAdminTools';
const fold=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').replace(/\s+/g,' ').trim();
type Turn={question:string;answer?:string};
const entityPatterns:ReadonlyArray<[RegExp,string]>=[[/\b(?:usuarios?|cuentas?|personas?|gente|miembros registrados)\b/,'users'],[/\b(?:chats?|conversaciones?)\b/,'chats'],[/\bcomunidades?\b/,'communities'],[/\bestados?\b/,'statuses'],[/\breportes?\b/,'messageReports'],[/\barchivos?\b/,'mediaFiles']];
function entities(text:string){const q=fold(text).replace(/\bnexus chat\b/g,'nexus');return entityPatterns.filter(([pattern])=>pattern.test(q)).map(([,path])=>path);}
export function contextualAdminCommand(question:string,turns:readonly Turn[]):LocalCommand|null{
 const q=fold(question);if(/\b(?:datos informativos|resumen de actividad|estadisticas generales)\b/.test(q)&&/\b(?:cuantos|cuantas|cantidad|total)\b/.test(q))return null;const direct=entities(q);let prior:string|undefined;
 for(const turn of [...turns].reverse().slice(0,4)){const paths=entities(turn.question);if(paths.length===1){prior=paths[0];break;}if(paths.length>1)break;}
 // Resolve abbreviated read-only followups. Never infer a write from prior context.
 const requested=direct.length===1?direct[0]:direct.length===0?prior:undefined;
 if(!requested)return null;
 const listIntent=/^(?:(?:y |ahora |entonces |tambien )*(?:dime|dame|muestra|muestrame|lista|listame|enumera|enumerame|cuales son|quienes son|quienes estan|que|puedes mostrar)(?:me)?\b.*\b(?:nombres?|usuarios?|cuentas?|personas registradas|conversaciones?|chats?|comunidades?|estados?|reportes?|archivos?|registrados?|lista|listado|titulos?)\b|(?:y |ahora )?(?:los |las )?(?:nombres?|lista|listado|titulos?))$/.test(q);
 const countIntent=/^(?:(?:y |ahora |entonces )*(?:dime|dame|puedes decirme|me puedes decir|quiero saber|quiero que me digas)?\s*(?:el |la )?(?:cuantos|cuantas|cantidad(?: de)?|numero(?: de)?|total(?: de)?)\b.*|(?:y |ahora )?(?:el |la )?(?:total|cantidad))$/.test(q);
 // No entity-specific inquiries are silently interpreted as global counts/lists.
 if(/\b(?:de|del)\s+(?:usuario|cuenta|persona|chat|conversacion|contacto)\b/.test(q)||/\b(?:mi|mio|mia|de ti|de mi|mi cuenta|autor|envio|publico|creo|subio|escribio|llamado|llamada)\b/.test(q)||/@|"|«|“/.test(question))return null;
 if(listIntent&&requested==='users')return {name:'read_collection',args:{path:'users'},view:'userNames'};
 if(listIntent&&direct.length===0&&requested!=='users')return {name:'read_collection',args:{path:requested}};
 if(countIntent&&(!/\b(?:activos|activa|entregados|entrega|hoy|ayer|esta semana|este mes|ultimos|visitas)\b/.test(q)))return {name:'count_collection',args:{path:requested}};
 return null;
}
export function userDirectoryResult(value:unknown):string{
 if(!value||typeof value!=='object')throw Error('No se pudo consultar la lista de usuarios.');const result=value as {records?:Array<{id?:unknown;data?:Record<string,unknown>}>;after?:unknown};
 if(!Array.isArray(result.records))throw Error('No se recibió una lista de usuarios válida.');
 const rows=result.records.map(r=>{const d=r.data||{};const name=[d.nombre,d.displayName,d.name,d.username].find(value=>typeof value==='string'&&value.trim());return '- '+(typeof name==='string'?name:'Nombre no disponible')+(typeof d.username==='string'&&d.username&&d.username!==name?' (@'+d.username.replace(/^@/,'')+')':'');});
 return '**Usuarios registrados · '+rows.length+' en esta página**\n\n'+(rows.join('\n')||'No se encontraron registros.')+(typeof result.after==='string'?'\n\nHay más usuarios. Cursor: '+result.after:'');
}
export function contextualPublicPayload(question:string,turns:readonly Turn[]):PublicChatPayload{
 const current=publicChatPayload(question);
 if(current.kind!=='general')return current;
 const q=fold(question);if(!/^(?:y\b|entonces\b|pero\b|tambien\b|por que\b|como asi\b|explica mas\b|continua\b|sigue\b)/.test(q))return current;
 const last=turns.at(-1);if(!last)return current;const earlier=publicChatPayload(last.question);
 if(earlier.kind!=='general'||!earlier.words.length)return current;
 // Only fixed public vocabulary is used, never the history text or model responses.
 return {kind:'general',words:['pregunta',...earlier.words.slice(0,20),'ahora',...current.words.slice(0,26)]};
}
