package io.github.mohamadalhallak.muezzinsham;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Woken by the phone at each planned time, and after a restart, an update or a clock change. */
public class Alarm extends BroadcastReceiver {
    static final String FIRE = "fire";
    @Override public void onReceive(Context c, Intent i) {
        if (FIRE.equals(i.getAction())) Plan.fire(c, i.getLongExtra("at", 0));
        else Plan.arm(c);
    }
}
