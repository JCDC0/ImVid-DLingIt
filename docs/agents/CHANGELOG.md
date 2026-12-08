# Changelog

## 0.2.0 (2026-12-08)

- Detected media: the extension watches the tab's network traffic for HLS and DASH manifests and
  whole audio and video files, and lists them in the panel for download. This covers sites yt-dlp
  does not know.
- The host names sniffed downloads after the page title and sends the page as Referer.

## 0.1.0 (2026-12-08)

- Side panel shows the current tab's video and downloads it as MP4 (quality pick) or MP3 through a yt-dlp native host.
