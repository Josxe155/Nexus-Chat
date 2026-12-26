const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing'),f=require('firebase/firestore'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const env=await initializeTestEnvironment({projectId:'demo-nexus',firestore:{host:'127.0.0.1',port:Number(process.env.FIRESTORE_EMULATOR_PORT||8085),rules:fs.readFileSync('firestore.rules','utf8')}});
try{
 const owner=env.authenticatedContext('birthday-demo-owner').firestore(),other=env.authenticatedContext('birthday-demo-other').firestore(),anonymous=env.unauthenticatedContext().firestore(),path='users/birthday-demo-owner/private/birthday',ref=f.doc(owner,path),date={day:29,month:2,year:2000};
 await assertSucceeds(f.setDoc(ref,date));assert.deepEqual((await assertSucceeds(f.getDoc(ref))).data(),date);
 for(const db of [other,anonymous]){
  await assertFails(f.getDoc(f.doc(db,path)));await assertFails(f.setDoc(f.doc(db,path),{day:1,month:1,year:2001}));await assertFails(f.deleteDoc(f.doc(db,path)));
 }
 await assertSucceeds(f.setDoc(ref,{day:1,month:1,year:2001}));await assertSucceeds(f.deleteDoc(ref));assert.equal((await f.getDoc(ref)).exists(),false);
 console.log('PASS birthday document owner-only read/create/update/delete; no production writes');
}finally{await env.cleanup()}})().catch(e=>{console.error(e);process.exit(1)});
