import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Chat } from '../src/types';
import { canMentionGroup, statusAudience } from '../src/features/statusRecipients';
import { full, resizeRect } from '../src/features/statusCanvas';

test('Un grupo mencionado no puede ampliar el público ni eludir un bloqueo', () => {
  const chat = { kind: 'group', participants: ['yo', 'a', 'b'] } as Chat;
  const audience = statusAudience(
    {
      contactIds: ['a', 'b'],
      blockedIds: ['b'],
      statusAudience: 'contacts',
      statusIncluded: [],
      statusExcluded: [],
    },
    'yo',
  );
  assert.equal(canMentionGroup(chat, 'yo', audience), false);
  assert.equal(canMentionGroup(chat, 'yo', ['a', 'b']), true);
  assert.equal(canMentionGroup(chat, 'otro', ['yo', 'a', 'b']), false);
  assert.equal(canMentionGroup({ ...chat, sendPolicy: 'admins' }, 'yo', ['a', 'b']), false);
  assert.equal(canMentionGroup({ ...chat, admins: ['yo'], sendPolicy: 'admins' }, 'yo', ['a', 'b']), true);
});

test('Las cuatro esquinas de recorte se mantienen dentro de la foto', () => {
  for (const corner of ['tl', 'tr', 'bl', 'br']) {
    for (const x of [-2, 2])
      for (const y of [-2, 2]) {
        const r = resizeRect(full, x, y, corner);
        assert.ok(r.w >= 0.119 && r.h >= 0.119);
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 && r.y + r.h <= 1);
      }
  }
});

test('Desplazar un recorte conserva sus dimensiones', () => {
  const r = resizeRect(full, -0.25, -0.5, 'br');
  assert.deepEqual(resizeRect(r, 1, 1, ''), { x: 0.25, y: 0.5, w: 0.75, h: 0.5 });
});
