package com.sunantongsan.molt;

import android.app.ActivityManager;
import android.content.Context;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Remembers why MOLT closed last time, so the welcome screen can show it on the next start:
 * a Java crash (with the first lines of the stack trace) or the game page's renderer being killed.
 */
final class CrashLog {
    private static boolean installed;

    static synchronized void install(Context c) {
        if (installed) return;
        installed = true;
        final Context app = c.getApplicationContext();
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                StringWriter sw = new StringWriter();
                e.printStackTrace(new PrintWriter(sw));
                String st = sw.toString();
                if (st.length() > 700) st = st.substring(0, 700);
                write(app, "java crash in " + t.getName() + ": " + st);
            } catch (Throwable ignored) {}
            if (prev != null) prev.uncaughtException(t, e);
        });
    }

    private static File file(Context c) { return new File(c.getFilesDir(), "last_crash.txt"); }

    static void write(Context c, String msg) {
        try (FileOutputStream o = new FileOutputStream(file(c))) {
            String ts = new SimpleDateFormat("dd/MM HH:mm", Locale.US).format(new Date());
            o.write((ts + " " + msg).getBytes(StandardCharsets.UTF_8));
        } catch (Throwable ignored) {}
    }

    static String take(Context c) {
        File f = file(c);
        if (!f.exists()) return "";
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            try (FileInputStream in = new FileInputStream(f)) { byte[] b = new byte[4096]; int n; while ((n = in.read(b)) > 0) bo.write(b, 0, n); }
            String s = new String(bo.toByteArray(), StandardCharsets.UTF_8);
            f.delete();
            return s;
        } catch (Throwable e) { f.delete(); return ""; }
    }

    static String ram(Context c) {
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            return (mi.availMem >> 20) + "/" + (mi.totalMem >> 20) + "MB" + (mi.lowMemory ? " LOW" : "");
        } catch (Throwable e) { return "?"; }
    }
}
