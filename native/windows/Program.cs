using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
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
        var form = new Form { Text = "Nexus Chat (prueba)", Width = 1200, Height = 820, MinimumSize = new Size(350, 550), BackColor = Color.FromArgb(16, 20, 29) };
        var web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(16, 20, 29) };
        form.Controls.Add(web);
        form.Shown += async (_, _) =>
        {
            try
            {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NexusChatPreview");
                Directory.CreateDirectory(data);
                var assets = Path.Combine(data, "assets-" + typeof(Program).Assembly.GetName().Version);
                // Extract trusted, embedded assets once per installed version, never from a remote URL.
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
                core.Settings.IsWebMessageEnabled = false;
                core.SetVirtualHostNameToFolderMapping(LocalHost, assets, CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting += (_, args) =>
                {
                    if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var url) && url.Scheme == "https" && url.Host == LocalHost) return;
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
    private static void OpenExternal(string target)
    {
        if (!Uri.TryCreate(target, UriKind.Absolute, out var uri)) return;
        if (uri.Scheme is not ("https" or "http" or "mailto" or "tel")) return;
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); } catch { }
    }
}
