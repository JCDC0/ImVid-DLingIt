# ImVid-DLingIt architecture

Brave (Chromium MV3) side-panel extension plus a Python native messaging host that runs yt-dlp.

## Layout

- `extension/manifest.json`: MV3 manifest. The `key` field pins the extension ID to
  `fbhmljkaabibakklciadmkjkbmpghdmc`; `host/install.py` allows only that ID. Change both together.
- `extension/background.js`: opens the side panel on toolbar click and watches `webRequest`
  responses in every tab. Hits go to `chrome.storage.session` under `tab:<id>` (max 30, cleared on
  navigation and tab close) with their `frameId` and the request headers the browser sent
  (`onSendHeaders` with `extraHeaders`, so cookies are included).
- `extension/detect.js`: `classify(url, headers)` decides what counts as media: manifests by path
  or content type, and whole audio and video files of 1 MB or more. It drops segments, previews
  and YouTube `googlevideo` chunks. `replayHeaders` drops Range and transport headers.
- `extension/sidepanel.html`, `sidepanel.js`: reads the active tab URL, asks the host for info
  (`sendNativeMessage`), lists the tab's detected media, and runs each download on its own
  `connectNative` port. Detected items also send the page title and the captured headers.
  Hovering an item runs `markPlayer` in its frame (`scripting`) to outline the matching
  `<video>`: an exact `currentSrc` match, or for HLS/DASH the blob-backed player.
- `host/host.py`: one request per launch. `info` returns title, thumbnail and video heights.
  `download` streams `progress`, `status`, then `done` or `error`. stdout is the message pipe, so
  `main()` points `sys.stdout` at stderr before yt-dlp runs. yt-dlp `paths.temp` is
  `%TEMP%\ImVid-DLingIt`, so only finished files reach Downloads; `sweep()` deletes partials
  idle for over an hour. A raw-fd stdin watcher exits the process when Chrome disconnects.
- `host/install.py`: pip-installs yt-dlp, writes `host.bat` and `com.imvid.dlingit.json` (both
  machine-specific, gitignored), and registers the host under the Brave and Chrome HKCU keys.

## Commands

- Test: `python -m unittest discover tests` (set `NET=1` for real YouTube and HLS downloads) and
  `node --test tests/detect.test.mjs`
- Syntax check: `node --check extension/sidepanel.js`
- Manual: `python host/install.py`, then Load unpacked `extension/` in `brave://extensions`

## Conventions

- Commit format: version prefix, then a sentence: `0.1.0: Add ...`. Bump `extension/manifest.json`
  `version` and `docs/agents/CHANGELOG.md` together.
- No em dashes in code or docs.

## Open work

- Downloads stop when the side panel closes (ports live in the panel, not the service worker).
- Windows only: `install.py` uses the registry. macOS and Linux need a manifest file instead.
- Not verified by eye in Brave from an agent session; the host and `classify` are covered by tests.
- Captured cookies live in `chrome.storage.session` (memory only, cleared when the browser closes).
- A stream whose URL token expires or is bound to one use can still return 403.
- DRM-protected streams (Netflix, Spotify music) are out of scope and yt-dlp refuses them.
