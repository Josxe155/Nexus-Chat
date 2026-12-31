import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geminiReportMetrics,validateGeminiReport} from '../src/dashboard/geminiReportMetrics';
test('only whitelisted aggregate buckets are transferred',()=>{
 const source={users:19,active:8,chats:42,messages:1234,groups:null,channels:10,statuses:0,reports:11,bytes:345678,days:[{label:'2026-12-31',count:32}],userEmail:'private@example.invalid',content:'PRIVATE'};
 assert.deepEqual(geminiReportMetrics(source),{registeredUsers:10,conversations:40,messages:1230,channels:10,reports:10});
});
test('small, precise, invalid and unbounded counts are omitted',()=>assert.deepEqual(geminiReportMetrics({users:9,active:Infinity,chats:10.5,messages:10000001,groups:'12',channels:-1,statuses:null,reports:0}),{}));
test('only a bounded non-empty report is accepted',()=>{assert.equal(validateGeminiReport('  Informe  '),'Informe');for(const invalid of ['',null,'x'.repeat(10001),{text:'fake'}])assert.throws(()=>validateGeminiReport(invalid));});
