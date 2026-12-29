import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inboxTime, badgeText, searchKey} from '../src/features/phoneInboxModel';

const local=(day:number,hour=12,minute=0)=>new Date(2026,2,day,hour,minute).getTime();

test('La bandeja separa hoy, ayer, la última semana y fechas anteriores',()=>{
 const now=local(10);
 assert.equal(inboxTime(local(10,0,5),now),'00:05');
 assert.equal(inboxTime(local(9,23,59),now),'Ayer');
 assert.equal(inboxTime(local(8),now),'domingo');
 assert.equal(inboxTime(local(4),now),'miércoles');
 assert.equal(inboxTime(local(3),now),'03/03/26');
 assert.equal(inboxTime(NaN,now),'');
});

test('Los días se calculan según la fecha local incluso al cambiar la hora',()=>{
 assert.equal(inboxTime(local(7,23,59),local(9,0,1)),'sábado');
 assert.equal(inboxTime(local(8,0,5),local(9,23,55)),'Ayer');
});

test('Se encuentran nombres con tildes sin confundir la ñ con una n',()=>{
 assert.equal(searchKey(' MARÍA '),searchKey('maria'));
 assert.equal(searchKey('Güemes'),searchKey('guemes'));
 assert.notEqual(searchKey('Peña'),searchKey('Pena'));
});

test('El contador mantiene su tamaño con cantidades grandes',()=>{
 assert.equal(badgeText(1),'1');
 assert.equal(badgeText(99),'99');
 assert.equal(badgeText(1200),'99+');
});
