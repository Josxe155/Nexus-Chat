package com.nexuschat.nativepreview;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/** Safe display formatting; no notification provider needs access to message text. */
final class MessageNoticePolicy {
    static final String GENERIC="Tienes un mensaje nuevo.";
    static final String APP="Nexus Chat";
    private MessageNoticePolicy(){}
    static boolean category(String value){return "messages".equals(value)||"groups".equals(value);}
    static String text(String raw,int max){
        if(raw==null||max<=0)return "";
        StringBuilder out=new StringBuilder();boolean space=false;int count=0;
        for(int i=0;i<raw.length()&&count<max;){
            int cp=raw.codePointAt(i);i+=Character.charCount(cp);
            if(Character.isWhitespace(cp)||Character.isISOControl(cp)){space=out.length()>0;continue;}
            // Strip directional overrides/isolation controls so sender text cannot spoof following UI.
            if(cp==0x061c||cp==0x200e||cp==0x200f||(cp>=0x202a&&cp<=0x202e)||(cp>=0x2066&&cp<=0x2069))continue;
            if(space&&count<max){out.append(' ');count++;}space=false;
            if(count<max){out.appendCodePoint(cp);count++;}
        }
        return out.toString().trim();
    }
    static String name(String raw){String clean=text(raw,70);return clean.isEmpty()?"Contacto Nexus":clean;}
    static String body(String type,String content,boolean voice,Long duration,boolean once,boolean encrypted,Long expires){
        if(encrypted)return "Mensaje cifrado";
        if(expires!=null&&expires>0)return "Mensaje temporal";
        if(once)return "Contenido de una sola vista";
        if("audio".equals(type)){
            if(!voice)return "Audio";
            if(duration==null||duration<=0||duration>300_000)return "Mensaje de voz";
            long seconds=Math.max(1,Math.round(duration/1000.0));
            return "Mensaje de voz · "+(seconds/60)+":"+String.format(Locale.ROOT,"%02d",seconds%60);
        }
        if("text".equals(type)){String preview=text(content,250);return preview.isEmpty()?GENERIC:preview;}
        if("image".equals(type))return "Foto";
        if("video".equals(type))return "Video";
        if("video-note".equals(type))return "Videomensaje";
        if("document".equals(type))return "Documento";
        if("sticker".equals(type))return "Sticker";
        if("poll".equals(type))return "Encuesta";
        if("contact".equals(type))return "Contacto compartido";
        return GENERIC;
    }
    static Long wavDuration(byte[] header,long size){
        if(header==null||header.length<44||size<44)return null;
        java.nio.ByteBuffer b=java.nio.ByteBuffer.wrap(header).order(java.nio.ByteOrder.LITTLE_ENDIAN);
        if(b.getInt(0)!=0x46464952||b.getInt(8)!=0x45564157||b.getInt(12)!=0x20746d66||b.getInt(16)!=16||b.getShort(20)!=1||b.getInt(36)!=0x61746164)return null;
        long bytes=Integer.toUnsignedLong(b.getInt(40)),rate=Integer.toUnsignedLong(b.getInt(28));
        if(rate==0||rate>384000||bytes==0||bytes+44>size)return null;
        long duration=Math.round(bytes*1000.0/rate);return duration>0&&duration<=300000?duration:null;
    }
    static long timestamp(String value,long now){
        try{long time=Long.parseLong(value);if(time>0&&time<=now+30_000&&time>=now-86_400_000)return time;}catch(Exception ignored){}
        return now;
    }
    static String hash(String text){
        try{byte[] bytes=MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();
            for(byte b:bytes)out.append(String.format(Locale.ROOT,"%02x",b&255));return out.toString();
        }catch(Exception failure){throw new IllegalStateException(failure);}
    }
    static String tag(String uid,String chat){return "nexus.chat."+hash(uid+"\n"+chat);}
    static String event(String uid,String chat,String message){return hash(uid+"\n"+chat+"\n"+message);}
}
