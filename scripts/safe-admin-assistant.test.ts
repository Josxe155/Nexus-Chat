import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeAdminAnswer} from '../src/dashboard/safeAdminAssistant';
const signal=new AbortController().signal;
const never=async()=>{throw Error('No network expected')};
test('answers greetings and exact local counts without calling provider',async()=>{
 assert.match((await safeAdminAnswer('Hola',undefined,signal,never)).text,/Hola/);
 assert.match((await safeAdminAnswer('¿Cuántos mensajes hay?',{messages:7},signal,never)).text,/7/);
 assert.match((await safeAdminAnswer('¿Cuántos usuarios hay?',undefined,signal,never)).text,/Abre Resumen/);
});
test('aggregate analysis only passes rounded numeric whitelist; prompt and history never transmitted',async()=>{
 const snapshot={users:31,messages:49,groups:1,secret:'private',conversation:'private'};
 let calls=0;
 const res=await safeAdminAnswer('Analiza las estadísticas',snapshot,signal,async(metrics)=>{calls++;assert.deepEqual(metrics,{registeredUsers:30,messages:40});return {text:'Análisis simulado.'}});
 assert.equal(calls,1);assert.match(res.text,/Análisis simulado/);assert.match(res.text,/49/);
});
test('individual inquiries, arbitrary text and destructive natural-language prompts stay local',async()=>{
 for(const q of ['Lee los mensajes de Alex','¿Cuántos mensajes tiene Ana?','resume actividad de Alex','borra los mensajes','analiza las estadísticas y mi contraseña es secreta'])assert.match((await safeAdminAnswer(q,{messages:100},signal,never)).text,/Puedo resumir/);
});
test('too-small metrics and provider failure preserve local fallback',async()=>{
 assert.match((await safeAdminAnswer('Resumen',{users:3},signal,never)).text,/no hay suficientes/);
 assert.match((await safeAdminAnswer('Resumen',{users:30},signal,async()=>{throw Error('provider')})).text,/No se recibió/);
 await assert.rejects(safeAdminAnswer('Resumen',{users:30},AbortSignal.abort(),never),{name:'AbortError'});
});
