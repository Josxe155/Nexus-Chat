package com.nexuschat.nativepreview;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

public final class NexusMessagingService extends FirebaseMessagingService {
    static SharedPreferences preferences(Context context) { return context.getSharedPreferences("nexus_native_notice", Context.MODE_PRIVATE); }
    static boolean focusActive(SharedPreferences prefs) {
        String start=prefs.getString("focus.start",""),end=prefs.getString("focus.end","");
        if(!start.matches("([01][0-9]|2[0-3]):[0-5][0-9]")||!end.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))return false;
        java.util.Calendar cal=java.util.Calendar.getInstance();
        int current=cal.get(java.util.Calendar.HOUR_OF_DAY)*60+cal.get(java.util.Calendar.MINUTE);
        int from=Integer.parseInt(start.substring(0,2))*60+Integer.parseInt(start.substring(3));
        int to=Integer.parseInt(end.substring(0,2))*60+Integer.parseInt(end.substring(3));
        return from<to?current>=from&&current<to:from>to&&(current>=from||current<to);
    }
    @Override public void onNewToken(String token) {
        PushRotation.changed(this,token);
    }
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        SharedPreferences prefs = preferences(this);
        String owner = prefs.getString("uid", "");
        if (!prefs.getBoolean("enabled", false) || owner.isEmpty() || !owner.equals(data.get("uid"))) return;
        if ("calls".equals(data.get("category"))) { if(prefs.getBoolean("category.calls",false))NativeCalls.push(this,data);return; }
        prefs.edit().putLong("receipt.lastEventAt",System.currentTimeMillis()).putString("receipt.lastStatus","received").apply();
        ReceiptEnvelope receipt=ReceiptEnvelope.parse(data,owner);
        if(receipt!=null) ReceiptWorker.enqueue(this,receipt);
        // FCM carries no sender display name, avatar or message text; private details are read by the authenticated recipient.
        String category = data.get("category");
        if (category == null || !prefs.getBoolean("category."+category,false) || (!"calls".equals(category)&&focusActive(prefs))) return;
        if (MainActivity.visible) return;
        if(receipt!=null&&MessageNoticePolicy.category(category)){
            long at=MessageNoticePolicy.timestamp(data.get("eventAt"),System.currentTimeMillis());
            if(MessageNotices.post(this,owner,receipt.chatId,receipt.messageId,category,at,null,null,null,null,false)
                &&MessageNotices.preview(this,owner,receipt.chatId))ReceiptWorker.enqueueMessagePreview(this,receipt,category,at);
            return;
        }
        String eventId=data.get("eventId");
        if(eventId!=null && eventId.equals(prefs.getString("last-event."+category,""))) return;
        if(eventId!=null) prefs.edit().putString("last-event."+category,eventId).apply();
        String text = "calls".equals(category) ? "Tienes una llamada." : "statuses".equals(category) ? "Tienes una actualización." : "Tienes un mensaje nuevo.";
        NativeNotices.show(this, category, "Nexus Chat", text, data.get("tag"), data.get("path"));
    }
}
