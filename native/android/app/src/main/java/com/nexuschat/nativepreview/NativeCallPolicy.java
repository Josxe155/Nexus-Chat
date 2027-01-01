package com.nexuschat.nativepreview;

final class NativeCallPolicy {
    static final long WINDOW=60_000L;
    static boolean callId(String id){return id!=null&&id.matches("[A-Fa-f0-9-]{36}");}
    static boolean uid(String uid){return uid!=null&&uid.matches("[A-Za-z0-9_-]{1,128}");}
    static boolean backgroundAllowed(boolean noticesEnabled,String registeredUid,String sessionUid){
        return noticesEnabled&&uid(registeredUid)&&registeredUid.equals(sessionUid);
    }
    static boolean connected(long at,long now){return at>0&&at<=now+5000&&now-at<86_400_000L;}
    static boolean recent(long invited,long now){return invited>0&&invited<=now+5000&&now-invited<WINDOW;}
    static long remaining(long invited,long now){return recent(invited,now)?Math.min(WINDOW,Math.max(0,invited+WINDOW-now)):0;}
    static boolean mediaMode(String mode){return "audio".equals(mode)||"video".equals(mode);}
    static boolean active(String own,String from,String mode,long invited,long expires,long now,
            boolean ownerMatches,boolean recipientMember,boolean ownerJoined,boolean recipientJoined,boolean declined,boolean closed) {
        return uid(own)&&uid(from)&&!own.equals(from)&&("audio".equals(mode)||"video".equals(mode))
            &&recent(invited,now)&&expires>now&&ownerMatches&&recipientMember&&ownerJoined&&!recipientJoined&&!declined&&!closed;
    }
    static String name(String value){
        if(value==null)return "Contacto de Nexus";String n=value.replaceAll("[\\p{Cntrl}\\p{Cf}]","").trim();
        if(n.length()>128)n=n.substring(0,128);return n.isEmpty()?"Contacto de Nexus":n;
    }
    private NativeCallPolicy(){}
}
