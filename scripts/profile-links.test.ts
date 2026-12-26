import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalUsername,usernameProfileURL,parseUsernameProfilePath,isUsernameProfilePath} from '../src/features/profileLinks';
test('enlaces de usuario usan el origen real, sin dominios externos',()=>{
 assert.equal(usernameProfileURL('@Demo_1','https://nexus-chat-nc.web.app'),'https://nexus-chat-nc.web.app/u/demo_1');
 assert.equal(usernameProfileURL('a.b','https://preview.example.test:8443/demo'),'https://preview.example.test:8443/u/a.b');
 assert.equal(usernameProfileURL('...','https://example.test'),'https://example.test/u/...');
});
test('validación igual al índice de usuario',()=>{
 for(const handle of ['ab','a'.repeat(33),'a/b','../abc','a b','ñabc','a@abc','https://otro.example'])assert.equal(canonicalUsername(handle),null);
 assert.equal(canonicalUsername(' A_B '),'a_b');assert.equal(canonicalUsername('a'.repeat(32)),'a'.repeat(32));
});
test('reconoce solo rutas de perfil y nunca interpretación de URL externa',()=>{
 for(const input of ['/u/abc/def','/u/%2Fabc','/u/@abc','/u/a%20bc','/u/%ff','/u/ab','/u','/contact/abc','/u/'])assert.equal(parseUsernameProfilePath(input),null,input);
 assert.equal(parseUsernameProfilePath('/u/DEMO_1'),'demo_1');
 assert.equal(parseUsernameProfilePath('/u/demo_1/'),'demo_1');
 assert.ok(isUsernameProfilePath('/u/garbage'));assert.ok(!isUsernameProfilePath('/user/garbage'));
});
