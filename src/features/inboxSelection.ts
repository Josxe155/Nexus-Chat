import {deleteField,doc,FieldPath,runTransaction,writeBatch} from 'firebase/firestore';
import {db} from '../firebase';
import type {Chat,UserProfile} from '../types';

export type ArchiveChange={id:string;before:boolean|undefined;after:boolean};
export type InboxSelectionService={
 archive:(uid:string,ids:string[],archived:boolean)=>Promise<ArchiveChange[]>;
 restore:(uid:string,changes:ArchiveChange[])=>Promise<void>;
 pin:(uid:string,ids:string[],pinned:boolean)=>Promise<void>;
 mute:(uid:string,ids:string[],until:number)=>Promise<void>;
 unread:(uid:string,ids:string[],unread:boolean,latest?:Record<string,number>)=>Promise<void>;
 clear?:(uid:string,chat:Chat)=>Promise<void>;
 block?:(user:UserProfile,target:string,blocked:boolean,chatId?:string)=>Promise<UserProfile>;
};
export const inboxSelectionService:InboxSelectionService={
 async archive(uid,ids,archived){
  return runTransaction(db,async tx=>{
   if(ids.length>50)throw Error('Selecciona hasta 50 chats.');
   const refs=[...new Set(ids)].map(id=>doc(db,'chats',id));
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   const changes:ArchiveChange[]=[];
   snapshots.forEach((snapshot,index)=>{
    const room=snapshot.data();
    if(!room||!room.participants?.includes(uid)||room.kind==='channel')throw Error('No se puede archivar esta conversación.');
    const before=room.archived?.[uid];
    if(!!before===archived)return;
    tx.update(refs[index],new FieldPath('archived',uid),archived);
    changes.push({id:snapshot.id,before:typeof before==='boolean'?before:undefined,after:archived});
   });
   return changes;
  });
 },
 async restore(uid,changes){
  await runTransaction(db,async tx=>{
   if(changes.length>50)throw Error('No se puede deshacer esta selección.');
   const refs=changes.map(change=>doc(db,'chats',change.id));
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   snapshots.forEach((snapshot,index)=>{
    const room=snapshot.data(),change=changes[index];
    if(!room||!room.participants?.includes(uid)||room.kind==='channel'||room.archived?.[uid]!==change.after)throw Error('El estado del chat cambió. No se puede deshacer con seguridad.');
    tx.update(refs[index],new FieldPath('archived',uid),change.before===undefined?deleteField():change.before);
   });
  });
 },
 async pin(uid,ids,pinned){
  await runTransaction(db,async tx=>{
   if(ids.length>50)throw Error('Selecciona hasta 50 chats.');
   const prefs=doc(db,'users',uid,'private','preferences'),refs=[...new Set(ids)].map(id=>doc(db,'chats',id));
   const [stored,...snapshots]=await Promise.all([tx.get(prefs),...refs.map(ref=>tx.get(ref))]);
   if(snapshots.some(snapshot=>!snapshot.data()?.participants?.includes(uid)||snapshot.data()?.kind==='channel'))throw Error('No se puede fijar esta conversación.');
   const existing=Array.isArray(stored.data()?.pinnedChatIds)?stored.data()!.pinnedChatIds.filter((id:unknown)=>typeof id==='string') as string[]:[];
   const next=pinned?[...new Set([...existing,...ids])]:existing.filter(id=>!ids.includes(id));
   if(next.length>3)throw Error('Puedes fijar hasta tres chats.');
   tx.set(prefs,{pinnedChatIds:next},{merge:true});
   refs.forEach(ref=>tx.update(ref,new FieldPath('pinned',uid),pinned));
  });
 },
 async mute(uid,ids,until){
  if(ids.length>50)throw Error('Selecciona hasta 50 chats.');
  const batch=writeBatch(db);
  ids.forEach(id=>batch.set(doc(db,'users',uid,'conversations',id),{mutedUntil:until},{merge:true}));
  await batch.commit();
 },
 async unread(uid,ids,unread,latest={}){
  if(ids.length>50)throw Error('Selecciona hasta 50 chats.');
  await runTransaction(db,async tx=>{
   const refs=[...new Set(ids)].map(id=>doc(db,'chats',id));
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   snapshots.forEach((snapshot,index)=>{
    const room=snapshot.data();
    if(!room||!room.participants?.includes(uid)||room.kind==='channel')throw Error('No se puede cambiar la lectura de esta conversación.');
    tx.set(doc(db,'users',uid,'conversations',snapshot.id),{unread},{merge:true});
    if(!unread&&(room.lastMessage?.timestamp||0)<=(latest[snapshot.id]??0))
     tx.update(refs[index],new FieldPath('unreadCount',uid),0);
   });
  });
 },
};
