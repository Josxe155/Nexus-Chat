import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findReactions} from '../src/interface/reactions.ts';

test('el catálogo local busca por emoción y admite tildes',()=>{
 assert.deepEqual(findReactions(' CORAZON ').map(([id])=>id),['amor']);
 assert.equal(findReactions('sueño')[0][0],'sueno');
 assert.equal(findReactions('inexistente').length,0);
});

test('cada reacción incluye un GIF animado y una alternativa estática',()=>{
 const catalog=findReactions('');
 assert.equal(new Set(catalog.map(([id])=>id)).size,6);
 for(const [id] of catalog){
  const gif=readFileSync('public/reactions/'+id+'.gif');
  assert.equal(gif.subarray(0,6).toString(),'GIF89a');
  assert.ok(gif.includes('NETSCAPE2.0'));
  assert.equal(gif.at(-1),0x3b);
  const png=readFileSync('public/reactions/'+id+'.png');
  assert.equal(png.subarray(1,4).toString(),'PNG');
  assert.equal(png.readUInt32BE(16),gif.readUInt16LE(6));
  assert.equal(png.readUInt32BE(20),gif.readUInt16LE(8));
 }
});
