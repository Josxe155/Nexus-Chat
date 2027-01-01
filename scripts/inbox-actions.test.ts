import { test } from 'node:test';
import assert from 'node:assert/strict';
import {chooseEntries, muteDeadline, updateLists} from '../src/features/inboxActionsModel';

test('el silencio se calcula desde la confirmación y siempre es persistente',()=>{
 const now=Date.UTC(2026,2,8);
 assert.equal(muteDeadline(0,now),now+28800000);
 assert.equal(muteDeadline(1,now),now+604800000);
 assert.equal(muteDeadline(2,now),Number.MAX_SAFE_INTEGER);
 assert.throws(()=>muteDeadline(-1,now));
});
test('vaciar conserva destacados salvo elección explícita y respeta cada categoría',()=>{
 const items=['image','document','audio','video','sticker','text','image'].map((type,i)=>({type,id:String(i),starred:i===0||i===5,size:1}));
 assert.deepEqual(chooseEntries(items,null,false),items.filter(i=>!i.starred));
 assert.deepEqual(chooseEntries(items,['image'],false),[items[6]]);
 assert.deepEqual(chooseEntries(items,['audio','image'],true),[items[0],items[2],items[6]]);
 assert.deepEqual(chooseEntries(items,[],true),[]);
 assert.deepEqual(chooseEntries(items,null,true),items);
});
test('las listas respetan cambios concurrentes sin duplicar chats ni perder terceros',()=>{
 const lists=[{id:'a',name:'Casa',chats:['1','2']},{id:'b',name:'Familia',chats:['3']}];
 const next=updateLists(lists,'1',{a:false,b:true});
 assert.deepEqual(next.map(l=>l.chats),[['2'],['3','1']]);
 assert.deepEqual(updateLists(next,'1',{b:true}),next);
 assert.deepEqual(lists[0].chats,['1','2']);
 assert.throws(()=>updateLists(next,'1',{missing:true}));
 assert.throws(()=>updateLists(next,'1',{}, {id:'c',name:'casa',chats:['1']}));
 assert.equal(updateLists(next,'1',{}, {id:'c',name:'Trabajo',chats:['1']}).length,3);
});
