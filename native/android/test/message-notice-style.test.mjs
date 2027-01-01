import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../app/src/main/',import.meta.url);
const java=readFileSync(new URL('java/com/nexuschat/nativepreview/MessageNotices.java',root),'utf8');
const manifest=readFileSync(new URL('AndroidManifest.xml',root),'utf8');
const messaging=readFileSync(new URL('java/com/nexuschat/nativepreview/NexusMessagingService.java',root),'utf8');
const receipt=readFileSync(new URL('java/com/nexuschat/nativepreview/ReceiptWorker.java',root),'utf8');

test('real incoming message posts native Nexus MessagingStyle with timestamp and optional portrait',()=>{
  assert.match(messaging,/MessageNotices\.post\(this,owner,receipt\.chatId/);
  assert.match(receipt,/MessageNotices\.post\(c,uid,chat,message,category,timestamp,name==null\?"Contacto Nexus":name,title,body,photo,true\)/);
  assert.match(java,/\.setSmallIcon\(R\.drawable\.ic_notification\)/);
  assert.match(manifest,/android:icon="@mipmap\/ic_launcher"/);
  assert.match(java,/new NotificationCompat\.MessagingStyle/);
  assert.match(java,/\.setWhen\(latest\.getTimestamp\(\)\)/);
  assert.match(java,/avatar!=null\?roundAvatar\(avatar\):null/);
  assert.match(java,/who\.setIcon\(IconCompat\.createWithBitmap\(portrait!=null\?portrait:fallback\(name\)\)\)/);
  assert.match(java,/builder\.setLargeIcon\(latest\.getPerson\(\)\.getIcon\(\)\.getBitmap\(\)\)/);
});
test('conversation shortcut links stable hashed tag with the authorized portrait and no private name or text',()=>{
  assert.match(java,/tag=MessageNoticePolicy\.tag\(uid,chat\)/);
  const shortcut=java.slice(java.indexOf('private static boolean publishShortcut'),java.indexOf('private static void forgetShortcuts'));
  assert.match(shortcut,/\.setShortLabel\(MessageNoticePolicy\.APP\)/);
  assert.match(shortcut,/\.setLongLived\(true\)\.setPerson\(person\)/);
  assert.match(shortcut,/Icon\.createWithBitmap\(portrait\)/);
  assert.match(shortcut,/pushDynamicShortcut\(shortcut\)/);
  assert.doesNotMatch(shortcut,/EXTRA_PATH|putExtra|\?chat=/);
  assert.match(java,/if\(rich&&latest\.getPerson\(\)!=null&&latest\.getPerson\(\)\.getIcon\(\)!=null\)/);
  assert.match(java,/if\(publishShortcut\(c,tag,latest\.getPerson\(\)\.getIcon\(\)\.getBitmap\(\)\)\)builder\.setShortcutId\(tag\)/);
  assert.match(java,/manager\.notify\(tag,tag\.hashCode\(\),builder\.build\(\)\);unpublishShortcut\(c,tag\)/);
  assert.match(java,/if\(changed\)clear\(c\)/);
  assert.match(java,/forgetShortcuts\(c\)/);
  assert.match(java,/removeLongLivedShortcuts\(ours\)/);
  assert.match(java,/\.setPublicVersion\(publicNotice\)/);
  assert.match(java,/if\(!allowed\(c,uid,category\)\|\|\(rich&&!preview\(c,uid,chat\)\)\)return false/);
});
