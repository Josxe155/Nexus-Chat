import type { Chat, UserProfile } from '../types';
import { searchKey } from './phoneInboxModel';
import { groupCallHistory, type CallRecord } from './callHistoryModel';

export const maxGuests = 5;
export type Mode = 'audio' | 'video';
export type Plan = {
  id: string;
  title: string;
  mode: Mode;
  when: number;
  url: string;
  expires?: number;
  chatId?: string;
};
export function callMatch(text: string, name: string, username = '', number = '') {
  const q = searchKey(text).replace(/^@/, '');
  if (!q || searchKey(name).includes(q) || searchKey(username).includes(q)) return true;
  const digits = q.replace(/\D/g, '');
  return !!digits && /^[+\d(). -]+$/.test(q) && number.replace(/\D/g, '').includes(digits);
}
export function selectablePeople(
  uid: string,
  people: UserProfile[],
  contacts: string[],
  blocked: string[],
  chats: Chat[],
) {
  const known = new Set([
    ...contacts,
    ...chats.filter((c) => !c.kind || c.kind === 'direct').flatMap((c) => c.participants),
  ]);
  return people.filter(
    (p) => p.uid !== uid && known.has(p.uid) && !blocked.includes(p.uid) && !p.moderationRemoved,
  );
}
export function frequentIds(calls: CallRecord[], uid: string) {
  const score = new Map<string, number>();
  for (const c of calls) {
    if (c.mode === 'file' || !c.participantIds || c.participantIds.length !== 2) continue;
    const peer = c.participantIds.find((i) => i !== uid);
    if (peer) score.set(peer, (score.get(peer) || 0) + 1);
  }
  return [...score.keys()].sort((a, b) => score.get(b)! - score.get(a)!);
}
export function localMinute(t: number) {
  const d = new Date(t);
  return new Date(t - 60000 * d.getTimezoneOffset()).toISOString().slice(0, 16);
}
export function validatePlan(when: number, now: number) {
  if (!Number.isFinite(when) || when <= now || when > now + 23 * 3600000)
    throw Error('Elige una hora dentro de las próximas 23 horas.');
}
export function temporaryRoom(uid: string, others: string[], title: string): Chat {
  const participants = [...new Set([uid, ...others])];
  if (participants.length > maxGuests + 1) throw Error('Selecciona hasta cinco personas.');
  // Empty chatId keeps a one-off call separate from persisted group chats.
  return { id: '', kind: 'group', title, participants, createdAt: Date.now(), unreadCount: {} };
}
export function callLink(value: string, origin: string) {
  try {
    const url = new URL(value);
    const id = url.searchParams.get('call');
    if (url.origin !== origin || !id || !/^[\w-]+$/.test(id)) return '';
    return origin + '/?call=' + id;
  } catch {
    return '';
  }
}

export function phoneHistory(records: CallRecord[], chats: Chat[], users: UserProfile[], uid: string) {
  // Temporary groups have no chat ID. Use a stable participant set solely for grouping.
  const originals = new Map(records.map((r) => [r.id, r]));
  const keyed = records.map((r) =>
    !r.chatId && r.participantIds && r.participantIds.length > 2
      ? { ...r, chatId: 'temporary:' + JSON.stringify([...r.participantIds].sort()) }
      : r,
  );
  return groupCallHistory(keyed, chats, users, uid).map((bundle) => {
    const calls = bundle.calls.map((c) => originals.get(c.id)!);
    if (!bundle.chat && (calls[0].participantIds?.length || 0) > 2) {
      return { ...bundle, calls, person: undefined, photo: undefined, name: calls[0].title || 'Grupo' };
    }
    return { ...bundle, calls };
  });
}

export function recentRecipients(
  chats: Chat[],
  uid: string,
  people: UserProfile[],
  frequent: UserProfile[],
  now = Date.now(),
) {
  const eligible = new Set(people.map((p) => p.uid));
  for (const p of frequent) eligible.delete(p.uid);
  const byTarget = new Map<string, number>();
  for (const c of chats) {
    const last = c.lastMessage;
    if (!last || !c.participants.includes(uid) || (last.expiresAt && last.expiresAt <= now)) continue;
    let key: string;
    if (c.kind === 'group' && c.id) key = 'g:' + c.id;
    else if ((!c.kind || c.kind === 'direct') && c.participants.length === 2) {
      const other = c.participants.find((id) => id !== uid);
      if (!other || !eligible.has(other)) continue;
      key = 'p:' + other;
    } else continue;
    byTarget.set(key, Math.max(last.timestamp, byTarget.get(key) ?? 0));
  }
  return [...byTarget]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key]) => key);
}
