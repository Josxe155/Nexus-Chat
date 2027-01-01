package com.nexuschat.nativepreview;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.work.WorkManager;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Local opt-in Firebase session, encrypted by Android Keystore; never in diagnostics or WorkManager data. */
final class NativeSession {
    private static final String STORE="nexus_native_receipt_session",BLOB="encrypted_session";
    private static final String KEY_ALIAS="nexus.receipt.session.v1",ANDROID_KEYSTORE="AndroidKeyStore";
    private static final byte[] AAD="nexus-chat:receipt-session:v1".getBytes(StandardCharsets.UTF_8);
    static final class Session{
        final String uid,refreshToken,apiKey,generation,sourceDigest;
        Session(String uid,String refreshToken,String apiKey,String generation,String sourceDigest){
            this.uid=uid;this.refreshToken=refreshToken;this.apiKey=apiKey;this.generation=generation;this.sourceDigest=sourceDigest;
        }
        boolean sameGeneration(Session other){return other!=null&&uid.equals(other.uid)&&generation.equals(other.generation)&&apiKey.equals(other.apiKey);}
    }
    private static SharedPreferences prefs(Context c){return c.getApplicationContext().getSharedPreferences(STORE,Context.MODE_PRIVATE);}
    private static KeyStore keyStore()throws Exception{KeyStore store=KeyStore.getInstance(ANDROID_KEYSTORE);store.load(null);return store;}
    private static SecretKey key(boolean create)throws Exception{
        KeyStore ks=keyStore();if(ks.containsAlias(KEY_ALIAS))return (SecretKey)ks.getKey(KEY_ALIAS,null);
        if(!create)throw new java.security.KeyStoreException("Receipt session unavailable");
        KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,ANDROID_KEYSTORE);
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true).build());
        return generator.generateKey();
    }
    private static boolean valid(String uid,String refresh,String apiKey,String generation){
        return ReceiptEnvelope.validUid(uid)&&refresh!=null&&refresh.length()>=20&&refresh.length()<=16384
            &&apiKey!=null&&apiKey.matches("[A-Za-z0-9_-]{20,128}")&&generation!=null&&generation.matches("[a-f0-9-]{36}");
    }
    private static void persist(Context context,Session s)throws Exception{
        JSONObject obj=new JSONObject().put("uid",s.uid).put("refresh",s.refreshToken).put("key",s.apiKey)
            .put("generation",s.generation).put("sourceDigest",s.sourceDigest);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(true));cipher.updateAAD(AAD);
        byte[] iv=cipher.getIV(),clear=obj.toString().getBytes(StandardCharsets.UTF_8),ciphertext;
        try{ciphertext=cipher.doFinal(clear);}finally{java.util.Arrays.fill(clear,(byte)0);}
        String sealed=Base64.encodeToString(iv,Base64.NO_WRAP)+"."+Base64.encodeToString(ciphertext,Base64.NO_WRAP);
        if(!prefs(context).edit().putString(BLOB,sealed).commit())throw new java.io.IOException("Receipt session unavailable");
    }
    static synchronized Session load(Context context){
        try{
            String sealed=prefs(context).getString(BLOB,null);if(sealed==null||sealed.length()>30000)return null;
            String[] parts=sealed.split("\\.",-1);if(parts.length!=2)return null;
            byte[] iv=Base64.decode(parts[0],Base64.NO_WRAP),ciphertext=Base64.decode(parts[1],Base64.NO_WRAP);
            if(iv.length!=12||ciphertext.length<16||ciphertext.length>23000)return null;
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,iv));cipher.updateAAD(AAD);
            byte[] clear=cipher.doFinal(ciphertext);
            try{
                JSONObject obj=new JSONObject(new String(clear,StandardCharsets.UTF_8));
                Session s=new Session(obj.getString("uid"),obj.getString("refresh"),obj.getString("key"),obj.getString("generation"),obj.getString("sourceDigest"));
                return valid(s.uid,s.refreshToken,s.apiKey,s.generation)&&s.sourceDigest.matches("[a-f0-9]{64}")?s:null;
            }finally{java.util.Arrays.fill(clear,(byte)0);}
        }catch(Exception ignored){return null;}
    }
    private static String digest(String value)throws Exception{
        byte[] hash=java.security.MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        StringBuilder out=new StringBuilder(64);for(byte b:hash)out.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return out.toString();
    }
    /** Called only via the local native bridge for the active signed-in user after opt-in. */
    static synchronized void store(Context context,String uid,String refreshToken,String apiKey)throws Exception{
        String generation=UUID.randomUUID().toString();
        if(!valid(uid,refreshToken,apiKey,generation))throw new java.security.GeneralSecurityException("Invalid receipt session");
        String sourceDigest=digest(refreshToken);Session old=load(context);
        if(old!=null&&old.uid.equals(uid)&&old.apiKey.equals(apiKey)){
            generation=old.generation;
            // The foreground may send the same source token even after Secure Token rotated our private copy.
            if(old.sourceDigest.equals(sourceDigest))return;
        }else clear(context);
        persist(context,new Session(uid,refreshToken,apiKey,generation,sourceDigest));
    }
    static synchronized boolean replaceRefresh(Context context,Session original,String refreshed)throws Exception{
        Session now=load(context);
        if(!original.sameGeneration(now)||!now.refreshToken.equals(original.refreshToken))return false;
        if(!valid(now.uid,refreshed,now.apiKey,now.generation))return false;
        if(!now.refreshToken.equals(refreshed))persist(context,new Session(now.uid,refreshed,now.apiKey,now.generation,now.sourceDigest));
        return true;
    }
    static synchronized boolean active(Context context,Session snapshot){return snapshot!=null&&snapshot.sameGeneration(load(context));}
    static synchronized void clear(Context context){
        ReceiptWorker.clearTokenCache();MessageActionWorker.clearKey();prefs(context).edit().clear().commit();
        try{KeyStore ks=keyStore();if(ks.containsAlias(KEY_ALIAS))ks.deleteEntry(KEY_ALIAS);}catch(Exception ignored){}
        try{WorkManager.getInstance(context.getApplicationContext()).cancelAllWorkByTag(ReceiptWorker.TAG);}catch(Exception ignored){}
    }
}
