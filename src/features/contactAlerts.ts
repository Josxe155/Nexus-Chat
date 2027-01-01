import type { NoticeVibration } from './mobileSettingsModel';
export type AlertChannel = 'calls' | 'messages';
export type ContactAlert = { tone?: number; vibration?: NoticeVibration };
const key = (uid: string, chat: string, channel: AlertChannel) =>
  'nexus-contact-alert:' + JSON.stringify([uid, chat, channel]);
export function readAlert(uid: string, chat: string, channel: AlertChannel): ContactAlert {
  try {
    const value = JSON.parse(localStorage.getItem(key(uid, chat, channel)) || '{}');
    const tone = value?.tone,
      vibration = value?.vibration;
    return {
      ...(Number.isInteger(tone) && tone >= 0 && tone <= 10 ? { tone } : {}),
      ...(['off', 'short', 'default', 'long'].includes(vibration) ? { vibration } : {}),
    };
  } catch {
    return {};
  }
}
export function storeAlert(uid: string, chat: string, channel: AlertChannel, value: ContactAlert) {
  const id = key(uid, chat, channel);
  if (value.tone === undefined && value.vibration === undefined) localStorage.removeItem(id);
  else localStorage.setItem(id, JSON.stringify(value));
}
