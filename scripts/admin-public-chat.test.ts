import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicChatPayload} from '../src/dashboard/adminPublicChat';
test('ordinary open prompts and greetings project into a real model request',()=>{
 assert.deepEqual(publicChatPayload('Hola, ¿cómo estás?'),{kind:'general',words:['hola','como','estas']});
 assert.deepEqual(publicChatPayload('Explícame cómo funciona Firebase'),{kind:'general',words:['explicame','como','funciona','firebase']});
});
test('personal questions, records, secrets and unknown private identifiers never enter model payload',()=>{
 for(const text of ['Lee los mensajes de Alexander','Mi correo es privado@example.invalid','Mi nombre es secreto','Elimina el mensaje "dato privado"','Consulta la base de datos de Nexus','Mi contraseña es secreto'])assert.deepEqual(publicChatPayload(text).words,[]);
 assert.ok(!JSON.stringify(publicChatPayload('Hola identificadorPrivadoSecreto')).includes('identificador'));
});
test('admin operation requests keep only abstract intent categories',()=>{
 assert.deepEqual(publicChatPayload('Edita un mensaje de Juan'),{kind:'write',words:[]});
 assert.deepEqual(publicChatPayload('Busca mensajes de Pedro'),{kind:'read',words:[]});
});
