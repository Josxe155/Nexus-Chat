import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Chat, Message, UserProfile } from '../src/types';
import { groupAccess, groupRoster, eligibleMedia, formatDescription } from '../src/features/groupInfoModel';
import { archiveName } from '../src/features/groupArchive';

const group = {
  kind: 'group', participants: ['a', 'b', 'a'], admins: ['a', 'x'], aliases: { a: 'Guía' },
} as Chat;

test('Los permisos exigen pertenecer al grupo incluso con una lista de admins desactualizada', () => {
  assert.equal(groupAccess(group, 'a').admin, true);
  assert.equal(groupAccess(group, 'b').edit, false);
  const open = { ...group, membersCanEdit: true, membersCanAdd: true };
  assert.deepEqual(groupAccess(open, 'b'), { member: true, edit: true, add: true, admin: false });
  assert.deepEqual(groupAccess(open, 'x'), { member: false, edit: false, add: false, admin: false });
});

test('La lista prioriza al usuario y filtra por nombre guardado, número o etiqueta', () => {
  const roster = (query: string) => groupRoster(group, { uid: 'b' } as UserProfile, [],
    { a: { first: 'Árbol', last: '' } }, { a: '123' }, query);
  assert.deepEqual(roster('').map(m => m.label), ['Tú', 'Árbol']);
  for (const term of ['arbol', 'GUIA', '123']) assert.deepEqual(roster(term).map(m => m.id), ['a']);
  assert.deepEqual(roster('otro'), []);
});

test('El formato de descripción se puede aplicar y deshacer', () => {
  const sample = 'Uno\nDos';
  for (const style of ['bold', 'italic', 'list', 'number'] as const) {
    const edited = formatDescription(sample, 0, sample.length, style);
    assert.notEqual(edited.value, sample);
    assert.equal(formatDescription(edited.value, edited.start, edited.end, style).value, sample);
  }
});

test('Los adjuntos eliminados, vencidos y efímeros quedan fuera del ZIP', () => {
  const image = { type: 'image' } as Message;
  assert.equal(eligibleMedia(image), true);
  assert.equal(eligibleMedia({ ...image, expiresAt: 10 }, 10), false);
  assert.equal(eligibleMedia({ ...image, deletedAt: 1 }), false);
  assert.equal(eligibleMedia({ ...image, viewOnce: true }), false);
  assert.equal(eligibleMedia({ ...image, type: 'audio', fileName: 'nota-unica-01' }), false);
  assert.equal(archiveName({ ...image, fileName: '../foto.png' }, 0), 'archivos/0001-.._foto.png');
});
