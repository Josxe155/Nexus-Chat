import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settingsLinks,matchesSetting,settingsAliases} from '../src/features/phoneSettingsSearch';
const ids=(text:string)=>settingsLinks.filter(([, ...fields])=>matchesSetting(text,...fields)).map(([id])=>id);
test('Filtra rutas por varias palabras en cualquier orden',()=>{
 assert.deepEqual(ids('  APLICACION  icono  '),['appIcon']);
 assert.deepEqual(ids('privacidad desconocidos'),['callPrivacy']);
 assert.deepEqual(ids('fondo pantalla'),['background']);
 assert.deepEqual(ids('inexistente'),[]);
});
test('Los controles integrados se buscan por su sección',()=>{
 assert.ok(matchesSetting('confirmaciones lectura',settingsAliases.privacy));
 assert.ok(matchesSetting('tamaño fuente',settingsAliases.chats));
 assert.ok(!matchesSetting('tamano',settingsAliases.chats));
});
test('Los resultados no repiten una ruta',()=>{
 assert.equal(new Set(ids('')).size,settingsLinks.length);
});
