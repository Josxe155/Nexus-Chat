package com.nexuschat.nativepreview;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Foreground-only native fixes; no location is read until an explicit feature calls current(). */
final class NativeLocation {
    interface Reply { void send(JSONObject value); }
    private final MainActivity activity;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, Pending> active = new HashMap<>();
    private final LocationManager manager;
    NativeLocation(MainActivity activity) {
        this.activity = activity;
        manager = (LocationManager)activity.getSystemService(Context.LOCATION_SERVICE);
    }
    private boolean fine() { return activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED; }
    private boolean allowed() { return fine() || activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED; }
    private boolean foreground() { return MainActivity.visible && !activity.isFinishing() && !activity.isDestroyed(); }
    private static JSONObject json(Object... values) {
        JSONObject out=new JSONObject();
        try{for(int i=0;i<values.length;i+=2)out.put((String)values[i],values[i+1]);}catch(Exception ignored){}
        return out;
    }
    private static JSONObject error(int code,String message){return json("code",code,"message",message);}
    private boolean usable(Location location,long maxAge) {
        if(location==null||!location.hasAccuracy()||!Double.isFinite(location.getLatitude())||!Double.isFinite(location.getLongitude())
            ||Math.abs(location.getLatitude())>90||Math.abs(location.getLongitude())>180||!Float.isFinite(location.getAccuracy())||location.getAccuracy()<0)return false;
        long age=Math.max(0L,(SystemClock.elapsedRealtimeNanos()-location.getElapsedRealtimeNanos())/1000000L);
        return age<=maxAge;
    }
    private JSONObject value(Location location){return json("latitude",location.getLatitude(),"longitude",location.getLongitude(),"accuracy",location.getAccuracy(),"timestamp",location.getTime());}
    void current(String key,boolean high,int timeout,int maxAge,Reply reply){
        if(!key.matches("[a-zA-Z0-9_-]{1,80}")||active.containsKey(key)||active.size()>=4){reply.send(error(2,"Hay una búsqueda de ubicación pendiente."));return;}
        if(!allowed()){reply.send(error(1,"No diste permiso de ubicación."));return;}
        if(!foreground()||manager==null){reply.send(error(2,"Abre Nexus Chat para usar la ubicación."));return;}
        List<String> providers=new ArrayList<>();
        try{
            for(String provider:manager.getProviders(true)){
                if(LocationManager.PASSIVE_PROVIDER.equals(provider)||(!fine()&&LocationManager.GPS_PROVIDER.equals(provider)))continue;
                providers.add(provider);
            }
        }catch(RuntimeException ignored){}
        if(providers.isEmpty()){reply.send(error(2,"Activa la ubicación del dispositivo."));return;}
        // Respect an explicit maximumAge, and prefer a recent accurate fix among enabled providers.
        if(maxAge>0){
            Location recent=null;
            for(String provider:providers)try{
                Location candidate=manager.getLastKnownLocation(provider);
                if(usable(candidate,maxAge)&&(recent==null||candidate.getAccuracy()<recent.getAccuracy()))recent=candidate;
            }catch(RuntimeException ignored){}
            if(recent!=null&&(!high||recent.getAccuracy()<=100||!fine())){reply.send(value(recent));return;}
        }
        Pending pending=new Pending(key,reply,high);
        active.put(key,pending);
        for(String provider:providers)try{
            manager.requestLocationUpdates(provider,0L,0f,pending,Looper.getMainLooper());
            pending.started=true;
        }catch(RuntimeException ignored){}
        if(!pending.started){pending.finish(error(2,"No se pudo iniciar la ubicación del dispositivo."));return;}
        handler.postDelayed(pending.timeout,Math.max(1000,Math.min(25000,timeout)));
    }
    void cancel(String key){Pending pending=active.get(key);if(pending!=null)pending.finish(error(2,"Búsqueda cancelada."));}
    void cancelAll(){for(Pending pending:new ArrayList<>(active.values()))pending.finish(error(2,"Se cerró la búsqueda de ubicación."));}
    private final class Pending implements LocationListener{
        final String key;final Reply reply;final boolean high;
        boolean started;Location best;
        final Runnable timeout=()->{
            if(!allowed())finish(error(1,"No diste permiso de ubicación."));
            else if(!foreground())finish(error(2,"Abre Nexus Chat para usar la ubicación."));
            else if(best!=null)finish(value(best));
            else finish(error(3,"La ubicación está tardando. Inténtalo de nuevo."));
        };
        Pending(String key,Reply reply,boolean high){this.key=key;this.reply=reply;this.high=high;}
        @Override public void onLocationChanged(Location location){
            if(!allowed()){finish(error(1,"No diste permiso de ubicación."));return;}
            if(!foreground()){finish(error(2,"Abre Nexus Chat para usar la ubicación."));return;}
            if(!usable(location,30000))return;
            if(best==null||location.getAccuracy()<best.getAccuracy())best=location;
            if(!high||!fine()||location.getAccuracy()<=100)finish(value(location));
        }
        @Override public void onProviderEnabled(String provider){}
        @Override public void onProviderDisabled(String provider){}
        @Override public void onStatusChanged(String provider,int state,Bundle extras){}
        void finish(JSONObject result){
            if(active.remove(key)!=this)return;
            handler.removeCallbacks(timeout);
            try{manager.removeUpdates(this);}catch(RuntimeException ignored){}
            reply.send(result);
        }
    }
}
