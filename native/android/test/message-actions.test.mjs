import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const java=name=>readFileSync(new URL('../app/src/main/java/com/nexuschat/nativepreview/'+name+'.java',import.meta.url),'utf8');
const notices=java('MessageNotices'),receiver=java('MessageActionReceiver'),worker=java('MessageActionWorker');
const manifest=readFileSync(new URL('../app/src/main/AndroidManifest.xml',import.meta.url),'utf8');
const overlay=readFileSync(new URL('../apply-message-actions.mjs',import.meta.url),'utf8');
const mute=readFileSync(new URL('../web/NativeNotificationMute.tsx',import.meta.url),'utf8');
test('actions are ordered, reply is inline, immutable except explicit RemoteInput',()=>{
 assert.ok(notices.indexOf('"Responder"')<notices.indexOf('"Marcar como leído"')&&notices.indexOf('"Marcar como leído"')<notices.indexOf('"Silenciar"'));
 assert.match(notices,/addRemoteInput\(input\).*setShowsUserInterface\(false\)/);
 assert.match(notices,/setAuthenticationRequired\(true\)/);
 assert.match(notices,/PendingIntent\.getBroadcast/);assert.match(notices,/FLAG_MUTABLE:0\):PendingIntent.FLAG_IMMUTABLE/);
 assert.match(manifest,/<receiver android:name="\.MessageActionReceiver" android:exported="false"\/>/);
 assert.match(receiver,/RemoteInput\.getResultsFromIntent\(intent\)/);assert.match(receiver,/lock\.isDeviceLocked\(\)/);
});
test('explicit action binds account, active conversation snapshot and privacy, no permanent service',()=>{
 assert.match(receiver,/session\.generation\.equals\(generation\)/);assert.match(receiver,/MessageNotices\.preview\(context,uid,chat\)/);assert.match(receiver,/MessageNotices\.containsAll\(context,uid,chat,ids\)/);
 assert.match(worker,/NativeSession\.active\(c,s\)&&MessageNotices\.preview\(c,s.uid,chat\)/);
 assert.match(worker,/enqueueUniqueWork\("notice-action-"\+id,ExistingWorkPolicy\.KEEP/);assert.match(worker,/MessageActionPolicy\.fresh/);
 assert.doesNotMatch(worker,/startForegroundService|startService|setForegroundAsync/);
});
test('quick reply is encrypted at rest, send is atomic and idempotent with existing user token',()=>{
 assert.match(worker,/data\.putString\("sealed",seal\(reply,aad/);assert.doesNotMatch(worker,/putString\("reply",reply\)/);
 assert.match(worker,/AES\/GCM\/NoPadding/);assert.match(java('NativeSession'),/MessageActionWorker\.clearKey\(\)/);
 assert.match(worker,/token\(c,s\)/);assert.match(worker,/MessageActionPolicy\.maySend/);assert.match(worker,/document\(chat,id\)/);
 assert.match(worker,/serverSentAt.*REQUEST_TIME/);assert.match(worker,/put\("exists",false\)/);assert.match(worker,/lastMessage/);assert.match(worker,/increment/);assert.match(worker,/request\(COMMIT,"POST",bearer/);
});
test('explicit mark-read respects privacy, only clears unread through latest captured message',()=>{
 assert.match(worker,/privacy\.readReceipts/);assert.match(worker,/read\?new String\[\]\{"receivedBy","readBy"\}/);
 assert.match(worker,/clearUnread\(lastRead,latest/);assert.match(worker,/mask\("unreadCount",uid\)/);assert.match(worker,/currentDocument/);
 assert.match(notices,/snapshotMatches\(old,ids\)/);
});
test('mute opens existing duration dialog without marking chat read or immediately muting',()=>{
 assert.match(notices,/section=mute/);assert.match(overlay,/window\.dispatchEvent\(new Event\('nexus:native-mute'\)\);return;/);
 assert.match(mute,/<ConversationTool uid=\{uid\} chat=\{chat\} kind="mute"/);assert.match(mute,/isChatRestricted/);assert.doesNotMatch(mute,/changeConversation|onChat\(/);
 assert.match(overlay,/Los demás miembros no verán que silenciaste este chat/);
});
