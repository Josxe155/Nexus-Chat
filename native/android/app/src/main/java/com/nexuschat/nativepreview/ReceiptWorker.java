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
    /** Read notification details with the recipient's own Firebase session, never privileged emitter credentials. */
    static void enqueueMessagePreview(Context c,ReceiptEnvelope event,String category,long at){
        if(!MessageNotices.allowed(c,event.uid,category)||!MessageNotices.preview(c,event.uid,event.chatId))return;
        NativeSession.Session session=NativeSession.load(c);
        if(session==null||!event.uid.equals(session.uid)||!allowed(c,session))return;
        try{
            Data d=new Data.Builder().putString("op","preview").putString("uid",event.uid).putString("generation",session.generation)
                .putString("chatId",event.chatId).putString("messageId",event.messageId).putString("senderId",event.senderId)
                .putString("category",category).putLong("at",at).build();
            OneTimeWorkRequest.Builder work=new OneTimeWorkRequest.Builder(ReceiptWorker.class).setInputData(d).addTag(TAG)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS);
            if(Build.VERSION.SDK_INT>=31)work.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST);
            String unique="notice-"+hash(event.uid+"\n"+session.generation+"\n"+event.chatId+"\n"+event.messageId);
            WorkManager.getInstance(c.getApplicationContext()).enqueueUniqueWork(unique,ExistingWorkPolicy.KEEP,work.build());
        }catch(Exception ignored){}
    }
    private boolean noticeAllowed(Context c,NativeSession.Session ss,String category,String chat,String message){
        return !isStopped()&&allowed(c,ss)&&MessageNotices.allowed(c,ss.uid,category)&&MessageNotices.preview(c,ss.uid,chat)
            &&MessageNotices.active(c,ss.uid,chat,message);
    }
    private static Uri.Builder firestoreDoc(String... parts){
        Uri.Builder uri=new Uri.Builder().scheme("https").authority("firestore.googleapis.com").appendPath("v1").appendPath("projects")
            .appendPath(PROJECT).appendPath("databases").appendPath("(default)").appendPath("documents");
        for(String part:parts)uri.appendPath(part);
        return uri;
    }
    private static Response masked(String bearer,Uri.Builder uri,String... fields)throws Exception{
        for(String f:fields)uri.appendQueryParameter("mask.fieldPaths",f);
        return request(uri.build().toString(),"GET",bearer,null,null);
    }
    private static boolean flag(JSONObject values,String key){return field(values,key).optBoolean("booleanValue",false);}
    private Result previewMessage(){
        Context c=getApplicationContext();Data input=getInputData();
        String uid=input.getString("uid"),chat=input.getString("chatId"),message=input.getString("messageId"),sender=input.getString("senderId"),
            category=input.getString("category"),generation=input.getString("generation");
        long arrival=input.getLong("at",0);
        if(!ReceiptEnvelope.validUid(uid)||!ReceiptEnvelope.validId(chat,512)||!ReceiptEnvelope.validId(message,128)
            ||!MessageNoticePolicy.category(category)||(sender!=null&&!sender.isEmpty()&&(!ReceiptEnvelope.validUid(sender)||uid.equals(sender)))
            ||arrival<=0||System.currentTimeMillis()-arrival>600_000)return Result.success();
        NativeSession.Session ss=NativeSession.load(c);
        if(ss==null||!uid.equals(ss.uid)||!ss.generation.equals(generation)||!noticeAllowed(c,ss,category,chat,message))return Result.success();
        try{
            String bearer=token(c,ss);
            if(!noticeAllowed(c,ss,category,chat,message))return Result.success();
            Response msg=masked(bearer,document(chat,message),"id","chatId","senderId","type","content","voiceNote","voiceDurationMs","fileUrl","viewOnce","expiresAt","deletedAt","timestamp","sealed.v","readBy."+(char)96+uid+(char)96);
            if(!msg.success())return msg.transientFailure()&&getRunAttemptCount()<2?Result.retry():Result.success();
            JSONObject values=fields(msg.json);String actual=str(values,"senderId");
            Long timestamp=number(values,"timestamp"),deleted=number(values,"deletedAt"),expires=number(values,"expiresAt");
            long now=msg.serverTime>0?msg.serverTime:System.currentTimeMillis();
            JSONObject read=field(values,"readBy").optJSONObject("mapValue");
            if(!msg.json.optString("name").equals(PREFIX+"/chats/"+chat+"/messages/"+message)||!message.equals(str(values,"id"))
                ||!chat.equals(str(values,"chatId"))||!ReceiptEnvelope.validUid(actual)||uid.equals(actual)||(sender!=null&&!sender.isEmpty()&&!sender.equals(actual))
                ||timestamp==null||timestamp<=0||timestamp>now+30_000||values.has("deletedAt")&&(deleted==null||deleted>0)
                ||expires==null||expires<0||(expires>0&&expires<=now)||(read!=null&&number(fields(read),uid)!=null&&number(fields(read),uid)>0))return Result.success();
            if(!noticeAllowed(c,ss,category,chat,message))return Result.success();
            // Public contact name still uses ordinary signed-in Firebase rules.
            String name=null,title=null;
            try{
                Response profile=masked(bearer,firestoreDoc("users",actual),"uid","nombre","moderationRemoved");
                JSONObject p=fields(profile.json);
                if(profile.success()&&profile.json.optString("name").equals(PREFIX+"/users/"+actual)&&actual.equals(str(p,"uid"))&&!flag(p,"moderationRemoved"))
                    name=MessageNoticePolicy.name(str(p,"nombre"));
            }catch(Exception ignored){}
            if(!noticeAllowed(c,ss,category,chat,message))return Result.success();
            if("groups".equals(category)){
                try{
                    Response group=masked(bearer,firestoreDoc("chats",chat),"title","kind");
                    if(group.success()&&group.json.optString("name").equals(PREFIX+"/chats/"+chat)&&"group".equals(str(fields(group.json),"kind")))
                        title=MessageNoticePolicy.text(str(fields(group.json),"title"),75);
                }catch(Exception ignored){}
            }
            if(!noticeAllowed(c,ss,category,chat,message))return Result.success();
            Long duration=number(values,"voiceDurationMs");
            if(duration==null&&"audio".equals(str(values,"type"))&&flag(values,"voiceNote")&&!flag(values,"viewOnce")&&!values.has("sealed")&&expires==0)
                duration=voiceDuration(c,ss,bearer,actual,chat,message,category,str(values,"fileUrl"));
            String body=MessageNoticePolicy.body(str(values,"type"),str(values,"content"),flag(values,"voiceNote"),duration,
                flag(values,"viewOnce"),values.has("sealed"),expires);
            MessageNotices.post(c,uid,chat,message,category,timestamp,name==null?"Contacto Nexus":name,title,body,null,true);
            if(name!=null&&noticeAllowed(c,ss,category,chat,message)){
                // Avatar is optional; only authorized small profile images, never arbitrary URLs or chat media.
                android.graphics.Bitmap photo=profileAvatar(c,ss,bearer,actual,chat,message,category);
                if(photo!=null&&noticeAllowed(c,ss,category,chat,message))
                    MessageNotices.post(c,uid,chat,message,category,timestamp,name,title,body,photo,true);
            }
            return Result.success();
        }catch(Rejected ignored){return Result.success();}
         catch(Exception ignored){return getRunAttemptCount()<2&&noticeAllowed(c,ss,category,chat,message)?Result.retry():Result.success();}
    }
    private Long voiceDuration(Context c,NativeSession.Session ss,String bearer,String sender,String chat,String message,String category,String reference){
        byte[] raw=null;
        try{
            if(!reference.matches("/api/media/[a-f0-9-]{36}")||!noticeAllowed(c,ss,category,chat,message))return null;
            String id=reference.substring("/api/media/".length());
            Response manifest=masked(bearer,firestoreDoc("mediaFiles",id),"owner","scope","chatId","referenceId","type","size","key","complete","chunks","expiresAt","viewOnce","sealedKey.v");
            JSONObject meta=fields(manifest.json);Long size=number(meta,"size");
            if(!manifest.success()||!manifest.json.optString("name").equals(PREFIX+"/mediaFiles/"+id)||!sender.equals(str(meta,"owner"))
                ||!"chat".equals(str(meta,"scope"))||!chat.equals(str(meta,"chatId"))||!message.equals(str(meta,"referenceId"))
                ||!"audio/wav".equals(str(meta,"type"))||size==null||size<44||size>20L*1024*1024
                ||!Long.valueOf((size+1048575)/1048576).equals(number(meta,"chunks"))||!Long.valueOf(0).equals(number(meta,"expiresAt"))
                ||!flag(meta,"complete")||flag(meta,"viewOnce")||meta.has("sealedKey")||!noticeAllowed(c,ss,category,chat,message))return null;
            raw=firstChunk(bearer,id,str(meta,"key"),(int)Math.min(size,1048576L));
            return raw!=null&&noticeAllowed(c,ss,category,chat,message)?MessageNoticePolicy.wavDuration(raw,size):null;
        }catch(Exception ignored){return null;}
        finally{if(raw!=null)java.util.Arrays.fill(raw,(byte)0);}
    }
    private static byte[] firstChunk(String bearer,String id,String encodedKey,int size)throws Exception{
        byte[] key=null,cipher=null;
        try{
            if(encodedKey.length()!=44||size<=0||size>1048576)return null;
            key=Base64.decode(encodedKey,Base64.DEFAULT);if(key.length!=32)return null;
            Uri url=new Uri.Builder().scheme("https").authority("nexus-chat-56d9d-default-rtdb.firebaseio.com")
                .appendPath("clientMedia").appendPath(id).appendPath("chunks").appendPath("0.json").appendQueryParameter("auth",bearer).build();
            HttpsURLConnection connection=(HttpsURLConnection)new URL(url.toString()).openConnection();JSONObject chunk;
            try{
                connection.setInstanceFollowRedirects(false);connection.setUseCaches(false);connection.setConnectTimeout(4000);connection.setReadTimeout(4000);
                if(connection.getResponseCode()!=200)return null;
                try(InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>size*2+256)return null;out.write(buf,0,n);}
                    chunk=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
                }
            }finally{connection.disconnect();}
            if(chunk.optString("iv").length()>32||chunk.optString("cipher").length()>size*2+256)return null;
            byte[] iv=Base64.decode(chunk.optString("iv"),Base64.DEFAULT);cipher=Base64.decode(chunk.optString("cipher"),Base64.DEFAULT);
            if(iv.length!=12||cipher.length!=size+16)return null;
            javax.crypto.Cipher decrypt=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            decrypt.init(javax.crypto.Cipher.DECRYPT_MODE,new javax.crypto.spec.SecretKeySpec(key,"AES"),new javax.crypto.spec.GCMParameterSpec(128,iv));
            return decrypt.doFinal(cipher);
        }finally{if(key!=null)java.util.Arrays.fill(key,(byte)0);if(cipher!=null)java.util.Arrays.fill(cipher,(byte)0);}
    }
    private static final int AVATAR_MAX=256*1024;
    private android.graphics.Bitmap profileAvatar(Context c,NativeSession.Session ss,String bearer,String sender,String chat,String message,String category){
        byte[] raw=null,key=null,cipher=null;
        try{
            Response photo=masked(bearer,firestoreDoc("users",sender,"details","photo"),"foto");
            if(!photo.success()||!photo.json.optString("name").equals(PREFIX+"/users/"+sender+"/details/photo"))return null;
            String reference=str(fields(photo.json),"foto");
            if(!noticeAllowed(c,ss,category,chat,message))return null;
            // A Google-assigned photo is visible only when the recipient was allowed to read details/photo.
            // No Firebase credential or authentication header ever leaves the Firebase project for this fetch.
            if(reference.startsWith("https://"))return googleAvatar(c,ss,category,chat,message,reference);
            if(!reference.matches("/api/media/[a-f0-9-]{36}")||!noticeAllowed(c,ss,category,chat,message))return null;
            String id=reference.substring("/api/media/".length());
            Response manifest=masked(bearer,firestoreDoc("mediaFiles",id),"owner","scope","type","size","key","complete","chunks","expiresAt","viewOnce","sealedKey.v");
            JSONObject meta=fields(manifest.json);Long size=number(meta,"size");
            if(!manifest.success()||!manifest.json.optString("name").equals(PREFIX+"/mediaFiles/"+id)||!sender.equals(str(meta,"owner"))
                ||!"profile".equals(str(meta,"scope"))||!str(meta,"type").matches("image/(jpeg|png|webp|avif)")||size==null||size<=0||size>AVATAR_MAX
                ||!Long.valueOf(1).equals(number(meta,"chunks"))||!Long.valueOf(0).equals(number(meta,"expiresAt"))||!flag(meta,"complete")
                ||flag(meta,"viewOnce")||meta.has("sealedKey")||!noticeAllowed(c,ss,category,chat,message))return null;
            String encodedKey=str(meta,"key");if(encodedKey.length()!=44)return null;
            key=Base64.decode(encodedKey,Base64.DEFAULT);if(key.length!=32)return null;
            // RTDB REST uses the Firebase ID token for the same recipient. Fixed first-party host and path, no redirects/logs.
            Uri url=new Uri.Builder().scheme("https").authority("nexus-chat-56d9d-default-rtdb.firebaseio.com")
                .appendPath("clientMedia").appendPath(id).appendPath("chunks").appendPath("0.json").appendQueryParameter("auth",bearer).build();
            HttpsURLConnection connection=(HttpsURLConnection)new URL(url.toString()).openConnection();
            JSONObject chunk;
            try{
                connection.setInstanceFollowRedirects(false);connection.setUseCaches(false);connection.setConnectTimeout(4000);connection.setReadTimeout(4000);
                if(connection.getResponseCode()!=200)return null;
                try(InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>AVATAR_MAX*2)return null;out.write(buf,0,n);}
                    chunk=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
                }
            }finally{connection.disconnect();}
            if(chunk.optString("iv").length()>32||chunk.optString("cipher").length()>AVATAR_MAX*2)return null;
            byte[] iv=Base64.decode(chunk.optString("iv"),Base64.DEFAULT);cipher=Base64.decode(chunk.optString("cipher"),Base64.DEFAULT);
            if(iv.length!=12||cipher.length!=size+16)return null;
            javax.crypto.Cipher decrypt=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            decrypt.init(javax.crypto.Cipher.DECRYPT_MODE,new javax.crypto.spec.SecretKeySpec(key,"AES"),new javax.crypto.spec.GCMParameterSpec(128,iv));
            raw=decrypt.doFinal(cipher);if(raw.length!=size||!noticeAllowed(c,ss,category,chat,message))return null;
            return decodeAvatar(raw);
        }catch(Exception ignored){return null;}
        finally{if(raw!=null)java.util.Arrays.fill(raw,(byte)0);if(key!=null)java.util.Arrays.fill(key,(byte)0);if(cipher!=null)java.util.Arrays.fill(cipher,(byte)0);}
    }
    private android.graphics.Bitmap googleAvatar(Context c,NativeSession.Session ss,String category,String chat,String message,String reference){
        byte[] bytes=null;
        try{
            if(reference.length()>2048)return null;
            URL url=new URL(reference);
            String host=url.getHost();
            if(!"https".equals(url.getProtocol())||(!"lh3.googleusercontent.com".equals(host)&&!"lh4.googleusercontent.com".equals(host)&&!"lh5.googleusercontent.com".equals(host)&&!"lh6.googleusercontent.com".equals(host))
                ||url.getUserInfo()!=null||url.getPort()!=-1||url.getRef()!=null||!noticeAllowed(c,ss,category,chat,message))return null;
            HttpsURLConnection connection=(HttpsURLConnection)url.openConnection();
            try{
                connection.setInstanceFollowRedirects(false);connection.setUseCaches(false);connection.setConnectTimeout(3500);connection.setReadTimeout(3500);
                if(connection.getResponseCode()!=200)return null;
                String mime=connection.getContentType();
                if(mime==null||!mime.matches("image/(jpeg|png|webp|avif)(;.*)?"))return null;
                try(InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>AVATAR_MAX)return null;out.write(buf,0,n);}
                    bytes=out.toByteArray();
                }
            }finally{connection.disconnect();}
            return noticeAllowed(c,ss,category,chat,message)?decodeAvatar(bytes):null;
        }catch(Exception ignored){return null;}
        finally{if(bytes!=null)java.util.Arrays.fill(bytes,(byte)0);}
    }
    private static android.graphics.Bitmap decodeAvatar(byte[] raw){
        android.graphics.BitmapFactory.Options options=new android.graphics.BitmapFactory.Options();options.inJustDecodeBounds=true;
        android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.length,options);
        if(options.outWidth<=0||options.outHeight<=0||options.outWidth>4096||options.outHeight>4096)return null;
        options.inJustDecodeBounds=false;options.inSampleSize=1;
        while(Math.max(options.outWidth,options.outHeight)/options.inSampleSize>256)options.inSampleSize*=2;
        return android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.length,options);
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
    static synchronized String token(Context context,NativeSession.Session session)throws Exception{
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
        if("preview".equals(getInputData().getString("op")))return previewMessage();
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
