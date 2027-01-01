import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeThread,
  readTurns,
  threadList,
  threadMessages,
  memoryChat,
  greeting,
  type Turn,
} from '../src/features/assistantThreads';

const turns: Turn[] = [
  { role: 'user', content: 'consulta anterior' },
  { topic: 'b', role: 'user', content: 'consulta nueva', assetId: 'local' },
];
test('El contexto de Nexus AI excluye otros chats, identificadores e imágenes locales', () => {
  assert.deepEqual(threadMessages(turns, 'b'), [{ role: 'user', content: 'consulta nueva' }]);
  assert.deepEqual(activeThread(turns, ''), [turns[0]]);
  assert.deepEqual(
    threadList(turns).map((t) => t.id),
    ['b', ''],
  );
  assert.deepEqual(threadMessages(turns, 'nuevo'), []);
});
test('Historial local tolerante a datos dañados y con límites de contexto', () => {
  assert.deepEqual(readTurns('{'), []);
  const entries = Array.from({ length: 110 }, (_, i) => ({ role: 'user', content: String(i) }));
  const history = readTurns(JSON.stringify([...entries, null, { role: 'system', content: 'x' }]));
  assert.equal(history.length, 100);
  assert.equal(threadMessages(history, '').length, 20);
  assert.equal(threadMessages(history, '')[0].content, '90');
});
test('El chat temporal se borra al salir, al expirar o al cambiar de cuenta', () => {
  const chat = memoryChat();
  chat.save('a', turns, 'exit');
  assert.deepEqual(chat.read('a'), []);
  chat.save('a', turns, 'hour', 0);
  assert.deepEqual(chat.read('a', 3599999), turns);
  assert.deepEqual(chat.read('a', 3600000), []);
  chat.save('a', turns, 'tab');
  assert.deepEqual(chat.read('b'), []);
  assert.deepEqual(chat.read('a'), []);
  chat.save('b', turns, 'tab');
  chat.clear();
  assert.deepEqual(chat.read('b'), []);
});
test('Saludo según hora local', () => {
  assert.deepEqual([5, 6, 12, 19].map(greeting), [
    'Buenas noches',
    'Buenos días',
    'Buenas tardes',
    'Buenas noches',
  ]);
});
