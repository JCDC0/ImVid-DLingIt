# ImVid-DLingIt architecture

Brave (Chromium MV3) side-panel extension plus a Python native messaging host that runs yt-dlp.

## Layout

- `extension/manifest.json`: MV3 manifest. The `key` field pins the extension ID to
  `fbhmljkaabibakklciadmkjkbmpghdmc`; `host/install.py` allows only that ID. Change both together.
- `extension/background.js`: opens the side panel on toolbar click.
- `extension/sidepanel.html`, `sidepanel.js`: reads the active tab URL, asks the host for info
  (`sendNativeMessage`), and runs each download on its own `connectNative` port.
- `host/host.py`: one request per launch. `info` returns title, thumbnail and video heights.
  `download` streams `progress`, `status`, then `done` or `error`. stdout is the message pipe, so
  `main()` points `sys.stdout` at stderr before yt-dlp runs.
- `host/install.py`: pip-installs yt-dlp, writes `host.bat` and `com.imvid.dlingit.json` (both
  machine-specific, gitignored), and registers the host under the Brave and Chrome HKCU keys.

## Commands

- Test: `python -m unittest discover tests` (set `NET=1` for a real YouTube download test)
- Syntax check: `node --check extension/sidepanel.js`
- Manual: `python host/install.py`, then Load unpacked `extension/` in `brave://extensions`

## Conventions

- Commit format: version prefix, then a sentence: `0.1.0: Add ...`. Bump `extension/manifest.json`
  `version` and `docs/agents/CHANGELOG.md` together.
- No em dashes in code or docs.

## Open work

- Downloads stop when the side panel closes (ports live in the panel, not the service worker).
- Windows only: `install.py` uses the registry. macOS and Linux need a manifest file instead.
- Not verified by eye in Brave from an agent session; the host is covered by tests.
