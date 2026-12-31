package com.nexuschat.nativepreview;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/** Non-secret registration identifiers and comparisons for FCM token renewal. */
final class PushRotationPolicy {
    private PushRotationPolicy() {}
    static boolean validDevice(String value) {
        return value!=null&&value.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}");
    }
    static boolean validToken(String value){return value!=null&&value.length()>=30&&value.length()<=4096;}
    static String fingerprint(String token) {
        if(!validToken(token))return "";
        try{
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder s=new StringBuilder(64);for(byte b:digest)s.append(String.format(Locale.ROOT,"%02x",b&255));
            return s.toString();
        }catch(Exception ignored){return "";}
    }
    static boolean matches(String expected,String current){return expected!=null&&!expected.isEmpty()&&expected.equals(current);}
    static boolean sameRegistration(String owner,String confirmedDevice,String confirmedEpoch,String uid,String device){
        return owner!=null&&!owner.isEmpty()&&owner.equals(uid)&&validDevice(confirmedDevice)&&validDevice(confirmedEpoch)&&confirmedDevice.equals(device);
    }
    static boolean currentToken(String stamp,String sdkToken){return matches(stamp,fingerprint(sdkToken));}
}
