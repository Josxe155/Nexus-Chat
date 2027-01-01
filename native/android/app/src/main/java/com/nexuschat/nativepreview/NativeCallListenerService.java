package com.nexuschat.nativepreview;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.os.IBinder;

public final class NativeCallListenerService extends Service {
    static volatile boolean running;
    private static final int ID=0x4e5802;
    private static final String CHANNEL="nexus.call.listener", STOP="nexus.call.listener.stop";
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if(intent!=null&&STOP.equals(intent.getAction())){NativeCalls.setBackground(this,false);stopSelf();return START_NOT_STICKY;}
        if(!NativeCalls.background(this)||NativeSession.load(this)==null){stopSelf();return START_NOT_STICKY;}
        NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel channel=new NotificationChannel(CHANNEL,"Disponibilidad de llamadas",NotificationManager.IMPORTANCE_LOW);
            channel.setSound(null,null);channel.enableVibration(false);nm.createNotificationChannel(channel);
        }
        PendingIntent open=PendingIntent.getActivity(this,ID,new Intent(this,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop=PendingIntent.getService(this,ID,new Intent(this,NativeCallListenerService.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b=(Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this))
            .setSmallIcon(R.drawable.ic_notification).setContentTitle("Nexus Chat").setContentText("Llamadas disponibles en segundo plano")
            .setOngoing(true).setContentIntent(open).setCategory(Notification.CATEGORY_SERVICE).addAction(new Notification.Action.Builder(0,"Desactivar",stop).build());
        if(Build.VERSION.SDK_INT<26)b.setPriority(Notification.PRIORITY_LOW);
        try{startForeground(ID,b.build());running=true;NativeCalls.start(this);return START_STICKY;}
        catch(RuntimeException failure){NativeCalls.setBackground(this,false);stopSelf();return START_NOT_STICKY;}
    }
    @Override public void onDestroy(){running=false;NativeCalls.serviceDestroyed(this);stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
