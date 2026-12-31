import test from 'node:test';
import assert from 'node:assert/strict';
import {StatusPaging,nearGalleryEnd,type GalleryState,type StatusItem,type StatusPage} from '../web/statusGalleryPaging';
const item=(id:number,kind='image'):StatusItem=>({id:'cap'+id,identity:kind+':'+id,name:'file'+id,type:kind+'/jpeg',size:1,thumb:'/thumb',file:'/file'});
const page=(items:StatusItem[],cursor:string|null=null,access:StatusPage['access']='full'):StatusPage=>({items,cursor,access,more:!!cursor});
test('full library scrolls beyond previous 480 cap and deduplicates stable media identities',async()=>{
 let state!:GalleryState, calls=0;
 const model=new StatusPaging('image',async(_,cursor)=>{const n=cursor?Number(cursor):0;calls++;return page(Array.from({length:48},(_,i)=>item(n*47+i)),n<13?String(n+1):null);},s=>state=s);
 await model.reload();
 while(state.cursor){assert.equal(nearGalleryEnd(800,200,1000),true);await model.next();}
 assert.equal(calls,14);assert.equal(state.items.length,659);assert.equal(new Set(state.items.map(i=>i.identity)).size,659);
 assert.equal(nearGalleryEnd(0,200,2000),false);
});
test('partial list caps at 50 per category and excludes wrong media kind',async()=>{
 let state!:GalleryState;
 const model=new StatusPaging('image',async(kind)=>page([...Array.from({length:70},(_,i)=>item(i,kind)),item(71,kind==='image'?'video':'image')],'extra','partial'),s=>state=s);
 await model.reload();assert.equal(state.items.length,50);assert.equal(state.cursor,null);
 await model.reload('video');assert.equal(state.items.length,50);assert(state.items.every(i=>i.type.startsWith('video/')));
});
test('filter change invalidates pending request and ignores obsolete page',async()=>{
 let state!:GalleryState, resolve!: (value:StatusPage)=>void;
 const model=new StatusPaging('image',kind=>kind==='image'?new Promise(r=>resolve=r):Promise.resolve(page([item(3,'video')])),s=>state=s);
 const pending=model.reload();await model.reload('video');resolve(page([item(1)]));await pending;
 assert.equal(state.kind,'video');assert.equal(state.items[0].identity,'video:3');
});
test('permission revocation empties visible items; denied and changed access cannot append',async()=>{
 let state!:GalleryState, result=page([item(1)],'more');
 const model=new StatusPaging('image',async()=>result,s=>state=s);
 await model.reload();result=page([] ,null,'denied');await model.next();assert.equal(state.items.length,0);assert.equal(state.access,'denied');
 result=page([item(1)],'more');await model.reload();result=page([item(2)],null,'partial');await model.next();assert.equal(state.items.length,0);
 result=page([item(4)],null,'partial');await model.reload();assert.deepEqual(state.items.map(i=>i.identity),['image:4']);model.clear();assert.equal(state.items.length,0);
});
test('parallel scroll signals issue only one next request and errors conceal stale items',async()=>{
 let state!:GalleryState,resolve!: (value:StatusPage)=>void,calls=0;
 const model=new StatusPaging('image',async(_,cursor)=>{calls++;if(!cursor)return page([item(1)],'next');return new Promise(r=>resolve=r);},s=>state=s);
 await model.reload();const a=model.next(),b=model.next();assert.equal(calls,2);resolve(page([item(2)]));await Promise.all([a,b]);assert.equal(state.items.length,2);
 const broken=new StatusPaging('image',async()=>{throw Error('revoked')},s=>state=s);await broken.reload();assert.equal(state.items.length,0);assert.equal(state.error,'revoked');
});
