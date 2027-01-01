package com.nexuschat.nativepreview;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** No caller-controlled update URLs. Candidate APKs come only from the project's Android releases. */
final class NativeUpdatePolicy {
    static final String PACKAGE = "com.nexuschat.mobile";
    static final String RELEASES = "https://api.github.com/repos/Josxe155/Nexus-Chat/releases?per_page=100&page=";
    private static final String ORIGIN = "https://github.com/Josxe155/Nexus-Chat/releases/download/";
    static final long MAX_APK_BYTES = 256L * 1024 * 1024;
    private static final Pattern TAG = Pattern.compile("android-((?:[1-9][0-9]{0,3})\\.(?:0|[1-9][0-9]{0,2})\\.[0-9])(?:-candidate-[1-9][0-9]{0,9})?");

    static final class Candidate {
        final String version, tag, url, digest;
        final long code, size;
        Candidate(String version, String tag, String url, String digest, long code, long size) {
            this.version = version; this.tag = tag; this.url = url; this.digest = digest; this.code = code; this.size = size;
        }
    }
    static long versionCode(String version) {
        if (version == null || !version.matches("[1-9][0-9]{0,3}\\.(?:0|[1-9][0-9]{0,2})\\.[0-9]")) return -1;
        String[] p = version.split("\\.");
        return Long.parseLong(p[0]) * 10000L + Long.parseLong(p[1]) * 10L + Long.parseLong(p[2]);
    }
    static Candidate candidate(String tag, String name, String url, String digest, long size, boolean draft, String state, long installed) {
        if (draft || tag == null || !"uploaded".equals(state) || size < 1 || size > MAX_APK_BYTES) return null;
        Matcher m = TAG.matcher(tag); if (!m.matches()) return null;
        String version = m.group(1); long code = versionCode(version);
        String expectedName = "Nexus-Chat-" + version + ".apk";
        String expectedUrl = ORIGIN + tag + "/" + expectedName;
        if (code <= installed || !expectedName.equals(name) || !expectedUrl.equals(url)) return null;
        if (digest == null || digest.isEmpty() || digest.equals("null")) digest = "";
        else if (!digest.matches("sha256:[0-9a-fA-F]{64}")) return null;
        return new Candidate(version, tag, expectedUrl, digest.toLowerCase(Locale.ROOT), code, size);
    }
    static Candidate newer(Candidate current, Candidate candidate) {
        return candidate != null && (current == null || candidate.code > current.code) ? candidate : current;
    }
    static boolean cdnRedirect(String raw) {
        try {
            URI url = new URI(raw);
            if (!"https".equals(url.getScheme()) || url.getRawUserInfo()!=null || url.getRawFragment()!=null
                    || (url.getPort()!=-1 && url.getPort()!=443) || url.getHost()==null) return false;
            String host = url.getHost().toLowerCase(Locale.ROOT);
            String path = url.getRawPath();
            return ("release-assets.githubusercontent.com".equals(host) || "objects.githubusercontent.com".equals(host))
                && path!=null && path.matches("/github-production-release-asset(?:-2e65be)?/[A-Za-z0-9/_-]+");
        } catch (Exception ignored) { return false; }
    }
    static boolean matchesArchive(Candidate candidate,String installedPackage,String archivePackage,
            long installedCode,long archiveCode,String installedSigning,String archiveSigning) {
        return candidate != null && PACKAGE.equals(installedPackage) && PACKAGE.equals(archivePackage)
            && archiveCode == candidate.code && archiveCode > installedCode
            && installedSigning != null && !installedSigning.isEmpty() && installedSigning.equals(archiveSigning);
    }
    private NativeUpdatePolicy() {}
}
