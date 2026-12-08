"""Native messaging host that bridges the ImVid-DLingIt extension to yt-dlp.

Each launch handles one request: {"action": "info" | "download", "url", "mode", "height"}.
"""
import json
import os
import struct
import sys
import threading
import time
from pathlib import Path

import yt_dlp
from yt_dlp.utils import sanitize_filename

DOWNLOADS = Path.home() / "Downloads"
BASE = {
    "quiet": True,
    "noprogress": True,
    "noplaylist": True,
    "js_runtimes": {"deno": {}, "node": {}},
}
OUT = None


def send(msg):
    data = json.dumps(msg).encode()
    OUT.write(struct.pack("<I", len(data)) + data)
    OUT.flush()


def read():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    return json.loads(sys.stdin.buffer.read(struct.unpack("<I", raw)[0]))


def info(url):
    with yt_dlp.YoutubeDL({**BASE, "extract_flat": "in_playlist"}) as ydl:
        i = ydl.extract_info(url, download=False)
    if "entries" in i:
        raise ValueError("This page is a playlist. Open a single video.")
    heights = {f["height"] for f in i.get("formats") or [] if f.get("height") and f.get("vcodec") != "none"}
    return {
        "type": "info",
        "title": i.get("title") or url,
        "thumbnail": i.get("thumbnail"),
        "duration": i.get("duration"),
        "heights": sorted(heights, reverse=True),
    }


def options(mode, height, out_dir=DOWNLOADS, title=None, headers=None):
    # Sniffed stream URLs have no usable title, so the page title names the file; epoch keeps names unique.
    name = sanitize_filename(title)[:150].replace("%", "%%") + " %(epoch)s" if title else "%(title).150B [%(id)s]"
    o = {**BASE, "outtmpl": str(Path(out_dir) / f"{name}.%(ext)s")}
    headers = {k: v for k, v in (headers or {}).items() if k in ("Referer", "User-Agent")}
    if headers:
        o["http_headers"] = headers
    if mode == "mp3":
        o["format"] = "ba/b"
        o["postprocessors"] = [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": "0"}]
    else:
        o["format"] = "bv*+ba/b"
        # h264 + m4a play everywhere; res stays first so 4K VP9 still beats 1080p h264.
        o["format_sort"] = [f"res:{height}" if height else "res", "vcodec:h264", "acodec:m4a"]
        o["merge_output_format"] = "mp4"
        o["postprocessors"] = [{"key": "FFmpegVideoRemuxer", "preferedformat": "mp4"}]
    return o


def download(msg, out_dir=DOWNLOADS):
    last = [0.0]
    saved = []

    def progress(d):
        if d["status"] != "downloading" or time.monotonic() - last[0] < 0.25:
            return
        last[0] = time.monotonic()
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        send({
            "type": "progress",
            "percent": round(100 * d["downloaded_bytes"] / total, 1) if total else None,
            "speed": d.get("speed"),
            "eta": d.get("eta"),
        })

    def processing(d):
        if d["status"] == "started":
            send({"type": "status", "text": f"Processing ({d['postprocessor']})"})

    o = options(msg.get("mode"), msg.get("height"), out_dir, msg.get("title"), msg.get("headers"))
    o.update(progress_hooks=[progress], postprocessor_hooks=[processing], post_hooks=[saved.append])
    with yt_dlp.YoutubeDL(o) as ydl:
        ydl.download([msg["url"]])
    return {"type": "done", "file": saved[-1] if saved else None}


def main():
    global OUT
    OUT = sys.stdout.buffer
    # yt-dlp and ffmpeg must never write into the native messaging pipe.
    sys.stdout = sys.stderr
    msg = read()
    if not msg:
        return
    try:
        if msg.get("action") == "download":
            # Chrome closes stdin when the panel cancels or closes; stop the download with it.
            threading.Thread(target=lambda: (sys.stdin.buffer.read(), os._exit(0)), daemon=True).start()
            send(download(msg))
        else:
            send(info(msg["url"]))
    except Exception as e:
        send({"type": "error", "message": str(e).removeprefix("ERROR: ")})


if __name__ == "__main__":
    main()
