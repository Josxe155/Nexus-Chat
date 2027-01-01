package com.nexuschat.nativepreview;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Size;
import android.webkit.WebResourceResponse;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

final class NativeBridge {
    static final int GALLERY_PERMISSION = 40, NOTICE_PERMISSION = 41;
    private static final int PAGE = 48, MAX_FILE = 20 * 1024 * 1024;
    private final MainActivity activity;
    private final NativeAuthorization authorization;
    private final NativeFiles files;
    private final NativeLocation location;
    private final NativeUpdater updater;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Map<String, Entry> entries = new ConcurrentHashMap<>();
    private final Map<String, Entry> statusEntries = new ConcurrentHashMap<>();
    private String statusCursor;
    private volatile String statusKind;
    private volatile String statusAccess;
    private long statusDate, statusRow;
    private int statusCount;
    private volatile long statusEpoch, galleryEpoch;
    private Pending galleryPermission, noticePermission, reviewPermission;
    private String reviewPermissionKind;
    private static final int REVIEW_PERMISSION = 42;
    private volatile int registrationGeneration;
    private String pendingPushUid="", pendingPushDevice="", pendingPushHash="";
    private static final class Pending {
        final String id; final JavaScriptReplyProxy reply;
        Pending(String id, JavaScriptReplyProxy reply) { this.id = id; this.reply = reply; }
    }
    private static final class Entry {
        final Uri uri; final String type; final long size; final long row;
        Entry(Uri uri, String type, long size, long row) { this.uri = uri; this.type = type; this.size = size; this.row = row; }
    }
    NativeBridge(MainActivity activity) { this.activity = activity; this.authorization = new NativeAuthorization(activity); this.files = new NativeFiles(activity); this.location = new NativeLocation(activity); this.updater = new NativeUpdater(activity); }
    void attach(android.webkit.WebView web) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(web, "NexusNative", Collections.singleton("https://appassets.androidplatform.net"),
            (view, message, origin, mainFrame, reply) -> {
                if (!mainFrame || !MainActivity.local(origin) || message.getData() == null) return;
                try {
                    JSONObject req = new JSONObject(message.getData());
                    String id = req.getString("id"), op = req.getString("op");
                    if (!id.matches("[a-zA-Z0-9_-]{1,80}")) return;
                    switch (op) {
                        case "calls.ring":
                            NativeCalls.ring(activity,req.optInt("tone",1),req.optDouble("volume",0.5));result(id,reply,true);break;
                        case "calls.ongoing":
                            NativeCalls.ongoing(activity,req.optString("uid"),req.optString("callId"),req.optString("peer"),req.optString("mode"),req.optString("name"),req.optLong("since"));result(id,reply,true);break;
                        case "calls.ongoingEnd":
                            NativeCalls.finishOngoing(activity,req.optString("uid"),req.optString("callId"));result(id,reply,true);break;
                        case "calls.takeHangup":
                            result(id,reply,NativeCalls.takeHangup(activity,req.optString("uid"),req.optString("callId")));break;
                        case "calls.ringStop":
                            NativeCalls.stopRing();result(id,reply,true);break;
                        case "calls.refresh":
                            NativeCalls.refresh(activity,req.optString("uid"),req.optString("callId"));result(id,reply,true);break;
                        case "calls.takeAction":
                            result(id,reply,NativeCalls.takeAction(activity,req.optString("uid")));break;
                        case "calls.finishAction":
                            NativeCalls.finishAction(activity,req.optString("uid"),req.optString("callId"),req.optLong("at"));result(id,reply,true);break;
                        case "updates.open": updater.open(); result(id, reply, true); break;
                        case "gallery.list":
                            final String kind = req.optString("kind", "all");
                            final int offset = Math.max(0, Math.min(480, req.optInt("offset", 0)));
                            final long galleryGeneration = galleryEpoch;
                            worker.execute(() -> {
                                try { result(id, reply, gallery(kind, offset, galleryGeneration)); }
                                catch (Exception error) { error(id, reply, "No se pudo leer la galería autorizada."); }
                            }); break;
                        case "gallery.reset":
                            galleryEpoch++; entries.clear(); result(id, reply, true); break;
                        case "gallery.statusList":
                            final String statusFilter = req.optString("kind");
                            final String cursor = req.optString("cursor", "");
                            final long epoch = statusEpoch;
                            worker.execute(() -> {
                                try { result(id, reply, statusGallery(statusFilter, cursor, epoch)); }
                                catch (Exception failure) { error(id, reply, "No se pudo leer la galería autorizada."); }
                            }); break;
                        case "gallery.statusReset":
                            statusEpoch++; statusEntries.clear(); result(id, reply, true); break;
                        case "gallery.request":
                            if (permissionPending() || activity.webPermissionPending()) { error(id, reply, "Ya hay una solicitud de permisos abierta."); break; }
                            galleryPermission = new Pending(id, reply);
                            try { activity.requestPermissions(galleryPermissions(), GALLERY_PERMISSION); }
                            catch(RuntimeException failed) { galleryPermission=null; error(id,reply,"No se pudo solicitar acceso a la galería."); }
                            break;
                        case "share.text":
                            String text = req.optString("text");
                            if (text.length() > 30000) { error(id, reply, "El texto es demasiado largo."); break; }
                            Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                            activity.startActivity(Intent.createChooser(share, "Compartir con…"));
                            result(id, reply, true); break;
                        case "file.begin":
                            files.begin(req.optString("mode"),req.optString("name","Nexus-Chat"),req.optString("type","application/octet-stream"),req.optLong("size",0),new NativeGoogle.Callback(){
                                public void success(String key) { result(id,reply,key); }
                                public void failure(String message) { error(id,reply,message); }
                            }); break;
                        case "file.append":
                            worker.execute(()->{if(files.append(req.optString("key"),req.optString("chunk")))result(id,reply,true);else error(id,reply,"No se pudo escribir el archivo.");}); break;
                        case "file.finish":
                            worker.execute(()->{if(files.finish(req.optString("key")))result(id,reply,true);else error(id,reply,"No se pudo finalizar el archivo.");}); break;
                        case "file.abort":
                            worker.execute(()->{files.abort(req.optString("key"));result(id,reply,true);}); break;
                        case "auth.google":
                            NativeGoogle.signIn(activity, new NativeGoogle.Callback() {
                                public void success(String token) { result(id, reply, token); }
                                public void failure(String message) { error(id, reply, message); }
                            }); break;
                        case "google.authorize":
                            authorization.request(req.optString("kind"), req.optString("email"), new NativeGoogle.Callback() {
                                public void success(String token) { result(id, reply, token); }
                                public void failure(String message) { error(id, reply, message); }
                            }); break;
                        case "notifications.register":
                            String uid = req.optString("uid"), refresh = req.optString("sessionRefresh"), apiKey = req.optString("apiKey"), device=req.optString("deviceId");
                            if (!uid.matches("[a-zA-Z0-9_-]{1,128}") || !PushRotationPolicy.validDevice(device) || !"granted".equals(noticeState()) || refresh.isEmpty() || apiKey.isEmpty()) {
                                error(id, reply, "Activa las notificaciones e inicia sesión."); break;
                            }
                            if (com.google.firebase.FirebaseApp.getApps(activity).isEmpty()) {error(id,reply,"Falta configurar Android.");break;}
                            final int generation = ++registrationGeneration;
                            pendingPushUid="";pendingPushDevice="";pendingPushHash="";PushRotation.begin(activity,uid,device);
                            final JSONObject categories = req.optJSONObject("categories"), focus = req.optJSONObject("focus");
                            worker.execute(() -> {
                                try {
                                    if (generation != registrationGeneration) return;
                                    NativeSession.store(activity.getApplicationContext(),uid,refresh,apiKey);
                                    activity.runOnUiThread(() -> {
                                        if (generation != registrationGeneration) return;
                                        synchronized(MessageNotices.class){
                                            if(!uid.equals(NexusMessagingService.preferences(activity).getString("uid",""))){
                                                MessageNotices.clear(activity);
                                                NativeCalls.stop(activity,true);
                                            }
                                            android.content.SharedPreferences.Editor settings = NexusMessagingService.preferences(activity).edit().putString("uid", uid).putBoolean("enabled", true);
                                            for (String category : new String[]{"messages","groups","statuses","calls"}) settings.putBoolean("category."+category,categories!=null&&categories.optBoolean(category,false));
                                            settings.putBoolean("call.sound",req.optBoolean("callSound",false)).putBoolean("call.preview",req.optBoolean("callPreview",false)).putBoolean("call.vibration",req.optBoolean("callVibration",true));
                                            settings.putString("focus.start",focus==null?"":focus.optString("start","")).putString("focus.end",focus==null?"":focus.optString("end","")).apply();
                                        }
                                        NativeCalls.restore(activity);
                                        try {
                                            com.google.firebase.messaging.FirebaseMessaging.getInstance().setAutoInitEnabled(true);
                                            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                                                if (generation != registrationGeneration) return;
                                                if (task.isSuccessful()&&PushRotationPolicy.validToken(task.getResult())) {
                                                    pendingPushUid=uid;pendingPushDevice=device;pendingPushHash=PushRotationPolicy.fingerprint(task.getResult());
                                                    result(id,reply,task.getResult());
                                                } else error(id,reply,"No se pudo registrar este dispositivo.");
                                            });
                                        } catch (Exception ex) { error(id,reply,"No se pudo registrar este dispositivo."); }
                                    });
                                } catch (Exception ex) {error(id,reply,"No se pudo proteger la sesión del dispositivo.");}
                            }); break;
                        case "notifications.confirm":
                            String confirmedUid=req.optString("uid"),confirmedDevice=req.optString("deviceId"),confirmedToken=req.optString("token");
                            if(!pendingPushUid.equals(confirmedUid)||!pendingPushDevice.equals(confirmedDevice)||!PushRotationPolicy.matches(pendingPushHash,PushRotationPolicy.fingerprint(confirmedToken))
                                ||!PushRotation.confirm(activity,confirmedUid,confirmedDevice,confirmedToken)){
                                error(id,reply,"No se confirmó el registro de avisos.");break;
                            }
                            pendingPushUid="";pendingPushDevice="";pendingPushHash="";
                            NativeCalls.restore(activity);result(id,reply,true);break;
                        case "notifications.unregister":
                            NativeCalls.stop(activity,true);registrationGeneration++;
                            pendingPushUid="";pendingPushDevice="";pendingPushHash="";PushRotation.invalidate(activity);
                            synchronized(MessageNotices.class){
                                NexusMessagingService.preferences(activity).edit().clear().apply();
                                MessageNotices.clear(activity);
                            }
                            worker.execute(() -> {
                                NativeSession.clear(activity.getApplicationContext());
                                try {
                                    if (!com.google.firebase.FirebaseApp.getApps(activity).isEmpty()) {
                                        com.google.firebase.messaging.FirebaseMessaging.getInstance().setAutoInitEnabled(false);
                                        com.google.firebase.messaging.FirebaseMessaging.getInstance().deleteToken();
                                    }
                                } catch (Exception ignored) {}
                                result(id,reply,true);
                            });break;
                        case "notifications.preview":
                            result(id,reply,MessageNotices.configure(activity,req.optString("uid"),req.optBoolean("preview",false),
                                req.optBoolean("lockAll",true),req.optJSONArray("restrictedChats")));
                            break;
                        case "notifications.diagnostics":
                            android.content.SharedPreferences diagnosticPrefs=NexusMessagingService.preferences(activity);
                            result(id,reply,new JSONObject().put("lastEventAt",diagnosticPrefs.getLong("receipt.lastEventAt",0)).put("lastStatus",diagnosticPrefs.getString("receipt.lastStatus","none")).put("tokenDirty",diagnosticPrefs.getBoolean("fcm.tokenDirty",false)).put("callStatus",diagnosticPrefs.getBoolean("category.calls",false)?diagnosticPrefs.getString("call.listenerStatus","starting"):"disabled"));break;
                        case "location.current":
                            location.current(req.optString("key"),req.optBoolean("high"),req.optInt("timeout",15000),req.optInt("maximumAge",0),value->result(id,reply,value)); break;
                        case "location.cancel":
                            location.cancel(req.optString("key")); result(id,reply,true); break;
                        case "permissions.status": result(id, reply, reviewedPermissionState(req.optString("permission"))); break;
                        case "permissions.request":
                            requestReviewedPermission(req.optString("permission"), id, reply); break;
                        case "notifications.status": result(id, reply, noticeState()); break;
                        case "notifications.request":
                            if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
                                if (permissionPending() || activity.webPermissionPending()) { error(id, reply, "Ya hay una solicitud abierta."); break; }
                                noticePermission = new Pending(id, reply);
                                try { activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTICE_PERMISSION); }
                                catch(RuntimeException failed) { noticePermission=null; error(id,reply,"No se pudo solicitar permiso de notificaciones."); }
                            } else result(id, reply, noticeState());
                            break;
                        case "notifications.show":
                            String noticeCategory=req.optString("category");
                            String noticeChat=req.optString("nativeChatId"), noticeMessage=req.optString("nativeMessageId"),noticeSender=req.optString("nativeSenderId");
                            String noticeUid=NexusMessagingService.preferences(activity).getString("uid","");
                            if(MessageNoticePolicy.category(noticeCategory)&&ReceiptEnvelope.validUid(noticeUid)&&ReceiptEnvelope.validId(noticeChat,512)
                                &&ReceiptEnvelope.validId(noticeMessage,128)&&ReceiptEnvelope.validUid(noticeSender)&&!noticeSender.equals(noticeUid)){
                                long noticeAt=MessageNoticePolicy.timestamp(req.optString("nativeMessageAt"),System.currentTimeMillis());
                                ReceiptEnvelope noticeEnvelope=new ReceiptEnvelope(noticeUid,noticeChat,noticeMessage,noticeSender);
                                if(MessageNotices.post(activity,noticeUid,noticeChat,noticeMessage,noticeCategory,noticeAt,null,null,null,null,false))
                                    ReceiptWorker.enqueueMessagePreview(activity,noticeEnvelope,noticeCategory,noticeAt);
                                result(id,reply,true);break;
                            }
                            NativeNotices.show(activity, req.optString("category"), req.optString("title"), req.optString("body"), req.optString("tag"), req.optString("path"));
                            result(id, reply, true); break;
                        case "notifications.clear":
                            ((NotificationManager)activity.getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll();
                            result(id, reply, true); break;
                        default: error(id, reply, "Función nativa no disponible.");
                    }
                } catch (JSONException ignored) {}
            });
    }
    private void result(String id, JavaScriptReplyProxy reply, Object data) {
        activity.runOnUiThread(() -> {
            try { reply.postMessage(new JSONObject().put("id", id).put("data", data).toString()); } catch (Exception ignored) {}
        });
    }
    private void error(String id, JavaScriptReplyProxy reply, String message) {
        activity.runOnUiThread(() -> {
            try { reply.postMessage(new JSONObject().put("id", id).put("error", message).toString()); } catch (Exception ignored) {}
        });
    }
    boolean permissionPending() { return reviewPermission!=null || galleryPermission!=null || noticePermission!=null; }
    private boolean granted(String p) { return activity.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    /** Read-only status for the permission review; do not request anything here. */
    private String reviewedPermissionState(String permission) {
        try {
            PackageManager pm = activity.getPackageManager();
            switch (permission) {
                case "microphone":
                    if (!pm.hasSystemFeature(PackageManager.FEATURE_MICROPHONE)) return "unavailable";
                    return granted(Manifest.permission.RECORD_AUDIO) ? "granted" : "denied";
                case "camera":
                    if (!pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) return "unavailable";
                    return granted(Manifest.permission.CAMERA) ? "granted" : "denied";
                case "location":
                    if (!pm.hasSystemFeature(PackageManager.FEATURE_LOCATION)
                        && !pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS)
                        && !pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_NETWORK)) return "unavailable";
                    return granted(Manifest.permission.ACCESS_COARSE_LOCATION) || granted(Manifest.permission.ACCESS_FINE_LOCATION) ? "granted" : "denied";
                case "notifications": return noticeState();
                default: return "unavailable";
            }
        } catch (RuntimeException unavailable) { return "waiting"; }
    }
    // Invoked only by the explicit Continue action in the Android permission introduction.
    // Record each review attempt before showing the OS dialog so retries/resume cannot re-prompt.
    private void requestReviewedPermission(String permission, String id, JavaScriptReplyProxy reply) {
        String state = reviewedPermissionState(permission);
        String[] requested;
        switch(permission) {
            case "microphone": requested=new String[]{Manifest.permission.RECORD_AUDIO};break;
            case "camera": requested=new String[]{Manifest.permission.CAMERA};break;
            case "location": requested=new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION};break;
            case "notifications":
                if(Build.VERSION.SDK_INT<33){result(id,reply,state);return;}
                requested=new String[]{Manifest.permission.POST_NOTIFICATIONS};break;
            default: result(id,reply,state);return;
        }
        android.content.SharedPreferences prefs=activity.getSharedPreferences("native_permission_intro",Context.MODE_PRIVATE);
        String key="attempted."+permission;
        if (!"denied".equals(state)) {
            if("granted".equals(state))prefs.edit().putBoolean(key,true).apply();
            result(id,reply,state);return;
        }
        if(prefs.getBoolean(key,false)){result(id,reply,state);return;}
        // A previous denial from the feature's own permission prompt is also respected.
        for(String item:requested) if(activity.shouldShowRequestPermissionRationale(item)){
            prefs.edit().putBoolean(key,true).apply();result(id,reply,state);return;
        }
        if(permissionPending()||activity.webPermissionPending()){result(id,reply,"waiting");return;}
        if(!prefs.edit().putBoolean(key,true).commit()){result(id,reply,"waiting");return;}
        reviewPermission=new Pending(id,reply);reviewPermissionKind=permission;
        try{activity.requestPermissions(requested,REVIEW_PERMISSION);}
        catch(RuntimeException failure){reviewPermission=null;reviewPermissionKind=null;prefs.edit().remove(key).apply();result(id,reply,"waiting");}
    }
    private String[] galleryPermissions() {
        if (Build.VERSION.SDK_INT >= 34) return new String[]{Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED};
        if (Build.VERSION.SDK_INT >= 33) return new String[]{Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO};
        return new String[]{Manifest.permission.READ_EXTERNAL_STORAGE};
    }
    private String galleryState() { return galleryState("all"); }
    private String galleryState(String kind) {
        int sdk=Build.VERSION.SDK_INT;
        return MediaAccess.state(sdk,
            sdk<33 && granted(Manifest.permission.READ_EXTERNAL_STORAGE),
            sdk>=33 && granted(Manifest.permission.READ_MEDIA_IMAGES),
            sdk>=33 && granted(Manifest.permission.READ_MEDIA_VIDEO),
            sdk>=34 && granted(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED), kind);
    }
    private String noticeState() {
        NotificationManager manager = (NotificationManager)activity.getSystemService(Context.NOTIFICATION_SERVICE);
        return manager.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 33 || granted(Manifest.permission.POST_NOTIFICATIONS)) ? "granted" : "denied";
    }
    boolean permissionResult(int code) {
        if(code==REVIEW_PERMISSION){
            Pending pending=reviewPermission;String kind=reviewPermissionKind;reviewPermission=null;reviewPermissionKind=null;
            if(pending!=null&&kind!=null)result(pending.id,pending.reply,reviewedPermissionState(kind));
            return true;
        }
        if (code == GALLERY_PERMISSION) {
            galleryEpoch++; entries.clear(); statusEpoch++; statusEntries.clear();
            Pending pending = galleryPermission; galleryPermission = null;
            if (pending != null) result(pending.id, pending.reply, galleryState());
            return true;
        }
        if (code == NOTICE_PERMISSION) {
            Pending pending = noticePermission; noticePermission = null;
            if (pending != null) result(pending.id, pending.reply, noticeState());
            return true;
        }
        return false;
    }
    private JSONObject gallery(String kind, int offset, long epoch) throws Exception {
        String access = galleryState(kind); JSONArray items = new JSONArray();
        if (epoch != galleryEpoch || "denied".equals(access)) { entries.clear(); return new JSONObject().put("access", access).put("items", items).put("more", false); }
        if (offset == 0) entries.clear();
        final String media = MediaStore.Files.FileColumns.MEDIA_TYPE;
        final String condition = "image".equals(kind) ? media + "=1" : "video".equals(kind) ? media + "=3" : media + " IN (1,3)";
        String[] projection = {MediaStore.Files.FileColumns._ID, MediaStore.Files.FileColumns.MEDIA_TYPE, MediaStore.MediaColumns.DISPLAY_NAME,
                MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.SIZE};
        Uri table = MediaStore.Files.getContentUri("external");
        boolean more = false;
        try (Cursor cursor = activity.getContentResolver().query(table, projection, condition, null, MediaStore.MediaColumns.DATE_ADDED + " DESC, " + MediaStore.Files.FileColumns._ID + " DESC")) {
            if (cursor != null) {
                int skipped = 0;
                while (cursor.moveToNext()) {
                    if (skipped++ < offset) continue;
                    if (items.length() == PAGE) { more = true; break; }
                    long row = cursor.getLong(0), size = cursor.getLong(4);
                    boolean video = cursor.getInt(1) == 3;
                    String mime = cursor.getString(3);
                    if (mime == null || !(mime.startsWith("image/") || mime.startsWith("video/"))) continue;
                    Uri uri = ContentUris.withAppendedId(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, row);
                    String key = UUID.randomUUID().toString();
                    entries.put(key, new Entry(uri, mime, size, row));
                    String base = "/native-media/" + key;
                    items.put(new JSONObject().put("id", key).put("name", cursor.getString(2) == null ? "Archivo" : cursor.getString(2))
                            .put("type", mime).put("size", size).put("thumb", base + "/thumb").put("file", base + "/file"));
                }
            }
        }
        if(epoch!=galleryEpoch || !access.equals(galleryState(kind))) {
            entries.clear(); return new JSONObject().put("access",galleryState(kind)).put("items",new JSONArray()).put("more",false);
        }
        return new JSONObject().put("access", access).put("items", items).put("more", more);
    }
    // Status composer owns a separate cursor and ephemeral URI capabilities.
    private JSONObject statusGallery(String kind, String cursor, long epoch) throws Exception {
        if (!"image".equals(kind) && !"video".equals(kind)) throw new IllegalArgumentException();
        String access = galleryState(kind);
        JSONArray items = new JSONArray();
        if (epoch != statusEpoch || "denied".equals(access)) {
            statusEntries.clear(); statusCursor=null;
            return new JSONObject().put("access", access).put("items", items).put("more", false).put("reset", true);
        }
        if (cursor.isEmpty()) {
            statusEntries.clear(); statusCount=0; statusKind=kind; statusAccess=access; statusCursor=null;
        } else if (!cursor.equals(statusCursor) || !kind.equals(statusKind) || !access.equals(statusAccess)) {
            statusEntries.clear(); statusCursor=null;
            return new JSONObject().put("access", access).put("items", items).put("more", false).put("reset", true);
        }
        final int limit = "partial".equals(access) ? 50-statusCount : PAGE;
        if (limit<=0) return new JSONObject().put("access",access).put("items",items).put("more",false);
        final Uri table = "video".equals(kind) ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        final String date = MediaStore.MediaColumns.DATE_ADDED, row = MediaStore.MediaColumns._ID;
        final String mime = MediaStore.MediaColumns.MIME_TYPE;
        final String filter = mime+" LIKE ?"+(cursor.isEmpty() ? "" : " AND ("+date+" < ? OR ("+date+" = ? AND "+row+" < ?))");
        final String[] args = cursor.isEmpty() ? new String[]{kind+"/%"} : new String[]{kind+"/%",Long.toString(statusDate),Long.toString(statusDate),Long.toString(statusRow)};
        final String[] projection = {row,date,MediaStore.MediaColumns.DISPLAY_NAME,mime,MediaStore.MediaColumns.SIZE};
        boolean more=false;
        try (Cursor result = activity.getContentResolver().query(table, projection, filter, args, date+" DESC, "+row+" DESC")) {
            if (result != null) while(result.moveToNext()) {
                if (items.length()==limit) {more=true;break;}
                long id=result.getLong(0), added=result.getLong(1);
                Uri mediaUri=ContentUris.withAppendedId(table,id);
                String key=UUID.randomUUID().toString(), base="/native-media/"+key;
                String type=result.getString(3);
                if(type==null || !type.startsWith(kind+"/")) continue;
                statusEntries.put(key,new Entry(mediaUri,type,result.getLong(4),id));
                items.put(new JSONObject().put("id",key).put("identity",kind+":"+id).put("name",result.getString(2)==null?"Archivo":result.getString(2)).put("type",type).put("size",result.getLong(4)).put("thumb",base+"/thumb").put("file",base+"/file"));
                statusDate=added; statusRow=id;
            }
        } catch (SecurityException revoked) { statusEntries.clear(); statusCursor=null; return new JSONObject().put("access",galleryState(kind)).put("items",new JSONArray()).put("more",false).put("reset",true); }
        if(epoch != statusEpoch || !access.equals(galleryState(kind))) {
            statusEntries.clear(); statusCursor=null;
            return new JSONObject().put("access",galleryState(kind)).put("items",new JSONArray()).put("more",false).put("reset",true);
        }
        statusCount+=items.length();
        more=more && (!"partial".equals(access)||statusCount<50);
        statusCursor=more?UUID.randomUUID().toString():null;
        return new JSONObject().put("access",access).put("items",items).put("more",more).put("cursor",statusCursor==null?JSONObject.NULL:statusCursor);
    }
    WebResourceResponse media(Uri uri) {
        List<String> parts = uri.getPathSegments();
        if (parts.size() != 3 || !"native-media".equals(parts.get(0)) || "denied".equals(galleryState())) return null;
        Entry entry = entries.get(parts.get(1));
        if (entry == null) {
            if (!galleryState(statusKind).equals(statusAccess)) {statusEntries.clear();return null;}
            entry = statusEntries.get(parts.get(1));
        }
        if (entry == null || "denied".equals(galleryState(entry.type.startsWith("video/") ? "video" : "image"))) return null;
        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            if ("thumb".equals(parts.get(2))) {
                Bitmap thumbnail;
                if (Build.VERSION.SDK_INT >= 29) thumbnail = activity.getContentResolver().loadThumbnail(entry.uri, new Size(180, 180), null);
                else if (entry.type.startsWith("video/")) thumbnail = MediaStore.Video.Thumbnails.getThumbnail(activity.getContentResolver(), entry.row, MediaStore.Video.Thumbnails.MINI_KIND, null);
                else thumbnail = MediaStore.Images.Thumbnails.getThumbnail(activity.getContentResolver(), entry.row, MediaStore.Images.Thumbnails.MINI_KIND, null);
                if (thumbnail == null) return null;
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try { thumbnail.compress(Bitmap.CompressFormat.JPEG, 75, bytes); } finally { thumbnail.recycle(); }
                return new WebResourceResponse("image/jpeg", null, 200, "OK", headers, new ByteArrayInputStream(bytes.toByteArray()));
            }
            if (!"file".equals(parts.get(2)) || entry.size <= 0 || entry.size > MAX_FILE) return null;
            // Do not construct content URIs from arbitrary JavaScript input; only use entries obtained via authorized MediaStore queries.
            InputStream raw = activity.getContentResolver().openInputStream(entry.uri);
            if (raw == null) return null;
            headers.put("Content-Length", Long.toString(entry.size));
            return new WebResourceResponse(entry.type, null, 200, "OK", headers, raw);
        } catch (Exception inaccessible) { return null; }
    }
    boolean activityResult(int code, int result, Intent data) { return updater.activityResult(code,result) || authorization.activityResult(code, result, data) || files.activityResult(code, result, data); }
    void pauseLocation() { location.cancelAll(); }
    void destroy() { updater.destroy(); location.cancelAll(); entries.clear(); statusEntries.clear(); files.destroy(); worker.shutdownNow(); }
}
