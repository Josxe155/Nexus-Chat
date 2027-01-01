import {matchingCountries,countryFlag} from '../src/features/contactCountries.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {runInNewContext} from 'node:vm';
import {normalizeContactNumber,prepareContactDraft,submitContactDraft} from '../src/features/contactDraft.ts';
const draft={first:' Carlos ',last:' Tío ',username:'',country:'MX',number:'55 (1234)-5678'};
test('E.164 normaliza México, prefijos internacionales, Ecuador e Italia sin perder el cero italiano',()=>{
 assert.equal(normalizeContactNumber('MX',draft.number),'+525512345678');
 assert.equal(normalizeContactNumber('MX','+52 55 1234 5678'),'+525512345678');
 assert.equal(normalizeContactNumber('OTHER','0052 55 1234 5678'),'+525512345678');
 assert.equal(normalizeContactNumber('EC','099 123 4567'),'+593991234567');
 assert.equal(normalizeContactNumber('IT','06 6988 3229'),'+390669883229');
});
test('datos inválidos se detienen localmente antes de cualquier consulta',async()=>{
 for(const number of ['abc','+52 55 1234 5678 ext 9','12','+12345678901234567']){let calls=0;await assert.rejects(submitContactDraft({...draft,number},{assertActive(){},resolve:async()=>{calls++;return {found:false}},save:async()=>{}}));assert.equal(calls,0);}
 assert.throws(()=>prepareContactDraft({...draft,first:' '}));assert.throws(()=>prepareContactDraft({...draft,number:'',username:'ab'}));
 assert.equal(prepareContactDraft({...draft,number:'',username:'@Carlos_1'}).username,'carlos_1');
});
test('un número no registrado no escribe ni abre chat y usa el aviso solicitado',async()=>{
 const calls:string[]=[];await assert.rejects(submitContactDraft(draft,{assertActive(){},resolve:async input=>{calls.push('resolve');assert.deepEqual(input,{phone:'+525512345678',username:''});return {found:false}},save:async()=>{calls.push('save')}}),/^UnregisteredContactError: Este número no está registrado en Nexus Chat$/);assert.deepEqual(calls,['resolve']);
});
test('el alias elegido prevalece sobre el nombre registrado y se guarda sin abrir un chat',async()=>{
 const calls:string[]=[];const actions:Parameters<typeof submitContactDraft>[1]&{open:(uid:string)=>Promise<void>}={assertActive(){},resolve:async()=>{calls.push('resolve');return {found:true,uid:'target',nombre:'Carlos real'}},save:async(person,input)=>{calls.push('save');assert.equal(input.first+' '+input.last,'Carlos Tío');assert.equal(person.nombre,'Carlos real')},open:async uid=>{calls.push('open');assert.equal(uid,'target')}};await submitContactDraft(draft,actions);assert.deepEqual(calls,['resolve','save']);
});
test('se informa del fallo al guardar y un cambio de sesión impide escribir',async()=>{
 await assert.rejects(submitContactDraft(draft,{assertActive(){},resolve:async()=>({found:true,uid:'target'}),save:async()=>{throw Error('sin conexión')}}));
 let active=true,saved=false;await assert.rejects(submitContactDraft(draft,{assertActive(){if(!active)throw Error('sesión')},resolve:async()=>{active=false;return {found:true,uid:'target'}},save:async()=>{saved=true}}));assert.equal(saved,false);
});
const bundle=build({entryPoints:['src/features/contactResolution.ts','src/features/contacts.ts','src/features/directContactChat.ts'],bundle:true,write:false,outdir:'fixture',format:'cjs',platform:'browser',plugins:[{name:'mock-db',setup(builder){builder.onResolve({filter:/^(firebase\/firestore|\.\.\/firebase|\.\/privacy|react)$/},args=>({path:args.path,namespace:'fixture'}));builder.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='firebase/firestore'?'export class FieldPath{constructor(...parts){this.parts=parts}} export function deleteField(){return "REMOVED"} export const {doc,getDoc,runTransaction,getDocs,collection,query,where,writeBatch}=globalThis.__db; export function setDoc(...args){return globalThis.__db.setDoc(...args)}; export function onSnapshot(){}':args.path==='../firebase'?'export const auth=globalThis.__auth; export const db={};':args.path==='react'?'export function useEffect(){};export function useState(){};':'export const normalizePrivacy=p=>({contactIds:[],blockedIds:[],statusIncluded:[],...p});export function restrictStatus(){throw Error("No se esperaban estados activos en esta prueba")};export const statusAudience=p=>p.contactIds.filter(uid=>!p.blockedIds.includes(uid));',loader:'js'}));}}]});
async function fixture(file:string,records:Record<string,any>={}){
 const writes:any[]=[],reads:string[]=[],context:any={__auth:{currentUser:{uid:'owner'}},Date,console,module:{exports:{}},exports:{}};
 const read=async(path:string)=>{reads.push(path);const data=records[path];if(data instanceof Error)throw data;return {exists:()=>data!==undefined,data:()=>data};};
 const tx={get:read,set:(path:string,data:any,options:any)=>writes.push({path,data,options}),update:(path:string,data:any,value?:unknown)=>writes.push({path,data,...(value!==undefined?{value}:{})})};
 context.__db={doc:(_:any,...parts:string[])=>parts.join('/'),getDoc:read,setDoc:async(path:string,data:any)=>writes.push({path,data}),runTransaction:async(_:any,callback:any)=>callback(tx),getDocs:async()=>({docs:[]}),collection:(_:any,...parts:string[])=>parts.join('/'),query:()=>null,where:()=>null,writeBatch:()=>({update(){},commit:async()=>{}})};
 // setDoc is exported separately to keep the fixture close to the real SDK surface.
 const output=(await bundle).outputFiles.find(output=>output.path.endsWith('/'+file+'.js'))!;
 runInNewContext(output.text,context);return {api:context.module.exports,context,reads,writes};
}
test('el resolver exige número canónico y no usa usuario como alternativa a un número inexistente',async()=>{
 const {api,reads}=await fixture('contactResolution',{'usernames/carlos':{uid:'target'}});await assert.rejects(api.resolveRegisteredContact({phone:'+52 55 1234 5678'}));assert.equal(reads.length,0);assert.equal((await api.resolveRegisteredContact({phone:'+525512345678',username:'carlos'})).found,false);assert.deepEqual(reads,['nexusNumberReservations/525512345678']);
});
test('el resolver rechaza usuario contradictorio y no expone detalles sin permiso',async()=>{
 const denied=Object.assign(Error('denied'),{code:'permission-denied'}),records={'nexusNumberReservations/525512345678':{uid:'target'},'usernames/other':{uid:'other'},'users/target':{nombre:'Carlos',username:'carlos',foto:'private'},'users/target/details/photo':denied,'users/target/details/info':denied};
 const {api,writes}=await fixture('contactResolution',records);await assert.rejects(api.resolveRegisteredContact({phone:'+525512345678',username:'other'}),/no corresponde/);const result=await api.resolveRegisteredContact({phone:'+525512345678'});assert.equal(result.uid,'target');assert.equal(result.foto,'');assert.equal(result.bio,'');assert.equal(writes.length,0);
});
test('el resolver descarta cuentas eliminadas y perfiles moderados',async()=>{
 for(const profile of [undefined,{moderationRemoved:true}]){const {api}=await fixture('contactResolution',{'nexusNumberReservations/525512345678':{uid:'target'},'users/target':profile});assert.equal((await api.resolveRegisteredContact({phone:'+525512345678'})).found,false);}
});
test('el guardado es atómico, conserva la privacidad actual y escribe solo la agenda del propietario',async()=>{
 const {api,writes}=await fixture('contacts',{'users/target':{nombre:'Carlos'},'users/owner/private/privacy':{contactIds:['existing'],blockedIds:['blocked'],photoAudience:'nobody'}});
 const result=await api.saveContact({uid:'owner',privacy:{contactIds:[],photoAudience:'everyone'}},{uid:'target'},{first:'Carlos',last:'Tío'},'+525512345678');
 assert.deepEqual(Array.from(result.privacy.contactIds),['existing','target']);assert.equal(result.privacy.photoAudience,'nobody');assert.equal(writes.length,4);assert.ok(writes.every(write=>write.path.startsWith('users/owner')));assert.equal(writes.find(write=>write.path.endsWith('/contacts')).data.names.target.last,'Tío');assert.equal(writes.find(write=>write.path.endsWith('/phone-contacts')).data.contacts['525512345678'].uid,'target');
});
test('la sesión incorrecta y un perfil inexistente impiden escribir la agenda',async()=>{
 const {api,writes,context}=await fixture('contacts');await assert.rejects(api.saveContact({uid:'owner'},{uid:'target'},{first:'Carlos',last:''}));assert.equal(writes.length,0);context.__auth.currentUser={uid:'other'};await assert.rejects(api.saveContact({uid:'owner'},{uid:'target'},{first:'Carlos',last:''}));assert.equal(writes.length,0);
});
test('reabrir un chat determinista no lo sobrescribe y rechaza participantes ajenos',async()=>{
 const chat={id:'direct',participants:['owner','target']};const {api,writes}=await fixture('directContactChat',{'chats/direct':{...chat,createdAt:1}});await api.ensureDirectContactChat('owner',chat);assert.equal(writes.length,0);
 const other=await fixture('directContactChat',{'chats/direct':{participants:['owner','other']}});await assert.rejects(other.api.ensureDirectContactChat('owner',chat));assert.equal(other.writes.length,0);
});
test('crear un chat inexistente escribe una sola vez y una carrera reutiliza la conversación',async()=>{
 const chat={id:'new',participants:['owner','target'],createdAt:22};const first=await fixture('directContactChat');await first.api.ensureDirectContactChat('owner',chat);assert.equal(first.writes.length,1);assert.equal(first.writes[0].data.createdAt,22);
 const records:Record<string,any>={};const race=await fixture('directContactChat',records);race.context.__db.setDoc=async()=>{records['chats/new']={...chat,createdAt:11};throw Object.assign(Error('already created'),{code:'permission-denied'})};await race.api.ensureDirectContactChat('owner',chat);assert.equal(race.writes.length,0);assert.equal(records['chats/new'].createdAt,11);
});

