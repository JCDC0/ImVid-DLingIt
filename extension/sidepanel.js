const HOST = 'com.imvid.dlingit';
const $ = (id) => document.getElementById(id);
let current = { url: null };
let seq = 0;

async function refresh() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';
  if (url === current.url && tab?.id === current.tabId) return;
  const id = ++seq;
  current = { url, tabId: tab?.id, title: tab?.title || url };
  renderDetected(current.tabId);
  $('title').textContent = current.title;
  $('thumb').hidden = true;
  $('go').disabled = true;
  if (!/^https?:/.test(url)) {
    $('note').textContent = 'Open a page with a video.';
    return;
  }
  $('note').textContent = 'Checking this page...';
  let info;
  try {
    info = await chrome.runtime.sendNativeMessage(HOST, { action: 'info', url });
  } catch (e) {
    info = { type: 'error', message: `${e.message}. Run host/install.py, then reopen this panel.` };
  }
  if (id !== seq) return;
  if (info.type === 'error') {
    $('note').textContent = /unsupported url/i.test(info.message)
      ? 'This site is not known to yt-dlp. Play the video and pick it under Detected media.'
      : info.message;
    return;
  }
  current.infoTitle = info.title;
  $('title').textContent = info.title;
  $('note').textContent = '';
  $('thumb').src = info.thumbnail ?? '';
  $('thumb').hidden = !info.thumbnail;
  $('quality').replaceChildren(new Option('Best', ''), ...info.heights.map((h) => new Option(`${h}p`, h)));
  $('go').disabled = false;
}

async function renderDetected(tabId) {
  const key = `tab:${tabId}`;
  const { [key]: list = [] } = await chrome.storage.session.get(key);
  if (tabId !== current.tabId) return;
  if (!list.length) {
    $('detected').textContent = 'Play the video and the streams it loads appear here.';
    return;
  }
  $('detected').replaceChildren(
    ...list.map((item) => {
      const row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = '<div><span></span><br><span class="muted"></span></div><button>Download</button>';
      const [label, where] = row.firstChild.querySelectorAll('span');
      const size = item.size ? ` ${(item.size / 1048576).toFixed(1)} MB` : '';
      label.textContent = `${item.kind}${size}: ${item.name}`;
      where.textContent = new URL(item.url).hostname;
      row.onmouseenter = async () => {
        const found = await highlight(item, true);
        where.textContent = `${new URL(item.url).hostname}${found ? '' : ' (not in a player on this page: ad, preview or preload)'}`;
      };
      row.onmouseleave = () => highlight(item, false);
      row.lastChild.onclick = async () => {
        const tab = await chrome.tabs.get(current.tabId);
        const headers = Object.keys(item.headers ?? {}).length
          ? item.headers
          : { Referer: current.url, 'User-Agent': navigator.userAgent };
        startJob({ url: item.url, title: current.infoTitle || tab.title, headers });
      };
      return row;
    }),
  );
}

async function highlight(item, on) {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: current.tabId, frameIds: [item.frameId ?? 0] },
      func: markPlayer,
      args: [item.url, /HLS|DASH/.test(item.kind), on],
    });
    return result.result;
  } catch {
    return false;
  }
}

// Runs inside the page. Streams play through blob: URLs, so they can only be matched to a blob player.
function markPlayer(url, isStream, on) {
  for (const el of document.querySelectorAll('[data-imvid-mark]')) {
    el.style.outline = el.dataset.imvidMark;
    delete el.dataset.imvidMark;
  }
  if (!on) return true;
  const media = [...document.querySelectorAll('video, audio')];
  const el =
    media.find((m) => m.currentSrc === url || [...m.querySelectorAll('source')].some((s) => s.src === url)) ??
    (isStream ? media.filter((m) => m.currentSrc.startsWith('blob:')).sort((a, b) => a.paused - b.paused)[0] : null);
  if (!el) return false;
  el.dataset.imvidMark = el.style.outline;
  el.style.outline = '4px solid #ff2d95';
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  return true;
}

function mode() {
  return document.querySelector('[name=mode]:checked').value;
}

function describe(m) {
  const parts = [m.percent == null ? 'Downloading' : `${m.percent}%`];
  if (m.speed) parts.push(`${(m.speed / 1048576).toFixed(1)} MB/s`);
  if (m.eta != null) parts.push(`ETA ${m.eta}s`);
  return parts.join('  ');
}

function startJob({ url, title, headers }) {
  const job = document.createElement('div');
  job.className = 'job';
  job.innerHTML = '<div></div><progress max="100"></progress><div class="muted"></div><button>Cancel</button>';
  const [name, bar, status, cancel] = job.children;
  name.textContent = `${mode().toUpperCase()}: ${title}`;
  $('jobs').prepend(job);

  const finish = (text) => {
    status.textContent = text;
    cancel.remove();
  };
  const port = chrome.runtime.connectNative(HOST);
  port.onMessage.addListener((m) => {
    if (m.type === 'progress') {
      if (m.percent != null) bar.value = m.percent;
      status.textContent = describe(m);
    } else if (m.type === 'status') {
      bar.removeAttribute('value');
      status.textContent = m.text;
    } else {
      bar.value = m.type === 'done' ? 100 : 0;
      finish(m.type === 'done' ? `Saved: ${m.file}` : `Error: ${m.message}`);
      port.disconnect();
    }
  });
  port.onDisconnect.addListener(() => {
    if (cancel.isConnected) finish(`Stopped: ${chrome.runtime.lastError?.message ?? 'host exited'}`);
  });
  cancel.onclick = () => {
    port.disconnect();
    finish('Cancelled');
  };
  // shortcut: the download lives in this panel; closing the panel cancels it. Move ports to background.js if that bites.
  port.postMessage({
    action: 'download',
    url,
    mode: mode(),
    height: Number($('quality').value) || null,
    // Sniffed stream URLs carry no page title, and CDNs refuse requests that lack the player's own headers.
    ...(headers && { title, headers }),
  });
}

$('go').onclick = () => startJob({ url: current.url, title: current.infoTitle });
for (const input of document.querySelectorAll('[name=mode]')) {
  input.onchange = () => ($('qualityRow').hidden = mode() === 'mp3');
}
chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((_, change) => change.url && refresh());
chrome.storage.session.onChanged.addListener((changes) => {
  if (`tab:${current.tabId}` in changes) renderDetected(current.tabId);
});
refresh();
