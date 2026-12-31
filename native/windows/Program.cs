using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    private const string LocalHost = "nexus-chat.invalid";
    private const string Start = "https://" + LocalHost + "/index.html";
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        _ = SetCurrentProcessExplicitAppUserModelID("NexusCommunity.NexusChat");
        using var form = new Form { Text = "Nexus Chat", Width = 1200, Height = 820, MinimumSize = new Size(700, 480), BackColor = Color.FromArgb(16, 20, 29), ShowIcon = true };
        if (Environment.ProcessPath is string exe)
        {
            try { form.Icon = Icon.ExtractAssociatedIcon(exe); } catch { }
        }
        using var lifetime = new CancellationTokenSource();
        form.FormClosed += (_, _) => lifetime.Cancel();
        bool googlePending = false;
        string? googleRequestId = null;
        var web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(16, 20, 29) };
        form.Controls.Add(web);
        form.Shown += async (_, _) =>
        {
            try
            {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NexusChatPreview");
                Directory.CreateDirectory(data);
                var assets = Path.Combine(data, "assets-" + typeof(Program).Assembly.GetName().Version);
                if (!File.Exists(Path.Combine(assets, "index.html")))
                {
                    var pending = assets + "-" + Guid.NewGuid().ToString("N");
                    Directory.CreateDirectory(pending);
                    try
                    {
                        using var input = Assembly.GetExecutingAssembly().GetManifestResourceStream("Nexus.Frontend.zip") ?? throw new InvalidDataException("Faltan los recursos de la aplicación.");
                        using var archive = new ZipArchive(input);
                        archive.ExtractToDirectory(pending);
                        try { Directory.Move(pending, assets); }
                        catch (IOException) when (File.Exists(Path.Combine(assets, "index.html"))) { }
                    }
                    finally { if (Directory.Exists(pending)) Directory.Delete(pending, true); }
                }
                Directory.CreateDirectory(Path.Combine(data, "webview"));
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data, "webview"));
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = true;
                core.WebMessageReceived += async (sender, args) =>
                {
                    if (!IsTrustedAppDocument(args.Source)) return;
                    string id;
                    try
                    {
                        using var request = JsonDocument.Parse(args.WebMessageAsJson);
                        var root = request.RootElement;
                        if (root.GetProperty("kind").GetString() != "desktop-google-request") return;
                        if (root.GetProperty("id").GetString() is not string received ||
                            !Guid.TryParseExact(received, "D", out _)) return;
                        id = received;
                    }
                    catch { return; }
                    if (googlePending)
                    {
                        if (id != googleRequestId) PostGoogleResult(core, id, null, "Ya existe una solicitud de Google abierta.");
                        return;
                    }
                    googlePending = true;
                    googleRequestId = id;
                    try
                    {
                        string token = await DesktopOAuth.GetIdTokenAsync(lifetime.Token);
                        if (!form.IsDisposed) PostGoogleResult(core, id, token, null);
                    }
                    catch (OAuthException error)
                    {
                        if (!form.IsDisposed) PostGoogleResult(core, id, null, error.Message);
                    }
                    catch (OperationCanceledException)
                    {
                        if (!form.IsDisposed) PostGoogleResult(core, id, null, "El acceso venció o fue cancelado.");
                    }
                    catch
                    {
                        if (!form.IsDisposed) PostGoogleResult(core, id, null, "No se pudo conectar con Google. Inténtalo de nuevo.");
                    }
                    finally { googlePending = false; googleRequestId = null; }
                };
                core.SetVirtualHostNameToFolderMapping(LocalHost, assets, CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting += (_, args) =>
                {
                    if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var url) && url.Scheme == "https" && url.Host == LocalHost && url.IsDefaultPort && url.UserInfo.Length == 0) return;
                    args.Cancel = true;
                    OpenExternal(args.Uri);
                };
                core.NewWindowRequested += (_, args) => { args.Handled = true; OpenExternal(args.Uri); };
                web.Source = new Uri(Start);
            }
            catch (Exception ex)
            {
                MessageBox.Show(form, "No se pudo iniciar Nexus Chat. Comprueba que Microsoft Edge WebView2 esté instalado.\n" + ex.Message, "Nexus Chat", MessageBoxButtons.OK, MessageBoxIcon.Error);
                form.Close();
            }
        };
        Application.Run(form);
    }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern int SetCurrentProcessExplicitAppUserModelID(string appId);
    private static bool IsTrustedAppDocument(string source) =>
        Uri.TryCreate(source, UriKind.Absolute, out var url) && url.Scheme == "https" &&
        url.Host == LocalHost && url.IsDefaultPort && url.UserInfo.Length == 0 &&
        (url.AbsolutePath == "/" || url.AbsolutePath == "/index.html");
    private static void PostGoogleResult(CoreWebView2 core, string id, string? idToken, string? error)
    {
        try
        {
            if (!IsTrustedAppDocument(core.Source)) return;
            core.PostWebMessageAsJson(JsonSerializer.Serialize(new { kind = "desktop-google-result", id, idToken, error }));
        }
        catch (InvalidOperationException) { }
    }
    private static void OpenExternal(string target)
    {
        if (!Uri.TryCreate(target, UriKind.Absolute, out var uri)) return;
        if (uri.Scheme is not ("https" or "http" or "mailto" or "tel")) return;
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); } catch { }
    }
}
