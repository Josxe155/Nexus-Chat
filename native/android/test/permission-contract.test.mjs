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
