package com.nexuschat.nativepreview;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.work.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.*;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;
import static com.nexuschat.nativepreview.ReceiptWorker.*;

/** Real authenticated Firestore writes. No app service is held open for a quick reply/read. */
public final class MessageActionWorker extends Worker {
    private static final String KEY_ALIAS="nexus.notice.reply.v1", COMMIT="https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents:commit";
    public MessageActionWorker(@NonNull Context context,@NonNull WorkerParameters params){super(context,params);}
    private static synchronized SecretKey secret(boolean create)throws Exception{
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
        if(store.containsAlias(KEY_ALIAS))return (SecretKey)store.getKey(KEY_ALIAS,null);
        if(!create)throw new java.security.KeyStoreException("Reply not available");
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());
        return gen.generateKey();
    }
    static synchronized void clearKey(){try{KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);if(store.containsAlias(KEY_ALIAS))store.deleteEntry(KEY_ALIAS);}catch(Exception ignored){}}
    private static String aad(String uid,String generation,String chat,String operation){return uid+"\n"+generation+"\n"+chat+"\n"+operation;}
    private static String seal(String text,String aad)throws Exception{
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,secret(true));cipher.updateAAD(aad.getBytes(StandardCharsets.UTF_8));
        byte[] clear=text.getBytes(StandardCharsets.UTF_8);try{return Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+"."+Base64.encodeToString(cipher.doFinal(clear),Base64.NO_WRAP);}finally{Arrays.fill(clear,(byte)0);}
    }
    private static String open(String encoded,String aad)throws Exception{
        if(encoded==null||encoded.length()>6000)throw new IOException("Reply unavailable");String[] parts=encoded.split("\\.",-1);if(parts.length!=2)throw new IOException("Reply unavailable");
        byte[] iv=Base64.decode(parts[0],Base64.NO_WRAP),encrypted=Base64.decode(parts[1],Base64.NO_WRAP);if(iv.length!=12)throw new IOException("Reply unavailable");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,secret(false),new GCMParameterSpec(128,iv));cipher.updateAAD(aad.getBytes(StandardCharsets.UTF_8));
        byte[] clear=cipher.doFinal(encrypted);try{return new String(clear,StandardCharsets.UTF_8);}finally{Arrays.fill(clear,(byte)0);}
    }
    static void enqueue(Context c,NativeSession.Session s,String chat,String[] ids,String id,String kind,String reply){
        try{
            Data.Builder data=new Data.Builder().putString("uid",s.uid).putString("generation",s.generation).putString("chat",chat)
                .putStringArray("ids",ids).putString("id",id).putString("kind",kind).putLong("created",System.currentTimeMillis());
            // WorkManager persists only ciphertext, never the actual typed reply.
            if(MessageActionPolicy.REPLY.equals(kind))data.putString("sealed",seal(reply,aad(s.uid,s.generation,chat,id)));
            OneTimeWorkRequest.Builder work=new OneTimeWorkRequest.Builder(MessageActionWorker.class).setInputData(data.build()).addTag(TAG)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS);
            if(Build.VERSION.SDK_INT>=31)work.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST);
            WorkManager.getInstance(c.getApplicationContext()).enqueueUniqueWork("notice-action-"+id,ExistingWorkPolicy.KEEP,work.build());
        }catch(Exception failure){MessageNotices.actionFailed(c,s.uid,chat,ids);}
    }
    private boolean authorized(Context c,NativeSession.Session s,String chat){return !isStopped()&&NativeSession.active(c,s)&&MessageNotices.preview(c,s.uid,chat);}
    private static JSONObject val(String v)throws JSONException{return new JSONObject().put("stringValue",v);}
    private static JSONObject val(long v)throws JSONException{return new JSONObject().put("integerValue",Long.toString(v));}
    private static JSONObject map(JSONObject fields)throws JSONException{return new JSONObject().put("mapValue",new JSONObject().put("fields",fields));}
    private static JSONObject fieldMap(JSONObject data,String key){JSONObject m=field(data,key).optJSONObject("mapValue");return m==null?new JSONObject():fields(m);}
    private static String mask(String key,String uid){return key+".`"+uid+"`";}
    private static List<String> list(JSONObject values,String key){
        JSONObject array=field(values,key).optJSONObject("arrayValue");JSONArray a=array==null?null:array.optJSONArray("values");List<String> out=new ArrayList<>();
        if(a!=null)for(int i=0;i<a.length();i++){JSONObject item=a.optJSONObject(i);if(item!=null&&ReceiptEnvelope.validUid(item.optString("stringValue")))out.add(item.optString("stringValue"));}return out;
    }
    private static JSONObject update(String name,JSONObject values,JSONArray paths,String time)throws Exception{
        return new JSONObject().put("update",new JSONObject().put("name",name).put("fields",values)).put("updateMask",new JSONObject().put("fieldPaths",paths))
            .put("currentDocument",new JSONObject().put("updateTime",time));
    }
    private static boolean available(Response r,String name){return r.success()&&name.equals(r.json.optString("name"))&&!r.json.optString("updateTime").isEmpty()&&r.json.optString("updateTime").length()<=80;}
    private static boolean receipts(String bearer,String uid,String peer)throws Exception{
        for(String id:Arrays.asList(uid,peer)){
            Response user=masked(bearer,firestoreDoc("users",id),"privacy.readReceipts");
            if(!user.success())return false;JSONObject privacy=fieldMap(fields(user.json),"privacy");
            if(field(privacy,"readReceipts").optBoolean("booleanValue",true)==false)return false;
        }return true;
    }
    private Result failure(Context c,NativeSession.Session s,String chat,String[] ids,boolean retry){
        if(retry&&authorized(c,s,chat)&&getRunAttemptCount()<4&&MessageActionPolicy.fresh(getInputData().getLong("created",0L),System.currentTimeMillis()))return Result.retry();
        if(authorized(c,s,chat))MessageNotices.actionFailed(c,s.uid,chat,ids);return Result.success();
    }
    @NonNull @Override public Result doWork(){
        Context c=getApplicationContext();Data data=getInputData();String uid=data.getString("uid"),chat=data.getString("chat"),id=data.getString("id"),kind=data.getString("kind"),generation=data.getString("generation");String[] ids=data.getStringArray("ids");
        if(!ReceiptEnvelope.validUid(uid)||!ReceiptEnvelope.validId(chat,512)||!MessageActionPolicy.validIds(ids)||!MessageActionPolicy.kind(kind)||id==null||!id.matches("[a-f0-9-]{36}"))return Result.success();
        NativeSession.Session s=NativeSession.load(c);
        if(s==null||!uid.equals(s.uid)||!s.generation.equals(generation)||!authorized(c,s,chat))return Result.success();
        if(!MessageActionPolicy.fresh(data.getLong("created",0L),System.currentTimeMillis()))return failure(c,s,chat,ids,false);
        try{
            String bearer=token(c,s);if(!authorized(c,s,chat))return Result.success();
            String roomName=PREFIX+"/chats/"+chat;
            Response room=masked(bearer,firestoreDoc("chats",chat),"kind","participants","admins","sendPolicy","moderationRemoved","disappearingMs","lastMessage","unreadCount."+(char)96+uid+(char)96);
            if(!available(room,roomName))return failure(c,s,chat,ids,room.transientFailure());
            JSONObject r=fields(room.json);String roomKind=r.has("kind")?str(r,"kind"):"direct";List<String> participants=list(r,"participants");
            if(!participants.contains(uid)||flag(r,"moderationRemoved")||!("direct".equals(roomKind)||"group".equals(roomKind)))return failure(c,s,chat,ids,false);
            long now=room.serverTime>0?room.serverTime:System.currentTimeMillis();JSONArray writes=new JSONArray();
            if(MessageActionPolicy.REPLY.equals(kind)){
                String text=MessageActionPolicy.reply(open(data.getString("sealed"),aad(uid,generation,chat,id)));
                if(text.isEmpty()||!MessageActionPolicy.maySend(uid,roomKind,r.has("sendPolicy")?str(r,"sendPolicy"):"everyone",participants,list(r,"admins")))return failure(c,s,chat,ids,false);
                String messageName=roomName+"/messages/"+id;
                // Deterministic ID avoids duplicate messages after an ambiguous response. Read existing receipt before retrying.
                Response prior=masked(bearer,document(chat,id),"id","chatId","senderId");
                if(prior.success()){
                    JSONObject p=fields(prior.json);if(messageName.equals(prior.json.optString("name"))&&id.equals(str(p,"id"))&&chat.equals(str(p,"chatId"))&&uid.equals(str(p,"senderId"))){MessageNotices.actionCompleted(c,uid,chat,ids);return Result.success();}
                    return failure(c,s,chat,ids,false);
                }
                if(prior.code!=404)return failure(c,s,chat,ids,prior.transientFailure());
                Long duration=number(r,"disappearingMs");long expires=duration!=null&&duration>0?now+duration:0;
                JSONObject f=new JSONObject().put("id",val(id)).put("chatId",val(chat)).put("senderId",val(uid)).put("content",val(text)).put("type",val("text")).put("timestamp",val(now))
                    .put("expiresAt",val(expires)).put("status",val("sent")).put("receivedBy",map(new JSONObject())).put("readBy",map(new JSONObject())).put("reactions",map(new JSONObject()));
                writes.put(new JSONObject().put("update",new JSONObject().put("name",messageName).put("fields",f))
                    .put("updateTransforms",new JSONArray().put(new JSONObject().put("fieldPath","serverSentAt").put("setToServerValue","REQUEST_TIME")))
                    .put("currentDocument",new JSONObject().put("exists",false)));
                JSONObject preview=new JSONObject().put("id",val(id)).put("senderId",val(uid)).put("content",val(expires>0?"Mensaje temporal":text)).put("timestamp",val(now)).put("type",val("text"));
                if(expires>0)preview.put("expiresAt",val(expires));
                JSONArray increments=new JSONArray();for(String other:participants)if(!uid.equals(other))increments.put(new JSONObject().put("fieldPath",mask("unreadCount",other)).put("increment",val(1)));
                JSONObject roomUpdate=update(roomName,new JSONObject().put("lastMessage",map(preview)),new JSONArray().put("lastMessage"),room.json.optString("updateTime"));
                if(increments.length()>0)roomUpdate.put("updateTransforms",increments);writes.put(roomUpdate);
            }else{
                long lastRead=0;boolean read="group".equals(roomKind);
                if(!read&&participants.size()==2)read=receipts(bearer,uid,participants.get(0).equals(uid)?participants.get(1):participants.get(0));
                for(String message:ids){
                    if(!authorized(c,s,chat))return Result.success();String messageName=roomName+"/messages/"+message;
                    Response msg=masked(bearer,document(chat,message),"id","chatId","senderId","timestamp","expiresAt","deletedAt",mask("receivedBy",uid),mask("readBy",uid));
                    if(!available(msg,messageName)){if(msg.transientFailure())return failure(c,s,chat,ids,true);continue;}
                    JSONObject mv=fields(msg.json);Long time=number(mv,"timestamp"),expires=number(mv,"expiresAt"),deleted=number(mv,"deletedAt");
                    if(!message.equals(str(mv,"id"))||!chat.equals(str(mv,"chatId"))||!ReceiptEnvelope.validUid(str(mv,"senderId"))||uid.equals(str(mv,"senderId"))||time==null||time<=0||expires==null||expires>0&&expires<=now||deleted!=null&&deleted>0)continue;
                    lastRead=Math.max(lastRead,time);JSONObject f=new JSONObject();JSONArray paths=new JSONArray();
                    for(String key:read?new String[]{"receivedBy","readBy"}:new String[]{"receivedBy"}){
                        Long old=number(fieldMap(mv,key),uid);if(old!=null&&old>0)continue;f.put(key,map(new JSONObject().put(uid,val(now))));paths.put(mask(key,uid));
                    }
                    if(paths.length()>0)writes.put(update(messageName,f,paths,msg.json.optString("updateTime")));
                }
                JSONObject last=fieldMap(r,"lastMessage");Long latest=number(last,"timestamp");
                // Clear only our unread counter and only if there is no newer message than the displayed snapshot.
                if(MessageActionPolicy.clearUnread(lastRead,latest==null?0:latest)){
                    writes.put(update(roomName,new JSONObject().put("unreadCount",map(new JSONObject().put(uid,val(0)))),new JSONArray().put(mask("unreadCount",uid)),room.json.optString("updateTime")));
                    // This is the same private manual-unread flag used by the in-app action.
                    writes.put(new JSONObject().put("update",new JSONObject().put("name",PREFIX+"/users/"+uid+"/conversations/"+chat)
                        .put("fields",new JSONObject().put("unread",new JSONObject().put("booleanValue",false))))
                        .put("updateMask",new JSONObject().put("fieldPaths",new JSONArray().put("unread"))));
                }
            }
            if(!authorized(c,s,chat))return Result.success();
            if(writes.length()>0){Response done=request(COMMIT,"POST",bearer,"application/json",new JSONObject().put("writes",writes).toString());if(!done.success())return failure(c,s,chat,ids,done.transientFailure());}
            MessageNotices.actionCompleted(c,uid,chat,ids);return Result.success();
        }catch(Exception denied){return failure(c,s,chat,ids,denied instanceof IOException);}
    }
}
