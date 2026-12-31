import test from 'node:test';
import assert from 'node:assert/strict';
import {statusAudience,revokedRecipients} from '../src/features/statusRecipients';

const base={contactIds:['yo','a','b','c','b'],blockedIds:['c'],statusAudience:'contacts',statusExcluded:['b'],statusIncluded:['b','c','d']};
test('Los estados excluyen al autor, duplicados, bloqueados y personas ajenas a los contactos',()=>{
  assert.deepEqual(statusAudience(base,'yo'),['a','b']);
  assert.deepEqual(statusAudience({...base,statusAudience:'only'},'yo'),['b']);
  assert.deepEqual(statusAudience({...base,statusAudience:'except'},'yo'),['a']);
  assert.deepEqual(statusAudience({...base,statusAudience:'unknown'},'yo'),[]);
  assert.equal(statusAudience({...base,contactIds:Array.from({length:505},(_,i)=>String(i))}).length,500);
});
test('Agregar o desbloquear contactos no amplía el público de un estado anterior',()=>{
  assert.deepEqual(revokedRecipients(['a'],['a','b']),[]);
  assert.deepEqual(revokedRecipients(['a','b'],['a','c']),['b']);
  assert.deepEqual(revokedRecipients([],['a']),[]);
});
