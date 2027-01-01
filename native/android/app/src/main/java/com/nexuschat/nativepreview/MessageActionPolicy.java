package com.nexuschat.nativepreview;

import java.util.*;

/** Pure validation for explicit notification reply/read actions. */
final class MessageActionPolicy {
    static final String REPLY="reply", READ="read", MUTE="mute";
    static final int MAX_REPLY=1000, MAX_IDS=8;
    static final long MAX_AGE=300_000L;
    private MessageActionPolicy(){}
    static boolean kind(String kind){return REPLY.equals(kind)||READ.equals(kind);}
    static String reply(CharSequence value){
        if(value==null||value.length()>MAX_REPLY)return "";
        String text=value.toString().trim();return text.isEmpty()?"":text;
    }
    static boolean validIds(String[] ids){
        if(ids==null||ids.length==0||ids.length>MAX_IDS)return false;
        Set<String> unique=new HashSet<>();for(String id:ids)if(!ReceiptEnvelope.validId(id,128)||!unique.add(id))return false;
        return true;
    }
    static boolean fresh(long created,long now){return created>0&&created<=now+30_000&&now-created<=MAX_AGE;}
    static boolean maySend(String uid,String kind,String sendPolicy,Collection<String> participants,Collection<String> admins){
        return ReceiptEnvelope.validUid(uid)&&participants!=null&&participants.contains(uid)&&participants.size()<=100
            &&("direct".equals(kind)||"group".equals(kind))&&("everyone".equals(sendPolicy)||"admins".equals(sendPolicy)&&admins.contains(uid));
    }
    static boolean clearUnread(long displayedAt,long latestAt){return displayedAt>0&&latestAt>=0&&latestAt<=displayedAt;}
}
