export type Turn = { role: 'user' | 'assistant'; content: string; assetId?: string; topic?: string };
export type Lifetime = 'exit' | 'hour' | 'tab';
export function readTurns(value: string): Turn[] {
  try {
    const data = JSON.parse(value);
    return Array.isArray(data)
      ? data
          .filter(
            (t) =>
              t &&
              ['user', 'assistant'].includes(t.role) &&
              typeof t.content === 'string' &&
              (!t.topic || typeof t.topic === 'string'),
          )
          .slice(-100)
      : [];
  } catch {
    return [];
  }
}
export function activeThread(turns: Turn[], topic: string) {
  return turns.filter((t) => (t.topic || '') === topic);
}
export function threadList(turns: Turn[]) {
  const titles = new Map<string, string>();
  for (const item of turns) {
    const key = item.topic || '';
    if (!titles.has(key)) titles.set(key, item.content.slice(0, 80));
  }
  return [...titles].map(([id, title]) => ({ id, title })).reverse();
}
export function threadMessages(turns: Turn[], topic: string) {
  return activeThread(turns, topic)
    .slice(-20)
    .map(({ role, content }) => ({ role, content }));
}
export function greeting(hour: number) {
  return hour < 6 || hour >= 19 ? 'Buenas noches' : hour < 12 ? 'Buenos días' : 'Buenas tardes';
}
export function temporaryLabel(mode: Lifetime) {
  return mode === 'hour'
    ? 'Se borrará una hora después de salir o al recargar.'
    : mode === 'tab'
      ? 'Se conserva en memoria hasta recargar o cerrar la pestaña.'
      : 'Los mensajes se eliminarán al salir.';
}
// Temporary conversations never enter localStorage, sessionStorage or the regular history.
export function memoryChat() {
  let current: { uid: string; turns: Turn[]; expires: number } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    clearTimeout(timer);
    current = undefined;
  };
  return {
    clear,
    save(uid: string, turns: Turn[], mode: Lifetime, now = Date.now()) {
      clear();
      if (mode === 'exit' || !turns.length) return;
      current = { uid, turns: turns.slice(-100), expires: mode === 'hour' ? now + 3600000 : Infinity };
      if (mode === 'hour') timer = setTimeout(clear, 3600000);
    },
    read(uid: string, now = Date.now()) {
      if (current && (uid !== current.uid || now >= current.expires)) clear();
      return current?.turns || [];
    },
  };
}
