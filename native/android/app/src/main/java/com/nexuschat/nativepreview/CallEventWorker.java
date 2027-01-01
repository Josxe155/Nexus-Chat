package com.nexuschat.nativepreview;

import android.content.Context;
import android.os.Build;
import android.os.SystemClock;
import androidx.annotation.NonNull;
import androidx.work.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/** Bounded, event-driven FCM processing. Never runs an idle listener or activates call media. */
public final class CallEventWorker extends Worker {
    public CallEventWorker(@NonNull Context context,@NonNull WorkerParameters parameters){super(context,parameters);}
    static void enqueue(Context context,String uid,String id,long at){
        Context c=context.getApplicationContext();NativeSession.Session session=NativeSession.load(c);
        if(session==null||!uid.equals(session.uid)||!NativeCalls.background(c)
            ||!NativeCallPolicy.callId(id)||!NativeCallPolicy.recent(at,System.currentTimeMillis()))return;
        try{
            Data input=new Data.Builder().putString("uid",uid).putString("id",id).putLong("at",at)
                .putString("generation",session.generation).build();
            OneTimeWorkRequest.Builder work=new OneTimeWorkRequest.Builder(CallEventWorker.class)
                .setInputData(input).addTag(ReceiptWorker.TAG)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.LINEAR,10,TimeUnit.SECONDS);
            // Official FCM recommendation: an expedited, bounded job right after a high-priority data event.
            if(Build.VERSION.SDK_INT>=31)work.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST);
            String unique="incoming-"+UUID.nameUUIDFromBytes((session.generation+"\n"+uid+"\n"+id+"\n"+at).getBytes(StandardCharsets.UTF_8));
            WorkManager.getInstance(c).enqueueUniqueWork(unique,ExistingWorkPolicy.KEEP,work.build());
        }catch(Exception ignored){NativeCalls.diagnostic(c,uid,"queue_unavailable");}
    }
    private boolean allowed(Context c,NativeSession.Session original){
        return !isStopped()&&NativeSession.active(c,original)&&NativeCalls.background(c);
    }
    @NonNull @Override public Result doWork(){
        Context c=getApplicationContext();Data input=getInputData();String uid=input.getString("uid"),id=input.getString("id"),generation=input.getString("generation");
        long at=input.getLong("at",0),remaining=NativeCallPolicy.remaining(at,System.currentTimeMillis());
        NativeSession.Session session=NativeSession.load(c);
        if(session==null||!NativeCallPolicy.uid(uid)||!uid.equals(session.uid)||!session.generation.equals(generation)
            ||!NativeCallPolicy.callId(id)||remaining<=0||!allowed(c,session))return Result.success();
        long deadline=SystemClock.elapsedRealtime()+remaining;
        try{
            if(!NativeCalls.receiveEvent(c,uid,id,at))return Result.success();
        }catch(Exception failure){
            NativeCalls.diagnostic(c,uid,"validation_unavailable");
            return allowed(c,session)&&getRunAttemptCount()<2&&NativeCallPolicy.remaining(at,System.currentTimeMillis())>10_000?Result.retry():Result.success();
        }
        // Keep the invitation current only while it rings. The notification also has an OS timeout.
        // Once it ends or the user answers/rejects, this job immediately stops; no idle foreground service.
        try{
            while(allowed(c,session)&&NativeCalls.noticeCurrent(c,uid,id,at)){
                long left=Math.min(deadline-SystemClock.elapsedRealtime(),NativeCallPolicy.remaining(at,System.currentTimeMillis()));
                if(left<=0){NativeCalls.clearIf(c,id,at);break;}
                Thread.sleep(Math.min(left,4000));
                if(!allowed(c,session))break;
                if(SystemClock.elapsedRealtime()>=deadline||NativeCallPolicy.remaining(at,System.currentTimeMillis())<=0){NativeCalls.clearIf(c,id,at);break;}
                try{if(!NativeCalls.recheckNotice(c,uid,id,at))break;}catch(Exception temporary){/* bounded timeout; never resurrect a stale invite */}
            }
        }catch(InterruptedException interrupted){Thread.currentThread().interrupt();}
        return Result.success();
    }
}
