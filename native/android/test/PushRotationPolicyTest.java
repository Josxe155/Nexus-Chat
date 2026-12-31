package com.nexuschat.nativepreview;

public class PushRotationPolicyTest {
    static void check(boolean result){if(!result)throw new AssertionError();}
    public static void main(String[] args){
        check(PushRotationPolicy.validDevice("a12b3456-7890-abcd-ef12-345678901234"));
        check(!PushRotationPolicy.validDevice("../profile"));check(!PushRotationPolicy.validDevice("native-push-x"));
        check(!PushRotationPolicy.validDevice(null));check(!PushRotationPolicy.validToken("x"));
        check(!PushRotationPolicy.validToken("x".repeat(4097)));
        String oldToken="old-token-"+"a".repeat(100),freshToken="new-token-"+"b".repeat(100);
        String old=PushRotationPolicy.fingerprint(oldToken);
        String fresh=PushRotationPolicy.fingerprint(freshToken);
        check(old.length()==64&&fresh.length()==64&&!old.equals(fresh));
        check(PushRotationPolicy.matches(old,old));check(!PushRotationPolicy.matches(old,fresh));
        check(!PushRotationPolicy.matches("",""));check(!PushRotationPolicy.matches(null,fresh));
        check(!PushRotationPolicy.currentToken(fresh,oldToken));check(PushRotationPolicy.currentToken(fresh,freshToken));
        String device="a12b3456-7890-abcd-ef12-345678901234",epoch="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
        check(PushRotationPolicy.sameRegistration("fixture-a",device,epoch,"fixture-a",device));
        check(!PushRotationPolicy.sameRegistration("fixture-a",device,epoch,"fixture-b",device));
        check(!PushRotationPolicy.sameRegistration("fixture-a",device,epoch,"fixture-a","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"));
        check(!PushRotationPolicy.sameRegistration("fixture-a",device,"","fixture-a",device));
        System.out.println("PASS: token fingerprints, rotation generations and valid private device IDs.");
    }
}