test('países: búsqueda sin tildes, ISO, prefijos compartidos y banderas',()=>{
 assert.equal(matchingCountries('mexico')[0][0],'MX');
 assert.equal(matchingCountries('+593')[0][0],'EC');
 assert.equal(matchingCountries('00593')[0][0],'EC');
 assert.equal(matchingCountries('EC')[0][0],'EC');
 assert.equal(matchingCountries('zzzz').length,0);
 assert.ok(matchingCountries('+1').some(([id])=>id==='US'));
 assert.ok(matchingCountries('+1').some(([id])=>id==='CA'));
 assert.equal(countryFlag('EC'),'🇪🇨');
});
test('los nombres privados malformados no llegan a los menús como objetos',async()=>{const {api}=await fixture('contacts');for(const raw of [null,[],false,'broken'])assert.equal(Object.keys(api.normalizeContactNames(raw)).length,0);const names=api.normalizeContactNames({peer:{first:'Alias',last:'Personal',secret:'discard'},broken:null,wrong:{first:{nested:true},last:[]}});assert.equal(names.peer.first,'Alias');assert.equal(names.peer.last,'Personal');assert.equal(names.peer.secret,undefined);assert.equal(names.broken,undefined);assert.equal(names.wrong,undefined);});
test('los números de contactos toleran registros incompletos y normalizan el formato visible',async()=>{const {api}=await fixture('contacts'),numbers=api.normalizeContactNumbers({one:null,two:{uid:'peer',phone:'+593 (99) 123-4567'},three:{uid:'other',phone:'not a number'},four:{uid:'bad/id',phone:'+593991234567'}});assert.equal(numbers.peer,'+593991234567');assert.equal(numbers.other,undefined);assert.equal(Object.keys(numbers).length,1);});


