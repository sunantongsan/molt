package com.sunantongsan.molt;

import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class RewardedSmokeTest {
    private String js(WebView web, String script) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        InstrumentationRegistry.getInstrumentation().runOnMainSync(
            () -> web.evaluateJavascript(script, value -> {result.set(value); latch.countDown();}));
        assertTrue("WebView response timed out", latch.await(8, TimeUnit.SECONDS));
        return result.get();
    }

    @Test public void realSdkUsesGoogleTestRewardedOnly() throws Exception {
        assertEquals("ca-app-pub-3940256099942544/5224354917", BuildConfig.ADMOB_REWARDED);
        assertTrue(BuildConfig.DEBUG);
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<WebView> ref = new AtomicReference<>();
            scenario.onActivity(a -> {
                ViewGroup root = a.findViewById(android.R.id.content);
                WebView web = (WebView)root.getChildAt(0);
                ref.set(web);
                web.loadDataWithBaseURL("https://molt.qa.invalid/", "<html><body>Google test ads only<script>window.qaCount=0;window.qaReward=null;window.__adDone=ok=>{window.qaCount++;window.qaReward=ok}</script></body></html>", "text/html","UTF-8",null);
            });
            WebView web = ref.get(); assertNotNull(web);
            long deadline = SystemClock.elapsedRealtime()+90000;
            String ready = "false";
            while (SystemClock.elapsedRealtime()<deadline) {
                ready=js(web,"Boolean(window.AndroidAds && AndroidAds.isReady())");
                if ("true".equals(ready)) break;
                SystemClock.sleep(2000);
            }
            assertEquals("Google test ad must load","true",ready);
            assertEquals("Google test rewarded show accepted","true",js(web,"AndroidAds.showRewarded()"));
            // Test creative may be a video; allow it to complete.
            SystemClock.sleep(35000);
            UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
            for (int i=0;i<6;i++) {
                String count=js(web,"window.qaCount");
                if ("1".equals(count)) {
                    assertTrue("Callback must be explicit boolean", "true".equals(js(web,"window.qaReward"))||"false".equals(js(web,"window.qaReward")));
                    SystemClock.sleep(1500);
                    assertEquals("Single completion callback","1",js(web,"window.qaCount"));
                    android.util.Log.i("MoltAdsTest", "PASS actual test ad callback reward="+js(web,"window.qaReward"));
                    return;
                }
                UiObject2 close=device.findObject(By.descContains("Close ad"));
                if(close==null) close=device.findObject(By.desc("Close"));
                if(close==null) close=device.findObject(By.text("Close"));
                if(close!=null) close.click();
                else device.pressBack();
                SystemClock.sleep(5000);
            }
            fail("No actual SDK completion callback");
        }
    }
}
