package com.nexuschat.nativepreview;

final class NativeUpdatePolicyTest {
    private static void pass(boolean condition){if(!condition)throw new AssertionError();}
    private static final long INSTALLED=261462;
    private static final String TAG="android-26.146.3-candidate-25";
    private static final String APK="Nexus-Chat-26.146.3.apk";
    private static final String URL="https://github.com/Josxe155/Nexus-Chat/releases/download/"+TAG+"/"+APK;
    private static NativeUpdatePolicy.Candidate candidate(String tag,String asset,String url,String digest,long size,boolean draft,String state,long installed){
        return NativeUpdatePolicy.candidate(tag,asset,url,digest,size,draft,state,installed);
    }
    public static void main(String[] args){
        pass(NativeUpdatePolicy.versionCode("26.146.3")==261463);
        pass(NativeUpdatePolicy.versionCode("26.146.10")==-1);
        NativeUpdatePolicy.Candidate c=candidate(TAG,APK,URL,"sha256:"+"a".repeat(64),100,false,"uploaded",INSTALLED);
        pass(c!=null&&c.code==261463&&c.digest.length()==71);
        pass(candidate(TAG,APK,URL,"",100,false,"uploaded",261463)==null);
        pass(candidate(TAG,APK,URL,"",100,false,"uploaded",261464)==null);
        pass(candidate(TAG,APK,URL,"bad",100,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL,"",0,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL,"",NativeUpdatePolicy.MAX_APK_BYTES+1,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL,"",100,true,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL,"",100,false,"new",INSTALLED)==null);
        pass(candidate("windows-26.146.3-preview-25",APK,URL,"",100,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,"Nexus-Chat-26.146.3.exe",URL,"",100,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL.replace("github.com","evil.example"),"",100,false,"uploaded",INSTALLED)==null);
        pass(candidate(TAG,APK,URL.replace("https:","http:"),"",100,false,"uploaded",INSTALLED)==null);
        pass(NativeUpdatePolicy.newer(c,null)==c);
        pass(NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com/github-production-release-asset/1234/ab-cd?token=fixture"));
        pass(NativeUpdatePolicy.cdnRedirect("https://objects.githubusercontent.com/github-production-release-asset-2e65be/123/ab-cd?x=y"));
        pass(!NativeUpdatePolicy.cdnRedirect("http://release-assets.githubusercontent.com/github-production-release-asset/1234/ab-cd"));
        pass(!NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com.evil.example/github-production-release-asset/1234/ab-cd"));
        pass(!NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com@evil.example/github-production-release-asset/1234/ab-cd"));
        pass(!NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com:444/github-production-release-asset/1234/ab-cd"));
        pass(!NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com/another-path"));
        pass(!NativeUpdatePolicy.cdnRedirect("https://release-assets.githubusercontent.com/github-production-release-asset/1234/../evil"));
        pass(!NativeUpdatePolicy.cdnRedirect(null));
        String pkg=NativeUpdatePolicy.PACKAGE;
        pass(NativeUpdatePolicy.matchesArchive(c,pkg,pkg,INSTALLED,261463,"same","same"));
        pass(!NativeUpdatePolicy.matchesArchive(c,pkg,pkg,INSTALLED,261463,"same","wrong"));
        pass(!NativeUpdatePolicy.matchesArchive(c,pkg,"wrong.app",INSTALLED,261463,"same","same"));
        pass(!NativeUpdatePolicy.matchesArchive(c,pkg,pkg,INSTALLED,261464,"same","same"));
        pass(!NativeUpdatePolicy.matchesArchive(c,pkg,pkg,261463,261463,"same","same"));
        pass(!NativeUpdatePolicy.matchesArchive(c,pkg,pkg,INSTALLED,261463,"",""));
        System.out.println("PASS: version monotonicity, release/asset allowlist, HTTPS redirect policy, size/hash syntax, exact package and signer.");
    }
}
