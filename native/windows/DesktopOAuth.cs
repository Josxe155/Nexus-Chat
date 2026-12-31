using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

// A desktop/public OAuth client: never use the website's confidential client.
internal static class DesktopOAuth
{
    internal static bool Configured =>
        !string.IsNullOrWhiteSpace(DesktopOAuthConfiguration.ClientId) &&
        !string.IsNullOrWhiteSpace(DesktopOAuthConfiguration.ClientSecret);

    private static string B64Url(byte[] data) =>
        Convert.ToBase64String(data).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static string RandomToken() => B64Url(RandomNumberGenerator.GetBytes(32));
    private static string Query(IEnumerable<KeyValuePair<string, string>> values) =>
        string.Join("&", values.Select(p => Uri.EscapeDataString(p.Key) + "=" + Uri.EscapeDataString(p.Value)));

    internal static async Task<string> GetIdTokenAsync(CancellationToken lifetime)
    {
        if (!Configured)
            throw new OAuthException("El inicio con Google aún no está configurado en esta versión de Nexus Chat.");
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(lifetime);
        deadline.CancelAfter(TimeSpan.FromMinutes(3));
        var ct = deadline.Token;
        string verifier = RandomToken(), state = RandomToken(), nonce = RandomToken();
        string challenge = B64Url(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));

