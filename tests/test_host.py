"""Run: python -m unittest discover tests   (set NET=1 to also run a real 19-second download)."""
import json
import os
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "host"))
import host  # noqa: E402

VIDEO = "https://www.youtube.com/watch?v=jNQXAC9IVRw"


def call_host(msg):
    data = json.dumps(msg).encode()
    p = subprocess.run([sys.executable, str(ROOT / "host" / "host.py")],
                       input=struct.pack("<I", len(data)) + data, capture_output=True, timeout=120)
    size = struct.unpack("<I", p.stdout[:4])[0]
    return json.loads(p.stdout[4:4 + size])


class HostTest(unittest.TestCase):
    def test_options(self):
        mp3 = host.options("mp3", None)
        self.assertEqual(mp3["postprocessors"][0]["preferredcodec"], "mp3")
        mp4 = host.options("mp4", 720)
        self.assertEqual(mp4["format_sort"][0], "res:720")
        self.assertEqual(mp4["merge_output_format"], "mp4")
        self.assertEqual(host.options("mp4", None)["format_sort"][0], "res")

    def test_error_is_framed(self):
        reply = call_host({"action": "info", "url": "not a url"})
        self.assertEqual(reply["type"], "error")

    @unittest.skipUnless(os.environ.get("NET"), "network test")
    def test_info_and_downloads(self):
        reply = call_host({"action": "info", "url": VIDEO})
        self.assertEqual(reply["type"], "info", reply)
        self.assertIn(240, reply["heights"])
        host.send = lambda m: None
        with tempfile.TemporaryDirectory() as d:
            for mode, ext in (("mp3", ".mp3"), ("mp4", ".mp4")):
                done = host.download({"url": VIDEO, "mode": mode, "height": 240}, d)
                self.assertTrue(done["file"].endswith(ext), done)
                self.assertGreater(Path(done["file"]).stat().st_size, 10_000)


if __name__ == "__main__":
    unittest.main()
