package com.sunantongsan.molt;

import android.app.Activity;
import android.app.AlertDialog;
import android.widget.Toast;
import com.android.billingclient.api.*;
import java.util.*;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.content.Intent;
import android.net.Uri;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

public class MainActivity extends Activity {
    private WebView web;
    private Store store;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CrashLog.install(getApplicationContext());
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // keeps coins and upgrades
        s.setTextZoom(100);                     // ignore the phone's large-font setting so menus fit
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);             // patched game files live in the app's own folder
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0xFF1D5FA8);
        setContentView(web);
        // if the game page ever runs out of memory, Android kills its renderer; without this the whole app
        // closed ("kicked out of the game"). Now the game simply reopens; coins and progress are in local storage.
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // remember WHY the game page died (out of memory vs. a real crash), the game shows it on the next start
                CrashLog.write(getApplicationContext(), "renderer " + (detail != null && detail.didCrash() ? "crashed" : "killed (out of memory)")
                        + (detail != null ? " prio=" + detail.rendererPriorityAtExit() : "") + " ram=" + CrashLog.ram(MainActivity.this));
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                if (view == web) { web = null; recreate(); }
                return true;
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }
        });
        web.addJavascriptInterface(new MoltAds(this, web), "AndroidAds");
        store = new Store();
        web.addJavascriptInterface(store,"MoltStore");
        hideBars();
        web.addJavascriptInterface(new PatchBridge(), "AndroidPatch");
        web.loadUrl(Patcher.startUrl(this));
        // look for a newer game patch in the background; tell the game when one is ready
        new Thread(() -> Patcher.check(getApplicationContext(), v -> runOnUiThread(() -> {
            if (!isFinishing() && web != null) web.evaluateJavascript("window.onMoltPatch && window.onMoltPatch(" + v + ")", null);
        })), "molt-patch").start();
    }

    /** Lets the game show its version and restart into a freshly downloaded patch. */
    private class PatchBridge {
        @JavascriptInterface public int version() { return Math.max(Patcher.bundledVersion(MainActivity.this), Patcher.liveVersion(MainActivity.this)); }
        @JavascriptInterface public String state() { return Patcher.stateJson(); }
        /** Why the app/game died last time (empty if it didn't); reading it clears it. */
        @JavascriptInterface public String lastCrash() { return CrashLog.take(getApplicationContext()); }
        @JavascriptInterface public void reload() { runOnUiThread(() -> { if (web != null) web.loadUrl(Patcher.startUrl(MainActivity.this)); }); }
    }

    private void hideBars() {
        if (web == null) return;
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); if(store!=null)store.sync(false); }

    @Override protected void onDestroy(){if(store!=null)store.client.endConnection();super.onDestroy();}
    private class Store implements PurchasesUpdatedListener {
        final String silver="molt_vip_2x", gold="molt_vip_3x", upgrade="molt_vip_upgrade";
        final BillingClient client;
        boolean connecting, busy, requested, paying;
        volatile int tier=getPreferences(0).getInt("vip",1);
        boolean th;
        Store(){
            client=BillingClient.newBuilder(MainActivity.this).setListener(this)
             .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
             .enableAutoServiceReconnection().build();
        }
        @JavascriptInterface public int level(){return tier;}
        @JavascriptInterface public void shop(boolean thai){runOnUiThread(()->{th=thai;sync(true);});}
        void msg(String t,String e){Toast.makeText(MainActivity.this,th?t:e,Toast.LENGTH_SHORT).show();}
        void failed(){busy=false;if(requested)msg("เชื่อมต่อ Google Play ไม่สำเร็จ ลองใหม่อีกครั้ง","Google Play unavailable. Please retry.");requested=false;}
        void sync(boolean show){
            if(isDestroyed()||isFinishing()||paying)return;
            requested|=show;
            if(connecting||busy)return;
            if(!client.isReady()){
                connecting=true;
                client.startConnection(new BillingClientStateListener(){
                  public void onBillingSetupFinished(BillingResult r){runOnUiThread(()->{connecting=false;if(r.getResponseCode()==0)sync(false);else failed();});}
                  public void onBillingServiceDisconnected(){runOnUiThread(()->{connecting=false;failed();});}
                });return;
            }
            busy=true;
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType("inapp").build(),
                (result,list)->runOnUiThread(()->restore(result,list)));
        }
        void restore(BillingResult r,List<Purchase> list){
            busy=false;if(isDestroyed()||isFinishing())return;
            if(r.getResponseCode()!=0){failed();return;}
            Set<String> ids=new HashSet<>();boolean pending=false;
            List<Purchase> ack=new ArrayList<>();
            for(Purchase q:list){
                if(!getPackageName().equals(q.getPackageName())||q.getPurchaseToken().isEmpty()||q.getSignature().isEmpty())continue;
                if(Collections.disjoint(q.getProducts(),Arrays.asList(silver,gold,upgrade)))continue;
                if(q.getPurchaseState()==Purchase.PurchaseState.PENDING){pending=true;continue;}
                if(q.getPurchaseState()!=Purchase.PurchaseState.PURCHASED)continue;
                ids.addAll(q.getProducts());if(!q.isAcknowledged())ack.add(q);
            }
            int old=tier;
            tier=ids.contains(gold)||(ids.contains(silver)&&ids.contains(upgrade))?3:ids.contains(silver)?2:1;
            getPreferences(0).edit().putInt("vip",tier).apply();
            for(Purchase q:ack){
                if(q.getProducts().contains(upgrade)&&!ids.contains(silver))continue;
                client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(q.getPurchaseToken()).build(),
                  res->{if(res.getResponseCode()!=0)runOnUiThread(()->msg("เปิดเกมอีกครั้งเพื่อยืนยันการซื้อ","Reopen the game to retry purchase acknowledgement"));});
            }
            if(web!=null)web.evaluateJavascript("window.refreshVIP && window.refreshVIP()",null);
            if(old<tier)msg("เปิดใช้ VIP ×"+tier+" แล้ว","VIP ×"+tier+" activated");
            if(!requested)return;
            requested=false;
            if(pending){msg("รอการชำระเงิน กรุณาอย่าซื้อซ้ำ","Payment pending. Do not repurchase.");return;}
            if(tier==3){msg("ใช้ VIP ×3 อยู่แล้ว","VIP ×3 active");return;}
            final int at=tier;
            List<QueryProductDetailsParams.Product> items=new ArrayList<>();
            for(String id:at==2?Arrays.asList(upgrade):Arrays.asList(silver,gold))
                items.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType("inapp").build());
            client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(items).build(),
                (res,data)->runOnUiThread(()->showProducts(at,data.getProductDetailsList())));
        }
        void showProducts(int at,List<ProductDetails> products){
            if(at!=tier||isDestroyed()||isFinishing()||paying)return;
            List<String> titles=new ArrayList<>();List<BillingFlowParams> flows=new ArrayList<>();
            for(ProductDetails d:products){
                String id=d.getProductId();
                if(at==2?!upgrade.equals(id):!gold.equals(id)&&!silver.equals(id))continue;
                if(d.getOneTimePurchaseOfferDetailsList()==null)continue;
                ProductDetails.OneTimePurchaseOfferDetails best=null;
                for(ProductDetails.OneTimePurchaseOfferDetails o:d.getOneTimePurchaseOfferDetailsList())
                    if(best==null||o.getPriceAmountMicros()<best.getPriceAmountMicros())best=o;
                if(best==null)continue;
                titles.add((id.equals(silver)?"VIP ×2":id.equals(gold)?"VIP ×3 👑":"VIP ×2 → ×3 👑")+"   "+best.getFormattedPrice());
                BillingFlowParams.ProductDetailsParams opt=BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).setOfferToken(best.getOfferToken()).build();
                flows.add(BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(opt)).build());
            }
            if(flows.isEmpty()){msg("ยังไม่มีบัตรจำหน่ายใน Google Play","VIP currently unavailable on Google Play");return;}
            new AlertDialog.Builder(MainActivity.this).setTitle(th?"เหรียญต่อสู้ถาวร • ซื้อครั้งเดียว":"Permanent battle coins • Pay once")
                .setItems(titles.toArray(new String[0]),(dialog,i)->{
                    if(paying||at!=tier)return;
                    paying=true;
                    if(client.launchBillingFlow(MainActivity.this,flows.get(i)).getResponseCode()!=0){
                        paying=false;msg("เริ่มการซื้อไม่ได้","Unable to start checkout");sync(false);
                    }
                }).setNegativeButton(android.R.string.cancel,null).show();
        }
        public void onPurchasesUpdated(BillingResult r,List<Purchase> purchases){
            runOnUiThread(()->{paying=false;sync(false);
                if(r.getResponseCode()!=0&&r.getResponseCode()!=1)msg("ตรวจสอบสถานะกับ Google Play","Check purchase status in Google Play");
                if(purchases!=null)for(Purchase q:purchases)if(q.getPurchaseState()==Purchase.PurchaseState.PENDING)
                    msg("รอการชำระเงิน","Payment pending");
            });
        }
    }
}
