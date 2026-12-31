package com.nexuschat.nativepreview;

public class MediaAccessTest {
    private static void eq(String expected,String actual){if(!expected.equals(actual))throw new AssertionError(expected+" != "+actual);}
    private static void yes(boolean actual){if(!actual)throw new AssertionError("Expected true");}
    public static void main(String[] args){
        eq("full",MediaAccess.state(32,true,false,false,false,"video"));
        eq("denied",MediaAccess.state(32,false,true,true,true,"image"));
        eq("full",MediaAccess.state(33,false,true,false,false,"image"));
        eq("denied",MediaAccess.state(33,false,true,false,false,"video"));
        eq("partial",MediaAccess.state(33,false,true,false,false,"all"));
        eq("full",MediaAccess.state(33,false,false,true,false,"video"));
        eq("denied",MediaAccess.state(33,false,false,true,false,"image"));
        eq("denied",MediaAccess.state(33,false,false,false,true,"image"));
        eq("full",MediaAccess.state(34,false,true,true,true,"all"));
        eq("partial",MediaAccess.state(34,false,false,false,true,"image"));
        eq("partial",MediaAccess.state(34,false,false,false,true,"video"));
        eq("full",MediaAccess.state(34,false,true,false,true,"image"));
        eq("partial",MediaAccess.state(34,false,true,false,true,"video"));
        eq("denied",MediaAccess.state(35,false,false,false,false,"all"));
        yes(MediaAccess.shouldAsk(false,false,false));
        yes(!MediaAccess.shouldAsk(false,true,false));
        yes(!MediaAccess.shouldAsk(false,false,true));
        yes(!MediaAccess.shouldAsk(true,false,false));
        System.out.println("PASS: permission per media kind and no repeated denied prompts");
    }
}
