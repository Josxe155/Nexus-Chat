export function isStatusDraftReady(mode:string,text:string,file?:{size:number}):boolean {
 if(mode==='media')return !!file?.size;
 return (mode==='text'||mode==='design')&&!!text.trim();
}
