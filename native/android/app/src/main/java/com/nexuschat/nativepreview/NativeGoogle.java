package com.nexuschat.nativepreview;

import android.os.CancellationSignal;
import androidx.credentials.*;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

final class NativeGoogle {
    interface Callback { void success(String idToken); void failure(String message); }
    static void signIn(MainActivity activity, Callback callback) {
        int resource = activity.getResources().getIdentifier("default_web_client_id", "string", activity.getPackageName());
        if (resource == 0) {
            // Resource's namespace differs from the application ID when the package was renamed.
            resource = activity.getResources().getIdentifier("default_web_client_id", "string", "com.nexuschat.nativepreview");
        }
        if (resource == 0) { callback.failure("Falta configurar Google en Firebase para Android."); return; }
        try {
            GetGoogleIdOption option = new GetGoogleIdOption.Builder()
                    .setServerClientId(activity.getString(resource))
                    .setFilterByAuthorizedAccounts(false)
                    .setAutoSelectEnabled(false)
                    .build();
            GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
            CredentialManager.create(activity).getCredentialAsync(activity, request, new CancellationSignal(), activity::runOnUiThread,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override public void onResult(GetCredentialResponse response) {
                            Credential credential = response.getCredential();
                            if (!(credential instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                callback.failure("Google no devolvió una credencial compatible."); return;
                            }
                            try { callback.success(GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken()); }
                            catch (Exception error) { callback.failure("No se pudo comprobar la identidad de Google."); }
                        }
                        @Override public void onError(GetCredentialException failure) {
                            callback.failure("No se completó el acceso con Google. Revisa tu cuenta o vuelve a intentarlo.");
                        }
                    });
        } catch (Exception error) { callback.failure("No se pudo abrir el selector de cuentas de Google."); }
    }
}
