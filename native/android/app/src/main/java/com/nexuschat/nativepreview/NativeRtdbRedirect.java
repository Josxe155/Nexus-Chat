package com.nexuschat.nativepreview;
import java.io.IOException;
import java.net.URI;

/** Firebase REST redirects to shared regional hosts. Keep the namespace, not arbitrary query credentials. */
final class NativeRtdbRedirect {
    static final String DATABASE="nexus-chat-56d9d-default-rtdb";
    static String endpoint(String location,String path,String encodedToken)throws Exception {
        URI uri=new URI(location);String host=uri.getHost();
        if(!"https".equals(uri.getScheme())||uri.getRawUserInfo()!=null||uri.getFragment()!=null
            ||(uri.getPort()!=-1&&uri.getPort()!=443)||!path.equals(uri.getRawPath())||host==null
            ||!(host.equals(DATABASE+".firebaseio.com")||host.matches("s-[a-z0-9-]+\\.firebaseio\\.com")))
            throw new IOException("RTDB redirect");
        String query=uri.getRawQuery();
        if(query!=null)for(String value:query.split("&"))
            if(value.startsWith("ns=")&&!value.equals("ns="+DATABASE))throw new IOException("RTDB namespace");
        return "https://"+host+path+"?ns="+DATABASE+"&auth="+encodedToken;
    }
    private NativeRtdbRedirect(){}
}
