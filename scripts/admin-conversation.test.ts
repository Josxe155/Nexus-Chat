import {test} from 'node:test';import assert from 'node:assert/strict';
import {contextualAdminCommand,contextualPublicPayload,userDirectoryResult} from '../src/dashboard/adminConversation';
import {formatLocalToolResult} from '../src/dashboard/localAdminTools';
import {requiresOverview,safeAdminAnswer} from '../src/dashboard/safeAdminAssistant';
const signal=new AbortController().signal;
test('common count queries and natural list followups resolve to local database tools',()=>{
 assert.equal(contextualAdminCommand('¿Cuántos usuarios hay registrados?',[])?.args.path,'users');
 assert.equal(contextualAdminCommand('¿Cuántas cuentas hay en Nexus Chat?',[])?.name,'count_collection');
 assert.equal(contextualAdminCommand('¿Cuántas personas hay en Nexus?',[])?.args.path,'users');
 assert.equal(contextualAdminCommand('¿Cuántas personas están registradas en Nexus?',[])?.args.path,'users');assert.match(formatLocalToolResult({path:'users',count:12}),/12 cuentas registradas en Nexus Chat/);
 assert.deepEqual(contextualAdminCommand('Y los nombres?', [{question:'¿Cuántas cuentas hay en Nexus Chat?'}]),{name:'read_collection',args:{path:'users'},view:'userNames'});
 assert.equal(contextualAdminCommand('Dame los nombres de los usuarios registrados',[])?.view,'userNames');
 assert.equal(contextualAdminCommand('¿Cuántos usuarios activos hay?',[]),null);
 assert.equal(contextualAdminCommand('Elimina los usuarios',[]),null);
 assert.equal(contextualAdminCommand('cuantos mensajes de mi cuenta',[]),null);
});
test('directory formatter returns names only and omits all personal contact fields',()=>{
 const text=userDirectoryResult({records:[{id:'x',data:{nombre:'Example user',username:'example',email:'private@email.invalid',phone:'123456789',apiKey:'secret'}}]});
 assert.match(text,/Example user/);assert.doesNotMatch(text,/private|123456789|secret/);
});
test('safe continuation includes only previous public words; private context is never forwarded',()=>{
 const projected=contextualPublicPayload('Y cómo funciona?', [{question:'Qué es Firebase'}]);assert.ok(projected.words.includes('firebase'));assert.ok(projected.words.includes('ahora'));
 const x=contextualPublicPayload('Y cómo funciona?', [{question:'Lee los mensajes de una persona privada con correo privado@example.invalid'}]);assert.ok(!x.words.includes('correo'));assert.ok(!JSON.stringify(x).includes('private'));
});
test('statistical queries can load fresh overview without asking user to switch tabs',async()=>{
 assert.ok(requiresOverview('¿Cuántos mensajes hay en Nexus Chat?'));assert.ok(requiresOverview('Analiza las estadísticas'));assert.ok(requiresOverview('Dame datos informativos de Nexus'));assert.ok(requiresOverview('Que me dé datos informativos'));assert.ok(requiresOverview('¿Cuántas personas hay en Nexus y que me dé datos informativos?'));assert.equal(contextualAdminCommand('¿Cuántas personas hay en Nexus y que me dé datos informativos?',[]),null); 
 assert.match((await safeAdminAnswer('¿Cuántos mensajes hay en Nexus Chat?',{messages:23},signal,async()=>({text:'no'}))).text,/23/);
});
