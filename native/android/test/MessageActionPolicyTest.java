package com.nexuschat.nativepreview;
import java.util.*;
public final class MessageActionPolicyTest {
 private static void check(boolean value){if(!value)throw new AssertionError();}
 public static void main(String[] args){
  check(MessageActionPolicy.kind("reply")&&MessageActionPolicy.kind("read")&&!MessageActionPolicy.kind("mute"));
  check(MessageActionPolicy.reply("  Hola\nNexus  ").equals("Hola\nNexus"));
  check(MessageActionPolicy.reply(" ").isEmpty()&&MessageActionPolicy.reply("a".repeat(1001)).isEmpty());
  check(MessageActionPolicy.validIds(new String[]{"msg1","msg2"})&&!MessageActionPolicy.validIds(new String[]{"msg1","msg1"})&&!MessageActionPolicy.validIds(new String[]{"../x"}));
  long now=1000000;check(MessageActionPolicy.fresh(now-100,now)&&!MessageActionPolicy.fresh(now-300001,now)&&!MessageActionPolicy.fresh(now+30001,now));
  check(MessageActionPolicy.maySend("a","direct","everyone",List.of("a","b"),List.of()));
  check(!MessageActionPolicy.maySend("a","group","admins",List.of("a","b"),List.of("b")));
  check(MessageActionPolicy.maySend("a","group","admins",List.of("a","b"),List.of("a")));
  check(!MessageActionPolicy.maySend("x","direct","everyone",List.of("a","b"),List.of())&&!MessageActionPolicy.maySend("a","channel","everyone",List.of("a","b"),List.of()));
  check(MessageActionPolicy.clearUnread(100,100)&&!MessageActionPolicy.clearUnread(100,101)&&!MessageActionPolicy.clearUnread(0,0));
  System.out.println("Notification quick action policy passed");
 }
}
