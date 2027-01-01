package com.nexuschat.nativepreview;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.graphics.*;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import androidx.core.graphics.drawable.IconCompat;
import org.json.JSONArray;
import java.util.*;

/** One MessagingStyle card per chat. Android's active cards retain the bounded message list, not app logs/storage. */
final class MessageNotices {
    private static final String IDS="nexus.message.ids",TITLE="nexus.message.title",PREFIX="nexus.chat.",SUMMARY="nexus.message.summary.";
    private static final int MAX=8;
    private static final String ACTION_IDS="nexus.message.action.ids";
    static synchronized boolean containsAll(Context c,String uid,String chat,String[] ids){
        if(!MessageActionPolicy.validIds(ids))return false;
        NotificationManager manager=c.getSystemService(NotificationManager.class);if(manager==null)return false;
        Notification old=existing(manager,MessageNoticePolicy.tag(uid,chat));
        ArrayList<String> displayed=old==null||old.extras==null?null:old.extras.getStringArrayList(ACTION_IDS);
        return displayed!=null&&displayed.containsAll(Arrays.asList(ids));
    }
    private static boolean snapshotMatches(Notification old,String[] ids){
        ArrayList<String> displayed=old==null||old.extras==null?null:old.extras.getStringArrayList(ACTION_IDS);
        return displayed!=null&&displayed.size()==ids.length&&displayed.containsAll(Arrays.asList(ids));
    }
    static synchronized void actionCompleted(Context c,String uid,String chat,String[] ids){
        if(!preview(c,uid,chat))return;NotificationManager manager=c.getSystemService(NotificationManager.class);if(manager==null)return;
        String tag=MessageNoticePolicy.tag(uid,chat);Notification old=existing(manager,tag);
        if(snapshotMatches(old,ids)){manager.cancel(tag,tag.hashCode());String category=Build.VERSION.SDK_INT>=26?old.getChannelId():null;if(category!=null&&category.startsWith("nexus."))summarize(c,manager,old.getGroup(),category.substring(6));}
    }
    static synchronized void actionFailed(Context c,String uid,String chat,String[] ids){
        if(!preview(c,uid,chat))return;NotificationManager manager=c.getSystemService(NotificationManager.class);if(manager==null)return;
        String tag=MessageNoticePolicy.tag(uid,chat);Notification old=existing(manager,tag);
        if(!snapshotMatches(old,ids))return; // Never replace a newer incoming message.
        try{Notification.Builder b=Notification.Builder.recoverBuilder(c,old).setOnlyAlertOnce(true)
            .setRemoteInputHistory(new CharSequence[]{"No se pudo completar. Abre el chat para intentarlo de nuevo."});manager.notify(tag,tag.hashCode(),b.build());}catch(RuntimeException ignored){}
    }
    private static PendingIntent action(Context c,NativeSession.Session session,String chat,String[] ids,String kind){
        String id=UUID.randomUUID().toString();Intent intent=new Intent(c,MessageActionReceiver.class).setAction(MessageActionReceiver.PREFIX+kind)
            .setData(Uri.parse("nexus-internal://message-action/"+id+"/"+kind)).putExtra("uid",session.uid).putExtra("generation",session.generation)
            .putExtra("chat",chat).putExtra("ids",ids).putExtra("actionId",id);
        int mutability=MessageActionPolicy.REPLY.equals(kind)?(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0):PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c,id.hashCode(),intent,PendingIntent.FLAG_ONE_SHOT|mutability);
    }
    private static void addActions(Context c,NotificationCompat.Builder builder,String uid,String chat,ArrayList<String> ids){
        NativeSession.Session session=NativeSession.load(c);String[] snapshot=ids.toArray(new String[0]);
        if(session==null||!uid.equals(session.uid)||!preview(c,uid,chat)||!MessageActionPolicy.validIds(snapshot))return;
        RemoteInput input=new RemoteInput.Builder(MessageActionReceiver.INPUT).setLabel("Escribe un mensaje").setAllowFreeFormInput(true).build();
        builder.addAction(new NotificationCompat.Action.Builder(0,"Responder",action(c,session,chat,snapshot,MessageActionPolicy.REPLY))
            .addRemoteInput(input).setAllowGeneratedReplies(false).setShowsUserInterface(false).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).setAuthenticationRequired(true).build());
        builder.addAction(new NotificationCompat.Action.Builder(0,"Marcar como leído",action(c,session,chat,snapshot,MessageActionPolicy.READ))
            .setShowsUserInterface(false).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ).setAuthenticationRequired(true).build());
        String tag=MessageNoticePolicy.tag(uid,chat);Intent mute=new Intent(c,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .setData(Uri.parse("nexus-internal://notification-mute/"+Uri.encode(tag))).putExtra(NativeNotices.EXTRA_PATH,"/?chat="+Uri.encode(chat)+"&section=mute");
        builder.addAction(new NotificationCompat.Action.Builder(0,"Silenciar",PendingIntent.getActivity(c,tag.hashCode(),mute,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
            .setShowsUserInterface(true).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MUTE).setAuthenticationRequired(true).build());
    }
    private MessageNotices(){}
    static synchronized boolean configure(Context c,String uid,boolean preview,boolean all,JSONArray restricted){
        SharedPreferences p=NexusMessagingService.preferences(c);
        if(!ReceiptEnvelope.validUid(uid)||!uid.equals(p.getString("uid","")))return false;
        Set<String> blocked=new HashSet<>();
        if(restricted==null||restricted.length()>256)all=true;
        else for(int i=0;i<restricted.length();i++){
            String chat=restricted.optString(i,"");
            if(!ReceiptEnvelope.validId(chat,512)){all=true;break;}
            blocked.add(MessageNoticePolicy.tag(uid,chat));
        }
        boolean changed=!uid.equals(p.getString("preview.uid",""))||preview!=p.getBoolean("preview.enabled",false)
            ||all!=p.getBoolean("preview.all",true)||!blocked.equals(p.getStringSet("preview.restricted",Collections.emptySet()));
        p.edit().putString("preview.uid",uid).putBoolean("preview.enabled",preview)
            .putBoolean("preview.all",all).putStringSet("preview.restricted",blocked).apply();
        if(changed)clear(c); // never leave a previously rich card visible after a privacy change
        return true;
    }
    static boolean preview(Context c,String uid,String chat){
        SharedPreferences p=NexusMessagingService.preferences(c);
        return p.getBoolean("enabled",false)&&uid.equals(p.getString("uid",""))&&uid.equals(p.getString("preview.uid",""))
            &&p.getBoolean("preview.enabled",false)&&!p.getBoolean("preview.all",true)
            &&!p.getStringSet("preview.restricted",Collections.emptySet()).contains(MessageNoticePolicy.tag(uid,chat));
    }
    static boolean allowed(Context c,String uid,String category){
        SharedPreferences p=NexusMessagingService.preferences(c);
        NotificationManager m=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
        return MessageNoticePolicy.category(category)&&ReceiptEnvelope.validUid(uid)&&uid.equals(p.getString("uid",""))
            &&p.getBoolean("enabled",false)&&p.getBoolean("category."+category,false)&&!MainActivity.visible
            &&!NexusMessagingService.focusActive(p)&&m!=null&&m.areNotificationsEnabled()
            &&(Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);
    }
    static synchronized void clear(Context c){
        NotificationManager m=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
        if(m==null)return;
        forgetShortcuts(c);
        try{for(StatusBarNotification n:m.getActiveNotifications())if(n.getTag()!=null&&(n.getTag().startsWith(PREFIX)||n.getTag().startsWith("chat-")||n.getTag().startsWith(SUMMARY)))m.cancel(n.getTag(),n.getId());}catch(Exception ignored){}
    }
    private static Notification existing(NotificationManager m,String tag){
        try{for(StatusBarNotification n:m.getActiveNotifications())if(tag.equals(n.getTag())&&n.getId()==tag.hashCode())return n.getNotification();}catch(Exception ignored){}
        return null;
    }
    static synchronized boolean active(Context c,String uid,String chat,String message){
        NotificationManager m=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);if(m==null)return false;
        Notification n=existing(m,MessageNoticePolicy.tag(uid,chat));if(n==null||n.extras==null)return false;
        ArrayList<String> ids=n.extras.getStringArrayList(IDS);
        return ids!=null&&ids.contains(MessageNoticePolicy.event(uid,chat,message));
    }
    private static Bitmap fallback(String sender){
        Bitmap result=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);Canvas canvas=new Canvas(result);
        Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);paint.setColor(Color.rgb(111,117,123));canvas.drawCircle(48,48,48,paint);
        paint.setColor(Color.rgb(218,220,223));canvas.drawCircle(48,34,15,paint);
        canvas.drawRoundRect(new RectF(22,53,74,80),14,14,paint);return result;
    }
    /**
     * Use Android's conversation surface without putting private text, photos or contact names
     * in persistent launcher labels. Android uses the authorized contact portrait as the conversation icon;
     * remove shortcuts on privacy/account changes and unpublish from the launcher after posting.
     */
    private static boolean publishShortcut(Context c,String tag,Bitmap portrait){
        if(Build.VERSION.SDK_INT<30)return false;
        ShortcutManager shortcuts=c.getSystemService(ShortcutManager.class);
        if(shortcuts==null)return false;
        try{
            // Stable opaque ID; generic label intentionally avoids putting names into the launcher.
            Intent intent=new Intent(c,MainActivity.class).setAction(Intent.ACTION_VIEW)
                .setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            intent.setData(Uri.parse("nexus-internal://conversation/"+Uri.encode(tag)));
            android.app.Person person=new android.app.Person.Builder().setName(MessageNoticePolicy.APP)
                .setKey(tag).build();
            ShortcutInfo shortcut=new ShortcutInfo.Builder(c,tag)
                .setShortLabel(MessageNoticePolicy.APP).setLongLived(true).setPerson(person)
                .setIcon(Icon.createWithBitmap(portrait))
                .setIntent(intent).build();
            shortcuts.pushDynamicShortcut(shortcut);
            // A rate-limited OEM may decline publication. Keep the regular notification in that case.
            for(ShortcutInfo item:shortcuts.getShortcuts(ShortcutManager.FLAG_MATCH_DYNAMIC|ShortcutManager.FLAG_MATCH_CACHED))
                if(tag.equals(item.getId())&&item.isEnabled())return true;
        }catch(RuntimeException ignored){}
        return false;
    }
    private static void unpublishShortcut(Context c,String tag){
        if(Build.VERSION.SDK_INT>=30)try{ShortcutManager m=c.getSystemService(ShortcutManager.class);if(m!=null)m.removeDynamicShortcuts(Collections.singletonList(tag));}catch(RuntimeException ignored){}
    }
    private static void forgetShortcuts(Context c){
        if(Build.VERSION.SDK_INT<30)return;
        ShortcutManager shortcuts=c.getSystemService(ShortcutManager.class);
        if(shortcuts==null)return;
        try{
            ArrayList<String> ours=new ArrayList<>();
            for(ShortcutInfo item:shortcuts.getShortcuts(ShortcutManager.FLAG_MATCH_DYNAMIC|ShortcutManager.FLAG_MATCH_CACHED|ShortcutManager.FLAG_MATCH_PINNED))
                if(item.getId().startsWith(PREFIX))ours.add(item.getId());
            if(!ours.isEmpty()){
                // Privacy/account transition: invalidate pinned entry points as well as cached cards.
                shortcuts.disableShortcuts(ours);
                shortcuts.removeDynamicShortcuts(ours);
                shortcuts.removeLongLivedShortcuts(ours);
            }
        }catch(RuntimeException ignored){}
    }
    private static Bitmap roundAvatar(Bitmap source){
        Bitmap bitmap=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(bitmap);
        Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        BitmapShader shader=new BitmapShader(source,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
        float scale=96f/Math.min(source.getWidth(),source.getHeight());
        Matrix matrix=new Matrix();matrix.setScale(scale,scale);
        matrix.postTranslate((96-source.getWidth()*scale)/2f,(96-source.getHeight()*scale)/2f);
        shader.setLocalMatrix(matrix);paint.setShader(shader);canvas.drawCircle(48,48,48,paint);
        return bitmap;
    }
    private static void summarize(Context c,NotificationManager manager,String groupKey,String category){
        int count=0;
        try{for(StatusBarNotification n:manager.getActiveNotifications())
            if(n.getTag()!=null&&n.getTag().startsWith(PREFIX)&&groupKey.equals(n.getNotification().getGroup()))count++;
        }catch(Exception ignored){return;}
        String summaryTag=SUMMARY+groupKey;
        if(count<2){manager.cancel(summaryTag,summaryTag.hashCode());return;}
        Notification summary=new NotificationCompat.Builder(c,"nexus."+category)
            .setSmallIcon(R.drawable.ic_notification).setContentTitle("Mensajes nuevos").setContentText(count+" conversaciones")
            .setGroup(groupKey).setGroupSummary(true).setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .setSilent(true).setOnlyAlertOnce(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        manager.notify(summaryTag,summaryTag.hashCode(),summary);
    }
    static synchronized boolean post(Context c,String uid,String chat,String message,String category,long at,
                        String sender,String conversation,String body,Bitmap avatar,boolean updateOnly){
        if(!allowed(c,uid,category))return false;
        final boolean rich=preview(c,uid,chat),group="groups".equals(category);
        if(updateOnly&&!rich)return false;
        NotificationManager manager=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
        NativeNotices.channels(c);
        String groupKey="nexus.messages."+MessageNoticePolicy.hash(uid),tag=MessageNoticePolicy.tag(uid,chat),event=MessageNoticePolicy.event(uid,chat,message);
        Notification old=existing(manager,tag);
        ArrayList<String> actionIds=new ArrayList<>();
        ArrayList<String> ids=new ArrayList<>(),previousIds=old==null||old.extras==null?null:old.extras.getStringArrayList(IDS);
        ArrayList<NotificationCompat.MessagingStyle.Message> entries=new ArrayList<>();
        String oldTitle="";
        if(old!=null&&previousIds!=null){
            NotificationCompat.MessagingStyle style=NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(old);
            if(style!=null&&previousIds.size()==style.getMessages().size()&&previousIds.size()<=MAX){
                ids.addAll(previousIds);
                ArrayList<String> raw=old.extras.getStringArrayList(ACTION_IDS);
                if(raw!=null&&raw.size()==ids.size())actionIds.addAll(raw);else for(int i=0;i<ids.size();i++)actionIds.add("");
                for(NotificationCompat.MessagingStyle.Message item:style.getMessages())
                    entries.add(rich?item:new NotificationCompat.MessagingStyle.Message(MessageNoticePolicy.GENERIC,item.getTimestamp(),new Person.Builder().setName(MessageNoticePolicy.APP).build()));
                if(rich&&old.extras!=null)oldTitle=old.extras.getString(TITLE,"");
            }
        }
        int index=ids.indexOf(event);
        if(updateOnly&&index<0)return false; // never resurrect a dismissed notice
        if(!updateOnly&&index>=0)return true;
        String name=rich?(sender==null?"Contacto":MessageNoticePolicy.name(sender)):MessageNoticePolicy.APP;
        String content=rich&&body!=null?MessageNoticePolicy.text(body,250):MessageNoticePolicy.GENERIC;
        if(content.isEmpty())content=MessageNoticePolicy.GENERIC;
        Person.Builder who=new Person.Builder().setName(name);
        if(rich&&sender!=null){
            who.setKey(group?MessageNoticePolicy.hash(tag+"\n"+name):tag);
            Bitmap portrait=avatar!=null?roundAvatar(avatar):null;
            // The initial authenticated text update may arrive before another avatar fetch.
            if(portrait==null&&index>=0){
                Person prior=entries.get(index).getPerson();
                if(prior!=null&&name.contentEquals(prior.getName())&&prior.getIcon()!=null)who.setIcon(prior.getIcon());
                else who.setIcon(IconCompat.createWithBitmap(fallback(name)));
            }else who.setIcon(IconCompat.createWithBitmap(portrait!=null?portrait:fallback(name)));
        }
        NotificationCompat.MessagingStyle.Message current=new NotificationCompat.MessagingStyle.Message(content,at,who.build());
        if(index>=0){entries.set(index,current);actionIds.set(index,rich?message:"");}
        else{
            int position=entries.size();while(position>0&&entries.get(position-1).getTimestamp()>at)position--;
            ids.add(position,event);entries.add(position,current);actionIds.add(position,rich?message:"");
        }
        while(entries.size()>MAX){entries.remove(0);ids.remove(0);actionIds.remove(0);}
        String conversationTitle=rich&&group?MessageNoticePolicy.text(conversation,75):"";
        if(conversationTitle.isEmpty())conversationTitle=oldTitle;
        NotificationCompat.MessagingStyle style=new NotificationCompat.MessagingStyle(new Person.Builder().setName("Tú").build())
            .setGroupConversation(group);
        if(group)style.setConversationTitle(conversationTitle.isEmpty()?(rich?"Grupo Nexus":MessageNoticePolicy.APP):conversationTitle);
        for(NotificationCompat.MessagingStyle.Message item:entries)style.addMessage(item);
        NotificationCompat.MessagingStyle.Message latest=entries.get(entries.size()-1);
        String latestName=latest.getPerson()!=null?MessageNoticePolicy.name(String.valueOf(latest.getPerson().getName())):MessageNoticePolicy.APP;
        String title=rich?(group&&!conversationTitle.isEmpty()?conversationTitle:latestName):MessageNoticePolicy.APP;
        Intent open=new Intent(c,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(NativeNotices.EXTRA_PATH,"/?chat="+Uri.encode(chat));
        open.setData(Uri.parse("nexus-internal://notification/"+Uri.encode(tag)));
        PendingIntent click=PendingIntent.getActivity(c,tag.hashCode(),open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification publicNotice=new NotificationCompat.Builder(c,"nexus."+category)
            .setSmallIcon(R.drawable.ic_notification).setContentTitle(MessageNoticePolicy.APP).setContentText(MessageNoticePolicy.GENERIC)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).build();
        Bundle extras=new Bundle();extras.putStringArrayList(IDS,ids);extras.putString(TITLE,conversationTitle);extras.putStringArrayList(ACTION_IDS,rich?actionIds:new ArrayList<>());
        NotificationCompat.Builder builder=new NotificationCompat.Builder(c,"nexus."+category)
            .setSmallIcon(R.drawable.ic_notification).setColor(Color.rgb(0,153,232)).setContentTitle(title).setContentText(latest.getText())
            .setStyle(style).setContentIntent(click).setAutoCancel(true).setOnlyAlertOnce(updateOnly).setWhen(latest.getTimestamp())
            .setShowWhen(true).setNumber(entries.size()).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(publicNotice)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE).setGroup(groupKey).setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN).addExtras(extras);
        if(rich&&sender!=null)addActions(c,builder,uid,chat,actionIds);
        if(rich&&latest.getPerson()!=null&&latest.getPerson().getIcon()!=null){
            try{builder.setLargeIcon(latest.getPerson().getIcon().getBitmap());}catch(RuntimeException ignored){} // legacy/OEM card fallback
            try{if(publishShortcut(c,tag,latest.getPerson().getIcon().getBitmap()))builder.setShortcutId(tag);}catch(RuntimeException ignored){}
        }
        if(Build.VERSION.SDK_INT<26)builder.setDefaults(Notification.DEFAULT_ALL).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        // Preview opt-in and account are rechecked within this synchronized operation just before posting.
        if(!allowed(c,uid,category)||(rich&&!preview(c,uid,chat)))return false;
        try{manager.cancel("chat-"+chat,("chat-"+chat).hashCode());manager.notify(tag,tag.hashCode(),builder.build());unpublishShortcut(c,tag);summarize(c,manager,groupKey,category);return true;}catch(SecurityException denied){return false;}
    }
}
