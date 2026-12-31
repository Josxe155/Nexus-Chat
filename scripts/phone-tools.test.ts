import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarURL,phoneTargets,safeProfileLink,strictPatch} from '../src/features/phoneTools.ts';
import type {Chat} from '../src/types';
import type {PrivacyOptions} from '../src/features/privacy';

test('La difusión excluye al remitente, bloqueados y conversaciones restringidas',()=>{
 const chats=[{participants:['a','c'],id:'legacy'},{kind:'group',participants:['a','d'],id:'group'}] as Chat[];
 const allowed=phoneTargets('a',chats,['b'],(_,id)=>['legacy','group',encodeURIComponent(JSON.stringify(['a','e']))].includes(id));
 assert.deepEqual(['','a','b','c','d','e'].filter(allowed),['d']);
});
test('Los enlaces de perfil requieren HTTPS y excluyen credenciales',()=>{
 for(const value of ['http://example.org','https://user:pass@example.org','javascript:void(0)','/ruta','https://example.org/'+'a'.repeat(500)])assert.equal(safeProfileLink(value),'');
 assert.equal(safeProfileLink(' https://example.org '),'https://example.org/');
});
test('Los ajustes estrictos preservan las audiencias más restringidas',()=>{
 const previous={photoAudience:'nobody',groupAudience:'except',infoAudience:'everyone',readReceipts:true} as PrivacyOptions;
 const patch=strictPatch(previous);
 assert.deepEqual(patch,{infoAudience:'contacts',lastSeenAudience:'nobody',onlineAudience:'lastSeen',readReceipts:false,relayCalls:true,silenceUnknown:true});
 assert.deepEqual(strictPatch({...previous,...patch}),{});
});
test('El calendario conserva fechas UTC y codifica los campos por separado',()=>{
 const event={name:'Reunión & café',start:0,end:3600000,description:'Aviso',place:'Sala #1',link:'https://example.org/?a=1&b=2'};
 const google=new URL(calendarURL('google',event)),outlook=new URL(calendarURL('outlook',event));
 assert.equal(google.searchParams.get('dates'),'19700101T000000Z/19700101T010000Z');
 assert.equal(google.searchParams.get('text'),event.name);
 assert.equal(outlook.searchParams.get('body'),'Aviso\n'+event.link);
 assert.equal(outlook.searchParams.get('location'),event.place);
 assert.equal(outlook.searchParams.get('enddt'),'1970-01-01T01:00:00.000Z');
 for(const end of [0,-10,NaN])assert.throws(()=>calendarURL('google',{...event,end}));
});

test('el perfil omite las dos redes retiradas y conserva los demás enlaces HTTPS',()=>{
 for(const host of ['facebook.com','M.Facebook.com','fb.me','fb.com','www.instagram.com','Instagram.com.','instagr.am','ig.me']){
  assert.equal(safeProfileLink('https://'+host+'/persona'),'');
 }
 for(const host of ['example.org','notinstagram.com','facebook.com.example.org']){
  assert.equal(safeProfileLink('https://'+host+'/perfil'),'https://'+host+'/perfil');
 }
});
