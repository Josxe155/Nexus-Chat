import {useEffect,useState} from 'react';
import {collection,deleteField,FieldPath,doc,getDocs,onSnapshot,query,runTransaction,where,writeBatch} from 'firebase/firestore';
import {auth,db} from '../firebase';
import type {UserProfile} from '../types';
import {normalizePrivacy,statusAudience,restrictStatus} from './privacy';
import {normalizeContactNumber} from './contactDraft';
export type ContactName={first:string;last:string;company?:string;birthday?:string};
export function normalizeContactNames(input:unknown):Record<string,ContactName>{
 if(!input||typeof input!=='object'||Array.isArray(input))return {};
 return Object.fromEntries(Object.entries(input).flatMap(([uid,value])=>{
  if(!uid||uid.length>128||uid.includes('/')||!value||typeof value!=='object'||Array.isArray(value))return [];
  const v=value as Partial<ContactName>,first=typeof v.first==='string'?v.first.slice(0,80):'',last=typeof v.last==='string'?v.last.slice(0,80):'';
  return first||last?[[uid,{first,last,...(typeof v.company==='string'?{company:v.company.slice(0,100)}:{}),...(typeof v.birthday==='string'?{birthday:v.birthday.slice(0,10)}:{})}]]:[];
 }));
}
export function normalizeContactNumbers(input:unknown):Record<string,string>{
 if(!input||typeof input!=='object'||Array.isArray(input))return {};
 return Object.fromEntries(Object.values(input).flatMap(value=>{
  if(!value||typeof value!=='object')return [];const v=value as {uid?:unknown;phone?:unknown};
  if(typeof v.uid!=='string'||!v.uid||v.uid.length>128||v.uid.includes('/')||typeof v.phone!=='string')return [];
  const phone=v.phone.replace(/[\s()-]/g,'');return /^\+[1-9]\d{6,14}$/.test(phone)?[[v.uid,phone]]:[];
 }));
}
export function useContactNames(uid?:string){const [names,setNames]=useState<Record<string,ContactName>>({});useEffect(()=>{setNames({});if(!uid)return;return onSnapshot(doc(db,'users',uid,'private','contacts'),snapshot=>setNames(normalizeContactNames(snapshot.data()?.names)),()=>{});},[uid]);return names;}
export async function saveContact(user:UserProfile,person:UserProfile,name:ContactName,phone=''){
 if(!person.uid||person.uid.includes('/')||person.uid.length>128)throw Error('No se pudo comprobar el contacto.');
 const first=name.first.trim(),last=name.last.trim();
 if(!first)throw Error('Escribe un nombre para el contacto.');
 if(first.length>80||last.length>80||[first,last].filter(Boolean).join(' ').length>128)throw Error('El nombre completo admite hasta 128 caracteres.');
 if(phone&&normalizeContactNumber('OTHER',phone)!==phone)throw Error('Revisa el número de Nexus.');
 const active=()=>{if(auth.currentUser?.uid!==user.uid)throw Error('La sesión cambió. Vuelve a iniciar sesión.');};active();
 const result=await runTransaction(db,async tx=>{
  active();
  const privacyRef=doc(db,'users',user.uid,'private','privacy');
  const [settings,target]=await Promise.all([tx.get(privacyRef),tx.get(doc(db,'users',person.uid))]);
  if(!target.exists()||target.data().moderationRemoved)throw Error('Este contacto ya no está registrado en Nexus Chat.');
  const previous=normalizePrivacy(settings.exists()?settings.data():user.privacy);
  const options={...previous,contactIds:[...new Set([...previous.contactIds,person.uid])]},updatedAt=Date.now();active();
  tx.set(doc(db,'users',user.uid,'private','contacts'),{names:{[person.uid]:{first,last,...(name.company!==undefined?{company:name.company.trim().slice(0,100)}:{}),...(name.birthday!==undefined?{birthday:name.birthday.slice(0,10)}:{})}}},{merge:true});
  if(phone)tx.set(doc(db,'users',user.uid,'private','phone-contacts'),{contacts:{[phone.slice(1)]:{first,last,phone,uid:person.uid,createdAt:updatedAt}}},{merge:true});
  tx.set(privacyRef,settings.exists()?{contactIds:options.contactIds}:options,{merge:true});
  tx.update(doc(db,'users',user.uid),{'privacy.updatedAt':updatedAt});
  return {previous,options,updatedAt};
 });active();
 return finishContactUpdate(user,result,active);
}

export async function removeSavedContact(user:UserProfile,id:string){
 const active=()=>{if(auth.currentUser?.uid!==user.uid||id===user.uid||!id)throw Error('Revisa tu sesión.')};
 active();
 const result=await runTransaction(db,async tx=>{
 const ref=(key:string)=>doc(db,'users',user.uid,'private',key);
 const [settings,names,numbers]=await Promise.all(['privacy','contacts','phone-contacts'].map(key=>tx.get(ref(key))));
 active();
 const previous=normalizePrivacy(settings.exists()?settings.data():user.privacy);
 const options={...previous,contactIds:previous.contactIds.filter(uid=>uid!==id),statusIncluded:previous.statusIncluded.filter(uid=>uid!==id)};
 const updatedAt=Date.now();
 if(names.exists())tx.update(ref('contacts'),new FieldPath('names',id),deleteField());
 for(const [key,value] of Object.entries(numbers.data()?.contacts||{})){
 if((value as {uid?:string})?.uid===id)tx.update(ref('phone-contacts'),new FieldPath('contacts',key),deleteField());
 }
 tx.set(ref('privacy'),settings.exists()?{contactIds:options.contactIds,statusIncluded:options.statusIncluded}:options,{merge:true});
 tx.update(doc(db,'users',user.uid),{'privacy.updatedAt':updatedAt});
 return {previous,options,updatedAt};
 });
 return finishContactUpdate(user,result,active);
}
async function finishContactUpdate(user:UserProfile,result:{previous:ReturnType<typeof normalizePrivacy>;options:ReturnType<typeof normalizePrivacy>;updatedAt:number},active:()=>void){
 const audience=statusAudience(result.options);
 if(JSON.stringify(statusAudience(result.previous).sort())!==JSON.stringify([...audience].sort())){
  const statuses=await getDocs(query(collection(db,'statuses'),where('owner','==',user.uid)));
  const activeStatuses=statuses.docs.filter(status=>status.data().expiresAt>Date.now());
  for(let offset=0;offset<activeStatuses.length;offset+=400){active();const batch=writeBatch(db);activeStatuses.slice(offset,offset+400).forEach(status=>restrictStatus(batch,status,audience));await batch.commit();}
 }
 active();return {...user,privacy:{...user.privacy,...result.options,updatedAt:result.updatedAt}};
}

export function useContactNumbers(uid:string){const [numbers,setNumbers]=useState<Record<string,string>>({});useEffect(()=>{setNumbers({});return onSnapshot(doc(db,'users',uid,'private','phone-contacts'),snapshot=>setNumbers(normalizeContactNumbers(snapshot.data()?.contacts)),()=>{});},[uid]);return numbers;}