import {belongsInInbox,unknownSender} from '../src/features/directInbox.ts';
const direct={participants:['alice','bob']};
const received={senderId:'alice'};
test('un contacto guardado o una sala directa vacía no aparece al destinatario',()=>{
 assert.equal(belongsInInbox(direct,false),false);
 assert.equal(belongsInInbox({...direct,kind:'direct'},false),false);
 assert.equal(belongsInInbox(direct,true),true);
 assert.equal(belongsInInbox({...direct,lastMessage:{...received,id:'m',type:'text',content:'hola',timestamp:1}},false),true);
 assert.equal(belongsInInbox({participants:['bob']},false),true);
 for(const kind of ['group','channel'] as const)assert.equal(belongsInInbox({...direct,kind},false),true);
});
test('solo el receptor de un mensaje directo de alguien no guardado ve las acciones',()=>{
 const bob={uid:'bob'};
 assert.equal(unknownSender(direct,bob,[]),undefined);
 assert.equal(unknownSender(direct,bob,[{senderId:'bob'}]),undefined);
 assert.equal(unknownSender(direct,bob,[received]),'alice');
 assert.equal(unknownSender(direct,bob,[received,{senderId:'bob'}]),'alice');
 assert.equal(unknownSender(direct,{uid:'alice'},[received]),undefined);
 assert.equal(unknownSender(direct,{...bob,privacy:{contactIds:['alice']}},[received]),undefined);
 assert.equal(unknownSender(direct,{...bob,privacy:{blockedIds:['alice']}},[received]),undefined);
 for(const kind of ['group','channel'] as const)assert.equal(unknownSender({...direct,kind},bob,[received]),undefined);
 assert.equal(unknownSender({participants:['bob']},bob,[{senderId:'bob'}]),undefined);
});

