package com.nexuschat.nativepreview;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.UUID;

/** Renewal may touch only a previously confirmed registration for the current opted-in account. */
final class PushRotation {
    static final String DEVICE="fcm.deviceId", EPOCH="fcm.epoch", FINGERPRINT="fcm.currentFingerprint", DIRTY="fcm.tokenDirty";
    private PushRotation(){}
    static SharedPreferences prefs(Context context){return NexusMessagingService.preferences(context);}
    static synchronized void begin(Context context,String uid,String device){
        SharedPreferences p=prefs(context);
        // A failed foreground refresh must not discard the previously confirmed registration.
        // Only a different owner/device or an explicit unregister invalidates it.
        if(!PushRotationPolicy.sameRegistration(p.getString("uid",""),p.getString(DEVICE,""),p.getString(EPOCH,""),uid,device))invalidate(context);
    }
    static synchronized void invalidate(Context context){prefs(context).edit().remove(DEVICE).remove(EPOCH).apply();}
    static synchronized void changed(Context context,String token){
        String fingerprint=PushRotationPolicy.fingerprint(token);if(fingerprint.isEmpty())return;
        prefs(context).edit().putString(FINGERPRINT,fingerprint).putBoolean(DIRTY,true).apply();
        ReceiptWorker.enqueueRotation(context);
    }
    static synchronized boolean confirm(Context context,String uid,String device,String token){
        SharedPreferences p=prefs(context);
        if(!PushRotationPolicy.validDevice(device)||!PushRotationPolicy.validToken(token)||!enabled(context,uid))return false;
        String fingerprint=PushRotationPolicy.fingerprint(token),current=p.getString(FINGERPRINT,"");
        boolean dirty=!current.isEmpty()&&!PushRotationPolicy.matches(fingerprint,current);
        p.edit().putString(DEVICE,device).putString(EPOCH,UUID.randomUUID().toString())
            .putBoolean(DIRTY,dirty).apply();
        if(dirty)ReceiptWorker.enqueueRotation(context);
        return true;
    }
    private static boolean enabled(Context context,String uid){
        SharedPreferences p=prefs(context);
        if(!ReceiptEnvelope.validUid(uid)||!p.getBoolean("enabled",false)||!uid.equals(p.getString("uid","")))return false;
        NotificationManager n=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        return n!=null&&n.areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33
            ||context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);
    }
    static synchronized boolean allowed(Context context,String uid,String device,String epoch){
        SharedPreferences p=prefs(context);
        return enabled(context,uid)&&PushRotationPolicy.validDevice(device)&&PushRotationPolicy.validDevice(epoch)
            &&device.equals(p.getString(DEVICE,""))&&epoch.equals(p.getString(EPOCH,""))&&p.getBoolean(DIRTY,false);
    }
    static synchronized boolean unchanged(Context context,String uid,String device,String epoch,String stamp){
        return allowed(context,uid,device,epoch)&&PushRotationPolicy.matches(stamp,prefs(context).getString(FINGERPRINT,""));
    }
    static synchronized boolean completed(Context context,String uid,String device,String epoch,String stamp){
        if(!unchanged(context,uid,device,epoch,stamp))return false;
        prefs(context).edit().putBoolean(DIRTY,false).apply();return true;
    }
}
