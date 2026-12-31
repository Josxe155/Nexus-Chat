package com.nexuschat.nativepreview;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

public final class NexusMessagingService extends FirebaseMessagingService {
    static SharedPreferences preferences(Context context) { return context.getSharedPreferences("nexus_native_notice", Context.MODE_PRIVATE); }
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        SharedPreferences prefs = preferences(this);
        String owner = prefs.getString("uid", "");
        if (!prefs.getBoolean("enabled", false) || owner.isEmpty() || !owner.equals(data.get("uid"))) return;
        // Never show arbitrary remote message content or user names on the lock screen.
        // Sender must authenticate and authorize recipient membership before submitting a message.
        String category = data.get("category");
        if (category == null) return;
        String text = "calls".equals(category) ? "Tienes una llamada." : "statuses".equals(category) ? "Tienes una actualización." : "Tienes un mensaje nuevo.";
        NativeNotices.show(this, category, "Nexus Chat", text, data.get("tag"), data.get("path"));
    }
}
