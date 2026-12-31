package com.nexuschat.nativepreview;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import androidx.core.content.FileProvider;
import java.io.*;
import java.util.*;

final class NativeFiles {
    static final int CREATE_DOCUMENT = 43;
    private final MainActivity activity;
    private String id, mode, type, name;
    private Uri destination;
    private File shared;
    private OutputStream output;
    private long count, maximum;
    private NativeGoogle.Callback waiting;
    NativeFiles(MainActivity activity) { this.activity = activity; }
    void begin(String requestedMode, String fileName, String mime, long size, NativeGoogle.Callback callback) {
        if (id != null || waiting != null) { callback.failure("Termina la operación anterior."); return; }
        if (!"save".equals(requestedMode) && !"share".equals(requestedMode)) { callback.failure("Operación inválida."); return; }
        mode = requestedMode;
        StringBuilder clean = new StringBuilder(); for (int i=0;i<fileName.length();i++){char c=fileName.charAt(i);clean.append(c=='/'||c=='\\'||Character.isISOControl(c)?'_':c);} name=clean.toString();
        if (name.isEmpty()) name = "Nexus-Chat";
        name = name.substring(0,Math.min(name.length(),180));
        type = mime.matches("[a-zA-Z0-9.+_-]+/[a-zA-Z0-9.+_-]+") ? mime : "application/octet-stream";
        maximum = "share".equals(mode) ? 20L*1024*1024 : 2147483648L;
        if (size > maximum) { callback.failure("El archivo supera el tamaño permitido."); return; }
        id = java.util.UUID.randomUUID().toString(); count = 0L;
        try {
            if ("save".equals(mode)) {
                waiting = callback;
                Intent pick = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,name);
                activity.startActivityForResult(pick, CREATE_DOCUMENT);
            } else {
                File shareDir = new File(activity.getCacheDir(),"share");
                if (!shareDir.exists() && !shareDir.mkdirs()) throw new IOException();
                File[] old = shareDir.listFiles();
                if (old != null) for (File file : old) if (System.currentTimeMillis()-file.lastModified()>3600000L) file.delete();
                File folder = new File(shareDir,id);
                if (!folder.mkdirs()) throw new IOException();
                shared = new File(folder,name);output = new FileOutputStream(shared);
                callback.success(id);
            }
        } catch (Exception error) { abort(id);callback.failure("No se pudo preparar el archivo."); }
    }
    boolean activityResult(int code, int result, Intent data) {
        if (code != CREATE_DOCUMENT) return false;
        NativeGoogle.Callback callback = waiting; waiting = null;
        if (callback == null) return true;
        if (result != Activity.RESULT_OK || data == null || data.getData() == null) { abort(id);callback.failure("Guardado cancelado.");return true; }
        destination = data.getData();
        try {
            output = activity.getContentResolver().openOutputStream(destination,"w");
            if (output == null) throw new IOException();
            callback.success(id);
        } catch (Exception error) { abort(id);callback.failure("No se pudo abrir el destino."); }
        return true;
    }
    synchronized boolean append(String key,String chunk) {
        if (!Objects.equals(id,key) || output == null || chunk.length() > 90000) return false;
        try {
            byte[] bytes = android.util.Base64.decode(chunk, android.util.Base64.NO_WRAP);
            if (count+bytes.length>maximum) { abort(key);return false; }
            output.write(bytes);count+=bytes.length;return true;
        } catch (Exception e) { abort(key);return false; }
    }
    synchronized boolean finish(String key) {
        if (!Objects.equals(id,key)||output==null) return false;
        try {
            output.close();output=null;
            if ("share".equals(mode) && shared != null) {
                Uri uri = FileProvider.getUriForFile(activity,activity.getPackageName()+".files",shared);
                Intent send = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(ClipData.newRawUri(name,uri));
                activity.runOnUiThread(()->activity.startActivity(Intent.createChooser(send,"Compartir con…")));
            }
            reset();return true;
        } catch (Exception error) { abort(key);return false; }
    }
    synchronized void abort(String key) {
        if (id == null || !Objects.equals(id,key)) return;
        try { if (output!=null) output.close(); } catch (Exception ignored) {}
        try { if (destination!=null) android.provider.DocumentsContract.deleteDocument(activity.getContentResolver(),destination); } catch (Exception ignored) {}
        if (shared!=null) shared.delete();
        reset();
    }
    private void reset() { id=null;mode=null;type=null;name=null;destination=null;shared=null;output=null;waiting=null; }
    void destroy() { abort(id); }
}
