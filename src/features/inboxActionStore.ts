import {
  collection,
  doc,
  getDocsFromServer,
  limit,
  orderBy,
  runTransaction,
  startAfter,
  where,
  type QueryDocumentSnapshot,
  type QueryConstraint,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Chat, Message } from '../types';
import { flagId, visibleMessage, type ConversationState, type MessageFlag } from './PersonalState';
import { liveMessages } from './liveMessages';
import { updateLists, type Entry, type ChatList } from './inboxActionsModel';
import { uuid } from './uuid';

export function checkAccount(uid: string) {
  if (auth.currentUser?.uid !== uid) throw Error('La sesión cambió. Vuelve a abrir el chat.');
}
export async function saveLists(
  uid: string,
  id: string,
  changes: Record<string, boolean>,
  favorite: boolean | undefined,
  name: string,
) {
  const listsRef = doc(db, 'users', uid, 'private', 'chat-lists');
  const added = name ? { name, id: uuid(), chats: [id] } : undefined;
  await runTransaction(db, async (tx) => {
    checkAccount(uid);
    if (added || Object.keys(changes).length) {
      const saved = (await tx.get(listsRef)).data()?.lists || [];
      tx.set(listsRef, { lists: updateLists(saved as ChatList[], id, changes, added) }, { merge: true });
    }
    checkAccount(uid);
    if (favorite !== undefined)
      tx.set(doc(db, 'users', uid, 'conversations', id), { favorite }, { merge: true });
  });
}
// Only retain identifiers and metadata. Never cache message bodies or download attachments.
export async function reviewEntries(
  uid: string,
  chat: Chat,
  state: ConversationState,
  flags: Record<string, MessageFlag>,
  signal: AbortSignal,
) {
  const items: Entry[] = [];
  let cursor: QueryDocumentSnapshot | undefined;
  const cutoff = Date.now();
  for (;;) {
    signal.throwIfAborted();
    checkAccount(uid);
    const terms: QueryConstraint[] = [
      where('timestamp', '>=', Math.max(chat.historyStartsAt?.[uid] || 0, (state?.clearedAt || 0) + 1)),
      where('timestamp', '<=', cutoff),
      orderBy('timestamp', 'asc'),
      limit(200),
    ];
    if (cursor) terms.push(startAfter(cursor));
    const page = await getDocsFromServer(
      liveMessages(collection(db, 'chats', chat.id, 'messages'), ...terms),
    );
    signal.throwIfAborted();
    checkAccount(uid);
    for (const snap of page.docs) {
      const m = { ...snap.data(), id: snap.id, chatId: chat.id } as Message;
      if (!visibleMessage(m, state, flags) || m.deletedAt) continue;
      items.push({
        id: m.id,
        type: m.type,
        size: Math.max(0, Number(m.fileSize) || 0),
        starred: !!flags[flagId(chat.id, m.id)]?.starred,
      });
    }
    if (page.size < 200) return items;
    cursor = page.docs[page.size - 1];
  }
}
export async function clearSelected(
  uid: string,
  chatId: string,
  items: Entry[],
  includeStars: boolean,
  allTypes: boolean,
) {
  // A transaction rechecks each flag so a concurrent star on another device is preserved.
  for (let i = 0; i < items.length; i += 100) {
    const chunk = items.slice(i, i + 100);
    await runTransaction(db, async (tx) => {
      checkAccount(uid);
      const refs = chunk.map((item) => doc(db, 'users', uid, 'messageFlags', flagId(chatId, item.id)));
      const flags = await Promise.all(refs.map((ref) => tx.get(ref)));
      const room = doc(db, 'chats', chatId);
      const last =
        allTypes && i + chunk.length === items.length ? (await tx.get(room)).data()?.lastMessage?.id : null;
      if (last && items.some((item) => item.id === last)) {
        tx.update(room, { ['unreadCount.' + uid]: 0 });
        tx.set(doc(db, 'users', uid, 'conversations', chatId), { unread: false }, { merge: true });
      }
      checkAccount(uid);
      flags.forEach((snap, k) => {
        const flag = snap.data();
        if (flag?.hidden || (!includeStars && flag?.starred)) return;
        tx.set(
          refs[k],
          { chatId, messageId: chunk[k].id, hidden: true, starred: false, updatedAt: Date.now() },
          { merge: true },
        );
      });
    });
  }
}
