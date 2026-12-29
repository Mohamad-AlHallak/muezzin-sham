package io.github.mohamadalhallak.muezzinsham;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONObject;

/** Plays the adhan with the phone locked. Also keeps the page's own recitation going when the screen turns off. */
public class AdhanService extends Service {
    static final String PLAY = "play", STOP = "stop", PAGE = "page", PAGE_OFF = "pageoff";
    private static final int PLAYING = 1, ALERT = 2;
    static volatile long on = 0; // time of the adhan now playing, 0 when none

    private final AudioAttributes how = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    private MediaPlayer mp; private AudioFocusRequest focus; private JSONObject plan, kind, words; private JSONArray files; private int next;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null || i.getAction() == null ? STOP : i.getAction();
        try {
            if (PLAY.equals(a)) {
                silence(); plan = Plan.load(this); if (plan == null) plan = new JSONObject();
                kind = new JSONObject(i.getStringExtra("kind")); words = new JSONObject(i.getStringExtra("words"));
                front(build(this, plan, kind.getString("t"), words, true)); on = i.getLongExtra("at", 1);
                files = kind.getJSONArray("f"); next = 0;
                focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(how).setOnAudioFocusChangeListener(f -> { if (f == AudioManager.AUDIOFOCUS_LOSS || f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) finish(false); }).build();
                getSystemService(AudioManager.class).requestAudioFocus(focus);
                getSystemService(NotificationManager.class).cancel(ALERT);
                Log.i(Plan.TAG, "playing " + kind.getString("t") + " " + files); file(); MainActivity.report();
            } else if (PAGE.equals(a)) {
                JSONObject p = Plan.load(this); if (p == null) p = new JSONObject();
                Notification n = build(this, p, i.getStringExtra("title"), new JSONObject().put("q", p.optString("playing")), true);
                if (on == 0) front(n);
            } else if (PAGE_OFF.equals(a)) { if (on == 0) end(); }
            else { if (on == 0) MainActivity.page("muezzinPhone.quiet()"); finish(false); }
        } catch (Exception e) { Log.w(Plan.TAG, "service", e); finish(false); }
        return START_NOT_STICKY;
    }

    private void front(Notification n) {
        if (Build.VERSION.SDK_INT >= 29) startForeground(PLAYING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(PLAYING, n);
    }

    private void file() {
        if (next >= files.length()) { finish(true); return; }
        String f = files.optString(next++); drop();
        try (AssetFileDescriptor d = getAssets().openFd("site/" + f)) {
            mp = new MediaPlayer(); mp.setAudioAttributes(how); mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            mp.setDataSource(d.getFileDescriptor(), d.getStartOffset(), d.getLength());
            float v = (float) plan.optDouble("vol", 1); mp.setVolume(v, v);
            mp.setOnCompletionListener(m -> file()); mp.setOnErrorListener((m, x, y) -> { Log.w(Plan.TAG, "player " + x + " " + y); file(); return true; });
            mp.prepare(); mp.start();
        } catch (Exception e) { Log.w(Plan.TAG, "cannot play " + f, e); file(); }
    }

    private void drop() { if (mp != null) { mp.setOnCompletionListener(null); mp.setOnErrorListener(null); try { mp.release(); } catch (Exception ignored) {} mp = null; } }
    private void silence() { drop(); if (focus != null) { getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); focus = null; } }

    /** done = it played to the end: leave the dua after the adhan, or the reminder's words, on the screen */
    private void finish(boolean done) {
        JSONObject k = kind, w = words; boolean was = on != 0; silence(); on = 0; kind = words = null; end();
        if (was) { Log.i(Plan.TAG, done ? "finished" : "stopped"); if (done && k != null) { JSONObject dua = plan.optJSONObject("after"); if (k.optBoolean("call") && dua != null) note(this, plan, dua.optString("t"), dua); else note(this, plan, k.optString("t"), w); } MainActivity.report(); }
    }
    private void end() { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    @Override public void onDestroy() { silence(); on = 0; super.onDestroy(); }

    /* ---------- notifications ---------- */
    static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    private static Notification build(Context c, JSONObject p, String title, JSONObject w, boolean playing) {
        String id = playing ? "playing" : "alerts"; NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(id, playing ? p.optString("playing", "Playing now") : p.optString("channel", "Adhan"), playing ? NotificationManager.IMPORTANCE_DEFAULT : NotificationManager.IMPORTANCE_HIGH);
        ch.setSound(null, null); ch.enableVibration(!playing); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); m.createNotificationChannel(ch);
        String q = w.optString("q"), s = w.optString("s"), text = s.isEmpty() ? q : q + "\n" + s;
        Notification.Builder b = new Notification.Builder(c, id).setSmallIcon(R.drawable.ic_mosque).setColor(0xFFC22B45).setContentTitle(title).setContentText(q).setStyle(new Notification.BigTextStyle().bigText(text))
            .setContentIntent(open(c)).setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(playing ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER).setShowWhen(true);
        if (playing) {
            PendingIntent stop = PendingIntent.getService(c, 3, new Intent(c, AdhanService.class).setAction(STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.setOngoing(true).setDeleteIntent(stop).addAction(new Notification.Action.Builder(null, p.optString("stop", "Stop"), stop).build());
            if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        } else b.setAutoCancel(true).setTimeoutAfter(60 * 60000);
        return b.build();
    }
    static void note(Context c, JSONObject p, String title, JSONObject w) { c.getSystemService(NotificationManager.class).notify(ALERT, build(c, p, title, w, false)); }
}
