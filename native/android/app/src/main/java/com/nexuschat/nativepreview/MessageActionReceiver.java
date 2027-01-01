package com.nexuschat.nativepreview;

import android.app.KeyguardManager;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import androidx.core.app.RemoteInput;

/** An explicit non-exported target; only the reply PendingIntent is mutable for RemoteInput. */
public final class MessageActionReceiver extends BroadcastReceiver {
    static final String INPUT="nexus.message.reply",PREFIX="com.nexuschat.nativepreview.message.";
    @Override public void onReceive(Context context,Intent intent){
        if(intent==null||intent.getAction()==null||!intent.getAction().startsWith(PREFIX))return;
        String kind=intent.getAction().substring(PREFIX.length()),uid=intent.getStringExtra("uid"),chat=intent.getStringExtra("chat"),generation=intent.getStringExtra("generation");
        String actionId=intent.getStringExtra("actionId");String[] ids=intent.getStringArrayExtra("ids");
        if(!MessageActionPolicy.kind(kind)||!ReceiptEnvelope.validUid(uid)||!ReceiptEnvelope.validId(chat,512)||!MessageActionPolicy.validIds(ids)
            ||actionId==null||!actionId.matches("[a-f0-9-]{36}"))return;
        Uri data=intent.getData();if(data==null||!data.toString().equals("nexus-internal://message-action/"+actionId+"/"+kind))return;
        NativeSession.Session session=NativeSession.load(context);KeyguardManager lock=context.getSystemService(KeyguardManager.class);
        if(session==null||!uid.equals(session.uid)||!session.generation.equals(generation)||lock!=null&&lock.isDeviceLocked()
            ||!MessageNotices.preview(context,uid,chat)||!MessageNotices.containsAll(context,uid,chat,ids))return;
        String reply="";
        if(MessageActionPolicy.REPLY.equals(kind)){
            Bundle input=RemoteInput.getResultsFromIntent(intent);reply=MessageActionPolicy.reply(input==null?null:input.getCharSequence(INPUT));
            if(reply.isEmpty())return;
        }
        // Explicit user action, not merely receiving a notification. The short work item is session-bound.
        MessageActionWorker.enqueue(context,session,chat,ids,actionId,kind,reply);
    }
}
