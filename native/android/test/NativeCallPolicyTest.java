package com.nexuschat.nativepreview;
final class NativeCallPolicyTest{
 static void check(boolean ok){if(!ok)throw new AssertionError();}
 public static void main(String[] args){
  long now=1_800_000_000_000L,at=now-500,expires=now+1000;
  check(NativeCallPolicy.backgroundAllowed(true,"recipient","recipient"));
  check(!NativeCallPolicy.backgroundAllowed(false,"recipient","recipient"));
  check(!NativeCallPolicy.backgroundAllowed(true,"recipient","other"));
  check(!NativeCallPolicy.backgroundAllowed(true,"",""));
  check(NativeCallPolicy.connected(now-1000,now));
  check(!NativeCallPolicy.connected(0,now));
  check(!NativeCallPolicy.connected(now+5001,now));
  check(NativeCallPolicy.remaining(now,now)==60_000);
  check(NativeCallPolicy.remaining(now-59_999,now)==1);
  check(NativeCallPolicy.remaining(now-60_000,now)==0);
  check(NativeCallPolicy.remaining(now+5001,now)==0);
  check(NativeCallPolicy.remaining(now+1000,now)==60_000);
  check(NativeCallPolicy.mediaMode("audio")&&NativeCallPolicy.mediaMode("video"));
  check(!NativeCallPolicy.mediaMode("file")&&!NativeCallPolicy.mediaMode(null));
  check(NativeCallPolicy.callId("12345678-1234-4123-8123-123456789012"));
  check(!NativeCallPolicy.callId("../other"));
  check(NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,true,true,false,false,false));
  check(NativeCallPolicy.active("recipient","caller","video",at,expires,now,true,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","file",at,expires,now,true,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","recipient","audio",at,expires,now,true,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",now-60000,expires,now,true,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",now+5001,expires,now,true,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,false,true,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,false,true,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,true,false,false,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,true,true,true,false,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,true,true,false,true,false));
  check(!NativeCallPolicy.active("recipient","caller","audio",at,expires,now,true,true,true,false,false,true));
  check("Contacto de Nexus".equals(NativeCallPolicy.name("")));
  check("Ana".equals(NativeCallPolicy.name("\nAna\u202e")));
  System.out.println("PASS: native call window, authenticated membership and actual owner, answered/declined/closed rejection, safe display name.");
 }
}
