import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const read=relative=>JSON.parse(fs.readFileSync(fileURLToPath(new URL(relative,import.meta.url)),'utf8'));
const base=read('./web-base.json'),source=read('../src/webVersion.json'),release=read('../dist/release.json');
assert.match(base.commit,/^[a-f0-9]{40}$/);
assert.equal(source.version,base.version,'El código web debe coincidir con la versión fijada.');
assert.equal(release.version,base.version,'La compilación debe contener la versión web fijada.');
console.log('Base web verificada: '+base.version+' ('+base.commit.slice(0,7)+')');
