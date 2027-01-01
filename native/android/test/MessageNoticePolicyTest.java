package com.nexuschat.nativepreview;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

public class MessageNoticePolicyTest {
    private static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args){
        check(MessageNoticePolicy.name("  Alex\n\r Alvarado\u202e").equals("Alex Alvarado"));
        check(MessageNoticePolicy.name("").equals("Contacto Nexus"));
        check(MessageNoticePolicy.text("😀😀😀",2).equals("😀😀"));
        check(MessageNoticePolicy.body("audio","secret",true,65000L,false,false,0L).equals("Mensaje de voz · 1:05"));
        check(MessageNoticePolicy.body("audio","secret",true,null,false,false,0L).equals("Mensaje de voz"));
        check(MessageNoticePolicy.body("audio","secret",true,65000L,true,false,0L).equals("Contenido de una sola vista"));
        check(MessageNoticePolicy.body("text","secret",false,null,false,true,0L).equals("Mensaje cifrado"));
        check(MessageNoticePolicy.body("text","secret",false,null,false,false,1L).equals("Mensaje temporal"));
        check(MessageNoticePolicy.tag("u","a").equals(MessageNoticePolicy.tag("u","a")));
        check(!MessageNoticePolicy.tag("u","a").equals(MessageNoticePolicy.tag("v","a")));
        check(!MessageNoticePolicy.tag("u","a").equals(MessageNoticePolicy.tag("u","b")));
        check(!MessageNoticePolicy.event("u","a","1").equals(MessageNoticePolicy.event("u","a","2")));
        long now=System.currentTimeMillis();
        check(MessageNoticePolicy.timestamp(String.valueOf(now-1000),now)==now-1000);
        check(MessageNoticePolicy.timestamp("42",now)==now);
        byte[] wav=new byte[44];ByteBuffer b=ByteBuffer.wrap(wav).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(0,0x46464952).putInt(8,0x45564157).putInt(12,0x20746d66).putInt(16,16).putShort(20,(short)1)
         .putInt(28,32000).putInt(36,0x61746164).putInt(40,32000*65);
        check(MessageNoticePolicy.wavDuration(wav,32000L*65+44)==65000);
        check(MessageNoticePolicy.wavDuration(wav,44)==null);
        b.putInt(28,0);check(MessageNoticePolicy.wavDuration(wav,32000L*65+44)==null);
        System.out.println("PASS: message privacy, text, grouping, timestamps, exact known voice duration and WAV header.");
    }
}
