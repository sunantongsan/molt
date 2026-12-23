package com.sunantongsan.molt;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

/** One rewarded-ad request at a time; all SDK operations run on the main thread. */
public final class MoltAds {
    private static final long MAX_AGE_MS = 55L * 60L * 1000L;
    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Object lock = new Object();
    private RewardedAd ready;
    private long loadedAt;
    private boolean loading, showing, initialized;
    private long retryAt;
    private int failures;
    MoltAds(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        new Thread(() -> MobileAds.initialize(activity, status -> main.post(() -> {
            synchronized (lock) { initialized = true; }
            load();
        })), "molt-ads-init").start();
    }
    private boolean alive() { return !activity.isFinishing() && !activity.isDestroyed(); }
    private boolean freshLocked() {
        if (ready != null && SystemClock.elapsedRealtime() - loadedAt >= MAX_AGE_MS) ready = null;
        return ready != null;
    }
    private void load() {
        if (!alive()) return;
        synchronized (lock) {
            if (!initialized || loading || showing || freshLocked() || SystemClock.elapsedRealtime() < retryAt) return;
            loading = true;
        }
        try {
            RewardedAd.load(activity, BuildConfig.ADMOB_REWARDED, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                @Override public void onAdLoaded(@NonNull RewardedAd ad) {
                    synchronized (lock) {
                        loading = false; ready = ad; loadedAt = SystemClock.elapsedRealtime();
                        failures = 0; retryAt = 0;
                    }
                    main.postDelayed(MoltAds.this::load, MAX_AGE_MS);
                    Log.d("MoltAds", "Rewarded loaded");
                }
                @Override public void onAdFailedToLoad(@NonNull LoadAdError e) {
                    Log.d("MoltAds", "Rewarded load failure " + e.getCode());
                    retry();
                }
            });
        } catch (RuntimeException e) { retry(); }
    }
    private void retry() {
        long delay;
        synchronized (lock) {
            loading = false;
            delay = Math.min(120000L, 15000L << Math.min(failures++, 3));
            retryAt = SystemClock.elapsedRealtime() + delay;
        }
        if (alive()) main.postDelayed(this::load, delay);
    }
    @JavascriptInterface public boolean isReady() {
        synchronized (lock) { return !showing && freshLocked(); }
    }
    @JavascriptInterface public boolean showRewarded() {
        final RewardedAd ad;
        synchronized (lock) {
            if (showing || !freshLocked()) { main.post(this::load); return false; }
            ad = ready; ready = null; showing = true;
        }
        main.post(() -> showOnMain(ad));
        return true;
    }
    private void showOnMain(RewardedAd ad) {
        // Callback ownership is per ad, not shared across requests.
        final boolean[] earned = {false}, finished = {false};
        final java.util.function.Consumer<Boolean> complete = ok -> {
            if (finished[0]) return;
            finished[0] = true;
            synchronized (lock) { showing = false; }
            if (alive()) {
                try { web.evaluateJavascript("window.__adDone && window.__adDone(" + ok + ")", null); }
                catch (RuntimeException ignored) {}
                load();
            }
        };
        if (!alive() || !activity.hasWindowFocus()) { complete.accept(false); return; }
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdShowedFullScreenContent() { Log.d("MoltAds", "Rewarded shown"); }
            @Override public void onAdImpression() { Log.d("MoltAds", "Rewarded impression"); }
            @Override public void onAdDismissedFullScreenContent() { complete.accept(earned[0]); }
            @Override public void onAdFailedToShowFullScreenContent(@NonNull AdError e) {
                Log.d("MoltAds", "Rewarded show failure " + e.getCode()); complete.accept(false);
            }
        });
        try { ad.show(activity, reward -> earned[0] = true); }
        catch (RuntimeException e) { complete.accept(false); }
    }
}