        // Bind only on loopback, to an OS-selected ephemeral port.
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.ExclusiveAddressUse = true;
        listener.Start(4);
        int port = ((IPEndPoint)listener.LocalEndpoint).Port;
        string redirect = $"http://127.0.0.1:{port}/";
        string authorize = "https://accounts.google.com/o/oauth2/v2/auth?" + Query(new Dictionary<string, string> {
            ["client_id"] = DesktopOAuthConfiguration.ClientId, ["redirect_uri"] = redirect,
            ["response_type"] = "code", ["scope"] = "openid email profile",
            ["code_challenge"] = challenge, ["code_challenge_method"] = "S256",
            ["state"] = state, ["nonce"] = nonce, ["prompt"] = "select_account",
            ["access_type"] = "online"
        });
        using var browser = Process.Start(new ProcessStartInfo(authorize) { UseShellExecute = true });
        while (true)
        {
            ct.ThrowIfCancellationRequested();
            using var connection = await listener.AcceptTcpClientAsync(ct);
            using var requestDeadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
            requestDeadline.CancelAfter(TimeSpan.FromSeconds(6));
            bool callbackAccepted = false;
            try
            {
                using var stream = connection.GetStream();
                var request = await ReadRequestAsync(stream, requestDeadline.Token);
                if (!TryReadCallback(request, redirect, state, out string? receivedCode, out bool denied))
                {
                    await WritePageAsync(stream, OAuthCallbackPage.Outcome.Invalid, requestDeadline.Token);
                    continue;
                }
                callbackAccepted = true;
                if (denied)
                {
                    await TryWriteOutcomeAsync(stream, OAuthCallbackPage.Outcome.Cancelled, ct);
                    throw new OAuthException("Acceso cancelado. Puedes intentarlo nuevamente.");
                }

                // A valid callback alone does not prove Google accepted the code.
                // Keep the response open until the exchange and claim checks finish.
                string idToken;
                try
                {
                    idToken = await ExchangeCodeAsync(receivedCode!, verifier, nonce, redirect, ct);
                }
                catch
                {
                    await TryWriteOutcomeAsync(stream, OAuthCallbackPage.Outcome.Failed, ct);
                    throw;
                }
                await TryWriteOutcomeAsync(stream, OAuthCallbackPage.Outcome.Received, ct);
                return idToken;
            }
            catch (OperationCanceledException) when (!callbackAccepted && !ct.IsCancellationRequested) { }
            catch (IOException) when (!callbackAccepted) { }
        }
    }

    private static async Task<string> ExchangeCodeAsync(string code, string verifier, string nonce, string redirect, CancellationToken ct)
    {
        using var handler = new HttpClientHandler { AllowAutoRedirect = false };
        using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(25) };
        using var body = new FormUrlEncodedContent(new Dictionary<string, string> {
            ["code"] = code, ["client_id"] = DesktopOAuthConfiguration.ClientId,
            ["client_secret"] = DesktopOAuthConfiguration.ClientSecret,
            ["redirect_uri"] = redirect, ["grant_type"] = "authorization_code",
            ["code_verifier"] = verifier
        });
        using var response = await http.PostAsync("https://oauth2.googleapis.com/token", body, ct);
        if (!response.IsSuccessStatusCode)
            throw new OAuthException("Google no pudo completar el acceso. Inténtalo de nuevo.");
        using var result = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        if (!result.RootElement.TryGetProperty("id_token", out var token) || token.ValueKind != JsonValueKind.String ||
            token.GetString() is not string idToken || !CheckClaims(idToken, nonce))
            throw new OAuthException("No se pudo verificar la respuesta de Google.");
        // Firebase Authentication validates the ID-token signature; no refresh
        // or access token is sent to the renderer or persisted by this bridge.
        return idToken;
    }

    private static async Task<string> ReadRequestAsync(NetworkStream stream, CancellationToken ct)
    {
        var bytes = new List<byte>();
        var buffer = new byte[512];
        while (bytes.Count < 8192)
        {
            int count = await stream.ReadAsync(buffer.AsMemory(), ct);
            if (count == 0) break;
            bytes.AddRange(buffer.AsSpan(0, count).ToArray());
            var request = Encoding.ASCII.GetString(bytes.ToArray());
            if (request.Contains("\r\n\r\n", StringComparison.Ordinal)) return request;
        }
        return "";
    }

    private static bool TryReadCallback(string request, string redirect, string state, out string? code, out bool denied)
    {
        code = null; denied = false;
        try
        {
            string[] lines = request.Split("\r\n", StringSplitOptions.None);
            string[] parts = lines[0].Split(' ');
            var origin = new Uri(redirect);
            if (parts.Length != 3 || parts[0] != "GET" || !parts[1].StartsWith("/?", StringComparison.Ordinal) ||
                !lines.Skip(1).Any(line => line.Equals("Host: " + origin.Authority, StringComparison.OrdinalIgnoreCase))) return false;
            if (!Uri.TryCreate(origin, parts[1], out var uri) || uri.Authority != origin.Authority || uri.AbsolutePath != "/") return false;
            var parameters = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (string pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var pieces = pair.Split('=', 2);
                if (pieces.Length != 2 || !parameters.TryAdd(Uri.UnescapeDataString(pieces[0]), Uri.UnescapeDataString(pieces[1]))) return false;
            }
            if (!parameters.TryGetValue("state", out var incoming) || !CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(state), Encoding.UTF8.GetBytes(incoming))) return false;
            if (parameters.ContainsKey("error")) { denied = true; return true; }
            return parameters.TryGetValue("code", out code) && code.Length is > 0 and < 4096;
        }
        catch (Exception e) when (e is ArgumentException or UriFormatException) { return false; }
    }

    private static async Task TryWriteOutcomeAsync(NetworkStream stream, OAuthCallbackPage.Outcome outcome, CancellationToken ct)
    {
        using var writeDeadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        writeDeadline.CancelAfter(TimeSpan.FromSeconds(5));
        try { await WritePageAsync(stream, outcome, writeDeadline.Token); }
        catch (IOException) { /* Closing the browser does not invalidate an exchanged token. */ }
        catch (OperationCanceledException) { }
    }

    private static async Task WritePageAsync(NetworkStream stream, OAuthCallbackPage.Outcome outcome, CancellationToken ct)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(OAuthCallbackPage.Render(outcome));
        string headers = "HTTP/1.1 " + OAuthCallbackPage.HttpStatus(outcome) + "\r\nContent-Type: text/html; charset=utf-8\r\n" +
            "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n" +
            "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nContent-Length: " + bytes.Length + "\r\nConnection: close\r\n\r\n";
        await stream.WriteAsync(Encoding.ASCII.GetBytes(headers).AsMemory(), ct);
        await stream.WriteAsync(bytes.AsMemory(), ct);
    }

    private static bool CheckClaims(string idToken, string nonce)
    {
        try
        {
            var parts = idToken.Split('.');
            if (parts.Length != 3 || idToken.Length > 16384) return false;
            string base64 = parts[1].Replace('-', '+').Replace('_', '/');
            base64 += new string('=', (4 - base64.Length % 4) % 4);
            using var parsed = JsonDocument.Parse(Convert.FromBase64String(base64));
            var claims = parsed.RootElement;
            return claims.GetProperty("nonce").GetString() == nonce &&
                claims.GetProperty("aud").GetString() == DesktopOAuthConfiguration.ClientId &&
                (claims.GetProperty("iss").GetString() is "accounts.google.com" or "https://accounts.google.com") &&
                claims.GetProperty("exp").GetInt64() > DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        }
        catch { return false; }
    }
}
internal sealed class OAuthException(string message) : Exception(message) { }
