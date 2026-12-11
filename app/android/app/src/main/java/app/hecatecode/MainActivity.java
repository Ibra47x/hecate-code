package app.hecatecode;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Hecate Code Android shell: serves ../web and ../core from bundled assets over a private https origin
 *  (so ES modules, WebGL and getUserMedia work), grants the camera to our own page, and supports the photo picker. */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://hecate.local";
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private PermissionRequest pending;
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "text/javascript"); MIME.put("mjs", "text/javascript"); MIME.put("json", "application/json");
        MIME.put("svg", "image/svg+xml"); MIME.put("webmanifest", "application/manifest+json"); MIME.put("css", "text/css"); MIME.put("wasm", "application/wasm");
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#0a0a1c")); getWindow().setNavigationBarColor(Color.parseColor("#0a0a1c"));
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);   // debug builds only
        web = new WebView(this); web.setBackgroundColor(Color.parseColor("#0a0a1c")); setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!("hecate.local".equals(u.getHost()))) return new WebResourceResponse("text/plain", "utf-8", 403, "blocked", new HashMap<>(), null);  // fully offline: nothing leaves the device
                String p = u.getPath(); if (p == null || p.equals("/")) p = "/web/index.html"; if (p.endsWith("/")) p += "index.html";
                try {
                    InputStream in = getAssets().open(p.substring(1));
                    String ext = p.substring(p.lastIndexOf('.') + 1);
                    WebResourceResponse res = new WebResourceResponse(MIME.getOrDefault(ext, "application/octet-stream"), "utf-8", in);
                    Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", ORIGIN); res.setResponseHeaders(h); return res;
                } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "not found", new HashMap<>(), null); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(() -> {
                    if (!r.getOrigin().toString().startsWith(ORIGIN)) { r.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
                    else { pending = r; requestPermissions(new String[]{Manifest.permission.CAMERA}, 7); }
                });
            }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null); chooser = cb;
                try { startActivityForResult(p.createIntent(), 9); } catch (Exception e) { chooser = null; return false; } return true;
            }
        });
        web.loadUrl(ORIGIN + "/web/index.html");
    }
    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == 7 && pending != null) { if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) pending.grant(pending.getResources()); else pending.deny(); pending = null; }
    }
    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == 9 && chooser != null) { chooser.onReceiveValue(res == RESULT_OK ? WebChromeClient.FileChooserParams.parseResult(res, data) : null); chooser = null; }
    }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
