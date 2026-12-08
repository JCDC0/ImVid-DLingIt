const HOST = 'com.imvid.dlingit';
const $ = (id) => document.getElementById(id);
let current = { url: null };
let seq = 0;

async function refresh() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';
  if (url === current.url) return;
  const id = ++seq;
  current = { url };
  $('url').textContent = url;
  $('thumb').hidden = true;
  $('go').disabled = true;
  if (!/^https?:/.test(url)) {
    $('title').textContent = 'Open a page with a video.';
    return;
  }
  $('title').textContent = 'Looking for media...';
  let info;
  try {
    info = await chrome.runtime.sendNativeMessage(HOST, { action: 'info', url });
  } catch (e) {
    info = { type: 'error', message: `${e.message}. Run host/install.py, then reopen this panel.` };
  }
  if (id !== seq) return;
  if (info.type === 'error') {
    $('title').textContent = info.message;
    return;
  }
  current.title = info.title;
  $('title').textContent = info.title;
  $('thumb').src = info.thumbnail ?? '';
  $('thumb').hidden = !info.thumbnail;
  $('quality').replaceChildren(new Option('Best', ''), ...info.heights.map((h) => new Option(`${h}p`, h)));
  $('go').disabled = false;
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

$('go').onclick = () => {
  const job = document.createElement('div');
  job.className = 'job';
  job.innerHTML = '<div></div><progress max="100"></progress><div class="muted"></div><button>Cancel</button>';
  const [name, bar, status, cancel] = job.children;
  name.textContent = `${mode().toUpperCase()}: ${current.title}`;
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
    url: current.url,
    mode: mode(),
    height: Number($('quality').value) || null,
  });
};

for (const input of document.querySelectorAll('[name=mode]')) {
  input.onchange = () => ($('qualityRow').hidden = mode() === 'mp3');
}
chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((_, change) => change.url && refresh());
refresh();
