import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const read=(name)=>readFileSync(new URL(name,import.meta.url),'utf8');
const java='../app/src/main/java/com/nexuschat/nativepreview/';
const calls=read(java+'NativeCalls.java');
const activity=read(java+'MainActivity.java');
const bridge=read(java+'NativeBridge.java');
const adapter=read('../apply-native-web.mjs');
test('native call listener is registered before remote FCM confirmation and starts before activity loses visibility',()=>{
 const register=bridge.slice(bridge.indexOf('case "notifications.register"'),bridge.indexOf('case "notifications.confirm"'));
 assert.match(register,/NativeSession\.store/);
 assert.match(register,/NativeCalls\.restore\(activity\)/);
 assert.match(activity,/NativeCalls\.activityPausing\(this\);visible=false;NativeCalls\.clear\(this\);NativeCalls\.refreshInbox\(this\)/);
 assert.match(calls,/void activityPausing\(Context c\)\{[\s\S]*?restore\(c\);/);
});
test('authenticated RTDB reads retry across allowed redirects and recover after SSE failure',()=>{
 assert.match(calls,/rtdbConnection\(path\+"\.json",token/);
 assert.match(calls,/rtdbConnection\(path,bearer,"text\/event-stream"/);
 assert.match(read(java+'NativeRtdbRedirect.java'),/!path\.equals\(uri\.getRawPath\(\)\)/);
 assert.match(calls,/diagnostic\(c,uid,"reconnecting"\);refreshInbox\(c\)/);
});
test('native CallStyle states use Nexus icon and actual connected timestamp; no call media opened by listener',()=>{
 assert.match(calls,/setSmallIcon\(R\.drawable\.ic_notification\)/);
 assert.match(calls,/Notification\.CallStyle\.forIncomingCall/);
 assert.match(calls,/Notification\.CallStyle\.forOngoingCall/);
 assert.match(calls,/setWhen\(activeSince\)\.setShowWhen\(true\)\.setUsesChronometer\(true\)/);
 assert.match(adapter,/!connectedAt\|\|!\['audio','video'\]/);
 assert.match(adapter,/since:connectedAt/);
 assert.match(adapter,/calls\.takeHangup[\s\S]*?leave\(false,true\)/);
 assert.match(adapter,/calls\.ongoingEnd/);
 assert.doesNotMatch(calls,/AudioRecord|MediaRecorder|CameraManager/);
});
