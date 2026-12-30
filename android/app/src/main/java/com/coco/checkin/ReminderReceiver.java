package com.coco.checkin;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;

/**
 * 每日打卡提醒的广播接收器：到点弹出本地通知
 */
public class ReminderReceiver extends BroadcastReceiver {

    private static final String CHANNEL_ID = "checkin_reminders";

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "打卡提醒", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("全能打卡助手的每日打卡提醒");
                ch.enableLights(true);
                ch.setLightColor(Color.parseColor("#5B8DEF"));
                nm.createNotificationChannel(ch);
            }

            String title = intent.getStringExtra("title");
            String text = intent.getStringExtra("text");
            if (title == null) title = "全能打卡助手";
            if (text == null) text = "该打卡啦～";

            Intent open = new Intent(context, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 0, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(context, CHANNEL_ID)
                    : new Notification.Builder(context);
            b.setContentTitle(title)
                    .setContentText(text)
                    .setSmallIcon(R.drawable.ic_stat_checkin)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            int id = Math.abs((intent.getAction() == null ? "reminder" : intent.getAction()).hashCode() % 100000);
            nm.notify(id, b.build());
        } catch (Exception ignored) { }
    }
}
