package com.nexuschat.nativepreview;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.graphics.Color;
import android.net.Uri;
import java.util.Arrays;

final class NativeNotices {
    static final String EXTRA_PATH = "nexus.notice.path";
    private static final String[] CATEGORIES = {"messages","groups","statuses","calls"};
    static void channels(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        String[] titles = {"Mensajes","Grupos","Estados","Llamadas"};
        for (int i = 0; i < CATEGORIES.length; i++) {
            NotificationChannel channel = new NotificationChannel("nexus." + CATEGORIES[i], titles[i], i == 3 ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            channel.enableVibration(true);
            manager.createNotificationChannel(channel);
        }
    }
    static String safePath(String path) {
        if (path == null || path.length() > 2048 || !path.startsWith("/?")) return "/";
        Uri uri = Uri.parse(path);
        if (!"/".equals(uri.getPath()) || uri.getScheme() != null || uri.getAuthority() != null) return "/";
        for (String key : uri.getQueryParameterNames()) if (!Arrays.asList("chat","section","settings").contains(key)) return "/";
        return path;
    }
    static void show(Context context, String category, String title, String body, String tag, String path) {
        if (!Arrays.asList(CATEGORIES).contains(category)) return;
        NotificationManager manager = (NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (!manager.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        channels(context);
        String destination = safePath(path), key = tag == null || tag.isEmpty() ? category : tag.substring(0, Math.min(160, tag.length()));
        Intent open = new Intent(context, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra(EXTRA_PATH, destination);
        open.setData(Uri.parse("nexus-internal://notification/" + Uri.encode(key)));
        PendingIntent click = PendingIntent.getActivity(context, key.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, "nexus." + category) : new Notification.Builder(context);
        String safeTitle = title == null || title.isEmpty() ? "Nexus Chat" : title.substring(0, Math.min(120, title.length()));
        String safeBody = body == null ? "" : body.substring(0, Math.min(400, body.length()));
        builder.setSmallIcon(com.nexuschat.nativepreview.R.drawable.ic_notification).setColor(Color.rgb(0, 153, 232)).setContentTitle(safeTitle).setContentText(safeBody)
            .setStyle(new Notification.BigTextStyle().bigText(safeBody)).setContentIntent(click).setAutoCancel(true).setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setCategory("calls".equals(category) ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE);
        if (Build.VERSION.SDK_INT < 26) builder.setDefaults(Notification.DEFAULT_ALL).setPriority("calls".equals(category) ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
        try { manager.notify(key, key.hashCode(), builder.build()); } catch (SecurityException ignored) {}
    }
}
