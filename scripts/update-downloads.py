"""Refresh only the download table using paginated GitHub release metadata."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

base = "https://github.com/Josxe155/Nexus-Chat/releases"
latest = {}
for page in json.load(sys.stdin):
    for release in page:
        if release["draft"] or not release["published_at"]:
            continue
        for asset in release["assets"]:
            name = asset["name"]
            match = re.fullmatch(r"Nexus[-_ ]?Chat[-_ ]v?(\d+(?:\.\d+)+)[\w. -]*\.(apk|exe)", name, re.I)
            if not match or asset["state"] != "uploaded" or not asset["size"]:
                continue
            version, ext = match.groups()
            ext = ext.lower()
            key = (tuple(map(int, version.split("."))), release["published_at"], asset["created_at"])
            if ext not in latest or key > latest[ext][0]:
                latest[ext] = (key, release, asset, version)

rows = ["| Dispositivo | Descarga | Versión | Novedades |", "| --- | --- | --- | --- |"]
for ext, platform in [("apk", "Android"), ("exe", "Windows")]:
    if ext not in latest:
        rows.append(f"| **{platform}** | Sin descarga disponible | — | — |")
        continue
    _, release, asset, version = latest[ext]
    tag = quote(release["tag_name"], safe="")
    url = f"{base}/download/{tag}/{quote(asset['name'], safe='')}"
    size = f"{asset['size'] / 1000000:.1f}".replace(".", ",")
    channel = (release.get("name") or "") + " " + release["tag_name"]
    label = ""
    if release["prerelease"]:
        label = " · Beta" if "beta" in channel.lower() else " · Preview" if "preview" in channel.lower() else " · Prueba"
    rows.append(f"| **{platform}** | [Descargar {ext.upper()} ({size} MB)]({url}) | "
                f"{version}{label} | [Notas de {platform}]({base}/tag/{tag}) |")

if "exe" in latest and latest["exe"][2]["name"] == "Nexus-Chat-26.139-preview.exe":
    rows.extend(["", "**Windows** · El EXE de prueba 26.139 carece de firma digital Authenticode."])
elif "exe" in latest and any(a.get("name") == "Nexus-Chat-Windows.cer" and a.get("state") == "uploaded" for a in latest["exe"][1]["assets"]):
    rows.extend(["", "**Windows** · EXE firmado con certificado propio. Windows puede mostrar advertencias de confianza."])

path = Path("README.md")
text = path.read_text(encoding="utf-8")
start, end = "<!-- downloads:start -->", "<!-- downloads:end -->"
before, after = text.split(start)
_, after = after.split(end)
updated = before + start + "\n\n" + "\n".join(rows) + "\n\n" + end + after
if updated != text:
    path.write_text(updated, encoding="utf-8")
