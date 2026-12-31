import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { UserProfile, Chat } from '../src/types';
import {
  callMatch,
  selectablePeople,
  temporaryRoom,
  frequentIds,
  recentRecipients,
  phoneHistory,
  validatePlan,
  callLink,
  localMinute,
} from '../src/features/callDirectoryModel';

test('mobile directory uses known, available people and matches formatted numbers and accents', () => {
  const profiles = ['self', 'one', 'two', 'three', 'four', 'five'].map((uid) => ({
    uid,
    moderationRemoved: uid === 'four',
  })) as UserProfile[];
  const chats = [
    { kind: 'direct', participants: ['self', 'two'] },
    { kind: 'group', participants: ['self', 'five'] },
  ] as Chat[];
  assert.deepEqual(
    selectablePeople('self', profiles, ['self', 'one', 'three', 'four'], ['three'], chats).map((p) => p.uid),
    ['one', 'two'],
  );
  assert(callMatch('jose', 'José'));
  assert(callMatch('@nex', 'nombre', 'nexus'));
  assert(callMatch('+1 234', 'nombre', '', '+1 (234)'));
  assert(!callMatch('a234', 'nombre', '', '234'));
});

test('different temporary groups cannot be redialled as the same group', () => {
  const users = ['self', 'one', 'two'];
  const rows = [users, [...users].reverse(), ['self', 'one', 'three'], ['self', 'two'], ['self', 'one']].map(
    (participantIds, i) => ({
      id: String(i),
      participantIds,
      startedAt: 120000 - i,
      mode: i === 4 ? 'file' : 'audio',
      title: 'Grupo',
    }),
  );
  const history = phoneHistory(rows, [], [], 'self');
  assert.deepEqual(
    history.map((b) => b.calls.length),
    [2, 1, 1],
  );
  assert.equal(history[0].calls[0], rows[0]);
  assert.deepEqual(frequentIds(rows, 'self'), ['two']);
  assert.deepEqual(temporaryRoom('self', [...users, 'two'], 'Grupo').participants, users);
  assert.throws(() => temporaryRoom('self', ['a', 'b', 'c', 'd', 'e', 'f'], 'Grupo'));
});

test('planning respects local time and invite expiry, and only opens local call links', () => {
  const now = new Date(2026, 6, 1, 12, 30).getTime();
  assert.equal(new Date(localMinute(now)).getTime(), now);
  validatePlan(now + 23 * 3600000, now);
  for (const when of [NaN, now, now - 1, now + 23 * 3600000 + 1])
    assert.throws(() => validatePlan(when, now));
  const origin = 'https://example.org';
  assert.equal(callLink(origin + '/?call=ab-1&extra=0', origin), origin + '/?call=ab-1');
  assert.equal(callLink('https://example.net/?call=id', origin), '');
  assert.equal(callLink(origin + '/?call=a/b', origin), '');
});

test('link picker lists recent chats once, skipping frequent, unavailable and expired targets', () => {
  const people = ['one', 'two', 'three'].map((uid) => ({ uid })) as UserProfile[];
  const chat = (id: string, timestamp: number, expiresAt?: number, kind = 'direct') =>
    ({ id, kind, participants: ['me', id], lastMessage: { timestamp, expiresAt } }) as Chat;
  const chats = [
    chat('two', 1),
    chat('one', 7),
    chat('two', 6),
    chat('three', 5, 100),
    chat('missing', 9),
    chat('team', 4, 200, 'group'),
  ];
  assert.deepEqual(recentRecipients(chats, 'me', people, [people[0]], 100), ['p:two', 'g:team']);
});
