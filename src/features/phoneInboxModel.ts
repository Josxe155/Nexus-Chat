const clock = new Intl.DateTimeFormat('es', {hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
const weekday = new Intl.DateTimeFormat('es', {weekday:'long'});
const shortDate = new Intl.DateTimeFormat('es', {day:'2-digit', month:'2-digit', year:'2-digit'});

// Compare local calendar dates even on days with a daylight-saving change.
function calendarDay(date:Date) {
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
}

export function inboxTime(timestamp:number, now:number) {
  const date = new Date(timestamp);
  if (!Number.isFinite(timestamp) || !Number.isFinite(date.getTime())) return '';
  const days = calendarDay(new Date(now)) - calendarDay(date);
  if (days <= 0) return clock.format(date);
  if (days === 1) return 'Ayer';
  if (days < 7) return weekday.format(date);
  return shortDate.format(date);
}

export function badgeText(count:number) {
  return count > 99 ? '99+' : String(count);
}

export function searchKey(value:string) {
  return value.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u0302\u0308]/g,'').normalize('NFC');
}
