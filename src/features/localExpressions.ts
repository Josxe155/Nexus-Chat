import type {ExpressionAsset} from './expressionProviders';
const catalog = [
  ['hola','¡Hola!','saludo buenos días buenas tardes hello'],
  ['gracias','Gracias','agradecimiento agradecido thank you'],
  ['amor','Con cariño','corazón amor abrazo love'],
  ['fiesta','¡Genial!','fiesta celebración felicidades cumpleaños bravo'],
  ['risa','Ja, ja, ja','risa divertido feliz humor jajaja lol'],
  ['animo','¡Tú puedes!','ánimo fuerza suerte apoyo'],
] as const;
const normalized = (value:string) => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function localExpressions(kind:'gif'|'sticker',query:string):ExpressionAsset[]{
  const words=normalized(query).split(' ').filter(Boolean);
  return catalog.filter(item=>words.every(word=>normalized(item.join(' ')).includes(word))).map(([id,name])=>{
    const url='/expressions/'+id+(kind==='gif'?'.gif':'.png');
    return {id:'nexus-'+kind+'-'+id,url,preview:url,name,page:''};
  });
}
