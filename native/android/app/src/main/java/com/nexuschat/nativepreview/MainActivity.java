package com.nexuschat.nativepreview;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import java.util.ArrayList;

public final class MainActivity extends Activity {
    static volatile boolean visible;
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String START = "https://" + HOST + "/";
    private static final int FILE = 10, MEDIA = 11, LOCATION = 12;
    private WebView web;
    private NativeBridge bridge;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest mediaRequest;
    private android.webkit.GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;

    boolean webPermissionPending() { return mediaRequest != null || locationCallback != null; }
    private boolean mayAsk(String kind, String permission) {
        android.content.SharedPreferences prefs=getSharedPreferences("native_permission_intro",MODE_PRIVATE);
        return MediaAccess.shouldAsk(checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED,
            prefs.getBoolean("attempted."+kind,false),shouldShowRequestPermissionRationale(permission));
    }
    private void markAsked(String kind) {
        getSharedPreferences("native_permission_intro",MODE_PRIVATE).edit().putBoolean("attempted."+kind,true).apply();
    }
    private void clearFailedAttempt(String kind) {
        getSharedPreferences("native_permission_intro",MODE_PRIVATE).edit().remove("attempted."+kind).apply();
    }
    static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    private void external(Uri uri) {
        if (!"https".equals(uri.getScheme()) && !"http".equals(uri.getScheme()) && !"mailto".equals(uri.getScheme()) && !"tel".equals(uri.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (ActivityNotFoundException ignored) { Toast.makeText(this, "No hay aplicación para abrir el enlace.", Toast.LENGTH_SHORT).show(); }
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        NativeNotices.channels(this);
        web = new WebView(this);
        bridge = new NativeBridge(this);
        bridge.attach(web);
        // Keep the actual WebView bounds (and its CSS viewport) inside Android's
        // usable area; padding WebView itself does not reliably resize fixed HTML.
        FrameLayout content = new FrameLayout(this);
        content.setBackgroundColor(0xff10141d);
        content.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            content.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                // The container already accounts for these insets. Do not apply them twice.
                return WindowInsets.CONSUMED;
            });
        }
        // API 24–29 keep the platform's fitted decor and adjustResize behavior.
        setContentView(content);
        content.requestApplyInsets();
        web.setBackgroundColor(0xff10141d);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        if (android.os.Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        WebView.setWebContentsDebuggingEnabled(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!local(url)) return null;
                String path = url.getPath();
                Uri asset = "/".equals(path) || (path != null && path.matches("/@[A-Za-z0-9_.-]{1,64}")) ? Uri.parse("https://" + HOST + "/index.html") : url;
                WebResourceResponse res = path != null && path.startsWith("/native-media/") ? bridge.media(url) : loader.shouldInterceptRequest(asset);
                if (res != null) return res;
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", java.util.Collections.emptyMap(), new java.io.ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (local(request.getUrl())) return false;
                if (request.isForMainFrame()) {
                    Uri target=request.getUrl();
                    if ("https".equals(target.getScheme()) && "nexus-chat-nc.web.app".equals(target.getHost()) &&
                            ("/".equals(target.getPath()) || (target.getPath()!=null && target.getPath().matches("/@[A-Za-z0-9_.-]{1,64}")))) {
                        view.loadUrl("https://" + HOST + target.getEncodedPath() + (target.getEncodedQuery()==null ? "" : "?"+target.getEncodedQuery()));
                    } else external(target);
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try { startActivityForResult(params.createIntent(), FILE); }
                catch (ActivityNotFoundException e) { fileCallback.onReceiveValue(null); fileCallback = null; return false; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (!local(request.getOrigin())) { request.deny(); return; }
                    ArrayList<String> permissions = new ArrayList<>();
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) permissions.add(Manifest.permission.RECORD_AUDIO);
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) permissions.add(Manifest.permission.CAMERA);
                    }
                    if (permissions.isEmpty() || permissions.size() != request.getResources().length) { request.deny(); return; }
                    ArrayList<String> missing = new ArrayList<>();
                    for (String permission : permissions) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
                    // An unrelated permission dialog must not block already-authorized camera/audio.
                    if (missing.isEmpty()) { request.grant(request.getResources()); return; }
                    if (webPermissionPending() || bridge.permissionPending()) { request.deny(); return; }
                    mediaRequest = request;
                    for(String permission:missing) if(!mayAsk(Manifest.permission.CAMERA.equals(permission)?"camera":"microphone",permission)) {
                        request.deny(); mediaRequest=null; return;
                    }
                    for(String permission:missing) markAsked(Manifest.permission.CAMERA.equals(permission)?"camera":"microphone");
                    try { requestPermissions(missing.toArray(new String[0]), MEDIA); }
                    catch(RuntimeException failed) { for(String permission:missing)clearFailedAttempt(Manifest.permission.CAMERA.equals(permission)?"camera":"microphone"); request.deny(); mediaRequest=null; }
                });
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin, android.webkit.GeolocationPermissions.Callback callback) {
                if (!local(Uri.parse(origin))) { callback.invoke(origin, false, false); return; }
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false); return;
                }
                if(webPermissionPending() || bridge.permissionPending()) { callback.invoke(origin,false,false); return; }
                if(!mayAsk("location",Manifest.permission.ACCESS_COARSE_LOCATION) || !mayAsk("location",Manifest.permission.ACCESS_FINE_LOCATION)) {
                    callback.invoke(origin,false,false); return;
                }
                locationOrigin = origin; locationCallback = callback; markAsked("location");
                try { requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}, LOCATION); }
                catch(RuntimeException failed) { clearFailedAttempt("location"); callback.invoke(origin,false,false); locationCallback=null; locationOrigin=null; }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) { if (mediaRequest == request) mediaRequest = null; }
        });
        NativeCalls.queueAction(this,getIntent());
        if (state == null || web.restoreState(state) == null) web.loadUrl(startFor(getIntent()));
    }
    private String startFor(Intent intent) {
        String path = NativeNotices.safePath(intent == null ? null : intent.getStringExtra(NativeNotices.EXTRA_PATH));
        return START + (path.startsWith("/?") ? path.substring(1) : "");
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent); setIntent(intent);
        if(NativeCalls.queueAction(this,intent)){web.evaluateJavascript("window.dispatchEvent(new Event('nexus:native-call'))",null);return;}
        if (intent != null && intent.hasExtra(NativeNotices.EXTRA_PATH)) web.loadUrl(startFor(intent));
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (bridge.activityResult(requestCode, resultCode, data)) return;
        if (requestCode == FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        dispatchPermissionStatusChanged();
        if (bridge.permissionResult(code)) return;
        if (code == LOCATION && locationCallback != null) {
            boolean granted = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            locationCallback.invoke(locationOrigin, granted, false); locationCallback = null; locationOrigin = null;
            return;
        }
        if (code != MEDIA || mediaRequest == null) return;
        boolean granted = results.length > 0;
        for(String resource:mediaRequest.getResources()){
            String permission=PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)?Manifest.permission.RECORD_AUDIO:Manifest.permission.CAMERA;
            granted &= checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED;
        }
        if (granted) mediaRequest.grant(mediaRequest.getResources()); else mediaRequest.deny();
        mediaRequest = null;
    }
    @Override protected void onSaveInstanceState(Bundle out) { web.saveState(out); super.onSaveInstanceState(out); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    private void dispatchPermissionStatusChanged() {
        if (web == null || isFinishing() || isDestroyed()) return;
        final WebView target = web;
        target.post(() -> {
            if (web == target && !isFinishing() && !isDestroyed()) target.evaluateJavascript("window.dispatchEvent(new Event('nexus:native-permissions-resume'))", null);
        });
    }
    @Override protected void onResume() { super.onResume(); visible=true; NativeCalls.clear(this);NativeCalls.restore(this);NativeCalls.refreshInbox(this);dispatchPermissionStatusChanged(); }
    @Override protected void onPause() { NativeCalls.activityPausing(this);visible=false;NativeCalls.clear(this);NativeCalls.refreshInbox(this);NativeCalls.stopRing();if(bridge!=null)bridge.pauseLocation(); super.onPause(); }
    @Override protected void onDestroy() {
        visible=false;
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (mediaRequest != null) mediaRequest.deny();
        bridge.destroy();
        web.destroy();
        super.onDestroy();
    }
}
