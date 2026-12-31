import type {Chat, Message, UserProfile} from '../types';

type Room = Pick<Chat, 'kind' | 'participants' | 'lastMessage'>;

// Opening an editor or a direct conversation is not a message. Older clients
// created empty rooms, so apply this policy to existing documents as well.
export function belongsInInbox(chat: Room, pendingHere: boolean) {
  return chat.kind === 'group' || chat.kind === 'channel' ||
    chat.participants.length === 1 || !!chat.lastMessage || pendingHere;
}

export function unknownSender(
  chat: Room,
  owner: Pick<UserProfile, 'uid' | 'privacy'>,
  messages: ReadonlyArray<Pick<Message, 'senderId' | 'localState'>>,
) {
  if (chat.kind === 'group' || chat.kind === 'channel' ||
      chat.participants.length !== 2 || !chat.participants.includes(owner.uid)) return;
  const peer = chat.participants.find(id => id !== owner.uid);
  if (!peer || owner.privacy?.contactIds?.includes(peer) || owner.privacy?.blockedIds?.includes(peer)) return;
  return messages.some(message => message.senderId === peer && !message.localState) ? peer : undefined;
}
