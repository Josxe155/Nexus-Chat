import {test} from 'node:test';
import assert from 'node:assert/strict';
import {personalContacts,frequentContacts,validateGroupDraft,contactActionError} from '../src/features/contactMenuModel.ts';
import {calendarEvent} from '../src/features/calendarEvent.ts';
const user:any={uid:'owner',nombre:'Dueño',privacy:{contactIds:['a','b']}},people:any[]=[{uid:'owner',nombre:'Dueño',username:'owner'},{uid:'a',nombre:'José real',username:'jose'},{uid:'b',nombre:'Ana',username:'ana'},{uid:'stranger',nombre:'Desconocido',username:'unknown'}],names={a:{first:'José',last:'Tío'}};
test('la agenda solo muestra contactos personales, usa alias y ordena sin incluir al propietario',()=>{assert.deepEqual(personalContacts(user,people,names).map(p=>p.nombre),['Ana','José Tío']);assert.equal(personalContacts(user,people,names,'jose tio')[0].uid,'a');assert.equal(personalContacts(user,people,names,'Desconocido').length,0)});
test('la búsqueda incluye el número privado de Nexus, limpiando puntuación sin consultar otros usuarios',()=>{assert.equal(personalContacts(user,people,names,'+593 (99)',{a:'+593991234567'})[0].uid,'a');assert.equal(personalContacts(user,people,names,'+593 (99)',{}).length,0)});
test('los frecuentes proceden de conversaciones directas reales, sin inventar personas',()=>{const contacts=personalContacts(user,people,names),chats:any[]=[{kind:'group',participants:['owner','b'],lastMessage:{timestamp:999}},{participants:['owner','a'],lastMessage:{timestamp:1}}];assert.deepEqual(frequentContacts(contacts,chats,'owner').map(p=>p.uid),['a'])});
test('un grupo admite comenzar sin invitados, deduplica miembros y valida nombre y capacidad',()=>{assert.deepEqual(validateGroupDraft('Mi grupo',['owner','a','a'],'owner'),{title:'Mi grupo',members:['a']});assert.equal(validateGroupDraft('Grupo',[],'owner').members.length,0);assert.throws(()=>validateGroupDraft('',[],'owner'));assert.throws(()=>validateGroupDraft('x'.repeat(101),[],'owner'));assert.throws(()=>validateGroupDraft('Grupo',Array.from({length:100},(_,i)=>'u'+i),'owner'))});
const event={id:'test-id',name:'Mañana **sí** hay clase',description:'Comillas " y apóstrofes \'\nLínea, con; signos',start:2000000,end:5600000,now:1000000,organizer:'Persona de prueba'};
test('el calendario conserva texto y símbolos, escapa líneas y añade recordatorio y organizador',()=>{const content=calendarEvent(event);assert.ok(content.includes('SUMMARY:Mañana **sí** hay clase'));assert.ok(content.includes('DESCRIPTION:Comillas " y apóstrofes \'\\nLínea\\, con\\; signos'));assert.ok(content.includes('TRIGGER:-PT1H'));assert.ok(content.includes('X-NEXUS-ORGANIZER:Persona de prueba'));assert.ok(!content.includes('mailto:'))});
test('rechaza fechas inválidas e impide inyectar propiedades mediante saltos de línea',()=>{for(const start of [NaN,0,999999])assert.throws(()=>calendarEvent({...event,start}));assert.throws(()=>calendarEvent({...event,end:event.start}));const content=calendarEvent({...event,description:'texto\rBEGIN:OTRO\nEND:OTRO'});assert.ok(!content.includes('\r\nBEGIN:OTRO'));assert.ok(content.includes('texto\\nBEGIN:OTRO\\nEND:OTRO'))});
test('las líneas de calendario respetan 75 bytes UTF-8 y se pueden recomponer sin perder emojis',()=>{const name='🎉'.repeat(29),content=calendarEvent({...event,name});for(const line of content.split('\r\n'))assert.ok(new TextEncoder().encode(line).length<=75);assert.ok(content.replace(/\r\n /g,'').includes('SUMMARY:'+name))});

test('los errores de red y permisos muestran un aviso propio sin detalles internos',()=>{assert.equal(contactActionError(Object.assign(Error('provider-detail'),{code:'permission-denied'}),'Aviso propio'),'Aviso propio');assert.equal(contactActionError(new TypeError('internal-error'),'Aviso propio'),'Aviso propio');assert.equal(contactActionError(Error('Revisa el nombre.'),'Aviso propio'),'Revisa el nombre.');});
test('eventos con enlace seguro y recordatorio opcional',()=>{
 const data={id:'reunion',name:'Café',start:5000,end:9000,now:0,description:''};
 const file=calendarEvent({...data,link:'https://example.org/meet?a=b',remind:false});
 assert.match(file,/URL:https:\/\/example.org\/meet\?a=b\r\n/);
 assert.doesNotMatch(file,/VALARM/);
 assert.match(calendarEvent(data),/TRIGGER:-PT1H/);
 for(const link of ['http://example.org','https://name:pass@example.org','https://x/\r\nBEGIN:VALARM','javascript:alert(0)','https://'])assert.throws(()=>calendarEvent({...data,link}),/enlace/);
});
