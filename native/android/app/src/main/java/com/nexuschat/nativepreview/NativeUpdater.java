package com.nexuschat.nativepreview;

import android.app.AlertDialog;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.LinearLayout;
import androidx.core.content.FileProvider;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** Manual, native APK updater. No web updater, arbitrary URL, background installation, or credentials. */
final class NativeUpdater {
    private static final int INSTALL_REQUEST = 6042;
    private static final int MAX_PAGES = 4, MAX_METADATA = 8*1024*1024;
    private static final long STALE_MS = 24*60*60*1000L;
    private final MainActivity activity;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final File cache;
    private volatile boolean destroyed;
    private volatile int generation;
    private volatile Future<?> job;
    private AlertDialog dialog;
    private File installerFile;
    private long installerCode;
    NativeUpdater(MainActivity activity) {
        this.activity = activity;
        cache = new File(activity.getCacheDir(), "share/updates");
        worker.execute(()->cleanStale());
    }
    private boolean active(int operation) { return !destroyed && generation==operation && !Thread.currentThread().isInterrupted(); }
    private boolean alive() { return !destroyed && !activity.isFinishing() && !activity.isDestroyed(); }
    private void requireActive(int operation) throws IOException { if (!active(operation)) throw new IOException("cancelled"); }
    private void cancel() {
        generation++;
        Future<?> current=job; if (current!=null) current.cancel(true);
        job=null;
    }
    private void dismiss() { if(dialog!=null){dialog.dismiss();dialog=null;} }
    private void present(AlertDialog next){dismiss();dialog=next;dialog.show();}
    private void alert(String title,String message) {
        if(alive())present(new AlertDialog.Builder(activity).setTitle(title).setMessage(message).setPositiveButton("Entendido",null).create());
    }
    private void runUi(int operation,Runnable result) { activity.runOnUiThread(()->{if(alive()&&active(operation))result.run();}); }
    void open() {
        if (!alive()) return;
        if (installerFile!=null) { alert("Instalación en curso","Termina o cancela la instalación en Android antes de buscar otra versión.");return; }
        if (dialog!=null && dialog.isShowing()) return;
        cancel();
        int operation=generation;
        ProgressBar spinner=new ProgressBar(activity);
        LinearLayout progress=new LinearLayout(activity);
        progress.setOrientation(LinearLayout.VERTICAL);progress.setPadding(56,26,56,24);progress.addView(spinner);
        AlertDialog check=new AlertDialog.Builder(activity).setTitle("Actualización de Nexus Chat").setMessage("Comprobando versiones de Android…")
            .setView(progress).setNegativeButton("Cancelar",(d,w)->cancel()).setOnCancelListener(d->cancel()).create();
        present(check);
        job=worker.submit(()->{
            try {
                long installed=installedCode();
                NativeUpdatePolicy.Candidate candidate=findLatest(installed,operation);
                runUi(operation,()->{
                    if(candidate==null)alert("Nexus Chat","Tienes la versión Android más reciente disponible.");
                    else showCandidate(candidate);
                });
            } catch(Exception failure) {
                runUi(operation,()->alert("No se pudo comprobar","Comprueba tu conexión y que las descargas oficiales de Nexus Chat estén disponibles. Inténtalo de nuevo."));
            }
        });
    }
    private void showCandidate(NativeUpdatePolicy.Candidate candidate) {
        String mb=String.format(Locale.ROOT,"%.1f MB",candidate.size/(1024d*1024d));
        present(new AlertDialog.Builder(activity).setTitle("Versión "+candidate.version+" disponible")
            .setMessage("Descarga de Android: "+mb+". Actualiza sin desinstalar Nexus Chat. Android solicitará tu confirmación y conservará los datos de la aplicación.")
            .setNegativeButton("Ahora no",null)
            .setPositiveButton("Descargar e instalar",(d,w)->authorizeDownload(candidate)).create());
    }
    private void authorizeDownload(NativeUpdatePolicy.Candidate candidate) {
        if(!alive())return;
        if(Build.VERSION.SDK_INT>=26 && !activity.getPackageManager().canRequestPackageInstalls()){
            present(new AlertDialog.Builder(activity).setTitle("Permiso de instalación de Android")
                .setMessage("Android requiere permitir que Nexus Chat abra sus propios instaladores. Puedes revocar este permiso en los ajustes. Después, vuelve a Nexus Chat y comprueba la actualización de nuevo.")
                .setNegativeButton("Cancelar",null).setPositiveButton("Abrir ajustes",(d,w)->{
                    try{activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));}
                    catch(Exception failure){alert("No se pudieron abrir los ajustes","Busca la autorización de aplicaciones desconocidas para Nexus Chat en Android.");}
                }).create());return;
        }
        download(candidate);
    }
    private void download(NativeUpdatePolicy.Candidate candidate) {
        cancel(); final int operation=generation;
        ProgressBar bar=new ProgressBar(activity,null,android.R.attr.progressBarStyleHorizontal);bar.setMax(100);
        TextView label=new TextView(activity);label.setText("Preparando descarga…");
        LinearLayout progress=new LinearLayout(activity);progress.setOrientation(LinearLayout.VERTICAL);progress.setPadding(56,20,56,24);progress.addView(label);progress.addView(bar);
        present(new AlertDialog.Builder(activity).setTitle("Descargando Nexus Chat")
            .setView(progress).setNegativeButton("Cancelar",(d,w)->cancel()).setOnCancelListener(d->cancel()).create());
        job=worker.submit(()->{
            File part=null,verified=null;
            try {
                requireActive(operation);
                if (!cache.isDirectory()&&!cache.mkdirs()) throw new IOException("cache");
                cleanStale();
                if(cache.getUsableSpace()<candidate.size+16L*1024*1024)throw new IOException("space");
                String stem="nexus-"+candidate.code+"-"+UUID.randomUUID();
                part=new File(cache,stem+".part");verified=new File(cache,stem+".apk");
                downloadFile(candidate,part,operation,percent->runUi(operation,()->{bar.setProgress(percent);label.setText(percent+" %");}));
                requireActive(operation);
                if(!part.renameTo(verified))throw new IOException("cache");
                verifyArchive(verified,candidate);
                requireActive(operation);
                File ready=verified;
                activity.runOnUiThread(()->{
                    if(!alive()||!active(operation)){ready.delete();return;}
                    dismiss();openInstaller(ready,candidate);
                });
                verified=null; // handoff callback owns cleanup from this point
            } catch(Exception failure) {
                runUi(operation,()->alert("Actualización no instalada","No se pudo descargar o verificar el instalador oficial de Nexus Chat. No se ha cambiado la aplicación actual."));
            } finally {if(part!=null)part.delete();if(verified!=null)verified.delete();}
        });
    }
    private interface Percent {void set(int percent);}
    private static HttpsURLConnection connect(String url,String accept) throws IOException {
        HttpsURLConnection connection=(HttpsURLConnection)new URL(url).openConnection();
        connection.setConnectTimeout(12000);connection.setReadTimeout(15000);connection.setUseCaches(false);
        connection.setInstanceFollowRedirects(false);connection.setRequestProperty("User-Agent","NexusChat-Android-Updater/1");
        connection.setRequestProperty("Accept",accept);connection.setRequestProperty("Accept-Encoding","identity");
        return connection;
    }
    private JSONArray releases(int page,int operation)throws Exception {
        requireActive(operation);
        HttpsURLConnection connection=connect(NativeUpdatePolicy.RELEASES+page,"application/vnd.github+json");
        try {
            if(connection.getResponseCode()!=200)throw new IOException("release list");
            try(InputStream in=connection.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int count;
                while((count=in.read(buffer))!=-1){requireActive(operation);if(bytes.size()+count>MAX_METADATA)throw new IOException("release list size");bytes.write(buffer,0,count);}
                return new JSONArray(new String(bytes.toByteArray(),StandardCharsets.UTF_8));
            }
        } finally {connection.disconnect();}
    }
    private NativeUpdatePolicy.Candidate findLatest(long installed,int operation)throws Exception {
        NativeUpdatePolicy.Candidate latest=null;boolean recognizedAndroidRelease=false;
        for(int page=1;page<=MAX_PAGES;page++){
            JSONArray rows=releases(page,operation);
            for(int i=0;i<rows.length();i++){
                JSONObject release=rows.optJSONObject(i);if(release==null||release.optBoolean("draft"))continue;
                JSONArray assets=release.optJSONArray("assets");if(assets==null)continue;
                for(int j=0;j<assets.length();j++){
                    JSONObject asset=assets.optJSONObject(j);if(asset==null)continue;
                    NativeUpdatePolicy.Candidate found=NativeUpdatePolicy.candidate(release.optString("tag_name"),asset.optString("name"),
                        asset.optString("browser_download_url"),asset.optString("digest",""),asset.optLong("size",0),false,asset.optString("state"),-1);
                    if(found!=null){recognizedAndroidRelease=true;if(found.code>installed)latest=NativeUpdatePolicy.newer(latest,found);}
                }
            }
            if(rows.length()<100)break;
        }
        if(!recognizedAndroidRelease)throw new IOException("no Android release");
        return latest;
    }
    private void downloadFile(NativeUpdatePolicy.Candidate candidate,File part,int operation,Percent progress)throws Exception {
        String url=candidate.url;HttpsURLConnection connection=null;
        try {
            for(int redirects=0;redirects<=3;redirects++){
                requireActive(operation);
                connection=connect(url,"application/octet-stream");
                int response=connection.getResponseCode();
                if(response==200)break;
                String location=connection.getHeaderField("Location");connection.disconnect();connection=null;
                if((response!=301&&response!=302&&response!=303&&response!=307&&response!=308)||!NativeUpdatePolicy.cdnRedirect(location))throw new IOException("redirect");
                url=location;
            }
            if(connection==null)throw new IOException("redirect limit");
            long content=connection.getContentLengthLong();if(content!=-1&&content!=candidate.size)throw new IOException("size");
            MessageDigest digest=MessageDigest.getInstance("SHA-256");
            try(InputStream input=connection.getInputStream();BufferedOutputStream output=new BufferedOutputStream(new FileOutputStream(part))){
                byte[] data=new byte[65536];int count,last=-1;long bytes=0;
                while((count=input.read(data))!=-1){requireActive(operation);bytes+=count;if(bytes>candidate.size)throw new IOException("size");
                    output.write(data,0,count);digest.update(data,0,count);
                    int percent=(int)(bytes*100/candidate.size);if(percent!=last){last=percent;progress.set(percent);}
                }
                if(bytes!=candidate.size)throw new IOException("truncated");
            }
            if(!candidate.digest.isEmpty()&&!candidate.digest.equals("sha256:"+hex(digest.digest())))throw new IOException("digest");
        } finally {if(connection!=null)connection.disconnect();}
    }
    private static String hex(byte[] data){StringBuilder b=new StringBuilder();for(byte x:data)b.append(String.format(Locale.ROOT,"%02x",x&255));return b.toString();}
    private static int signingFlags(){return Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;}
    private static long code(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
    private long installedCode()throws Exception{return code(activity.getPackageManager().getPackageInfo(activity.getPackageName(),0));}
    private static String signingIdentity(PackageInfo info)throws Exception{
        Signature[] signatures=Build.VERSION.SDK_INT>=28?(info.signingInfo==null?null:info.signingInfo.getApkContentsSigners()):info.signatures;
        if(signatures==null||signatures.length==0)return "";
        ArrayList<String> hashes=new ArrayList<>();for(Signature signer:signatures)hashes.add(hex(MessageDigest.getInstance("SHA-256").digest(signer.toByteArray())));
        Collections.sort(hashes);return android.text.TextUtils.join(":",hashes);
    }
    private void verifyArchive(File file,NativeUpdatePolicy.Candidate candidate)throws Exception{
        PackageManager pm=activity.getPackageManager();
        PackageInfo installed=pm.getPackageInfo(activity.getPackageName(),signingFlags()),archive=pm.getPackageArchiveInfo(file.getAbsolutePath(),signingFlags());
        if(archive==null||!candidate.version.equals(archive.versionName)||!NativeUpdatePolicy.matchesArchive(candidate,installed.packageName,archive.packageName,
            code(installed),code(archive),signingIdentity(installed),signingIdentity(archive)))throw new IOException("signature or version");
    }
    private void openInstaller(File ready,NativeUpdatePolicy.Candidate candidate){
        try{
            if(installedCode()>=candidate.code || (Build.VERSION.SDK_INT>=26&&!activity.getPackageManager().canRequestPackageInstalls()))throw new IOException("install permission");
            Uri uri=FileProvider.getUriForFile(activity,activity.getPackageName()+".files",ready);
            Intent install=new Intent(Intent.ACTION_INSTALL_PACKAGE).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .putExtra(Intent.EXTRA_RETURN_RESULT,true);
            install.setClipData(ClipData.newRawUri("Actualización de Nexus Chat",uri));
            installerFile=ready;installerCode=candidate.code;activity.startActivityForResult(install,INSTALL_REQUEST);
        }catch(Exception failure){installerFile=null;installerCode=0;ready.delete();alert("No se pudo abrir el instalador","Nexus Chat sigue instalado. Inténtalo de nuevo desde Acerca de Nexus Chat.");}
    }
    boolean activityResult(int requestCode,int resultCode){
        if(requestCode!=INSTALL_REQUEST)return false;
        if(installerFile!=null){installerFile.delete();installerFile=null;}
        long expected=installerCode;installerCode=0;
        if(expected>0){
            try{if(installedCode()>=expected){alert("Nexus Chat actualizado","Android confirmó la versión instalada.");return true;}}
            catch(Exception ignored){}
            if(resultCode==Activity.RESULT_CANCELED)alert("Instalación no realizada","Android canceló o no confirmó la actualización. Nexus Chat conserva la versión actual.");
            else alert("Instalación no confirmada","Android no confirmó una versión nueva. Revisa el mensaje del instalador; puedes volver a intentar sin desinstalar Nexus Chat.");
        }
        return true;
    }
    private void cleanStale(){
        long now=System.currentTimeMillis(),installed=0;try{installed=installedCode();}catch(Exception ignored){}
        File[] files=cache.listFiles();if(files==null)return;
        for(File file:files){
            String name=file.getName();
            if(!file.isFile()||!name.matches("nexus-[0-9]+-[a-f0-9-]{36}\\.(part|apk)"))continue;
            try{
                long version=Long.parseLong(name.split("-")[1]);
                if(version<=installed||now-file.lastModified()>STALE_MS)file.delete();
            }catch(Exception ignored){}
        }
    }
    void destroy(){destroyed=true;cancel();dismiss();worker.shutdownNow();}
}
