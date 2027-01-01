package com.nexuschat.nativepreview;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/** Foreground service exists only for a real connected call; it never listens for idle invitations. */
public final class NativeCallListenerService extends Service {
    static volatile boolean running;
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        String mode=NativeCalls.ongoingMode(this);
        Notification card=NativeCalls.ongoingNotification(this);
        if(card==null||!NativeCallPolicy.mediaMode(mode)){stopSelf();return START_NOT_STICKY;}
        try{
            if(Build.VERSION.SDK_INT>=30){
                int types=0;
                if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)
                    types|=ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                if("video".equals(mode)&&checkSelfPermission(android.Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)
                    types|=ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
                if(Build.VERSION.SDK_INT>=34)types|=ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
                if(types!=0)startForeground(NativeCalls.ONGOING,card,types);else startForeground(NativeCalls.ONGOING,card);
            }else startForeground(NativeCalls.ONGOING,card);
            running=true;
        }catch(RuntimeException failure){stopSelf();}
        return START_NOT_STICKY; // Android must never resurrect a call which no longer exists.
    }
    @Override public void onDestroy(){running=false;stopForeground(STOP_FOREGROUND_REMOVE);NativeCalls.serviceDestroyed(this);super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
