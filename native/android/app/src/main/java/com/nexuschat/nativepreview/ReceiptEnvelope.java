package com.nexuschat.nativepreview;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** A narrow, data-only description of a message actually received by FCM. */
final class ReceiptEnvelope {
    final String uid, chatId, messageId, senderId;
    ReceiptEnvelope(String uid,String chatId,String messageId,String senderId) {
        this.uid=uid;this.chatId=chatId;this.messageId=messageId;this.senderId=senderId;
    }
    static boolean validUid(String uid){return uid!=null && uid.matches("[A-Za-z0-9_-]{1,128}");}
    static boolean validId(String id,int max) {
        if(id==null||id.isEmpty()||id.length()>max||id.equals(".")||id.equals(".."))return false;
        for(int i=0;i<id.length();i++){char ch=id.charAt(i);if(ch=='/'||ch=='\\'||Character.isISOControl(ch))return false;}
        return !id.startsWith("__")||!id.endsWith("__");
    }
    static ReceiptEnvelope parse(Map<String,String> data,String owner) {
        if(!validUid(owner)||!owner.equals(data.get("uid")))return null;
        String category=data.get("category");
        if(!"messages".equals(category)&&!"groups".equals(category))return null;
        String chat=data.get("chatId"),message=data.get("messageId"),event=data.get("eventId"),sender=data.get("senderId");
        if(sender!=null&&(!validUid(sender)||sender.equals(owner)))return null;
        if(chat!=null||message!=null) {
            if(!validId(chat,512)||!validId(message,128))return null;
            if(event!=null&&!event.equals("chat:"+chat+":"+message))return null;
        }else{
            try{
                String path=data.get("path");if(path==null||path.length()>2048)return null;
                URI uri=URI.create(path);
                if(uri.getScheme()!=null||uri.getRawAuthority()!=null||uri.getRawFragment()!=null||!"/".equals(uri.getRawPath()))return null;
                String query=uri.getRawQuery();if(query==null||!query.startsWith("chat=")||query.contains("&"))return null;
                chat=URLDecoder.decode(query.substring(5),StandardCharsets.UTF_8.name());String prefix="chat:"+chat+":";
                if(event==null||!event.startsWith(prefix))return null;message=event.substring(prefix.length());
                if(!validId(chat,512)||!validId(message,128))return null;
            }catch(Exception failure){return null;}
        }
        return new ReceiptEnvelope(owner,chat,message,sender==null?"":sender);
    }
}
