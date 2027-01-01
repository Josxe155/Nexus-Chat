import type { Chat, Message, UserProfile } from '../types';
import { openMediaDB } from './mediaCache';
import { isOneTimeMedia } from './viewOnce';

export function groupAccess(chat: Chat, uid: string) {
  const member = chat.kind === 'group' && chat.participants.includes(uid);
  const admin = member && !!chat.admins?.includes(uid);
  return {
    member,
    admin,
    edit: member && (admin || chat.membersCanEdit === true),
    add: member && (admin || chat.membersCanAdd === true),
  };
}
const normalize = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function groupRoster(
  chat: Chat,
  user: UserProfile,
  users: UserProfile[],
  names: Record<string, { first: string; last: string }>,
  numbers: Record<string, string>,
  query: string,
) {
  const people = new Map(users.map((u) => [u.uid, u]));
  people.set(user.uid, user);
  const term = normalize(query.trim());
  return [...new Set(chat.participants)]
    .sort((a, b) => Number(b === user.uid) - Number(a === user.uid))
    .map((id) => {
      const me = id === user.uid,
        person = people.get(id),
        saved = names[id];
      const label = me
        ? 'Tú'
        : (saved && [saved.first, saved.last].filter(Boolean).join(' ')) || person?.nombre || 'Usuario Nexus';
      const number = me ? '' : numbers[id] || '',
        tag = chat.aliases?.[id] || '';
      return { id, me, person, label, number, tag, admin: !!chat.admins?.includes(id) };
    })
    .filter((m) => normalize([m.label, m.person?.username, m.number, m.tag].join(' ')).includes(term));
}
export function eligibleMedia(m: Message, now = Date.now()) {
  return (
    !m.deletedAt &&
    (!m.expiresAt || m.expiresAt > now) &&
    !isOneTimeMedia(m) &&
    ['image', 'video', 'audio', 'video-note', 'sticker', 'document'].includes(m.type)
  );
}
export async function groupBytes(uid: string, keys: Set<string>) {
  if (!keys.size) return 0;
  const db = await openMediaDB(uid);
  try {
    return await new Promise<number>((resolve, reject) => {
      let size = 0;
      const tx = db.transaction('files'),
        store = tx.objectStore('files');
      tx.onabort = tx.onerror = () => reject(Error());
      tx.oncomplete = () => resolve(size);
      for (const key of keys) {
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result instanceof Blob) size += req.result.size;
        };
      }
    });
  } finally {
    db.close();
  }
}

export type Style = 'bold' | 'italic' | 'link' | 'list' | 'number';
export function formatDescription(text: string, start: number, end: number, style: Style) {
  const fragment = text.slice(start, end);
  let inner = fragment,
    offset = 0,
    length = fragment.length;
  if (style === 'list' || style === 'number') {
    start = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
    const edge = text.indexOf('\n', end);
    end = edge < 0 ? text.length : edge;
    const lines = text.slice(start, end).split('\n');
    const remove = lines.every((line) => (style === 'list' ? line.startsWith('- ') : /^\d+\. /.test(line)));
    inner = lines
      .map(
        (line, i) =>
          (remove ? '' : style === 'list' ? '- ' : String(i + 1) + '. ') + line.replace(/^(?:- |\d+\. )/, ''),
      )
      .join('\n');
    length = inner.length;
  } else if (style === 'link') {
    if (/^https?:\/\//i.test(fragment)) return { value: text, start, end };
    inner = 'https://' + fragment;
    offset = 8;
  } else {
    const mark = style === 'bold' ? '*' : '_';
    if (start > 0 && text[start - 1] === mark && text[end] === mark) {
      start--;
      end++;
    } else {
      inner = mark + fragment + mark;
      offset = 1;
    }
  }
  const value = text.slice(0, start) + inner + text.slice(end);
  return { value, start: start + offset, end: start + offset + length };
}
