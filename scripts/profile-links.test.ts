import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalUsername,usernameProfilePath,usernameProfileURL,parseUsernameProfilePath,isUsernameProfilePath} from '../src/features/profileLinks';
test('enlaces de usuario /@ usan el origen real, sin dominios externos',()=>{
 assert.equal(usernameProfileURL('@Demo_1','https://nexus-chat-nc.web.app'),'https://nexus-chat-nc.web.app/@demo_1');
 assert.equal(usernameProfileURL('a.b','https://preview.example.test:8443/demo'),'https://preview.example.test:8443/@a.b');
 assert.equal(usernameProfileURL('...','https://example.test'),'https://example.test/@...');
 assert.equal(usernameProfilePath('Demo_1'),'/@demo_1');
 assert.equal(usernameProfileURL('a/b','https://example.test'),null);
});
test('validación igual al índice de usuario',()=>{
 for(const handle of ['ab','a'.repeat(33),'a/b','../abc','a b','ñabc','a@abc','https://otro.example'])assert.equal(canonicalUsername(handle),null);
 assert.equal(canonicalUsername(' A_B '),'a_b');assert.equal(canonicalUsername('a'.repeat(32)),'a'.repeat(32));
});
test('reconoce /@usuario y legacy /u/usuario y nunca interpreta URL externa',()=>{
 for(const input of ['/u/abc/def','/u/%2Fabc','/u/@abc','/u/a%20bc','/u/%ff','/u/ab','/u','/contact/abc','/u/','/@','/@a','/@@abc','/@%2fabc','/@abc/def','/@abc%3F','/@@abc','/@a%20bc','/@%ff','/https://other.example/@abc','//other.example/@abc'])assert.equal(parseUsernameProfilePath(input),null,input);
 for(const input of ['/@DEMO_1','/@demo_1/','/%40DEMO_1','/u/DEMO_1','/u/demo_1/'])assert.equal(parseUsernameProfilePath(input),'demo_1',input);
 assert.ok(isUsernameProfilePath('/u/garbage'));assert.ok(isUsernameProfilePath('/@garbage'));assert.ok(isUsernameProfilePath('/%40garbage'));
 for(const path of ['/','/dashboard.html','/users/abc','/user/garbage','/privacy','/assets/example.js'])assert.ok(!isUsernameProfilePath(path),path);
});
