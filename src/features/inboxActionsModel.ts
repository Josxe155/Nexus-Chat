export const periods = [
  ['8 horas', 8 * 3600000],
  ['1 semana', 7 * 86400000],
  ['Siempre', Number.MAX_SAFE_INTEGER],
] as const;
export function muteDeadline(index: number, now: number) {
  const duration = periods[index]?.[1];
  if (!duration) throw Error('Elige una duración.');
  return Math.min(now + duration, Number.MAX_SAFE_INTEGER);
}
export const mediaNames = {
  image: 'Fotos',
  video: 'Videos',
  audio: 'Audio',
  document: 'Documentos',
  sticker: 'Stickers',
  'video-note': 'Mensajes de video',
};
export type MediaType = keyof typeof mediaNames;
export type Entry = { id: string; type: string; size: number; starred: boolean };
export function chooseEntries(items: Entry[], media: MediaType[] | null, includeStars: boolean) {
  return items.filter(
    (item) => (includeStars || !item.starred) && (!media || media.includes(item.type as MediaType)),
  );
}
export type ChatList = { id: string; name: string; chats: string[] };
export function updateLists(
  lists: ChatList[],
  chatId: string,
  changes: Record<string, boolean>,
  added?: ChatList,
) {
  if (added && lists.some((l) => l.name.trim().toLocaleLowerCase() === added.name.toLocaleLowerCase()))
    throw Error('Ya existe una lista con ese nombre.');
  for (const id of Object.keys(changes))
    if (!lists.some((l) => l.id === id)) throw Error('Tus listas cambiaron. Vuelve a abrir el selector.');
  const result = lists.map((l) =>
    Object.hasOwn(changes, l.id)
      ? {
          ...l,
          chats: changes[l.id] ? [...new Set([...l.chats, chatId])] : l.chats.filter((id) => id !== chatId),
        }
      : l,
  );
  return added ? [...result, added] : result;
}
