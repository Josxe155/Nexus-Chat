import {deleteDoc,doc,getDocFromServer,setDoc} from 'firebase/firestore';
import {auth,db} from '../firebase';
export type Birthday={day:number;month:number;year:number};
export function validBirthday(value:unknown,now=new Date()):value is Birthday{
 const d=value as Birthday;
 if(!d||!Number.isInteger(d.day)||!Number.isInteger(d.month)||!Number.isInteger(d.year)||d.year<1900||d.year>now.getFullYear()||d.month<1||d.month>12||d.day<1)return false;
 const date=new Date(d.year,d.month-1,d.day);
 return date.getFullYear()===d.year&&date.getMonth()===d.month-1&&date.getDate()===d.day&&date<=now;
}
export type BirthdayStore={load:()=>Promise<Birthday|null>;save:(value:Birthday)=>Promise<void>;remove:()=>Promise<void>};
function guarded(uid:string){if(!uid||auth.currentUser?.uid!==uid)throw Error('La sesión cambió. Vuelve a iniciar sesión.');return doc(db,'users',uid,'private','birthday');}
export function birthdayStore(uid:string):BirthdayStore{
 return {async load(){const snap=await getDocFromServer(guarded(uid));guarded(uid);const data=snap.data();return validBirthday(data)?{day:data.day,month:data.month,year:data.year}:null;},async save(value){if(!validBirthday(value))throw Error('Selecciona una fecha válida.');await setDoc(guarded(uid),{day:value.day,month:value.month,year:value.year});guarded(uid);},async remove(){await deleteDoc(guarded(uid));guarded(uid);}};
}
