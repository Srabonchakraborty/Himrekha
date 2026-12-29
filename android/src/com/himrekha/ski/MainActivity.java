package com.himrekha.ski;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Himrekha as an app: a full-screen WebView that serves the whole game from inside the package. */
public class MainActivity extends Activity {
    // A domain reserved for apps that serve their own files; requests to it never leave the phone.
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/index.html";
    static final int PICK = 7;
    FrameLayout root;
    WebView web;
    ValueCallback<Uri[]> pick;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF0D1B22);
        setContentView(root);
        // full-screen windows are not resized for the keyboard, so make room for it here
        root.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
            @Override public void onGlobalLayout() {
                if (web == null) return;
                Rect r = new Rect();
                root.getWindowVisibleDisplayFrame(r);
                int full = root.getRootView().getHeight(), want = full - r.bottom > full / 5 ? Math.max(r.bottom, full / 4) : ViewGroup.LayoutParams.MATCH_PARENT;
                ViewGroup.LayoutParams p = web.getLayoutParams();
                if (p != null && p.height != want) { p.height = want; web.setLayoutParams(p); }
            }
        });
        build();
        immerse();
    }

    void build() {
        try { web = new WebView(this); } catch (RuntimeException e) { // no WebView on this phone, or it is being updated
            android.widget.Toast.makeText(this, "Update Android System WebView from the Play Store, then open Himrekha again.", android.widget.Toast.LENGTH_LONG).show(); finish(); return; }
        web.setBackgroundColor(0xFF0D1B22);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Local());
        web.setWebChromeClient(new Pages());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(START);
    }

    class Local extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            String scheme = u.getScheme();
            if (!"https".equals(scheme) && !"http".equals(scheme)) return null; // data: and blob: stay in the page
            String p = u.getPath();
            if (!HOST.equals(u.getHost()) || p == null || p.contains("..")) return answer(403, "Forbidden", "text/plain", new ByteArrayInputStream(new byte[0]));
            if (p.equals("/")) p = "/index.html";
            try { return answer(200, "OK", type(p), getAssets().open("www" + p)); }
            catch (IOException e) { return answer(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0])); }
        }

        @SuppressWarnings("deprecation") @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            Uri u = Uri.parse(url);
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) { // links go to the phone's own browser
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { }
            }
            return true;
        }

        // Android took the page's memory back while the app was away: build it again. The save is on disk.
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeView(v);
            v.destroy();
            if (v == web) { web = null; build(); }
            return true;
        }
    }

    class Pages extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams f) {
            if (pick != null) pick.onReceiveValue(null);
            pick = cb;
            try { startActivityForResult(f.createIntent(), PICK); }
            catch (ActivityNotFoundException e) { pick = null; return false; }
            return true;
        }
    }

    static WebResourceResponse answer(int code, String why, String type, InputStream in) {
        boolean text = type.startsWith("text/") || type.endsWith("json");
        WebResourceResponse r = new WebResourceResponse(type, text ? "utf-8" : null, in);
        Map<String, String> h = new HashMap<String, String>();
        h.put("Cache-Control", "no-store");
        r.setStatusCodeAndReasonPhrase(code, why);
        r.setResponseHeaders(h);
        return r;
    }

    static String type(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1);
        if (e.equals("html")) return "text/html";
        if (e.equals("js")) return "text/javascript";
        if (e.equals("css")) return "text/css";
        if (e.equals("json")) return "application/json";
        if (e.equals("png")) return "image/png";
        if (e.equals("jpg")) return "image/jpeg";
        if (e.equals("mp3")) return "audio/mpeg";
        if (e.equals("woff2")) return "font/woff2";
        if (e.equals("txt")) return "text/plain";
        return "application/octet-stream";
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK || pick == null) return;
        pick.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        pick = null;
    }

    @SuppressWarnings("deprecation") void immerse() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) immerse(); }

    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("self.himBack?himBack():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }

    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); immerse(); }

    @Override protected void onDestroy() { if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
