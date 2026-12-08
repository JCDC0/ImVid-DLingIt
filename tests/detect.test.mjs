import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../extension/detect.js';

const h = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));

test('manifests are detected by path or content type', () => {
  assert.equal(classify('https://cdn.example/v/master.m3u8?t=1').kind, 'HLS');
  assert.equal(classify('https://cdn.example/play', h({ 'Content-Type': 'application/vnd.apple.mpegurl' })).kind, 'HLS');
  assert.equal(classify('https://cdn.example/a/manifest.mpd').kind, 'DASH');
});

test('full video files are detected with their total size', () => {
  const item = classify('https://cdn.example/v/clip%20one.mp4', h({ 'content-type': 'video/mp4', 'Content-Range': 'bytes 0-99/52428800' }));
  assert.deepEqual(item, { url: 'https://cdn.example/v/clip%20one.mp4', kind: 'MP4', name: 'clip one.mp4', size: 52428800 });
  assert.equal(classify('https://cdn.example/song.mp3', h({ 'content-type': 'audio/mpeg' })).kind, 'MPEG');
});

test('segments, previews, pages and YouTube chunks are ignored', () => {
  const mp4 = h({ 'content-type': 'video/mp4', 'content-length': '5000000' });
  assert.equal(classify('https://cdn.example/seg-12-v1.mp4', mp4), null);
  assert.equal(classify('https://cdn.example/x/720p/4.m4s', mp4), null);
  assert.equal(classify('https://cdn.example/s/1.ts', h({ 'content-type': 'video/mp2t' })), null);
  assert.equal(classify('https://rr1.googlevideo.com/videoplayback?x', mp4), null);
  assert.equal(classify('https://cdn.example/preview.mp4', h({ 'content-type': 'video/mp4', 'content-length': '300000' })), null);
  assert.equal(classify('https://site.example/watch/1', h({ 'content-type': 'text/html' })), null);
});

test('replayed headers keep identity and cookies but drop range and transport headers', async () => {
  const { replayHeaders } = await import('../extension/detect.js');
  const got = replayHeaders(h({ Referer: 'https://player.example/e/1', Cookie: 'a=1', Origin: 'https://player.example', Range: 'bytes=0-', 'Accept-Encoding': 'br', Host: 'cdn.example' }));
  assert.deepEqual(got, { Referer: 'https://player.example/e/1', Cookie: 'a=1', Origin: 'https://player.example' });
});
