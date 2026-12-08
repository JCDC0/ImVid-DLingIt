# Changelog

## 0.3.0 (2026-12-08)

- Fix 403 Forbidden on detected media: the extension now records the request headers the player
  sent (Referer, Origin, cookies, Sec-Fetch) and the host resends them, instead of guessing the
  page URL as Referer.
- Hovering a detected entry outlines the player on the page that loaded it, or says it is not in
  a player (ad, preview or preload). Each entry also shows its host name.
- No more `.part` litter in Downloads: partial files go to `%TEMP%\ImVid-DLingIt` and only the
  finished file moves to Downloads. Partials older than an hour are swept when a download starts.
- Fix a crash on exit after a finished download (the cancel watcher held the stdin lock).

## 0.2.0 (2026-12-08)

- Detected media: the extension watches the tab's network traffic for HLS and DASH manifests and
  whole audio and video files, and lists them in the panel for download. This covers sites yt-dlp
  does not know.
- The host names sniffed downloads after the page title and sends the page as Referer.

## 0.1.0 (2026-12-08)

- Side panel shows the current tab's video and downloads it as MP4 (quality pick) or MP3 through a yt-dlp native host.
