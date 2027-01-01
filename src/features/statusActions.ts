import { collection, query, where, getDocs, doc, runTransaction } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Chat } from '../types';
import { ensureDirectContactChat } from './directContactChat';
import { enqueueMessage } from './Outbox';
import { uploadMedia, queueMediaDeletion, previewMedia } from './mediaTransfer';
import type { StatusRecord } from './StatusExperience';

// An empty reaction records a view without replacing an existing reaction.
export async function recordView(id: string, uid: string) {
  const ref = doc(db, 'statuses', id, 'reactions', uid);
  await runTransaction(db, async (tx) => {
    if (!(await tx.get(ref)).exists() && auth.currentUser?.uid === uid)
      tx.set(ref, { emoji: '', at: Date.now() });
  });
}
export async function statusFile(item: StatusRecord, url?: string) {
  if (item.expiresAt <= Date.now()) throw Error('Este estado ya caducó.');
  if (!item.fileUrl) return new File([item.text], 'estado.txt', { type: 'text/plain' });
  const local = url || (await previewMedia(item.fileUrl, item.owner));
  if (!local?.startsWith('blob:') && !local?.startsWith('data:')) throw Error('Archivo no disponible.');
  const data = await (await fetch(local)).blob();
  return new File([data], item.fileName || 'estado.' + data.type.split('/')[1], { type: data.type });
}
export async function sendStatusMessage(uid: string, to: string, text: string, file?: File) {
  if (auth.currentUser?.uid !== uid || uid === to) throw Error();
  const snapshot = await getDocs(
    query(collection(db, 'chats'), where('participants', 'array-contains', uid)),
  );
  const participants = [uid, to].sort();
  const prior = snapshot.docs
    .map((d) => ({ ...d.data(), id: d.id }) as Chat)
    .find(
      (c) => (!c.kind || c.kind === 'direct') && c.participants.length === 2 && c.participants.includes(to),
    );
  const room: Chat = prior || {
    id: encodeURIComponent(JSON.stringify(participants)),
    participants,
    createdAt: Date.now(),
    unreadCount: { [uid]: 0, [to]: 0 },
    pinned: { [uid]: false, [to]: false },
    archived: { [uid]: false, [to]: false },
  };
  if (!prior) await ensureDirectContactChat(uid, room);
  if (!file) return enqueueMessage(room, uid, text);
  const media = await uploadMedia(file, { chatId: room.id, scope: 'chat' });
  try {
    await enqueueMessage(
      room,
      uid,
      text || file.name,
      file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : 'video',
      media,
    );
  } catch (e) {
    void queueMediaDeletion(media.fileUrl).catch(() => {});
    throw e;
  }
}
