type Audience = {
  contactIds: string[];
  blockedIds: string[];
  statusAudience: string;
  statusExcluded: string[];
  statusIncluded: string[];
};

export function statusAudience(p: Audience, owner?: string) {
  const ids = new Set<string>();
  for (const id of p.contactIds) {
    if (!id || id === owner || p.blockedIds.includes(id)) continue;
    const allowed =
      p.statusAudience === 'contacts' ||
      (p.statusAudience === 'except' && !p.statusExcluded.includes(id)) ||
      (p.statusAudience === 'only' && p.statusIncluded.includes(id));
    if (allowed) ids.add(id);
    if (ids.size === 500) break;
  }
  return [...ids];
}

// Los cambios de privacidad nunca añaden destinatarios a una publicación previa.
export function revokedRecipients(previous: unknown, allowed: string[]) {
  const keep = new Set(allowed);
  return Array.isArray(previous) ? previous.filter((id) => typeof id === 'string' && !keep.has(id)) : [];
}

// A group mention must never expand a status audience.
export function canMentionGroup(group: import('../types').Chat, uid: string, audience: string[]) {
  return (
    group.kind === 'group' &&
    group.participants.includes(uid) &&
    group.participants.length > 1 &&
    (group.sendPolicy !== 'admins' || !!group.admins?.includes(uid)) &&
    group.participants.every((id) => id === uid || audience.includes(id))
  );
}
