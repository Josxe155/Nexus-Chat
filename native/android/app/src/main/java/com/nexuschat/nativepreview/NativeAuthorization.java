package com.nexuschat.nativepreview;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.Arrays;

final class NativeAuthorization {
    static final int REQUEST = 42;
    private final MainActivity activity;
    private NativeGoogle.Callback pending;
    private String scope;
    NativeAuthorization(MainActivity activity) { this.activity = activity; }
    void request(String kind, String email, NativeGoogle.Callback callback) {
        if (pending != null) { callback.failure("Termina la autorización anterior."); return; }
        if (email == null || email.length() > 254 || !email.contains("@")) { callback.failure("Primero verifica tu correo en Nexus Chat."); return; }
        final String wanted = "drive".equals(kind) ? "https://www.googleapis.com/auth/drive.appdata"
                : "contacts".equals(kind) ? "https://www.googleapis.com/auth/contacts" : null;
        if (wanted == null) { callback.failure("Permiso no reconocido."); return; }
        pending = callback; scope = wanted;
        try {
            AuthorizationRequest request = AuthorizationRequest.builder()
                .setAccount(new Account(email, "com.google"))
                .setRequestedScopes(Arrays.asList(new Scope(wanted), new Scope("openid"), new Scope("https://www.googleapis.com/auth/userinfo.email")))
                .build();
            Identity.getAuthorizationClient(activity).authorize(request).addOnSuccessListener(activity, result -> {
                if (result.hasResolution()) {
                    try { activity.startIntentSenderForResult(result.getPendingIntent().getIntentSender(), REQUEST, null, 0, 0, 0); }
                    catch (Exception e) { fail(); }
                } else finish(result);
            }).addOnFailureListener(activity, error -> fail());
        } catch (Exception error) { fail(); }
    }
    private void finish(AuthorizationResult result) {
        NativeGoogle.Callback callback = pending; pending = null;
        String granted = scope; scope = null;
        if (callback == null) return;
        if (result == null || result.getAccessToken() == null || !result.getGrantedScopes().contains(granted)) {
            callback.failure("Google no concedió el permiso seleccionado."); return;
        }
        callback.success(result.getAccessToken());
    }
    boolean activityResult(int code, int result, Intent data) {
        if (code != REQUEST) return false;
        if (result != Activity.RESULT_OK || data == null) { fail(); return true; }
        try { finish(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data)); }
        catch (Exception error) { fail(); }
        return true;
    }
    private void fail() {
        NativeGoogle.Callback callback = pending; pending = null; scope = null;
        if (callback != null) callback.failure("No se completó la autorización de Google.");
    }
}
