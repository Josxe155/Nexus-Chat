package com.nexuschat.nativepreview;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class ReceiptEnvelopeTest {
    private static final String UID="fixture-recipient";
    private static final String CHAT="%5B%22fixture-a%22%2C%22fixture-recipient%22%5D";
    private static final String MID="fixture-message";
    static Map<String,String> event() {
        Map<String,String> d=new HashMap<>();
        d.put("uid",UID);d.put("category","messages");
        d.put("eventId","chat:"+CHAT+":"+MID);
        d.put("path","/?chat="+URLEncoder.encode(CHAT,StandardCharsets.UTF_8));
        return d;
    }
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args) {
        ReceiptEnvelope old=ReceiptEnvelope.parse(event(),UID);
        check(old!=null && CHAT.equals(old.chatId) && MID.equals(old.messageId));
        Map<String,String> explicit=event();
        explicit.put("chatId",CHAT);explicit.put("messageId",MID);explicit.put("senderId","fixture-a");
        check(ReceiptEnvelope.parse(explicit,UID)!=null);
        explicit.put("senderId",UID);check(ReceiptEnvelope.parse(explicit,UID)==null);
        explicit.put("senderId","fixture-a");explicit.put("messageId","wrong");
        check(ReceiptEnvelope.parse(explicit,UID)==null);
        Map<String,String> mismatch=event();mismatch.put("uid","another-account");
        check(ReceiptEnvelope.parse(mismatch,UID)==null);
        Map<String,String> status=event();status.put("category","statuses");check(ReceiptEnvelope.parse(status,UID)==null);
        Map<String,String> malicious=event(); malicious.put("path","https://example.invalid/?chat=x");check(ReceiptEnvelope.parse(malicious,UID)==null);
        malicious=event();malicious.put("path","/?chat=../s");check(ReceiptEnvelope.parse(malicious,UID)==null);
        malicious=event();malicious.put("path","/?chat="+URLEncoder.encode(CHAT,StandardCharsets.UTF_8)+"&ignored=x");check(ReceiptEnvelope.parse(malicious,UID)==null);
        check(!ReceiptEnvelope.validId("ab/cd",128));check(!ReceiptEnvelope.validId("ab\\cd",128));
        check(!ReceiptEnvelope.validUid("bad.uid"));check(!ReceiptEnvelope.validId("..",128));check(!ReceiptEnvelope.validId("__id__",128));
        System.out.println("PASS: valid explicit + legacy FCM envelopes and malformed/cross-account cases.");
    }
}
