// Only whitelisted, sufficiently large, rounded numerical aggregates may leave the dashboard.
const metricsMap={registeredUsers:'users',activeUsers:'active',conversations:'chats',messages:'messages',groups:'groups',channels:'channels',statuses:'statuses',reports:'reports'} as const;
type MetricSource=Partial<Record<(typeof metricsMap)[keyof typeof metricsMap],unknown>>;
export function geminiReportMetrics(snapshot:MetricSource):Record<string,number>{
 const result:Record<string,number>={};
 for(const [target,source] of Object.entries(metricsMap)){
  const value=snapshot[source];
  if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=10&&value<=10_000_000)result[target]=Math.floor(value/10)*10;
 }
 return result;
}
export function validateGeminiReport(text:unknown):string{
 if(typeof text!=='string'||!text.trim()||text.length>10000)throw Error('La IA no devolvió un informe válido.');
 return text.trim();
}
