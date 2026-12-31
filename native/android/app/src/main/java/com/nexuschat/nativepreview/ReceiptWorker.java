package com.nexuschat.nativepreview;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.OutOfQuotaPolicy;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.HttpsURLConnection;

/** Receipt-only background processing. Never updates readBy; actual FCM delivery triggers authenticated masked GET and atomic Firestore Commit. */
public final class ReceiptWorker extends Worker{
    static final String TAG="nexus-native-receipts";
    private static final String PROJECT="nexus-chat-56d9d",PREFIX="projects/"+PROJECT+"/databases/(default)/documents";
    private static final int MAX_RESPONSE=65536,MAX_ATTEMPTS=8;
    private static volatile Token cached;
    private static final class Token{
        final NativeSession.Session session;final String value;final long expiration;
        Token(NativeSession.Session s,String v,long e){session=s;value=v;expiration=e;}
    }
    private static final class Response{
        final int code;final JSONObject json;final long serverTime;
        Response(int c,JSONObject j,long s){code=c;json=j;serverTime=s;}
        boolean success(){return code>=200&&code<300;}
        boolean transientFailure(){
            return code==408||code==409||code==412||code==425||code==429||code>=500
                ||"FAILED_PRECONDITION".equals(json.optJSONObject("error")==null?"":json.optJSONObject("error").optString("status"));
        }
    }
    private static final class Rejected extends Exception{Rejected(){super("Receipt authorization unavailable");}}
    public ReceiptWorker(@NonNull Context context,@NonNull WorkerParameters params){super(context,params);}
    static void clearTokenCache(){cached=null;}
    private static boolean optedIn(Context context,String uid){
        SharedPreferences prefs=NexusMessagingService.preferences(context);
        return prefs.getBoolean("enabled",false)&&uid.equals(prefs.getString("uid",""));
    }
    private static boolean allowed(Context context,NativeSession.Session session){
        return session!=null&&optedIn(context,session.uid)&&NativeSession.active(context,session);
    }
    static void diagnostic(Context context,String uid,String status){
        if(ReceiptEnvelope.validUid(uid)&&optedIn(context,uid))NexusMessagingService.preferences(context).edit().putString("receipt.lastStatus",status).apply();
    }
    static void enqueue(Context context,ReceiptEnvelope event){
        if(!optedIn(context,event.uid))return;
        NativeSession.Session session=NativeSession.load(context);
        if(session==null||!event.uid.equals(session.uid)||!allowed(context,session)){diagnostic(context,event.uid,"session_missing");return;}
        try{
            Data input=new Data.Builder().putString("uid",event.uid).putString("chatId",event.chatId)
                .putString("messageId",event.messageId).putString("senderId",event.senderId)
                .putString("generation",session.generation).build();
            OneTimeWorkRequest.Builder work=new OneTimeWorkRequest.Builder(ReceiptWorker.class).setInputData(input)
                .addTag(TAG).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS);
            // API 31+: expedited work uses FCM's execution window; fall back respecting quotas.
            if(Build.VERSION.SDK_INT>=31)work.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST);
            String name="receipt-"+hash(event.uid+"\n"+session.generation+"\n"+event.chatId+"\n"+event.messageId);
            diagnostic(context,event.uid,"queued");
            WorkManager.getInstance(context.getApplicationContext()).enqueueUniqueWork(name,ExistingWorkPolicy.KEEP,work.build());
        }catch(Exception ignored){diagnostic(context,event.uid,"queue_unavailable");}
    }
    /** The FCM service may renew an already-confirmed device while WebView is closed. */
    static void enqueueRotation(Context context){
        SharedPreferences prefs=PushRotation.prefs(context);
        String uid=prefs.getString("uid",""),device=prefs.getString(PushRotation.DEVICE,""),epoch=prefs.getString(PushRotation.EPOCH,"");
        if(!PushRotation.allowed(context,uid,device,epoch))return;
        NativeSession.Session session=NativeSession.load(context);
        if(session==null||!uid.equals(session.uid))return;
        try{
            // No FCM token or Firebase credential is persisted in WorkManager's input data.
            Data input=new Data.Builder().putString("op","rotate").putString("uid",uid).putString("generation",session.generation)
                .putString("deviceId",device).putString("epoch",epoch).build();
            OneTimeWorkRequest work=new OneTimeWorkRequest.Builder(ReceiptWorker.class).setInputData(input).addTag(TAG)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS).build();
            String unique="push-rotation-"+hash(uid+"\n"+session.generation+"\n"+device+"\n"+epoch);
            WorkManager.getInstance(context.getApplicationContext()).enqueueUniqueWork(unique,ExistingWorkPolicy.REPLACE,work);
        }catch(Exception ignored){}
    }
    private boolean rotationAllowed(Context c,NativeSession.Session snapshot,String device,String epoch){
        return !isStopped()&&allowed(c,snapshot)&&PushRotation.allowed(c,snapshot.uid,device,epoch);
    }
    private Result rotationRetry(Context c,NativeSession.Session session,String device,String epoch){
        return rotationAllowed(c,session,device,epoch)&&getRunAttemptCount()<MAX_ATTEMPTS-1?Result.retry():Result.success();
    }
    private Result rotatePushRegistration(){
        Context c=getApplicationContext();String uid=getInputData().getString("uid"),device=getInputData().getString("deviceId"),
            epoch=getInputData().getString("epoch"),generation=getInputData().getString("generation");
        NativeSession.Session session=NativeSession.load(c);
        if(session==null||!session.uid.equals(uid)||!session.generation.equals(generation)||!rotationAllowed(c,session,device,epoch))return Result.success();
        try{
            String stamp=PushRotation.prefs(c).getString(PushRotation.FINGERPRINT,"");
            if(stamp.isEmpty())return Result.success();
            String fcmToken=com.google.android.gms.tasks.Tasks.await(com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken(),15,TimeUnit.SECONDS);
            if(!PushRotationPolicy.currentToken(stamp,fcmToken)||!rotationAllowed(c,session,device,epoch)||!PushRotation.unchanged(c,uid,device,epoch,stamp))return rotationRetry(c,session,device,epoch);
            String bearer=token(c,session);
            Uri.Builder uri=new Uri.Builder().scheme("https").authority("firestore.googleapis.com").appendPath("v1")
                .appendPath("projects").appendPath(PROJECT).appendPath("databases").appendPath("(default)").appendPath("documents")
                .appendPath("users").appendPath(uid).appendPath("private").appendPath("native-push-"+device);
            for(String field:new String[]{"kind","platform","schema","enabled"})uri.appendQueryParameter("mask.fieldPaths",field);
            Response document=request(uri.build().toString(),"GET",bearer,null,null);
            if(!document.success())return document.transientFailure()?rotationRetry(c,session,device,epoch):Result.success();
            String name=PREFIX+"/users/"+uid+"/private/native-push-"+device,time=document.json.optString("updateTime");
            JSONObject values=fields(document.json);
            if(!name.equals(document.json.optString("name"))||time.isEmpty()||time.length()>80||!"native-push".equals(str(values,"kind"))
                ||!"android".equals(str(values,"platform"))||!Long.valueOf(2).equals(number(values,"schema"))||!field(values,"enabled").optBoolean("booleanValue",false))return Result.success();
            if(!rotationAllowed(c,session,device,epoch)||!PushRotation.unchanged(c,uid,device,epoch,stamp))return rotationRetry(c,session,device,epoch);
            // Only token + server timestamp. Existing-document precondition prevents resurrection after unregister.
            JSONObject update=new JSONObject().put("name",name).put("fields",new JSONObject().put("token",new JSONObject().put("stringValue",fcmToken)));
            JSONObject write=new JSONObject().put("update",update).put("updateMask",new JSONObject().put("fieldPaths",new JSONArray().put("token")))
                .put("updateTransforms",new JSONArray().put(new JSONObject().put("fieldPath","updatedAt").put("setToServerValue","REQUEST_TIME")))
                .put("currentDocument",new JSONObject().put("updateTime",time));
            JSONObject body=new JSONObject().put("writes",new JSONArray().put(write));
            if(!rotationAllowed(c,session,device,epoch)||!PushRotation.unchanged(c,uid,device,epoch,stamp))return rotationRetry(c,session,device,epoch);
            Response saved=request("https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents:commit","POST",bearer,"application/json",body.toString());
            if(!saved.success())return saved.transientFailure()?rotationRetry(c,session,device,epoch):Result.success();
            return PushRotation.completed(c,uid,device,epoch,stamp)?Result.success():rotationRetry(c,session,device,epoch);
        }catch(Rejected denied){return Result.success();}
         catch(Exception failure){return rotationRetry(c,session,device,epoch);}
    }
    private static String hash(String input)throws Exception{
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
        StringBuilder value=new StringBuilder(64);for(byte b:digest)value.append(String.format(Locale.ROOT,"%02x",b&255));return value.toString();
    }
    private static String form(String value)throws Exception{return URLEncoder.encode(value,StandardCharsets.UTF_8.name());}
    private static JSONObject fields(JSONObject json){JSONObject value=json.optJSONObject("fields");return value==null?new JSONObject():value;}
    private static JSONObject field(JSONObject obj,String name){JSONObject value=obj.optJSONObject(name);return value==null?new JSONObject():value;}
    private static String str(JSONObject obj,String name){return field(obj,name).optString("stringValue","");}
    private static Long number(JSONObject obj,String name){
        JSONObject f=field(obj,name);
        try{
            if(f.has("integerValue"))return Long.parseLong(f.getString("integerValue"));
            if(f.has("doubleValue")){double n=f.getDouble("doubleValue");if(Double.isFinite(n)&&n>=Long.MIN_VALUE&&n<=Long.MAX_VALUE&&n==Math.rint(n))return (long)n;}
        }catch(Exception ignored){}
        return null;
    }
    private static long parseDate(String header){
        if(header==null)return 0;
        try{SimpleDateFormat parser=new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss z",Locale.US);parser.setLenient(false);
            java.util.Date date=parser.parse(header);return date==null?0:date.getTime();}catch(Exception ignored){return 0;}
    }
    private static byte[] read(InputStream stream)throws IOException{
        if(stream==null)return new byte[0];
        try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>MAX_RESPONSE)throw new IOException("Receipt response too large");out.write(buf,0,n);}return out.toByteArray();
        }
    }
    private static Response request(String url,String method,String bearer,String contentType,String body)throws Exception{
        URL endpoint=new URL(url);
        if(!"https".equals(endpoint.getProtocol())||(!"securetoken.googleapis.com".equals(endpoint.getHost())&&!"firestore.googleapis.com".equals(endpoint.getHost())))throw new Rejected();
        HttpsURLConnection connection=(HttpsURLConnection)endpoint.openConnection();
        try{
            connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(10000);connection.setReadTimeout(10000);
            connection.setRequestMethod(method);connection.setRequestProperty("Accept","application/json");connection.setUseCaches(false);
            if(bearer!=null)connection.setRequestProperty("Authorization","Bearer "+bearer);
            if(body!=null){byte[] bytes=body.getBytes(StandardCharsets.UTF_8);connection.setDoOutput(true);connection.setRequestProperty("Content-Type",contentType);
                connection.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=connection.getOutputStream()){out.write(bytes);}finally{java.util.Arrays.fill(bytes,(byte)0);}
            }
            int status=connection.getResponseCode();long date=parseDate(connection.getHeaderField("Date"));
            byte[] response=read(status>=200&&status<300?connection.getInputStream():connection.getErrorStream());
            try{JSONObject obj;
                try{obj=new JSONObject(new String(response,StandardCharsets.UTF_8));}
                catch(Exception malformed){if(status>=200&&status<300)throw new IOException("Receipt response unavailable");obj=new JSONObject();}
                return new Response(status,obj,date);
            }finally{java.util.Arrays.fill(response,(byte)0);}
        }finally{connection.disconnect();}
    }
    private static boolean validJwt(String token,String uid){
        if(token==null||token.length()>16384)return false;
        try{
            String[] p=token.split("\\.",-1);if(p.length!=3)return false;
            JSONObject claims=new JSONObject(new String(Base64.decode(p[1],Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP),StandardCharsets.UTF_8));
            // HTTPS protects token retrieval; Firestore verifies signature. Check claims for correct routing.
            return PROJECT.equals(claims.optString("aud"))&&("https://securetoken.google.com/"+PROJECT).equals(claims.optString("iss"))&&uid.equals(claims.optString("sub"));
        }catch(Exception ignored){return false;}
    }
    private static synchronized String token(Context context,NativeSession.Session session)throws Exception{
        if(!allowed(context,session))throw new Rejected();
        NativeSession.Session latest=NativeSession.load(context);if(!session.sameGeneration(latest))throw new Rejected();session=latest;
        Token old=cached;
        if(old!=null&&session.sameGeneration(old.session)&&session.refreshToken.equals(old.session.refreshToken)&&old.expiration>SystemClock.elapsedRealtime()+60000)return old.value;
        Response response=request("https://securetoken.googleapis.com/v1/token?key="+form(session.apiKey),"POST",null,"application/x-www-form-urlencoded",
            "grant_type=refresh_token&refresh_token="+form(session.refreshToken));
        if(!response.success()){if(response.transientFailure())throw new IOException("Receipt authorization retry");throw new Rejected();}
        String id=response.json.optString("id_token"),refresh=response.json.optString("refresh_token");long lifetime=response.json.optLong("expires_in",0L);
        if(!session.uid.equals(response.json.optString("user_id"))||!validJwt(id,session.uid)||lifetime<=0||!allowed(context,session))throw new Rejected();
        if(!NativeSession.replaceRefresh(context,session,refresh))throw new IOException("Receipt authorization retry");
        if(!allowed(context,session))throw new Rejected();
        synchronized(NativeSession.class){
            NativeSession.Session current=NativeSession.load(context);
            if(!session.sameGeneration(current)||!allowed(context,current))throw new Rejected();
            cached=new Token(current,id,SystemClock.elapsedRealtime()+Math.min(lifetime,3600L)*1000L);return id;
        }
    }
    private static Uri.Builder document(String chatId,String messageId){
        return new Uri.Builder().scheme("https").authority("firestore.googleapis.com").appendPath("v1")
            .appendPath("projects").appendPath(PROJECT).appendPath("databases").appendPath("(default)")
            .appendPath("documents").appendPath("chats").appendPath(chatId).appendPath("messages").appendPath(messageId);
    }
    private static String receiptMask(String uid){return "receivedBy."+((char)96)+uid+((char)96);}
    private Result retry(Context context,NativeSession.Session session){
        if(isStopped()||!allowed(context,session))return Result.success();
        if(getRunAttemptCount()>=MAX_ATTEMPTS-1){diagnostic(context,session.uid,"retry_exhausted");return Result.success();}
        diagnostic(context,session.uid,"retry");return Result.retry();
    }
    @NonNull @Override public Result doWork(){
        if("rotate".equals(getInputData().getString("op")))return rotatePushRegistration();
        Context context=getApplicationContext();
        String uid=getInputData().getString("uid"),generation=getInputData().getString("generation"),
            chat=getInputData().getString("chatId"),message=getInputData().getString("messageId"),sender=getInputData().getString("senderId");
        if(!ReceiptEnvelope.validUid(uid)||!ReceiptEnvelope.validId(chat,512)||!ReceiptEnvelope.validId(message,128)
            ||(sender!=null&&!sender.isEmpty()&&(!ReceiptEnvelope.validUid(sender)||sender.equals(uid))))return Result.success();
        NativeSession.Session session=NativeSession.load(context);
        if(session==null||!uid.equals(session.uid)||!session.generation.equals(generation)||!allowed(context,session))return Result.success();
        try{
            String bearer=token(context,session);if(isStopped()||!allowed(context,session))return Result.success();
            Uri.Builder get=document(chat,message);
            for(String f:new String[]{"id","chatId","senderId","timestamp","deletedAt","expiresAt",receiptMask(uid)})get.appendQueryParameter("mask.fieldPaths",f);
            Response response=request(get.build().toString(),"GET",bearer,null,null);
            if(!response.success()){if(response.transientFailure())return retry(context,session);diagnostic(context,uid,response.code==401||response.code==403?"denied":"message_unavailable");return Result.success();}
            JSONObject data=fields(response.json);String actualSender=str(data,"senderId");
            Long timestamp=number(data,"timestamp"),deleted=number(data,"deletedAt"),expires=number(data,"expiresAt");
            long now=response.serverTime>0?response.serverTime:System.currentTimeMillis(),checkedAt=SystemClock.elapsedRealtime();
            String documentName=PREFIX+"/chats/"+chat+"/messages/"+message;
            if(!documentName.equals(response.json.optString("name"))||!chat.equals(str(data,"chatId"))||!message.equals(str(data,"id"))
                ||!ReceiptEnvelope.validUid(actualSender)||uid.equals(actualSender)||(sender!=null&&!sender.isEmpty()&&!sender.equals(actualSender))
                ||timestamp==null||timestamp<=0||data.has("deletedAt")&&(deleted==null||deleted>0)||expires==null||expires<0||(expires>0&&expires<=now)){
                diagnostic(context,uid,"ignored");return Result.success();
            }
            JSONObject received=field(data,"receivedBy").optJSONObject("mapValue");JSONObject recipients=received==null?new JSONObject():fields(received);
            if(recipients.has(uid)){Long previous=number(recipients,uid);if(previous==null||previous>0){diagnostic(context,uid,"already_delivered");return Result.success();}}
            String updateTime=response.json.optString("updateTime");
            if(updateTime.isEmpty()||updateTime.length()>80||now<=0){diagnostic(context,uid,"message_unavailable");return Result.success();}
            // Compare-and-swap exact nested receivedBy field; preserve all other fields and receipts.
            JSONObject update=new JSONObject().put("name",documentName).put("fields",new JSONObject().put("receivedBy",new JSONObject()
                .put("mapValue",new JSONObject().put("fields",new JSONObject().put(uid,new JSONObject().put("integerValue",Long.toString(now)))))));
            JSONObject write=new JSONObject().put("update",update).put("updateMask",new JSONObject().put("fieldPaths",new JSONArray().put(receiptMask(uid))))
                .put("currentDocument",new JSONObject().put("updateTime",updateTime));
            JSONObject body=new JSONObject().put("writes",new JSONArray().put(write));
            if(isStopped()||!allowed(context,session))return Result.success();
            if(expires>0&&expires<=now+Math.max(0L,SystemClock.elapsedRealtime()-checkedAt)+1000L){diagnostic(context,uid,"ignored");return Result.success();}
            Response saved=request("https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents:commit","POST",bearer,"application/json",body.toString());
            if(saved.success()){diagnostic(context,uid,"delivered");return Result.success();}
            if(saved.transientFailure())return retry(context,session);
            diagnostic(context,uid,saved.code==401||saved.code==403?"denied":"receipt_unavailable");return Result.success();
        }catch(Rejected ignored){diagnostic(context,uid,"authorization_unavailable");return Result.success();}
         catch(IOException ignored){return retry(context,session);}
         catch(Exception ignored){diagnostic(context,uid,"receipt_unavailable");return Result.success();}
    }
}
