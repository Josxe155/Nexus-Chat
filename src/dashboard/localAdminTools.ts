import {redactAssistantData} from './assistantData';

export const LOCAL_READ_TOOLS=['search_messages','search_media','read_document','read_collection','count_collection','read_realtime','inspect_media','search_local_history'] as const;
export const LOCAL_WRITE_TOOLS=['prepare_message_change','prepare_firestore_action','prepare_realtime_action','prepare_cleanup_schedule','prepare_manual_cleanup','navigate_dashboard'] as const;
export type LocalToolName=(typeof LOCAL_READ_TOOLS)[number]|(typeof LOCAL_WRITE_TOOLS)[number];
export type LocalCommand={name:LocalToolName;args:Record<string,unknown>;view?:'userNames'};
const names=new Set<string>([...LOCAL_READ_TOOLS,...LOCAL_WRITE_TOOLS]);
const aliases:Record<string,string>={'documento':'read_document','coleccion':'read_collection','contar':'count_collection','realtime':'read_realtime','mensajes':'search_messages','archivos':'search_media','archivo':'inspect_media','historial':'search_local_history','editar-mensaje':'prepare_message_change','firestore':'prepare_firestore_action','rtdb':'prepare_realtime_action','plan-limpieza':'prepare_cleanup_schedule','limpieza':'prepare_manual_cleanup','abrir':'navigate_dashboard'};
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const pages:Record<string,string>={'resumen':'resumen','reportes':'reportes','mantenimiento':'mantenimiento','informes':'informes','asistente':'modo-ia','nexus assistant':'modo-ia','modo-ia':'modo-ia'};
const textMatch=(text:string)=>text.replace(/^["“«]|["”»]$/g,'').trim();
const allowedArgs:Record<LocalToolName,readonly string[]>={
 search_messages:['chatId','text','authorId','type','after'],search_media:['text','chatId','ownerId','mimeType','after'],read_document:['path'],read_collection:['path','after','field','value'],count_collection:['path','field','value'],read_realtime:['path','after'],inspect_media:['mediaId','includeContent'],search_local_history:['query','after'],prepare_message_change:['chatId','messageId','change','expectedContent','text','execution'],prepare_firestore_action:['path','operation','dataJson','execution'],prepare_realtime_action:['path','operation','dataJson','execution'],prepare_cleanup_schedule:['enabled','nextDueAt','execution'],prepare_manual_cleanup:[],navigate_dashboard:['page'],
};
export function localAdminCommand(prompt:string):LocalCommand|null{
 const q=prompt.trim().replace(/^[¿¡]\s*/u,'').replace(/^(?:por favor[,\s]+)?(?:(?:quiero|necesito|deseo) que |puedes |podr[ií]as )?/iu,'').replace(/[?¡]$/u,'').replace(/^(?:abras|abrir)\b/iu,'abre').replace(/^(?:consultes|consultar)\b/iu,'consulta').replace(/^(?:busques|buscar)\b/iu,'busca').replace(/^(?:muestres|mostrar)\b/iu,'muestra').replace(/^(?:crees|crear)\b/iu,'crea').replace(/^(?:actualices|actualizar)\b/iu,'actualiza').replace(/^(?:elimines|eliminar)\b/iu,'elimina').replace(/^(?:actives|activar)\b/iu,'activa').replace(/^(?:desactives|desactivar)\b/iu,'desactiva').replace(/^(?:prepares|preparar)\b/iu,'prepara');let m:RegExpExecArray|null;
 if((m=/^\/(?:herramienta|tool)\s+([a-z_-]+)(?:\s+([\s\S]+))?$/iu.exec(q))){
  const raw=fold(m[1]),name=aliases[raw]||raw;if(!names.has(name))throw Error('Esa herramienta no existe. Escribe «herramientas» para ver las opciones.');
  let args:unknown;try{args=JSON.parse(m[2]||'{}')}catch{throw Error('Los argumentos deben ser un objeto JSON válido.');}
  if(!args||typeof args!=='object'||Array.isArray(args)||!Object.keys(args).every(k=>allowedArgs[name as LocalToolName].includes(k)))throw Error('La herramienta contiene argumentos no autorizados.');
  const safe={...(args as Record<string,unknown>)};if(name==='prepare_cleanup_schedule'&&typeof safe.enabled!=='boolean')throw Error('Indica enabled: true o false.');if(name.startsWith('prepare_')&&!['prepare_manual_cleanup'].includes(name))safe.execution='prepare';
  if(['prepare_firestore_action','prepare_realtime_action'].includes(name)&&safe.dataJson&&typeof safe.dataJson==='object')safe.dataJson=JSON.stringify(safe.dataJson);
  return {name:name as LocalToolName,args:safe};
 }
 if((m=/^(?:consulta|lee|muestra|lista|enumera|revisa)\s+(?:los |las )?(usuarios(?: registrados)?|cuentas registradas|chats|conversaciones|comunidades|estados|reportes(?: de mensajes)?|archivos registrados)[.!]?$/iu.exec(q))){
  const entity=fold(m[1]);const path=/^(?:usuarios|cuentas)/.test(entity)?'users':/^(?:chats|conversaciones)/.test(entity)?'chats':entity==='comunidades'?'communities':entity==='estados'?'statuses':entity.startsWith('reportes')?'messageReports':'mediaFiles';return {name:'read_collection',args:{path}};
 }
 if((m=/^(?:busca|consulta|muestra)\s+(?:el\s+)?usuario\s+@([\w.-]+)$/iu.exec(q)))return {name:'read_collection',args:{path:'users',field:'username',value:m[1]}};
 if((m=/^(?:abre|abrir|ve a|ir a)\s+(?:el |la )?(resumen|reportes|mantenimiento|informes|asistente|nexus assistant|modo-ia)[.!]?$/iu.exec(q)))return {name:'navigate_dashboard',args:{page:pages[fold(m[1])]}};
 if((m=/^(?:consulta|lee|muestra|busca)\s+(?:el\s+)?documento\s+([^\s]+)$/iu.exec(q)))return {name:'read_document',args:{path:m[1]}};
 if((m=/^(?:consulta|lee|muestra)\s+(?:la\s+)?colecci[oó]n\s+(\S+)(?:\s+despu[eé]s de\s+(\S+))?$/iu.exec(q)))return {name:'read_collection',args:{path:m[1],...(m[2]?{after:m[2]}:{})}};
 if((m=/^(?:cuenta|contar)\s+(?:los documentos de\s+)?(?:la\s+)?colecci[oó]n\s+(\S+)$/iu.exec(q)))return {name:'count_collection',args:{path:m[1]}};
 if((m=/^(?:consulta|lee|muestra)\s+(?:la ruta de\s+)?realtime\s+(\S+)(?:\s+despu[eé]s de\s+(\S+))?$/iu.exec(q)))return {name:'read_realtime',args:{path:m[1],...(m[2]?{after:m[2]}:{})}};
 if((m=/^(?:busca|consulta|muestra|lista)\s+(?:los\s+)?mensajes\s+(?:en|del)\s+(?:el\s+)?chat\s+(\S+?)(?:\s+que\s+contengan?\s+([\s\S]+?))?(?:\s+despu[eé]s de\s+(\S+))?$/iu.exec(q)))return {name:'search_messages',args:{chatId:textMatch(m[1]),...(m[2]?{text:textMatch(m[2])}:{}),...(m[3]?{after:m[3]}:{})}};
 if((m=/^(?:busca|consulta|muestra|lista)\s+(?:los\s+)?archivos(?:\s+(?:con nombre|que contengan|llamados)\s+([\s\S]+?))?(?:\s+despu[eé]s de\s+(\S+))?$/iu.exec(q)))return {name:'search_media',args:{...(m[1]?{text:textMatch(m[1])}:{}),...(m[2]?{after:m[2]}:{})}};
 if((m=/^(inspecciona|consulta|ver|muestra|abre|revisa|analiza)\s+(?:el\s+)?archivo\s+([a-f0-9-]{36})$/iu.exec(q)))return {name:'inspect_media',args:{mediaId:m[2],includeContent:/^(?:ver|muestra|abre|revisa|analiza)$/iu.test(m[1])}};
 if((m=/^busca\s+en\s+(?:el\s+)?historial\s+([\s\S]+)$/iu.exec(q)))return {name:'search_local_history',args:{query:textMatch(m[1])}};
 if((m=/^(?:prepara\s+)?(activa|desactiva|pausa)\s+(?:el\s+)?(?:modo\s+de\s+)?mantenimiento[.!]?$/iu.exec(q)))return {name:'prepare_firestore_action',args:{path:'publicConfig/availability',operation:'update',dataJson:JSON.stringify({maintenance:fold(m[1])==='activa'}),execution:'prepare'}};
 if((m=/^(?:prepara\s+)?(activa|desactiva|pausa|reanuda)\s+(?:la\s+)?limpieza\s+mensual[.!]?$/iu.exec(q)))return {name:'prepare_cleanup_schedule',args:{enabled:['activa','reanuda'].includes(fold(m[1])),execution:'prepare'}};
 if(/^(?:prepara(?:r)?|ejecuta|realiza|inicia)\s+(?:una\s+|la\s+)?limpieza(?:\s+manual)?[.!]?$/iu.test(q))return {name:'prepare_manual_cleanup',args:{}};
 if((m=/^(?:prepara\s+)?(crea|actualiza|modifica|edita|elimina|borra)\s+(?:el\s+documento\s+|la\s+ruta\s+)?(firestore|realtime)\s+(\S+)(?:\s+(?:con\s+)?([\s\S]+))?$/iu.exec(q))){
  const action=fold(m[1]),operation=action==='crea'?'create':/^(?:elimina|borra)$/.test(action)?'delete':'update';if(operation!=='delete'&&!m[4])throw Error('Indica los campos del cambio en un objeto JSON.');
  return {name:fold(m[2])==='firestore'?'prepare_firestore_action':'prepare_realtime_action',args:{path:m[3],operation,...(m[4]?{dataJson:m[4]}:{}),execution:'prepare'}};
 }
 return null;
}
export const localToolsHelp=()=>['**Herramientas de Nexus Assistant**','Consulta y búsqueda de datos con la cuenta administrativa, sin enviar los registros fuera de la app. Los cambios generales se preparan para que confirmes con CONFIRMAR.','- `Consulta documento chats/ID`','- `Consulta colección chats`','- `Cuenta colección users`','- `Consulta realtime calls`','- `Busca mensajes en el chat ID que contengan "texto"`','- `Busca archivos con nombre "archivo"`','- `Ver archivo ID`','- `Busca en el historial "texto"`','- `Edita el mensaje de AUTOR que dice "anterior" y cámbialo por "nuevo"`','- `Activa mantenimiento` / `Desactiva mantenimiento`','- `Activa limpieza mensual` / `Pausa limpieza mensual` / `Prepara limpieza manual`','- `Abre informes` / `Analiza las estadísticas`','- `Crea firestore officialNotices/ID {"category":"Aviso","title":"Título","body":"Texto"}`','- `Actualiza realtime RUTA {"campo":"valor"}`','- `Elimina firestore RUTA`','Para filtros, páginas y cambios específicos, escribe `/herramienta NOMBRE {"campo":"valor"}`. Nombres y campos disponibles: ',...Object.entries(allowedArgs).map(([n,fields])=>'- `'+n+'` · '+(fields.join(', ')||'sin argumentos'))].join('\n');
export function formatLocalToolResult(value:unknown):string{
 const safe=redactAssistantData(value);if(!safe||typeof safe!=='object')return String(safe??'Sin datos.');
 const data=safe as Record<string,unknown>;
 if(typeof data.count==='number'){if(data.path==='users')return 'Hay **'+data.count.toLocaleString('es-EC')+' cuentas registradas en Nexus Chat**. Es el recuento actual de la base de datos.';return '**Cantidad:** '+data.count+'\n\n'+String(data.path||'');}
 if(Array.isArray(data.records)){
  const lines=['**Resultados de la consulta**','Registros en esta página: '+data.records.length+(typeof data.scanned==='number'?' · examinados: '+data.scanned:'')];let size=0;
  for(const x of data.records){const row=JSON.stringify(x);if(size+row.length>180000){lines.push('Respuesta extensa: revisa un documento concreto para ver todos sus campos.');break;}size+=row.length;lines.push('```json\n'+row+'\n```');}
  if(data.after)lines.push('**Hay más resultados.** Cursor para la siguiente página: `'+String(data.after)+'`.');else lines.push('Fin de esta consulta.');return lines.join('\n\n');
 }
 const json=JSON.stringify(safe,null,2);if(json.length>180000)return 'El registro es demasiado extenso. Usa una consulta más específica.';return '```json\n'+json+'\n```';
}
