package lk.eudora.exams;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import java.util.Calendar;

/**
 * Daily study reminder: an inexact daily alarm (no exact-alarm permission needed) that posts one notification.
 * The time is chosen on the site's Settings page through the app bridge and kept in SharedPreferences;
 * the receiver also restores the alarm after a reboot or app update.
 */
public class Reminder extends BroadcastReceiver {
    private static final String PREFS = "reminder", CHANNEL = "study";

    static String get(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int h = p.getInt("hour", -1), m = p.getInt("minute", 0);
        return h < 0 ? "" : String.format(java.util.Locale.ROOT, "%02d:%02d", h, m);
    }

    static void set(Context c, int hour, int minute) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt("hour", hour).putInt("minute", minute).apply();
        schedule(c);
    }

    static void cancel(Context c) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove("hour").remove("minute").apply();
        alarms(c).cancel(pending(c));
    }

    private static AlarmManager alarms(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }

    private static PendingIntent pending(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction("lk.eudora.exams.REMIND"),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void schedule(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int h = p.getInt("hour", -1);
        if (h < 0) return;
        Calendar at = Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY, h);
        at.set(Calendar.MINUTE, p.getInt("minute", 0));
        at.set(Calendar.SECOND, 0);
        if (at.getTimeInMillis() <= System.currentTimeMillis()) at.add(Calendar.DAY_OF_YEAR, 1);
        alarms(c).setInexactRepeating(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pending(c));
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) { schedule(c); return; }
        if (!"lk.eudora.exams.REMIND".equals(action) || get(c).isEmpty()) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.reminder_channel), NotificationManager.IMPORTANCE_DEFAULT));
        }
        PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notify)
                .setContentTitle(c.getString(R.string.reminder_title))
                .setContentText(c.getString(R.string.reminder_text))
                .setContentIntent(open)
                .setAutoCancel(true);
        if (NotificationManagerCompat.from(c).areNotificationsEnabled()) {
            try { NotificationManagerCompat.from(c).notify(1, n.build()); } catch (SecurityException ignored) { } // permission revoked
        }
    }
}
