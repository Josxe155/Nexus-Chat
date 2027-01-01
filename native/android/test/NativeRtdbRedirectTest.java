package com.nexuschat.nativepreview;
final class NativeRtdbRedirectTest {
 static void check(boolean valid){if(!valid)throw new AssertionError();}
 static void rejects(String url)throws Exception{try{NativeRtdbRedirect.endpoint(url,"/incoming/uid.json","opaque");throw new AssertionError("unexpected accepted");}catch(java.io.IOException expected){}}
 public static void main(String[] args)throws Exception{
  String path="/incoming/uid.json",prefix="https://s-usc1c-nss-123.firebaseio.com"+path;
  check(NativeRtdbRedirect.endpoint(prefix+"?ns=nexus-chat-56d9d-default-rtdb&auth=old",path,"opaque").equals(prefix+"?ns=nexus-chat-56d9d-default-rtdb&auth=opaque"));
  check(NativeRtdbRedirect.endpoint(prefix,path,"opaque").endsWith("?ns=nexus-chat-56d9d-default-rtdb&auth=opaque"));
  rejects(prefix+"?ns=other");
  rejects(prefix+"?ns=nexus-chat-56d9d-default-rtdb&ns=other");
  rejects("https://evil.example"+path);rejects("http://s-usc1c-nss-123.firebaseio.com"+path);
  rejects("https://s-usc1c-nss-123.firebaseio.com/not-the-same.json");rejects(prefix+"#fragment");
  System.out.println("PASS: Firebase redirect retains signed-in database namespace and rejects unrelated destinations.");
 }
}
