"""Regression: releases are compared by version and channels stay accurate."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

script = Path(__file__).with_name("update-downloads.py").resolve()
def release(name, tag, version, ext, date, extra=()):
    return {"name": name, "tag_name": tag, "draft": False, "published_at": date, "prerelease": True,
            "assets": [{"name": f"Nexus-Chat-{version}.{ext}", "created_at": date, "state": "uploaded", "size": 8900000}, *extra]}

releases = [
    release("Android", "android-older-rerun", "26.139.3", "apk", "2027-01-02"),
    release("Android", "android-current", "26.139.7", "apk", "2026-12-31"),
    release("Nexus Chat Windows Preview", "windows-preview", "26.139.2", "exe", "2026-12-31",
            [{"name": "Nexus-Chat-Windows.cer", "state": "uploaded", "created_at": "2026-12-31", "size": 1000}]),
]
with tempfile.TemporaryDirectory() as directory:
    target = Path(directory) / "README.md"
    target.write_text("Inicio\n<!-- downloads:start -->\nViejo\n<!-- downloads:end -->\nFinal\n", encoding="utf-8")
    subprocess.run([sys.executable, str(script)], input=json.dumps([releases]), text=True, cwd=directory, check=True)
    result = target.read_text(encoding="utf-8")
    assert "26.139.7 · Prueba" in result and "android-current" in result
    assert "android-older-rerun" not in result
    assert "26.139.2 · Preview" in result and "EXE firmado con certificado propio" in result
    assert result.startswith("Inicio\n") and result.endswith("\nFinal\n")
    assert result.count("<!-- downloads:start -->") == result.count("<!-- downloads:end -->") == 1
    subprocess.run([sys.executable, str(script)], input=json.dumps([releases]), text=True, cwd=directory, check=True)
    assert target.read_text(encoding="utf-8") == result
print("Descargas: versión más reciente, Preview, firma, marcadores e idempotencia correctos.")
