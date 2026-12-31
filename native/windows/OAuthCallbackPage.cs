using System.IO.Compression;
using System.Reflection;

// Local browser page only. Never read request parameters or token values here.
internal static class OAuthCallbackPage
{
    internal enum Outcome { Invalid, Cancelled, Failed, Received }

    internal static string HttpStatus(Outcome outcome) => outcome switch
    {
        Outcome.Invalid => "400 Bad Request",
        Outcome.Failed => "502 Bad Gateway",
        _ => "200 OK"
    };

    // Reuse the actual Nexus Chat icon already packaged in the Windows frontend.
    // The browser needs no separate connection to download it.
    private static readonly Lazy<string> Logo = new(() =>
    {
        try
        {
            using var resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("Nexus.Frontend.zip");
            if (resource is null) return "";
            using var archive = new ZipArchive(resource, ZipArchiveMode.Read);
            var entry = archive.GetEntry("icons/nexus-180.png");
            if (entry is null || entry.Length <= 0 || entry.Length > 262144) return "";
            using var source = entry.Open();
            using var data = new MemoryStream();
            source.CopyTo(data);
            return "<img class=\"logo\" alt=\"\" width=\"88\" height=\"88\" src=\"data:image/png;base64," +
                Convert.ToBase64String(data.ToArray()) + "\">";
        }
        catch (InvalidDataException) { return ""; }
        catch (IOException) { return ""; }
    });

    internal static string Render(Outcome outcome)
    {
        // The Google exchange and checks have finished for Received, but the
        // actual Nexus Chat session may still need Firebase authentication.
        var (label, heading, detail, instruction, mark, tone) = outcome switch
        {
            Outcome.Received => (
                "CONEXIÓN CON GOOGLE", "Continúa en Nexus Chat",
                "Recibimos la respuesta de Google. Falta finalizar el acceso en la aplicación.",
                "Ya puedes volver a Nexus Chat y cerrar esta pestaña.", "✓", "received"),
            Outcome.Cancelled => (
                "ACCESO CANCELADO", "No autorizaste el acceso",
                "No se ha iniciado una sesión nueva.",
                "Vuelve a Nexus Chat si deseas intentarlo de nuevo.", "–", "neutral"),
            Outcome.Failed => (
                "CONEXIÓN NO COMPLETADA", "No pudimos completar el acceso",
                "No se pudo procesar la respuesta de Google.",
                "Vuelve a Nexus Chat e inténtalo nuevamente.", "!", "neutral"),
            _ => (
                "SOLICITUD NO VÁLIDA", "Esta solicitud no es válida",
                "Por seguridad, no se ha procesado esta solicitud.",
                "Si estabas iniciando sesión, vuelve a Nexus Chat y comienza de nuevo.", "!", "neutral")
        };
        return $$$"""
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>{{{heading}}} | Nexus Chat</title>
<style>
:root{color-scheme:dark;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#10141d;color:#f2f5fc}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:clamp(16px,5vw,40px);background:radial-gradient(ellipse at 50% 5%,#20304a 0,transparent 58%),#10141d}
main{width:100%;max-width:480px;text-align:center;background:#151b26;border:1px solid #2e3c50;border-radius:28px;padding:clamp(24px,6vw,44px);box-shadow:0 16px 60px #080c1480;overflow-wrap:anywhere}
.logo{display:block;object-fit:contain;margin:0 auto 14px;width:88px;height:88px}
.brand{font-weight:700;font-size:1.15rem;letter-spacing:.02em;margin:0;color:#f4f7ff}
.status{display:grid;place-items:center;width:50px;height:50px;margin:28px auto 14px;border:1px solid #43536a;border-radius:50%;background:#263144;color:#d8e4f9;font-size:1.5rem;font-weight:700}
.received .status{background:#143b35;border-color:#266950;color:#8de8c3}
.label{font-size:.73rem;font-weight:700;letter-spacing:.12em;color:#a7b8d2;margin:0 0 12px}
h1{font-size:clamp(1.6rem,5vw,2rem);line-height:1.2;letter-spacing:-.025em;margin:0 0 14px}
.detail{color:#c5cfde;font-size:1rem;line-height:1.65;margin:0}
.instruction{margin:24px 0 0;padding:16px;background:#202a39;border:1px solid #344760;border-radius:14px;font-size:.94rem;line-height:1.6;color:#edf4ff}
.note{margin:24px 0 0;color:#9faec5;font-size:.79rem;line-height:1.5}
@media(max-width:360px){main{border-radius:20px;padding:22px 18px}.logo{width:72px;height:72px}.status{margin-top:20px}}
@media(forced-colors:active){main,.status,.instruction{border:1px solid CanvasText}}
</style>
</head>
<body>
<main class="{{{tone}}}" aria-labelledby="heading">
{{{Logo.Value}}}
<p class="brand">Nexus Chat</p>
<div class="status" aria-hidden="true">{{{mark}}}</div>
<p class="label">{{{label}}}</p>
<h1 id="heading">{{{heading}}}</h1>
<p class="detail">{{{detail}}}</p>
<p class="instruction">{{{instruction}}}</p>
<p class="note">Nexus Chat · Acceso desde la aplicación de escritorio</p>
</main>
</body>
</html>
""";
    }
}
