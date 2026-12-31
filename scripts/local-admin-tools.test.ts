import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localAdminCommand,localToolsHelp,formatLocalToolResult,LOCAL_READ_TOOLS,LOCAL_WRITE_TOOLS} from '../src/dashboard/localAdminTools';
test('restores all original tool names locally without external model or raw prompt forwarding',()=>{
 for(const name of [...LOCAL_READ_TOOLS,...LOCAL_WRITE_TOOLS]){
  const command=localAdminCommand('/herramienta '+name+(name==='prepare_cleanup_schedule'?' {"enabled":true}':' {}'));assert.equal(command?.name,name);assert.ok(localToolsHelp().includes(name));
 }
});
test('natural read routes and filters',()=>{
 assert.deepEqual(localAdminCommand('Consulta documento chats/abc'),{name:'read_document',args:{path:'chats/abc'}});
 assert.deepEqual(localAdminCommand('Busca mensajes en el chat abc que contengan "hola" después de msg2'),{name:'search_messages',args:{chatId:'abc',text:'hola',after:'msg2'}});
 assert.deepEqual(localAdminCommand('Busca archivos con nombre "foto"'),{name:'search_media',args:{text:'foto'}});
 assert.equal(localAdminCommand('Cuenta colección users')?.name,'count_collection');
 assert.equal(localAdminCommand('Consulta realtime calls')?.name,'read_realtime');
 assert.equal(localAdminCommand('Quiero que consultes la colección chats')?.name,'read_collection');
 assert.deepEqual(localAdminCommand('Muestra las conversaciones'),{name:'read_collection',args:{path:'chats'}});
 assert.deepEqual(localAdminCommand('Busca usuario @prueba'),{name:'read_collection',args:{path:'users',field:'username',value:'prueba'}});
 assert.equal(localAdminCommand('Busca en el historial "hola"')?.name,'search_local_history');
 assert.equal(localAdminCommand('Ver archivo 12345678-1234-1234-1234-123456789012')?.args.includeContent,true);
});
test('write operations are always prepared; never executed from untrusted tool arguments',()=>{
 assert.equal(localAdminCommand('Activa mantenimiento')?.args.execution,'prepare');
 assert.equal(localAdminCommand('Prepara limpieza manual')?.name,'prepare_manual_cleanup');
 assert.equal(localAdminCommand('Pausa limpieza mensual')?.args.enabled,false);
 assert.equal(localAdminCommand('Crea firestore officialNotices/a {"title":"test"}')?.args.operation,'create');
 assert.equal(localAdminCommand('/herramienta prepare_realtime_action {"execution":"execute","path":"test/a","operation":"delete"}')?.args.execution,'prepare');
 assert.equal(localAdminCommand('no borres mensajes'),null);
 assert.throws(()=>localAdminCommand('/herramienta read_document {"path":"x/y","unexpected":true}'));
 assert.throws(()=>localAdminCommand('/herramienta unknown {}'));
});
test('local display removes credentials and advertises pagination',()=>{
 const result=formatLocalToolResult({records:[{id:'x',data:{apiKey:'secret-value',content:'hello'}}],after:'next',scanned:50});
 assert.doesNotMatch(result,/secret-value/);assert.match(result,/hello/);assert.match(result,/next/);assert.match(result,/Dato protegido/);
});
