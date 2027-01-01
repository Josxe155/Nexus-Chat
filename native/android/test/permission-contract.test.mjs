import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const root=new URL('../app/src/main/',import.meta.url);
const manifest=readFileSync(new URL('AndroidManifest.xml',root),'utf8');
const activity=readFileSync(new URL('java/com/nexuschat/nativepreview/MainActivity.java',root),'utf8');
test('required normal/runtime permissions are present in the APK manifest',()=>{
 for(const name of ['CAMERA','RECORD_AUDIO','MODIFY_AUDIO_SETTINGS','ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION','POST_NOTIFICATIONS','INTERNET'])assert.match(manifest,new RegExp('android:name="android\\.permission\\.'+name+'"'));
 assert.doesNotMatch(manifest,/ACCESS_BACKGROUND_LOCATION/);
});
test('media grant is limited to trusted origin and actual authorized resources, not blocked by unrelated requests',()=>{
 const request=activity.slice(activity.indexOf('void onPermissionRequest('),activity.indexOf('void onGeolocationPermissionsShowPrompt('));
 for(const expected of ['if (!local(request.getOrigin()))','RESOURCE_AUDIO_CAPTURE','RESOURCE_VIDEO_CAPTURE','permissions.size() != request.getResources().length','checkSelfPermission(permission)','if (missing.isEmpty()) { request.grant(request.getResources()); return; }'])assert(request.includes(expected),expected);
 assert(request.indexOf('if (missing.isEmpty())')<request.indexOf('webPermissionPending()'));
 assert(request.includes('mayAsk('));
 assert(!request.includes('request.grant(new String'));
 assert(activity.includes('s.setGeolocationEnabled(true)'));
});

test('preserve application data only using Android uninstall choice and no cloud auto-backup',()=>{
 assert.match(manifest,/android:hasFragileUserData="true"/);
 assert.match(manifest,/android:allowBackup="false"/);
 assert.match(manifest,/android:name="android\.permission\.REQUEST_INSTALL_PACKAGES"/);
 assert.doesNotMatch(manifest,/android:name="android\.permission\.INSTALL_PACKAGES"/);
});
test('native update starts from user control and hands verified APK to Android installer',()=>{
 const updater=readFileSync(new URL('java/com/nexuschat/nativepreview/NativeUpdater.java',root),'utf8');
 const bridge=readFileSync(new URL('java/com/nexuschat/nativepreview/NativeBridge.java',root),'utf8');
 const button=readFileSync(new URL('../../../web/NativeUpdateButton.tsx',root),'utf8');
 assert(button.includes('onClick='));
 assert(button.includes("nativeRequest<boolean>('updates.open')"));
 assert(bridge.includes('case "updates.open": updater.open();'));
 assert(bridge.includes('https://appassets.androidplatform.net'));
 assert(updater.includes('verifyArchive(verified,candidate);'));
 assert(updater.indexOf('verifyArchive(verified,candidate);')<updater.indexOf('openInstaller(ready,candidate);'));
 assert(updater.includes('canRequestPackageInstalls()'));
 assert(updater.includes('Intent.ACTION_INSTALL_PACKAGE'));
 assert(updater.includes('Intent.EXTRA_RETURN_RESULT,true'));
 assert(updater.includes('installedCode()>=expected'));
 assert(!updater.includes('pm install'));
});

test('incoming calls wake from push; foreground service is only for connected media; no separate switch',()=>{
 const call=readFileSync(new URL('java/com/nexuschat/nativepreview/NativeCalls.java',root),'utf8');
 const service=readFileSync(new URL('java/com/nexuschat/nativepreview/NativeCallListenerService.java',root),'utf8');
 const bridge=readFileSync(new URL('java/com/nexuschat/nativepreview/NativeBridge.java',root),'utf8');
 const status=readFileSync(new URL('../web/NativePushStatus.tsx',import.meta.url),'utf8');
 assert.match(call,/backgroundAllowed\(opted\(c\),notice\(c\)\.getString\("uid",""\),current==null\?"":current\.uid\)/);
 assert.match(call,/CallEventWorker\.enqueue\(c,uid,id,at\)/);
 assert.match(call,/if\(!MainActivity\.visible\)\{stopListener\(\);return;\}/);
 assert.match(call,/if\(!MainActivity\.visible\|\|activeId\.isEmpty\(\)/);
 assert.doesNotMatch(call,/startBackground/);
 assert.match(call,/category\.calls/);
 assert.match(activity,/onResume\(\).*NativeCalls\.restore\(this\)/);
 assert.match(bridge,/NativeCalls\.restore\(activity\)/);
 assert.match(bridge,/NativeCalls\.stop\(activity,true\)/);
 assert.match(service,/startForeground\(NativeCalls\.ONGOING,card/);
 assert.match(service,/START_NOT_STICKY/);
 assert.doesNotMatch(service,/START_STICKY|Llamadas disponibles en segundo plano|NativeCalls\.start\(/);
 assert.doesNotMatch(service,/setBackground|Desactivar/);
 assert.doesNotMatch(status,/NativeCallAvailability|Recibir llamadas en segundo plano/);
 assert.doesNotMatch(bridge,/calls\.backgroundSet|calls\.backgroundStatus/);
});
