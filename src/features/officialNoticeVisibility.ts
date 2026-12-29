// Client-only display policy. Existing publication records and administrative access are unchanged.
export const OFFICIAL_NOTICE_DURATION_MS=7*24*60*60*1000;
// Legacy deletion had no date; retain it for existing notices, not new publications after this release.
export const LEGACY_NOTICE_CUTOFF=Date.UTC(2026,11,29,1,30);
type Stamp={toMillis:()=>number};
type Notice={publishedAt:Stamp};
export type OfficialMarker={deleted?:boolean;dismissedThrough?:Stamp;seenThrough?:Stamp};
const millis=(stamp:unknown)=>{if(!stamp||typeof stamp!=='object'||typeof (stamp as Stamp).toMillis!=='function')return -Infinity;const value=(stamp as Stamp).toMillis();return Number.isFinite(value)?value:-Infinity;};
export function activeOfficialNotices<T extends Notice>(notices:T[],marker:OfficialMarker|undefined,now=Date.now()):T[]{const dismissed=Math.max(millis(marker?.dismissedThrough),marker?.deleted===true?LEGACY_NOTICE_CUTOFF:-Infinity);return notices.filter(n=>{const at=millis(n.publishedAt);return at>dismissed&&at<=now&&now-at<OFFICIAL_NOTICE_DURATION_MS;});}
export function officialUnreadCount<T extends Notice>(notices:T[],marker:OfficialMarker|undefined){const seen=millis(marker?.seenThrough);return notices.filter(n=>millis(n.publishedAt)>seen).length;}
