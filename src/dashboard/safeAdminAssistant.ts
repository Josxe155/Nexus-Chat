import {geminiReportMetrics,validateGeminiReport} from './geminiReportMetrics';

type MetricKey='users'|'active'|'visitors'|'chats'|'groups'|'channels'|'communities'|'messages'|'delivered'|'statuses'|'calls'|'activeCalls'|'files'|'bytes'|'reports';
type Metrics=Partial<Record<MetricKey,unknown>>;
type ReportRelay=(metrics:Record<string,number>,signal:AbortSignal)=>Promise<{text?:unknown}>;
const fields:ReadonlyArray<[MetricKey,RegExp,string]>=[
 ['active',/^(?:usuarios|cuentas) activ[oa]s(?: en 7 dias)?$/,'Usuarios activos en 7 días'],['visitors',/^(?:visitas|usuarios con visitas registradas)$/,'Usuarios con visitas registradas'],
 ['users',/^(?:usuarios|cuentas|personas|gente)(?: registrados?| registradas| totales| estan registradas| estan registrados)?$/,'Cuentas registradas'],['delivered',/^mensajes (?:entregados|con entrega confirmada)$/,'Mensajes con entrega confirmada'],
 ['messages',/^mensajes(?: conservados| registrados| totales)?$/,'Mensajes conservados'],['chats',/^(?:conversaciones|chats)(?: y canales)?$/,'Conversaciones y canales'],
 ['groups',/^grupos$/,'Grupos'],['channels',/^canales$/,'Canales'],['communities',/^comunidades$/,'Comunidades'],['statuses',/^estados(?: guardados)?$/,'Estados guardados'],
 ['calls',/^llamadas(?: registradas)?$/,'Llamadas registradas'],['activeCalls',/^salas abiertas$/,'Salas abiertas'],['files',/^archivos(?: registrados)?$/,'Archivos registrados'],
 ['bytes',/^bytes(?: registrados)?$/,'Bytes registrados'],['reports',/^reportes(?: de mensajes)?$/,'Reportes de mensajes'],
];
const normalize=(q:string)=>q.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[¿?!.,]/g,'').replace(/\s+/g,' ').trim();
const help='Puedo resumir la actividad de Nexus Chat y consultar sus cifras globales. Prueba «Analiza las estadísticas» o «¿Cuántos mensajes hay?». También puedo hacer consultas y preparar cambios de Nexus Chat. Escribe «herramientas» para ver las funciones administrativas.';
const format=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n.toLocaleString('es-EC'):'Sin datos verificados';
const summary=(m:Metrics)=>fields.map(([key,,label])=>'**'+label+':** '+format(m[key])).join('\n');
function overviewMetric(q:string){
 const stripped=q.replace(/^(?:dime|dame|me puedes decir|puedes decirme|quiero saber|quiero que me digas)\s+/,'').replace(/^(?:el |la )/,'').replace(/\s+(?:hay|existen|tenemos|tiene nexus chat)(?:\s+en nexus chat)?$/,'').replace(/\s+en nexus chat$/,'');
 const match=/^(?:cuant[oa]s?|numero de|cantidad de|total de) (.+)$/.exec(stripped);
 return match?fields.find(([,pattern])=>pattern.test(match[1])):undefined;
}
function overviewAnalysis(q:string){if(/^(?:cuantos|cuantas|dime cuantos|dime cuantas) (?:usuarios|cuentas|personas) (?:hay|estan registrad[oa]s) en nexus(?: chat)? y (?:que me de|dame|dime|quiero) (?:datos informativos|estadisticas|un informe)$/.test(q))return true;q=q.replace(/^(?:quiero que me des|quiero que me de|quiero que me muestres|que me de|me puedes dar|puedes darme)\s+/,'dame ');return /^(?:(?:analiza|resume|revisa|genera|haz|dame|muestra|prepara)(?:me)? (?:las |la |los |el |un |una )?(?:estadisticas|actividad|informe|resumen|datos globales|datos informativos|informacion|rendimiento)(?: de (?:la aplicacion|nexus chat|nexus|hoy|la plataforma)| general| global| actual)*|(?:como (?:va|esta|funciona) nexus(?: chat)?|estadisticas|resumen|informe|actividad))$/.test(q);}
export function requiresOverview(question:string){const q=normalize(question);return !!overviewMetric(q)||overviewAnalysis(q);}
export async function safeAdminAnswer(question:string,metrics:Metrics|undefined,signal:AbortSignal,relay:ReportRelay){
 signal.throwIfAborted();const q=normalize(question);
 if(/^(?:hola(?: nexus)?|buenos dias|buenas tardes|buenas noches|ayuda|que puedes hacer)$/.test(q))return {text:'Hola. '+help,truncated:false};
 const metric=overviewMetric(q);
 if(metric){if(!metrics)return {text:'Abre Resumen y carga las estadísticas para consultar esa cifra.',truncated:false};return {text:'**'+metric[2]+':** '+format(metrics[metric[0]])+'. Cifra de la última lectura del panel.',truncated:false};}
 if(!overviewAnalysis(q))return {text:help,truncated:false};
 if(!metrics)return {text:'Abre Resumen y carga las estadísticas antes de solicitar un análisis.',truncated:false};
 const rounded=geminiReportMetrics(metrics);const local=summary(metrics);
 if(!Object.keys(rounded).length)return {text:'Todavía no hay suficientes cifras anónimas para la IA. Estas son las estadísticas locales:\n\n'+local,truncated:false};
 try{const result=await relay(rounded,signal);signal.throwIfAborted();return {text:'**Análisis de actividad aproximada**\n\n'+validateGeminiReport(result.text)+'\n\n**Cifras verificadas en el panel**\n\n'+local,truncated:false};}
 catch{signal.throwIfAborted();return {text:'No se recibió un análisis de la IA. Estas son las cifras disponibles en el panel:\n\n'+local,truncated:false};}
}
