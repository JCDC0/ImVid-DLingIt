"""Registers the yt-dlp bridge as a native messaging host for Brave (and Chrome) for this user.

Run once with the Python you want the host to use:  python host/install.py
"""
import json
import shutil
import subprocess
import sys
import winreg
from pathlib import Path

NAME = "com.imvid.dlingit"
EXTENSION_ID = "fbhmljkaabibakklciadmkjkbmpghdmc"
KEYS = [
    r"Software\BraveSoftware\Brave-Browser\NativeMessagingHosts",
    r"Software\Google\Chrome\NativeMessagingHosts",
]

here = Path(__file__).resolve().parent
subprocess.check_call([sys.executable, "-m", "pip", "install", "-U", "yt-dlp[default]"])

bat = here / "host.bat"
bat.write_text(f'@echo off\r\n"{sys.executable}" -u "{here / "host.py"}"\r\n')
manifest = here / f"{NAME}.json"
manifest.write_text(json.dumps({
    "name": NAME,
    "description": "ImVid-DLingIt yt-dlp bridge",
    "path": str(bat),
    "type": "stdio",
    "allowed_origins": [f"chrome-extension://{EXTENSION_ID}/"],
}, indent=2))
for key in KEYS:
    winreg.SetValue(winreg.HKEY_CURRENT_USER, f"{key}\\{NAME}", winreg.REG_SZ, str(manifest))
print(f"Registered {NAME} -> {manifest}")

if not shutil.which("ffmpeg"):
    print("WARNING: ffmpeg not found. MP3 and merged MP4 need it: winget install Gyan.FFmpeg")
if not (shutil.which("deno") or shutil.which("node")):
    print("WARNING: no JavaScript runtime found. YouTube needs Deno or Node: winget install DenoLand.Deno")
