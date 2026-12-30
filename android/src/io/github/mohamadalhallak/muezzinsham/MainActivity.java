package io.github.mohamadalhallak.muezzinsham;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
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
import java.io.ByteArrayOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Shows the site from the copy inside the app, under the site's own address so that YouTube accepts it. */
public class MainActivity extends Activity {
    static final String HOST = "mohamad-alhallak.github.io", BASE = "/muezzin-sham/", HOME = "https://" + HOST + BASE;
    static volatile MainActivity now; static volatile boolean visible, ready;
    private final String key = UUID.randomUUID().toString(); // only our own page learns it, so embedded pages cannot use the bridge
    private WebView web; private FrameLayout root; private View full; private WebChromeClient.CustomViewCallback fullDone; private ValueCallback<Uri[]> picking;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); now = this; ready = false;
        root = new FrameLayout(this); root.setBackgroundColor(0xFF0C1F57); setContentView(root);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); if (full == null) v.setPadding(s.left, s.top, s.right, s.bottom); else v.setPadding(0, 0, 0, 0); return WindowInsets.CONSUMED; }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom()); return in.consumeSystemWindowInsets(); });
        if (old()) { updateNotice(); return; }
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this); web.setBackgroundColor(0xFF0C1F57); root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "MuezzinNative"); web.setWebViewClient(new Pages()); web.setWebChromeClient(new Chrome());
        web.loadUrl(HOME);
    }
    /* The page needs a browser engine from 2021 or later. Phones update theirs from the Play Store, separately from Android. */
    private static String engine() { android.content.pm.PackageInfo i = WebView.getCurrentWebViewPackage(); return i == null ? "com.google.android.webview" : i.packageName; }
    private static boolean old() { try { return Integer.parseInt(WebView.getCurrentWebViewPackage().versionName.split("\\.")[0]) < 92; } catch (RuntimeException e) { return false; } }
    private void updateNotice() {
        android.widget.LinearLayout box = new android.widget.LinearLayout(this); box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setGravity(android.view.Gravity.CENTER); int m = (int) (28 * getResources().getDisplayMetrics().density); box.setPadding(m, m, m, m);
        android.widget.TextView t = new android.widget.TextView(this); t.setTextColor(Color.WHITE); t.setTextSize(20); t.setGravity(android.view.Gravity.CENTER); t.setLineSpacing(0, 1.3f); t.setText(R.string.old_engine); box.addView(t);
        android.widget.Button b = new android.widget.Button(this); b.setText(R.string.update); b.setTextSize(18); b.setOnClickListener(v -> { for (String u : new String[]{"market://details?id=", "https://play.google.com/store/apps/details?id="}) try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u + engine()))); return; } catch (RuntimeException ignored) {} });
        android.widget.LinearLayout.LayoutParams l = new android.widget.LinearLayout.LayoutParams(-2, -2); l.topMargin = m; box.addView(b, l); root.addView(box, new FrameLayout.LayoutParams(-1, -1));
    }
    @Override protected void onRestart() { super.onRestart(); if (web == null && !old()) recreate(); }
    @Override protected void onStart() { super.onStart(); visible = true; page("muezzinPhone.last()"); report(); }
    @Override protected void onStop() { visible = false; super.onStop(); }
    @Override protected void onDestroy() {
        if (now == this) { now = null; ready = false; if (AdhanService.on == 0) stopService(new Intent(this, AdhanService.class)); }
        if (web != null) { root.removeView(web); web.destroy(); } super.onDestroy();
    }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { super.onRequestPermissionsResult(code, p, r); report();
        if (r.length == 0 && again++ < 3) { asked = false; web.postDelayed(this::ask, 1500); } } // Android closed the question before it was answered: ask again
    @Override protected void onActivityResult(int code, int res, Intent d) { if (code == 7 && picking != null) { picking.onReceiveValue(many(res, d)); picking = null; } else super.onActivityResult(code, res, d); }
    private static Uri[] many(int res, Intent d) { if (res == RESULT_OK && d != null && d.getClipData() != null) { Uri[] u = new Uri[d.getClipData().getItemCount()]; for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri(); return u; } return WebChromeClient.FileChooserParams.parseResult(res, d); }

    /* ---------- talking to the page ---------- */
    static void page(String js) { MainActivity a = now; if (a != null) a.runOnUiThread(() -> { if (now == a && a.web != null) a.web.evaluateJavascript("window.muezzinPhone&&" + js, null); }); }
    static void report() { MainActivity a = now; if (a != null) page("muezzinPhone.state({notif:" + a.getSystemService(NotificationManager.class).areNotificationsEnabled() + ",on:" + AdhanService.on + "})"); }

    private class Bridge {
        @JavascriptInterface public String call(String k, String cmd, String arg) {
            if (!key.equals(k)) return "";
            switch (cmd) {
                case "visible": return visible ? "1" : "";
                case "ready": ready = true; report(); break;
                case "plan": Plan.save(getApplicationContext(), arg); break;
                case "ask": runOnUiThread(MainActivity.this::ask); break;
                case "stop": if (AdhanService.on != 0) startService(new Intent(MainActivity.this, AdhanService.class).setAction(AdhanService.STOP)); break;
                case "playing": service(AdhanService.PAGE, arg); break;
                case "quiet": service(AdhanService.PAGE_OFF, ""); break;
            }
            return "";
        }
    }
    private void service(String action, String title) { try { Intent i = new Intent(this, AdhanService.class).setAction(action).putExtra("title", title); if (AdhanService.PAGE.equals(action)) startForegroundService(i); else startService(i); } catch (RuntimeException e) { Log.w(Plan.TAG, "page sound", e); } }
    private boolean asked = false;
    private int again = 0;
    private void ask() {
        if (getSystemService(NotificationManager.class).areNotificationsEnabled()) { report(); return; }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && (!asked || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) { asked = true; requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 5); }
        else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    /* ---------- pages, files, video ---------- */
    private class Pages extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl(); String p = u.getPath();
            return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && p != null && p.startsWith(BASE) && "GET".equals(r.getMethod()) ? serve(p.substring(BASE.length()), r.getRequestHeaders()) : null;
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl(); if (!r.isForMainFrame() || HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(BASE)) return false;
            if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException ignored) {}
            return true;
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { ready = false; recreate(); return true; }
    }
    private WebResourceResponse serve(String p, Map<String, String> ask) {
        if (p.isEmpty()) p = "index.html";
        Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-cache"); String type = type(p), text = type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null;
        try {
            if (p.equals("index.html")) { String t = new String(all(getAssets().open("site/" + p)), StandardCharsets.UTF_8).replaceFirst("<head>", "<head><script>window.MZ={os:'android',key:'" + key + "'}</script>"); return new WebResourceResponse(type, text, 200, "OK", h, new ByteArrayInputStream(t.getBytes(StandardCharsets.UTF_8))); }
            if (!type.startsWith("audio/")) return new WebResourceResponse(type, text, 200, "OK", h, getAssets().open("site/" + p));
            // players ask for sound in pieces
            AssetFileDescriptor d = getAssets().openFd("site/" + p); long n = d.getLength(), from = 0, to = n - 1; String r = ask.get("Range"); if (r == null) r = ask.get("range"); h.put("Accept-Ranges", "bytes");
            if (r != null && r.startsWith("bytes=")) { String[] x = r.substring(6).split("-", 2); if (x[0].isEmpty()) from = Math.max(0, n - Long.parseLong(x[1])); else { from = Long.parseLong(x[0]); if (x.length > 1 && !x[1].isEmpty()) to = Math.min(to, Long.parseLong(x[1])); }
                if (from > to) { d.close(); h.put("Content-Range", "bytes */" + n); return new WebResourceResponse(type, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
                h.put("Content-Range", "bytes " + from + "-" + to + "/" + n); }
            h.put("Content-Length", String.valueOf(to - from + 1)); InputStream in = d.createInputStream(); for (long left = from; left > 0; ) { long s = in.skip(left); if (s <= 0) break; left -= s; }
            return new WebResourceResponse(type, null, r == null ? 200 : 206, r == null ? "OK" : "Partial Content", h, new Part(in, to - from + 1));
        } catch (IOException | NumberFormatException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0])); }
    }
    private static String type(String p) { switch (p.substring(p.lastIndexOf('.') + 1)) { case "html": return "text/html"; case "css": return "text/css"; case "js": return "text/javascript"; case "json": return "application/json"; case "mp3": return "audio/mpeg"; case "png": return "image/png"; case "svg": return "image/svg+xml"; case "woff2": return "font/woff2"; default: return "application/octet-stream"; } }
    private static byte[] all(InputStream in) throws IOException { try (InputStream i = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); return o.toByteArray(); } }
    private static final class Part extends FilterInputStream { private long left; Part(InputStream i, long n) { super(i); left = n; }
        @Override public int read() throws IOException { if (left <= 0) return -1; int b = super.read(); if (b >= 0) left--; return b; }
        @Override public int read(byte[] b, int o, int n) throws IOException { if (left <= 0) return -1; int r = super.read(b, o, (int) Math.min(n, left)); if (r > 0) left -= r; return r; }
        @Override public int available() throws IOException { return (int) Math.min(super.available(), left); } }

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null); picking = cb;
            try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 7); return true; } catch (RuntimeException e) { picking = null; return false; }
        }
        @Override public void onShowCustomView(View v, CustomViewCallback cb) { if (full != null) { cb.onCustomViewHidden(); return; } full = v; fullDone = cb; v.setBackgroundColor(Color.BLACK); root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)); setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR); bars(false); }
        @Override public void onHideCustomView() { if (full == null) return; root.removeView(full); full = null; fullDone.onCustomViewHidden(); setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); bars(true); }
    }
    private void bars(boolean show) { if (Build.VERSION.SDK_INT >= 30) { android.view.WindowInsetsController c = getWindow().getInsetsController(); if (c != null) { if (show) c.show(WindowInsets.Type.systemBars()); else c.hide(WindowInsets.Type.systemBars()); } } else getWindow().getDecorView().setSystemUiVisibility(show ? 0 : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY); root.requestApplyInsets(); }
}
