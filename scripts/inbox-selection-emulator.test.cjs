// Uses only demo-nexus Firestore emulator, exercising the production helper.
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing'),f=require('firebase/firestore'),{build}=require('esbuild'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-nexus',firestore:{host:'127.0.0.1',port:Number(process.env.FIRESTORE_EMULATOR_PORT||8085),rules:fs.readFileSync('firestore.rules','utf8')}});
 const uid='alice.test',db=env.authenticatedContext(uid,{email:'alice@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore(),seed=fn=>env.withSecurityRulesDisabled(c=>fn(c.firestore()));global.__inboxSelectionDb=db;
 let checks=0;const check=async(name,fn)=>{await fn();checks++;console.log('PASS '+name)};
 const outfile=path.resolve('work/inbox-selection-sdk.cjs');
 try{
 await build({entryPoints:['src/features/inboxSelection.ts'],outfile,bundle:true,platform:'node',format:'cjs',external:['firebase/firestore'],plugins:[{name:'synthetic-emulator',setup(b){b.onResolve({filter:/^\.\.\/firebase$/},()=>({path:'firebase',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const db=globalThis.__inboxSelectionDb;',loader:'js'}));}}]});
 const {inboxSelectionService:svc}=require(outfile),now=Date.now(),ref=id=>f.doc(db,'chats',id),read=async id=>(await f.getDoc(ref(id))).data();
 await env.clearFirestore();await seed(async admin=>{
  for(const [id,archived] of [['missing',{bob:true}],['false',{[uid]:false,bob:true}],['other',{bob:false}],['already',{[uid]:true,bob:false}]])await f.setDoc(f.doc(admin,'chats',id),{participants:[uid,'bob'],kind:'direct',createdAt:now,archived,unreadCount:{[uid]:5,bob:3},pinned:id==='other'?{[uid]:true,bob:true}:{bob:true}});
  await f.setDoc(f.doc(admin,'users',uid,'private','preferences'),{pinnedChatIds:['other']});
  await f.setDoc(f.doc(admin,'chats','outsider'),{participants:['somebody','bob'],kind:'direct',createdAt:now,archived:{}});
 });
 let ticket;
 await check('archive exact previous states only own selected field',async()=>{ticket=await svc.archive(uid,['missing','false','already'],true);assert.deepEqual(ticket,[{id:'missing',before:undefined,after:true},{id:'false',before:false,after:true}]);assert.deepEqual((await read('missing')).archived,{[uid]:true,bob:true});assert.deepEqual((await read('other')).archived,{bob:false});});
 await check('restore missing vs false and keep other participant',async()=>{await svc.restore(uid,ticket);assert.deepEqual((await read('missing')).archived,{bob:true});assert.deepEqual((await read('false')).archived,{[uid]:false,bob:true});assert.deepEqual((await read('already')).archived,{[uid]:true,bob:false});});
 await check('concurrent archive change rejects undo atomically',async()=>{ticket=await svc.archive(uid,['missing','false'],true);await seed(admin=>f.updateDoc(f.doc(admin,'chats','false'),new f.FieldPath('archived',uid),false));await assert.rejects(svc.restore(uid,ticket),/cambió/);assert.equal((await read('missing')).archived[uid],true);assert.equal((await read('false')).archived[uid],false);});
 await check('permission rejection leaves other chat unchanged',async()=>{await assert.rejects(svc.archive(uid,['false','outsider'],true));assert.equal((await read('false')).archived[uid],false);});
 await check('pin selection preserves others and maximum three',async()=>{await svc.pin(uid,['missing','false'],true);assert.deepEqual((await f.getDoc(f.doc(db,'users',uid,'private','preferences'))).data().pinnedChatIds,['other','missing','false']);assert.deepEqual((await read('missing')).pinned,{[uid]:true,bob:true});await assert.rejects(svc.pin(uid,['already'],true),/tres/);await svc.pin(uid,['missing','false'],false);assert.deepEqual((await f.getDoc(f.doc(db,'users',uid,'private','preferences'))).data().pinnedChatIds,['other']);});
 await check('mute and unread only own personal state / own counters',async()=>{await svc.mute(uid,['missing','false'],100);await svc.unread(uid,['missing','false'],false);assert.equal((await read('missing')).unreadCount.bob,3);assert.equal((await read('missing')).unreadCount[uid],0);assert.deepEqual((await f.getDoc(f.doc(db,'users',uid,'conversations','missing'))).data(),{mutedUntil:100,unread:false});});
 await check('new messages after selection keep unread counter',async()=>{await seed(admin=>f.updateDoc(f.doc(admin,'chats','missing'),{lastMessage:{id:'new',timestamp:now+500,content:'Nuevo',senderId:'bob'},unreadCount:{[uid]:4,bob:3}}));await svc.unread(uid,['missing'],false,{missing:now});assert.equal((await read('missing')).unreadCount[uid],4);});
 console.log('CHECKS',checks);
 }finally{await env.cleanup();fs.rmSync(outfile,{force:true});delete global.__inboxSelectionDb;}
})().catch(e=>{console.error(e);process.exit(1)});
