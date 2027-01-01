package com.nexuschat.nativepreview;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.Icon;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Native incoming call listener. Only the current opted-in Firebase session can access its inbox. */
final class NativeCalls {
    static final String EXTRA="nexus.native.call.ticket", ACTION="nexus.native.call.action";
    private static final String RTDB="https://nexus-chat-56d9d-default-rtdb.firebaseio.com", FS="https://firestore.googleapis.com/v1/projects/nexus-chat-56d9d/databases/(default)/documents/";
    private static final String STORE="nexus_native_calls";
    static final int ONGOING=0x4e5803;
    private static final int NOTIFICATION=0x4e5801, MAX_JSON=512*1024, MAX_PHOTO=5*1024*1024;
    private static final ScheduledExecutorService work=Executors.newScheduledThreadPool(2);
    private static volatile Thread listener;
    private static volatile HttpsURLConnection stream;
    private static volatile int epoch;
    private static volatile String listenerUid="";
    private static MediaPlayer foregroundRing;
    private static String activeId="", activeUid="", activeNonce="", activePeer="", activeName="", activeMode="";
    private static long activeSince;
    private static boolean hangupRequested;
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(STORE,Context.MODE_PRIVATE);}
    private static SharedPreferences notice(Context c){return NexusMessagingService.preferences(c);}
    static boolean opted(Context c){return notice(c).getBoolean("enabled",false)&&notice(c).getBoolean("category.calls",false)&&NativeCallPolicy.uid(notice(c).getString("uid",""))&&canNotify(c);}
    /** Calls are available by default for the authenticated account with its existing call notices enabled. */
    static boolean background(Context c){
        NativeSession.Session current=NativeSession.load(c);
        return NativeCallPolicy.backgroundAllowed(opted(c),notice(c).getString("uid",""),current==null?"":current.uid);
    }
    // Idle background delivery belongs to FCM, not a sticky service or RTDB connection.
    static synchronized void start(Context context){
        Context c=context.getApplicationContext();
        if(!background(c)){stop(c,false);return;}
        if(!MainActivity.visible){stopListener();return;}
        String uid=notice(c).getString("uid","");
        if(listener!=null&&listener.isAlive()&&uid.equals(listenerUid))return;
        stopListener();listenerUid=uid;int generation=++epoch;
        listener=new Thread(()->listen(c,uid,generation),"nexus-call-inbox");listener.setDaemon(true);listener.start();refreshInbox(c);
    }
    static void restore(Context c){
        // Remove the old permanent availability card and its deprecated Android channel.
        manager(c).cancel(0x4e5802);
        if(Build.VERSION.SDK_INT>=26)manager(c).deleteNotificationChannel("nexus.call.listener");
        start(c);
        if(MainActivity.visible&&background(c))startOngoingService(c);
    }
    private static synchronized void startOngoingService(Context context){
        if(!MainActivity.visible||activeId.isEmpty()||session(context,activeUid)==null||NativeCallListenerService.running)return;
        Context c=context.getApplicationContext();
        try{
            Intent intent=new Intent(c,NativeCallListenerService.class);
            if(Build.VERSION.SDK_INT>=26)c.startForegroundService(intent);else c.startService(intent);
        }catch(RuntimeException ignored){diagnostic(c,activeUid,"ongoing_service_unavailable");}
    }
    private static synchronized void stopListener(){
        epoch++;Thread t=listener;listener=null;listenerUid="";
        HttpsURLConnection conn=stream;stream=null;
        if(conn!=null)conn.disconnect();if(t!=null)t.interrupt();
    }
    static synchronized void serviceDestroyed(Context c){
        if(!activeId.isEmpty()){diagnostic(c,activeUid,"ongoing_service_unavailable");postOngoing(c,null);}
    }
    static synchronized void stop(Context c,boolean clearOptIn){
        stopListener();clear(c);clearOngoing(c);stopRing();
        try{c.stopService(new Intent(c,NativeCallListenerService.class));}catch(Exception ignored){}
        if(clearOptIn)prefs(c).edit().clear().apply();
    }
    private static NativeSession.Session session(Context c,String uid){
        if(!opted(c)||!uid.equals(notice(c).getString("uid","")))return null;
        NativeSession.Session s=NativeSession.load(c);return s!=null&&uid.equals(s.uid)?s:null;
    }
    private static boolean live(Context c,String uid,int generation){return MainActivity.visible&&generation==epoch&&session(c,uid)!=null&&!Thread.currentThread().isInterrupted();}
    private static String token(Context c,String uid)throws Exception{
        NativeSession.Session s=session(c,uid);if(s==null)throw new IOException("session");return ReceiptWorker.token(c,s);
    }
    private static HttpsURLConnection connect(String url,String accept,int timeout)throws Exception{
        HttpsURLConnection con=(HttpsURLConnection)new URL(url).openConnection();con.setInstanceFollowRedirects(false);con.setUseCaches(false);
        con.setConnectTimeout(4000);con.setReadTimeout(timeout);con.setRequestProperty("Accept",accept);return con;
    }
    private static String auth(String token)throws Exception{return URLEncoder.encode(token,StandardCharsets.UTF_8.name());}
    private static Object readJson(HttpsURLConnection con,int maximum)throws Exception{
        if(con.getResponseCode()!=200){con.disconnect();throw new IOException("request");}
        try(InputStream in=con.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1){if(out.size()+n>maximum)throw new IOException("size");out.write(buffer,0,n);}
            return new JSONTokener(new String(out.toByteArray(),StandardCharsets.UTF_8)).nextValue();
        }finally{con.disconnect();}
    }
    private static JSONObject obj(Object x){return x instanceof JSONObject?(JSONObject)x:new JSONObject();}
    static HttpsURLConnection rtdbConnection(String path,String token,String accept,int timeout)throws Exception{
        String origin=RTDB+path+"?auth="+auth(token);
        HttpsURLConnection con=connect(origin,accept,timeout);
        for(int redirects=0;redirects<3;redirects++){
            try{
                int response=con.getResponseCode();
                if(response!=307&&response!=308)return con;
                String target=con.getHeaderField("Location");con.disconnect();
                String next=NativeRtdbRedirect.endpoint(target,path,auth(token));
                con=connect(next,accept,timeout);
            }catch(Exception e){con.disconnect();throw e;}
        }
        con.disconnect();throw new IOException("RTDB redirect limit");
    }
    private static JSONObject firebase(String path,String token,int max)throws Exception{
        return obj(readJson(rtdbConnection(path+".json",token,"application/json",4000),max));
    }
    static void refreshInbox(Context context){
        Context c=context.getApplicationContext();String uid=notice(c).getString("uid","");
        if(!MainActivity.visible||session(c,uid)==null)return;
        work.execute(()->{try{
            JSONObject entries=firebase("/incoming/"+uid,token(c,uid),MAX_JSON);
            Iterator<String> ids=entries.keys();int count=0;
            while(ids.hasNext()&&count++<12){String id=ids.next();if(NativeCallPolicy.callId(id))receive(c,uid,id,0,obj(entries.opt(id)));}
        }catch(Exception ignored){}});
    }
    private static JSONObject firestore(String path,String token,String... fields)throws Exception{
        StringBuilder url=new StringBuilder(FS+path);for(String f:fields)url.append(url.indexOf("?")<0?"?":"&").append("mask.fieldPaths=").append(URLEncoder.encode(f,"UTF-8"));
        HttpsURLConnection con=connect(url.toString(),"application/json",4000);
        con.setRequestProperty("Authorization","Bearer "+token);
        return obj(readJson(con,path.endsWith("/details/photo")?MAX_PHOTO*2:MAX_JSON)).optJSONObject("fields");
    }
    private static JSONObject field(JSONObject fields,String key){return fields==null?new JSONObject():obj(fields.opt(key));}
    private static String text(JSONObject fields,String key){return field(fields,key).optString("stringValue","");}
    private static boolean bool(JSONObject fields,String key){return field(fields,key).optBoolean("booleanValue",false);}
    private static int number(JSONObject fields,String key){return field(fields,key).optInt("integerValue",0);}
    private static boolean contains(JSONObject fields,String key,String uid){
        JSONArray values=field(fields,key).optJSONObject("arrayValue")!=null?field(fields,key).optJSONObject("arrayValue").optJSONArray("values"):null;
        if(values!=null)for(int i=0;i<values.length();i++)if(uid.equals(obj(values.opt(i)).optString("stringValue")))return true;
        return false;
    }
    private static JSONObject pending(String uid,String id,String bearer)throws Exception{
        return pending(uid,id,bearer,firebase("/incoming/"+uid+"/"+id,bearer,MAX_JSON));
    }
    private static JSONObject pending(String uid,String id,String bearer,JSONObject invite)throws Exception{
        String from=invite.optString("from");long at=invite.optLong("createdAt",0);
        if(!NativeCallPolicy.uid(from)||!NativeCallPolicy.recent(at,System.currentTimeMillis()))return null;
        JSONObject room=firebase("/calls/"+id,bearer,MAX_JSON);
        if(!id.equals(room.optString("id"))||!NativeCallPolicy.active(uid,from,room.optString("mode"),at,room.optLong("expiresAt",0),System.currentTimeMillis(),
            from.equals(room.optString("owner")),obj(room.opt("members")).optBoolean(uid),obj(room.opt("joined")).optBoolean(from),
            obj(room.opt("joined")).optBoolean(uid),obj(room.opt("declined")).optBoolean(uid)||obj(room.opt("busy")).optBoolean(uid),room.optBoolean("closed")))return null;
        return new JSONObject().put("from",from).put("at",at).put("mode",room.optString("mode"));
    }
    private static boolean privacyAllows(String uid,String from,String bearer)throws Exception{
        // The private settings are those of the signed-in recipient, never the owner's private data.
        HttpsURLConnection con=connect(FS+"users/"+uid+"/private/privacy?mask.fieldPaths=blockedIds&mask.fieldPaths=silenceUnknown&mask.fieldPaths=contactIds","application/json",4000);
        con.setRequestProperty("Authorization","Bearer "+bearer);
        if(con.getResponseCode()==404){con.disconnect();return true;}
        JSONObject fields=obj(readJson(con,MAX_JSON)).optJSONObject("fields");
        return !contains(fields,"blockedIds",from)&&(!bool(fields,"silenceUnknown")||contains(fields,"contactIds",from));
    }
    static void push(Context c,Map<String,String> data){
        String uid=data.get("uid"),id=data.get("callId");
        if(!NativeCallPolicy.uid(uid)||!NativeCallPolicy.callId(id)||session(c,uid)==null)return;
        try{
            long at=Long.parseLong(data.get("invitedAt"));
            if(!NativeCallPolicy.recent(at,System.currentTimeMillis()))return;
            diagnostic(c,uid,"push_received");
            CallEventWorker.enqueue(c,uid,id,at);
        }catch(Exception ignored){}
    }
    static void refresh(Context context,String uid,String id){
        Context c=context.getApplicationContext();
        if(MainActivity.visible&&NativeCallPolicy.uid(uid)&&NativeCallPolicy.callId(id)&&session(c,uid)!=null)
            work.execute(()->receive(c,uid,id,0));
    }
    static void diagnostic(Context c,String uid,String status){
        if(uid.equals(notice(c).getString("uid","")))notice(c).edit().putString("call.listenerStatus",status).apply();
    }
    private static void receive(Context c,String uid,String id,long expectedAt){receive(c,uid,id,expectedAt,null);}
    private static void receive(Context c,String uid,String id,long expectedAt,JSONObject known){
        if(!MainActivity.visible)return;
        try{
            if(receiveChecked(c,uid,id,expectedAt,known)){
                long at=prefs(c).getLong("at",0);
                if(!MainActivity.visible){CallEventWorker.enqueue(c,uid,id,at);return;}
                work.execute(()->enrich(c,uid,id,at));
                watch(c,uid,id,at);
            }
        }catch(Exception ignored){diagnostic(c,uid,"validation_unavailable");}
    }
    // FCM work validates the real invitation, signed-in recipient, room membership and privacy
    // with the encrypted local session, not with sender-provided display data.
    private static boolean receiveChecked(Context c,String uid,String id,long expectedAt,JSONObject known)throws Exception{
        String bearer=token(c,uid);JSONObject invitation=known==null?pending(uid,id,bearer):pending(uid,id,bearer,known);
        if(invitation==null){clearIf(c,id,expectedAt);return false;}
        long at=invitation.optLong("at");String from=invitation.optString("from");
        if(expectedAt>0&&at!=expectedAt)return false;
        if(!privacyAllows(uid,from,bearer)||session(c,uid)==null){clearIf(c,id,at);return false;}
        if(!NativeCallPolicy.recent(at,System.currentTimeMillis()))return false;
        if(show(c,uid,id,from,at,invitation.optString("mode"),"Contacto de Nexus",null)){
            diagnostic(c,uid,"incoming");return true;
        }
        return false;
    }
    static boolean receiveEvent(Context c,String uid,String id,long at)throws Exception{
        if(session(c,uid)==null||!NativeCallPolicy.recent(at,System.currentTimeMillis()))return false;
        boolean shown=receiveChecked(c,uid,id,at,null);
        if(shown||noticeCurrent(c,uid,id,at)){
            enrich(c,uid,id,at);
            return noticeCurrent(c,uid,id,at);
        }
        return false;
    }
    static boolean noticeCurrent(Context c,String uid,String id,long at){
        SharedPreferences p=prefs(c);return uid.equals(p.getString("uid",""))&&id.equals(p.getString("id",""))&&at==p.getLong("at",0)&&session(c,uid)!=null;
    }
    private static void enrich(Context c,String uid,String id,long at){
        SharedPreferences p=prefs(c);String from=p.getString("from",""),mode=p.getString("mode","");
        if(!NativeCallPolicy.uid(from)||!noticeCurrent(c,uid,id,at)||!notice(c).getBoolean("call.preview",false))return;
        try{
            String bearer=token(c,uid),display="Contacto de Nexus";
            try{display=NativeCallPolicy.name(text(firestore("users/"+from,bearer,"nombre"),"nombre"));}catch(Exception ignored){}
            if(noticeCurrent(c,uid,id,at)&&NativeCallPolicy.recent(at,System.currentTimeMillis()))updatePhoto(c,uid,id,from,at,mode,display,null);
            Bitmap photo=profilePhoto(from,bearer,()->noticeCurrent(c,uid,id,at)&&notice(c).getBoolean("call.preview",false)&&NativeCallPolicy.recent(at,System.currentTimeMillis()));
            if(photo!=null&&noticeCurrent(c,uid,id,at)&&NativeCallPolicy.recent(at,System.currentTimeMillis()))updatePhoto(c,uid,id,from,at,mode,display,photo);
        }catch(Exception ignored){}
    }
    static boolean recheckNotice(Context c,String uid,String id,long at)throws Exception{
        if(!noticeCurrent(c,uid,id,at))return false;
        if(!NativeCallPolicy.recent(at,System.currentTimeMillis())){clearIf(c,id,at);return false;}
        String bearer=token(c,uid);JSONObject current=pending(uid,id,bearer);
        if(current==null||current.optLong("at")!=at||!privacyAllows(uid,current.optString("from"),bearer)){
            clearIf(c,id,at);return false;
        }
        return noticeCurrent(c,uid,id,at);
    }
    private static void listen(Context c,String uid,int generation){
        long delay=1000;
        while(live(c,uid,generation)){
            HttpsURLConnection con=null;
            try{
                String bearer=token(c,uid),path="/incoming/"+uid+".json";
                con=rtdbConnection(path,bearer,"text/event-stream",50000);
                int response=con.getResponseCode();
                if(response!=200)throw new IOException("stream");
                synchronized(NativeCalls.class){if(!live(c,uid,generation))return;stream=con;}
                delay=1000; diagnostic(c,uid,"connected");
                try(BufferedReader reader=new BufferedReader(new InputStreamReader(con.getInputStream(),StandardCharsets.UTF_8))){
                    String line,event="";while(live(c,uid,generation)&&(line=reader.readLine())!=null){
                        if(line.length()>MAX_JSON)throw new IOException("event size");
                        if(line.startsWith("event:")){event=line.substring(6).trim();if("cancel".equals(event)||"auth_revoked".equals(event))break;}
                        else if(line.startsWith("data:")&&("put".equals(event)||"patch".equals(event))){
                            JSONObject packet=new JSONObject(line.substring(5).trim());String changed=packet.optString("path","");Object data=packet.opt("data");
                            if("/".equals(changed)){
                                JSONObject entries=obj(data);Iterator<String> ids=entries.keys();int count=0;
                                while(ids.hasNext()&&count++<12){String id=ids.next();if(NativeCallPolicy.callId(id)){JSONObject invitation=obj(entries.opt(id));work.execute(()->receive(c,uid,id,0,invitation));}}
                                String current=prefs(c).getString("id","");if(NativeCallPolicy.callId(current)&&(!entries.has(current)||entries.isNull(current))&&"put".equals(event))clearIf(c,current);
                            }else if(changed.startsWith("/")){
                                String id=changed.substring(1).split("/",2)[0];if(NativeCallPolicy.callId(id))refresh(c,uid,id);
                            }
                        }
                    }
                }
            }catch(Exception ignored){/* reconnect and scan below */}finally{if(con!=null)con.disconnect();synchronized(NativeCalls.class){if(stream==con)stream=null;}}
            if(!live(c,uid,generation))break;
            diagnostic(c,uid,"reconnecting");refreshInbox(c);
            try{Thread.sleep(delay);}catch(InterruptedException interrupted){break;}delay=Math.min(8000,delay*2);
        }
        synchronized(NativeCalls.class){if(generation==epoch){listener=null;listenerUid="";}}
    }
    private static Bitmap defaultPhoto(){
        Bitmap b=Bitmap.createBitmap(128,128,Bitmap.Config.ARGB_8888);Canvas canvas=new Canvas(b);Paint p=new Paint(3);
        p.setColor(0xff777d83);canvas.drawCircle(64,64,64,p);p.setColor(0xffc4c8cc);canvas.drawCircle(64,47,21,p);canvas.drawOval(25,72,103,122,p);return b;
    }
    private static Bitmap bitmap(byte[] bytes)throws Exception{
        if(bytes.length<1||bytes.length>MAX_PHOTO)return null;
        BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
        if(options.outWidth<=0||options.outHeight<=0||options.outWidth>8192||options.outHeight>8192)return null;
        options.inSampleSize=1;while(Math.max(options.outWidth,options.outHeight)/options.inSampleSize>256)options.inSampleSize*=2;
        options.inJustDecodeBounds=false;return BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
    }
    static Bitmap profilePhoto(String from,String bearer,java.util.function.BooleanSupplier permitted)throws Exception{
        if(!permitted.getAsBoolean())return null;
        // Read using recipient identity so Firestore photo audience and media ACLs apply.
        String photo=text(firestore("users/"+from+"/details/photo",bearer,"foto"),"foto");
        if(!permitted.getAsBoolean())return null;
        if(photo.matches("^data:image/(png|jpeg|webp|avif);base64,[A-Za-z0-9+/=]+$"))
            return bitmap(Base64.decode(photo.substring(photo.indexOf(',')+1),Base64.DEFAULT));
        if(photo.startsWith("https://")&&photo.length()<=2048){
            // Authorized public Google profile image only; no token or cross-host redirects.
            URI url=new URI(photo);String host=url.getHost();
            if(host==null||!host.matches("lh[3-6]\\.googleusercontent\\.com")||url.getRawUserInfo()!=null||url.getFragment()!=null||
                (url.getPort()!=-1&&url.getPort()!=443))return null;
            HttpsURLConnection con=connect(photo,"image/*",3500);
            for(int hops=0;hops<2;hops++){
                if(!permitted.getAsBoolean()){con.disconnect();return null;}
                int status=con.getResponseCode();if(status!=301&&status!=302&&status!=307&&status!=308)break;
                URI next=new URI(photo).resolve(con.getHeaderField("Location"));con.disconnect();
                if(!"https".equals(next.getScheme())||next.getHost()==null||!next.getHost().matches("lh[3-6]\\.googleusercontent\\.com")||next.getRawUserInfo()!=null||next.getFragment()!=null||(next.getPort()!=-1&&next.getPort()!=443))return null;
                photo=next.toString();con=connect(photo,"image/*",3500);
            }
            try{
                if(con.getResponseCode()!=200||con.getContentType()==null||!con.getContentType().toLowerCase(Locale.ROOT).matches("image/(jpeg|png|webp|avif)(;.*)?"))return null;
                try(InputStream in=con.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1){if(out.size()+n>MAX_PHOTO)return null;out.write(buffer,0,n);}return permitted.getAsBoolean()?bitmap(out.toByteArray()):null;
                }
            }finally{con.disconnect();}
        }
        if(!photo.matches("/api/media/[a-f0-9-]{36}")||!permitted.getAsBoolean())return null;
        String id=photo.substring("/api/media/".length());JSONObject f=firestore("mediaFiles/"+id,bearer,"owner","scope","type","complete","size","chunks","key","expiresAt","viewOnce","sealedKey.v");
        int size=number(f,"size"),chunks=number(f,"chunks");
        if(!from.equals(text(f,"owner"))||!"profile".equals(text(f,"scope"))||!bool(f,"complete")||!text(f,"type").matches("image/(jpeg|png|webp|avif)")||
            size<1||size>MAX_PHOTO||chunks!=((size+1048575)/1048576)||number(f,"expiresAt")!=0||bool(f,"viewOnce")||f.has("sealedKey")||!permitted.getAsBoolean())return null;
        byte[] key=Base64.decode(text(f,"key"),Base64.DEFAULT);
        if(key.length!=32)return null;
        try(ByteArrayOutputStream result=new ByteArrayOutputStream()){
            for(int i=0;i<chunks;i++){
                if(!permitted.getAsBoolean())return null;
                JSONObject part=firebase("/clientMedia/"+id+"/chunks/"+i,bearer,1500000);
                byte[] iv=Base64.decode(part.optString("iv"),Base64.DEFAULT),encrypted=Base64.decode(part.optString("cipher"),Base64.DEFAULT);
                if(iv.length!=12||encrypted.length>1048576+16)return null;
                Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));
                byte[] decoded=cipher.doFinal(encrypted);result.write(decoded);Arrays.fill(decoded,(byte)0);
                if(result.size()>MAX_PHOTO)return null;
            }
            if(result.size()!=size||!permitted.getAsBoolean())return null;return bitmap(result.toByteArray());
        }finally{Arrays.fill(key,(byte)0);}
    }
    private static NotificationManager manager(Context c){return (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);}
    private static boolean canNotify(Context c){return manager(c).areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33||c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);}
    private static String channel(Context c){
        boolean sound=!MainActivity.visible&&notice(c).getBoolean("call.sound",true);String id=sound?"nexus.call.incoming.sound":"nexus.call.incoming.silent";
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel ch=new NotificationChannel(id,sound?"Llamadas entrantes":"Llamadas entrantes silenciosas",NotificationManager.IMPORTANCE_HIGH);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            ch.enableVibration(notice(c).getBoolean("call.vibration",true));
            ch.setSound(sound?RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE):null,new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
            manager(c).createNotificationChannel(ch);
        }return id;
    }
    private static PendingIntent action(Context c,String nonce,String command){
        Intent intent=new Intent(c,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .setData(Uri.parse("nexus-internal://call/"+nonce+"/"+command)).putExtra(EXTRA,nonce).putExtra(ACTION,command);
        return PendingIntent.getActivity(c,(nonce+command).hashCode(),intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static synchronized boolean show(Context c,String uid,String id,String from,long at,String mode,String caller,Bitmap photo){
        if(!canNotify(c)||session(c,uid)==null||!NativeCallPolicy.recent(at,System.currentTimeMillis())||!activeId.isEmpty())return false;
        SharedPreferences store=prefs(c);
        if((id+":"+at).equals(store.getString("handled","")))return false;
        long previous=store.getLong("at",0);String previousId=store.getString("id","");
        if(NativeCallPolicy.recent(previous,System.currentTimeMillis())&&!id.equals(previousId))return false;
        if(id.equals(previousId)&&previous==at&&!store.getString("nonce","").isEmpty()){
            // A verified invitation which was silent in the foreground may ring once on transition.
            if(!MainActivity.visible&&store.getBoolean("visiblePost",false)){
                manager(c).cancel(NOTIFICATION);
                post(c,id,at,mode,caller,photo,store.getString("nonce",""));
                return true;
            }
            return false;
        }
        String nonce=UUID.randomUUID().toString();store.edit().putString("uid",uid).putString("id",id).putString("from",from).putString("mode",mode).putLong("at",at).putString("nonce",nonce).commit();
        post(c,id,at,mode,caller,photo,nonce);
        return true;
    }
    private static synchronized void updatePhoto(Context c,String uid,String id,String from,long at,String mode,String caller,Bitmap photo){
        SharedPreferences p=prefs(c);if(id.equals(p.getString("id",""))&&uid.equals(p.getString("uid",""))&&from.equals(p.getString("from",""))&&at==p.getLong("at",0))
            post(c,id,at,mode,caller,photo,p.getString("nonce",""));
    }
    private static void post(Context c,String id,long at,String mode,String caller,Bitmap photo,String nonce){
        long duration=Math.min(NativeCallPolicy.WINDOW,at+NativeCallPolicy.WINDOW-System.currentTimeMillis());if(duration<=0||nonce.isEmpty())return;
        prefs(c).edit().putBoolean("visiblePost",MainActivity.visible).apply();
        boolean preview=notice(c).getBoolean("call.preview",false);
        String name=preview?NativeCallPolicy.name(caller):"Contacto de Nexus";
        Bitmap image=preview&&photo!=null?photo:defaultPhoto();
        String type="video".equals(mode)?"Videollamada entrante":"Llamada de voz entrante";
        PendingIntent open=action(c,nonce,"open"),answer=action(c,nonce,"accept"),decline=action(c,nonce,"decline");
        Notification.Builder builder=(Build.VERSION.SDK_INT>=26?new Notification.Builder(c,channel(c)):new Notification.Builder(c))
            .setSmallIcon(R.drawable.ic_notification).setContentTitle(name).setContentText(type).setLargeIcon(image)
            .setContentIntent(open).setCategory(Notification.CATEGORY_CALL).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setOnlyAlertOnce(true).setOngoing(true).setAutoCancel(false);
        if(Build.VERSION.SDK_INT>=31)builder.setStyle(Notification.CallStyle.forIncomingCall(new Person.Builder().setName(name).setIcon(Icon.createWithBitmap(image)).build(),decline,answer).setIsVideo("video".equals(mode)));
        // High-importance CallStyle supplies the native incoming heads-up card without exposing the app on lock screen.
        if(Build.VERSION.SDK_INT<31)builder.addAction(new Notification.Action.Builder(0,"Rechazar",decline).build()).addAction(new Notification.Action.Builder(0,"Aceptar",answer).build());
        if(Build.VERSION.SDK_INT>=26)builder.setTimeoutAfter(duration);
        else{builder.setPriority(Notification.PRIORITY_HIGH);if(!MainActivity.visible&&notice(c).getBoolean("call.sound",true))builder.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));}
        Notification n=builder.build();if(!MainActivity.visible&&notice(c).getBoolean("call.sound",true)&&Build.VERSION.SDK_INT>=26)n.flags|=Notification.FLAG_INSISTENT;
        try{manager(c).notify(NOTIFICATION,n);}catch(SecurityException ignored){}
    }
    private static void watch(Context c,String uid,String id,long at){
        work.schedule(()->{
            if(!MainActivity.visible||!noticeCurrent(c,uid,id,at))return;
            try{if(!recheckNotice(c,uid,id,at))return;}catch(Exception ignored){}
            watch(c,uid,id,at);
        },3,TimeUnit.SECONDS);
    }
    static void activityPausing(Context context){
        Context c=context.getApplicationContext();
        stopListener();
        String uid=prefs(c).getString("uid",""),id=prefs(c).getString("id","");long at=prefs(c).getLong("at",0);
        // Only continue processing if there really is an incoming invitation. No idle polling.
        if(noticeCurrent(c,uid,id,at)&&NativeCallPolicy.callId(id)&&NativeCallPolicy.recent(at,System.currentTimeMillis()))CallEventWorker.enqueue(c,uid,id,at);
        if(!noticeCurrent(c,uid,id,at)&&ongoingMode(c).isEmpty()&&background(c))diagnostic(c,notice(c).getString("uid",""),"push_waiting");
    }
    static synchronized void activityDestroyed(Context c){stopListener();clearOngoing(c);stopRing();}
    static synchronized void clearIf(Context c,String id){if(id.equals(prefs(c).getString("id","")))clear(c);}
    static synchronized void clearIf(Context c,String id,long at){
        if(id.equals(prefs(c).getString("id",""))&&(at==0||at==prefs(c).getLong("at",0)))clear(c);
    }
    static synchronized void clear(Context c){
        manager(c).cancel(NOTIFICATION);
        prefs(c).edit().remove("uid").remove("id").remove("from").remove("mode").remove("at").remove("nonce").remove("visiblePost").apply();
    }
    static synchronized void clearOngoing(Context c){
        activeId="";activeUid="";activeNonce="";activePeer="";activeName="";activeMode="";activeSince=0;hangupRequested=false;
        try{c.stopService(new Intent(c,NativeCallListenerService.class));}catch(Exception ignored){}
        manager(c).cancel(ONGOING);
    }
    static synchronized void ongoing(Context context,String uid,String id,String peer,String mode,String display,long since){
        final Context c=context.getApplicationContext();
        if(session(c,uid)==null||!NativeCallPolicy.callId(id)||!NativeCallPolicy.uid(peer)||uid.equals(peer)||!NativeCallPolicy.connected(since,System.currentTimeMillis())||!("audio".equals(mode)||"video".equals(mode)))return;
        if(id.equals(activeId)&&uid.equals(activeUid)&&since==activeSince){startOngoingService(c);return;}
        activeId=id;activeUid=uid;activeNonce=UUID.randomUUID().toString();activePeer=peer;activeSince=since;activeMode=mode;activeName=NativeCallPolicy.name(display);hangupRequested=false;
        clearIf(c,id);postOngoing(c,null);startOngoingService(c);
        final String ticket=activeNonce;
        watchOngoing(c,uid,id,ticket);
        work.execute(()->{try{
            if(!notice(c).getBoolean("call.preview",false)||session(c,uid)==null)return;
            String bearer=token(c,uid);Bitmap photo=profilePhoto(peer,bearer,()->session(c,uid)!=null&&notice(c).getBoolean("call.preview",false));
            synchronized(NativeCalls.class){if(ticket.equals(activeNonce)&&session(c,uid)!=null)postOngoing(c,photo);}
        }catch(Exception ignored){}});
    }
    // No permanent service: watch the actual connected room only while this ticket is active.
    private static void watchOngoing(Context c,String uid,String id,String ticket){
        work.schedule(()->{
            synchronized(NativeCalls.class){
                if(!ticket.equals(activeNonce)||!id.equals(activeId))return;
                if(session(c,uid)==null||!NativeCallPolicy.connected(activeSince,System.currentTimeMillis())){clearOngoing(c);return;}
            }
            try{
                String bearer=token(c,uid);JSONObject room=firebase("/calls/"+id,bearer,MAX_JSON);
                if(!id.equals(room.optString("id"))||room.optBoolean("closed")||room.optLong("expiresAt",0)<=System.currentTimeMillis()
                    ||!obj(room.opt("members")).optBoolean(uid)||!obj(room.opt("joined")).optBoolean(uid)){
                    synchronized(NativeCalls.class){if(ticket.equals(activeNonce))clearOngoing(c);}
                    return;
                }
            }catch(Exception ignored){/* temporary connectivity loss does not end a connected media call */}
            watchOngoing(c,uid,id,ticket);
        },15,TimeUnit.SECONDS);
    }
    static synchronized String ongoingMode(Context c){return !activeId.isEmpty()&&session(c,activeUid)!=null?activeMode:"";}
    static synchronized Notification ongoingNotification(Context c){return buildOngoing(c,null);}
    private static Notification buildOngoing(Context c,Bitmap photo){
        if(activeId.isEmpty()||session(c,activeUid)==null)return null;
        String channel="nexus.call.ongoing";
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel ch=new NotificationChannel(channel,"Llamadas en curso",NotificationManager.IMPORTANCE_DEFAULT);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);ch.setSound(null,null);ch.enableVibration(false);manager(c).createNotificationChannel(ch);
        }
        boolean preview=notice(c).getBoolean("call.preview",false);
        String name=preview?activeName:"Contacto de Nexus";
        Bitmap picture=preview&&photo!=null?photo:defaultPhoto();
        PendingIntent open=action(c,activeNonce,"return"),end=action(c,activeNonce,"hangup");
        Notification.Builder b=(Build.VERSION.SDK_INT>=26?new Notification.Builder(c,channel):new Notification.Builder(c))
            .setSmallIcon(R.drawable.ic_notification).setLargeIcon(picture).setContentTitle(name).setContentText("Llamada en curso")
            .setWhen(activeSince).setShowWhen(true).setUsesChronometer(true).setOngoing(true).setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_CALL).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open);
        if(Build.VERSION.SDK_INT>=31)b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE).setStyle(Notification.CallStyle.forOngoingCall(new Person.Builder().setName(name).setIcon(Icon.createWithBitmap(picture)).build(),end).setIsVideo("video".equals(activeMode)));
        else b.addAction(new Notification.Action.Builder(0,"Colgar",end).build());
        return b.build();
    }
    private static void postOngoing(Context c,Bitmap photo){
        Notification card=buildOngoing(c,photo);
        if(card!=null)try{manager(c).notify(ONGOING,card);}catch(SecurityException ignored){}
    }
    static synchronized boolean takeHangup(Context c,String uid,String id){
        if(!hangupRequested||!uid.equals(activeUid)||!id.equals(activeId)||session(c,uid)==null)return false;
        hangupRequested=false;return true;
    }
    static synchronized void finishOngoing(Context c,String uid,String id){
        if(uid.equals(activeUid)&&id.equals(activeId))clearOngoing(c);
    }
    static synchronized JSONObject consume(Context c,Intent intent){
        if(intent==null)return null;String nonce=intent.getStringExtra(EXTRA),command=intent.getStringExtra(ACTION);
        SharedPreferences p=prefs(c);String uid=p.getString("uid",""),id=p.getString("id",""),from=p.getString("from","");long at=p.getLong("at",0);
        if(nonce==null||!nonce.equals(p.getString("nonce",""))||!("open".equals(command)||"accept".equals(command)||"decline".equals(command))||
            session(c,uid)==null||!NativeCallPolicy.callId(id)||!NativeCallPolicy.recent(at,System.currentTimeMillis()))return null;
        if(!"open".equals(command))p.edit().putString("handled",id+":"+at).apply();clear(c);
        try{return new JSONObject().put("id",id).put("action",command).put("at",at).put("from",from).put("uid",uid);}catch(Exception ignored){return null;}
    }
    static synchronized boolean queueAction(Context c,Intent intent){
        if(intent!=null&&intent.getStringExtra(EXTRA)!=null&&intent.getStringExtra(EXTRA).equals(activeNonce)&&!activeId.isEmpty()&&session(c,activeUid)!=null){
            String command=intent.getStringExtra(ACTION);
            if("hangup".equals(command)){hangupRequested=true;return true;}
            if("return".equals(command))return true;
        }
        JSONObject action=consume(c,intent);if(action==null)return false;
        prefs(c).edit().putString("pendingAction",action.toString()).commit();return true;
    }
    static synchronized JSONObject takeAction(Context c,String uid){
        try{SharedPreferences p=prefs(c);String raw=p.getString("pendingAction","");if(raw.isEmpty())return new JSONObject();
            JSONObject action=new JSONObject(raw);if(!uid.equals(action.optString("uid"))||session(c,uid)==null||!NativeCallPolicy.recent(action.optLong("at"),System.currentTimeMillis()))return new JSONObject();
            return action;
        }catch(Exception ignored){return new JSONObject();}
    }
    static synchronized void finishAction(Context c,String uid,String id,long at){
        JSONObject current=takeAction(c,uid);if(id.equals(current.optString("id"))&&at==current.optLong("at"))prefs(c).edit().remove("pendingAction").commit();
    }
    static synchronized void ring(Context c,int tone,double volume){
        stopRing();if(!MainActivity.visible||tone<1||tone>10||volume<=0||!Double.isFinite(volume))return;
        AudioManager audio=(AudioManager)c.getSystemService(Context.AUDIO_SERVICE);
        if(audio==null||audio.getRingerMode()!=AudioManager.RINGER_MODE_NORMAL||manager(c).getCurrentInterruptionFilter()!=NotificationManager.INTERRUPTION_FILTER_ALL)return;
        try{
            MediaPlayer player=new MediaPlayer();foregroundRing=player;player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
            player.setDataSource(c,RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
            player.setLooping(true);player.setVolume((float)Math.min(1,volume),(float)Math.min(1,volume));
            player.setOnPreparedListener(p->{synchronized(NativeCalls.class){if(foregroundRing==p&&MainActivity.visible)p.start();}});player.prepareAsync();
            new Handler(Looper.getMainLooper()).postDelayed(()->{synchronized(NativeCalls.class){if(foregroundRing==player)stopRing();}},NativeCallPolicy.WINDOW);
        }catch(Exception ignored){stopRing();}
    }
    static synchronized void stopRing(){if(foregroundRing!=null){try{foregroundRing.release();}catch(Exception ignored){}foregroundRing=null;}}
}
