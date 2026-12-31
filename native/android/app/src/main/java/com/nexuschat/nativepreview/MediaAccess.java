package com.nexuschat.nativepreview;

/** The permission for the selected tab is independent of the other media category. */
final class MediaAccess {
    private MediaAccess() {}
    static String state(int sdk, boolean legacy, boolean images, boolean videos, boolean selected, String kind) {
        if (sdk < 33) return legacy ? "full" : "denied";
        boolean limited = sdk >= 34 && selected;
        if ("image".equals(kind)) return images ? "full" : limited ? "partial" : "denied";
        if ("video".equals(kind)) return videos ? "full" : limited ? "partial" : "denied";
        return images && videos ? "full" : images || videos || limited ? "partial" : "denied";
    }
    static boolean shouldAsk(boolean granted, boolean attempted, boolean rationale) {
        // A denial must remain a denial; a later status read is not a request.
        return !granted && !attempted && !rationale;
    }
}
