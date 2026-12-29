package io.github.mohamadalhallak.muezzinsham;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Build;
import android.os.PowerManager;
import android.util.AtomicFile;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** The programme the page worked out: [time, kind, words] for the next 400 days. Only the next item is ever set as an alarm. */
final class Plan {
    static final String TAG = "Muezzin";
    static final long LATE = 5 * 60000;

    static AtomicFile file(Context c) { return new AtomicFile(new File(c.getFilesDir(), "plan.json")); }

    static synchronized void save(Context c, String json) {
        AtomicFile f = file(c); FileOutputStream o = null;
        try { new JSONObject(json).getJSONArray("ev"); o = f.startWrite(); o.write(json.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); }
        catch (Exception e) { if (o != null) f.failWrite(o); Log.w(TAG, "plan not saved", e); return; }
        arm(c);
    }

    static synchronized JSONObject load(Context c) {
        try { return new JSONObject(new String(file(c).readFully(), StandardCharsets.UTF_8)); } catch (Exception e) { return null; }
    }

    static void arm(Context c) { arm(c, load(c)); }

    private static void arm(Context c, JSONObject p) {
        if (p == null) return;
        long now = System.currentTimeMillis(), at = 0; JSONArray ev = p.optJSONArray("ev");
        for (int i = 0; ev != null && i < ev.length(); i++) { long t = ev.optJSONArray(i).optLong(0); if (t > now) { at = t; break; } }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Alarm.class).setAction(Alarm.FIRE).putExtra("at", at), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (at == 0) { am.cancel(pi); return; }
        // an alarm-clock alarm is the one kind that rings on time while the phone sleeps
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, AdhanService.open(c)), pi);
        Log.i(TAG, "next " + new java.util.Date(at));
    }

    static void fire(Context c, long at) {
        PowerManager.WakeLock hold = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "muezzin:start");
        hold.acquire(10000); // until the player holds its own
        JSONObject p = load(c); arm(c, p);
        SharedPreferences seen = c.getSharedPreferences("fired", 0);
        long late = System.currentTimeMillis() - at;
        if (p == null || at == 0 || late > LATE || late < -1000 || seen.getLong("at", 0) == at) return;
        seen.edit().putLong("at", at).apply();
        if (MainActivity.visible && MainActivity.ready) { Log.i(TAG, "the open page plays this one"); return; }
        try {
            JSONArray ev = p.getJSONArray("ev"), e = null;
            for (int i = 0; i < ev.length(); i++) if (ev.getJSONArray(i).getLong(0) == at) { e = ev.getJSONArray(i); break; }
            if (e == null) return;
            JSONObject kind = p.getJSONArray("kinds").getJSONObject(e.getInt(1)), words = p.getJSONArray("words").getJSONObject(e.getInt(2));
            MainActivity.page("muezzinPhone.quiet()");
            if (quiet(c, p)) { Log.i(TAG, "silent alert: " + kind.getString("t")); AdhanService.note(c, p, kind.getString("t"), words); return; }
            c.startForegroundService(new Intent(c, AdhanService.class).setAction(AdhanService.PLAY).putExtra("at", at).putExtra("kind", kind.toString()).putExtra("words", words.toString()));
        } catch (Exception x) { Log.w(TAG, "could not start", x); }
    }

    private static boolean quiet(Context c, JSONObject p) {
        AudioManager a = c.getSystemService(AudioManager.class); int m = a.getMode();
        return !p.optBoolean("sound") || m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION || m == AudioManager.MODE_RINGTONE
            || !p.optBoolean("loud") && a.getRingerMode() != AudioManager.RINGER_MODE_NORMAL;
    }
}
