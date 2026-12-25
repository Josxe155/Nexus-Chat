export const DAY_MS=86400000;
export const MAX_DISAPPEARING_MS=365*DAY_MS;
export function validDisappearingDuration(value:unknown):value is number{return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=MAX_DISAPPEARING_MS&&value%DAY_MS===0;}
export function disappearingLabel(value:number){if(value===0)return 'Desactivados';if(value===DAY_MS)return '1 día';if(value===7*DAY_MS)return '1 semana';if(value===30*DAY_MS)return '1 mes';if(value===365*DAY_MS)return '1 año';return `${value/DAY_MS} días`;}
export const durationPresets=[0,1,7,30,90,180,365].map(n=>[n*DAY_MS,disappearingLabel(n*DAY_MS)] as const);
export const allDisappearingDurations=Array.from({length:366},(_,n)=>[n*DAY_MS,disappearingLabel(n*DAY_MS)] as const);
export function durationChoices(value:number){return durationPresets.some(([ms])=>ms===value)||!validDisappearingDuration(value)?durationPresets:[...durationPresets,[value,disappearingLabel(value)] as const].sort(([a],[b])=>a-b);}
