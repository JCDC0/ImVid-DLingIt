# ImVid-DLingIt

A Brave side-panel extension that downloads the video in the current tab as **MP4 (video)** or
**MP3 (audio)**. It works on YouTube and the
[other sites yt-dlp supports](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md).

A browser extension cannot fetch YouTube streams or convert to MP3 by itself, so the panel talks to
a small Python host on your PC through native messaging. The host runs
[yt-dlp](https://github.com/yt-dlp/yt-dlp) and ffmpeg and saves files to your `Downloads` folder.

## Install (Windows)

1. Install Python 3.10+, ffmpeg and a JavaScript runtime (YouTube needs one):

   ```powershell
   winget install Gyan.FFmpeg
   ```

   ```powershell
   winget install DenoLand.Deno
   ```

   Node.js also works instead of Deno.

2. Register the host (installs yt-dlp with pip and adds a registry key for Brave and Chrome):

   ```powershell
   python host/install.py
   ```

3. Open `brave://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the
   `extension` folder. The extension ID is fixed at `fbhmljkaabibakklciadmkjkbmpghdmc`.

4. Click the extension icon to open the side panel.

## Use

Open a video page. If yt-dlp knows the site, the panel shows its title and thumbnail. Pick MP4 and
a quality, or MP3, then click **Download page video**.

For other sites, play the video. The extension watches what the player loads and lists the
streams under **Detected media** (HLS/DASH playlists and whole video or audio files). Click
**Download** next to one. The MP4/MP3 choice and quality apply to these too. When the player
switches quality, the stream it switched to shows up as a new entry.

Stream names are often random. Hover over an entry to outline the player on the page that loaded
it. If no player lights up, the panel says so: that entry is usually an ad, a hover preview or a
preloaded file, not the video you are watching.

Progress shows in the panel. You can switch tabs and start more downloads while one runs. Closing the panel cancels running downloads.

Keep yt-dlp current, since sites change often:

```powershell
python -m pip install -U "yt-dlp[default]"
```

## Uninstall

Remove the extension in `brave://extensions`, then:

```powershell
reg delete "HKCU\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\com.imvid.dlingit" /f
```

```powershell
reg delete "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.imvid.dlingit" /f
```

## Note

Only download content you have the right to download. Respect each site's terms of service.
