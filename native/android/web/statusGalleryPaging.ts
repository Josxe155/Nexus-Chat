import type {NativeGalleryItem} from './nativeBridge';
export type StatusKind='image'|'video';
export type StatusItem=NativeGalleryItem & {identity:string};
export type StatusPage={access:'full'|'partial'|'denied';items:StatusItem[];more:boolean;cursor?:string|null;reset?:boolean};
export type GalleryState={kind:StatusKind;access:StatusPage['access'];items:StatusItem[];cursor:string|null;loading:boolean;error:string};
type FetchPage=(kind:StatusKind,cursor:string|null)=>Promise<StatusPage>;
export const nearGalleryEnd=(top:number,height:number,total:number)=>top+height>=total-400;
export class StatusPaging {
 private epoch=0;
 private state:GalleryState;
 constructor(kind:StatusKind,private fetchPage:FetchPage,private emit:(state:GalleryState)=>void){this.state={kind,access:'denied',items:[],cursor:null,loading:false,error:''};}
 private update(state:GalleryState){this.state=state;this.emit(state);}
 clear(kind=this.state.kind){this.epoch++;this.update({kind,access:'denied',items:[],cursor:null,loading:false,error:''});}
 reload(kind=this.state.kind){this.clear(kind);return this.load(true);}
 next(){if(this.state.loading||!this.state.cursor||this.state.error)return Promise.resolve();return this.load(false);}
 retry(){return this.reload();}
 private async load(first:boolean){
  const epoch=this.epoch,old=this.state,cursor=first?null:old.cursor;
  this.update({...old,loading:true,error:''});
  try{
   const page=await this.fetchPage(old.kind,cursor);
   if(epoch!==this.epoch)return;
   if(page.reset||page.access==='denied'||(!first&&page.access!==old.access)){
    this.update({...old,access:page.access,items:[],cursor:null,loading:false,error:page.access==='denied'?'':'La selección autorizada cambió. Actualiza la galería.'});return;
   }
   const byIdentity=new Map<string,StatusItem>();
   for(const item of [...(first?[]:old.items),...page.items]){
    if(typeof item.identity==='string'&&item.type.startsWith(old.kind+'/')&&!byIdentity.has(item.identity))byIdentity.set(item.identity,item);
   }
   const items=Array.from(byIdentity.values()).slice(0,page.access==='partial'?50:undefined);
   const next=page.more&&typeof page.cursor==='string'&&page.cursor!==cursor&&(page.access==='full'||items.length<50)?page.cursor:null;
   this.update({...old,access:page.access,items,cursor:next,loading:false,error:''});
  }catch(e){if(epoch===this.epoch)this.update({...old,items:[],cursor:null,loading:false,error:e instanceof Error?e.message:'No se pudo abrir la galería.'});}
 }
}