test('al eliminar un contacto solo se quitan su alias y sus números de la agenda propia',async()=>{
 const {api,writes}=await fixture('contacts',{
  'users/owner/private/privacy':{contactIds:['other','target'],statusIncluded:['target','other']},
  'users/owner/private/contacts':{names:{other:{first:'A'},target:{first:'B'}}},
  'users/owner/private/phone-contacts':{contacts:{'111':{uid:'other'},'222':{uid:'target'}}}
 });
 const updated=await api.removeSavedContact({uid:'owner'},'target');
 assert.deepEqual([...updated.privacy.contactIds],['other']);
 assert.deepEqual([...updated.privacy.statusIncluded],['other']);
 assert.deepEqual(writes.filter(w=>w.value==='REMOVED').map(w=>w.data.parts.join('/')),['names/target','contacts/222']);
 assert.ok(writes.every(w=>w.path==='users/owner'||w.path.startsWith('users/owner/private/')));
});
test('no se borra una entrada de otra sesión ni la del propio usuario',async()=>{
 const {api,writes}=await fixture('contacts');
 await assert.rejects(api.removeSavedContact({uid:'other'},'target'));
 await assert.rejects(api.removeSavedContact({uid:'owner'},'owner'));
 assert.equal(writes.length,0);
});
test('empresa y cumpleaños se guardan en la agenda privada, sin cambiar el perfil del contacto',async()=>{
 const {api,writes}=await fixture('contacts',{'users/target':{}});
 await api.saveContact({uid:'owner'},{uid:'target'},{first:'Persona',last:'',company:'Ejemplo',birthday:'2000-02-29'});
 const entry=writes.find(w=>w.path==='users/owner/private/contacts').data.names.target;
 assert.equal(entry.company,'Ejemplo');assert.equal(entry.birthday,'2000-02-29');
 assert.ok(!writes.some(w=>w.path==='users/target'));
});
