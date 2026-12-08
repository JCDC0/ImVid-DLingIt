const MIN_FILE_BYTES = 1024 * 1024;

/**
 * Decides whether a network response is a downloadable media stream.
 * Returns { url, kind, name, size } or null for pages, segments, previews and YouTube chunks.
 */
export function classify(url, headers = []) {
  const header = (n) => headers.find((h) => h.name.toLowerCase() === n)?.value ?? '';
  const type = header('content-type').toLowerCase().split(';')[0].trim();
  const path = new URL(url).pathname;
  const name = decodeURIComponent(path.split('/').pop() || url);

  if (/\.(m3u8|mpd)$/i.test(path) || /mpegurl|dash\+xml/.test(type)) {
    return { url, kind: /\.mpd$/i.test(path) || type.includes('dash') ? 'DASH' : 'HLS', name };
  }
  if (!/^(video|audio)\//.test(type) || type === 'video/mp2t') return null;
  if (/\.(ts|m4s)$/i.test(path) || /(seg|frag|chunk)[-_]?\d+/i.test(name) || url.includes('googlevideo.com')) return null;
  const size = Number(header('content-range').split('/')[1] || header('content-length')) || null;
  // Hover previews and ad stubs are small; real videos are not.
  if (size && size < MIN_FILE_BYTES) return null;
  return { url, kind: type.split('/')[1].toUpperCase(), name, size };
}

const NOT_REPLAYED = new Set(['range', 'host', 'content-length', 'connection', 'accept-encoding', 'if-range', 'if-none-match', 'if-modified-since']);

/** Turns the browser's request headers into ones yt-dlp can resend for the whole file. */
export function replayHeaders(list = []) {
  return Object.fromEntries(list.filter((h) => !NOT_REPLAYED.has(h.name.toLowerCase())).map((h) => [h.name, h.value]));
}
