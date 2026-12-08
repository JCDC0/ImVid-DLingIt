import { classify, replayHeaders } from './detect.js';

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Writes are queued so bursts of requests cannot overwrite each other's read-modify-write.
let queue = Promise.resolve();
function update(tabId, change) {
  const key = `tab:${tabId}`;
  queue = queue.then(async () => {
    const { [key]: list = [] } = await chrome.storage.session.get(key);
    const next = change(list);
    if (next === list) return;
    await (next ? chrome.storage.session.set({ [key]: next }) : chrome.storage.session.remove(key));
  });
}

// CDNs often check the exact Referer, Origin and cookies the player sent, so those are kept per request.
const FILTER = { urls: ['<all_urls>'], types: ['media', 'xmlhttprequest', 'other'] };
const sent = new Map();
chrome.webRequest.onSendHeaders.addListener(
  (d) => d.tabId >= 0 && sent.set(d.requestId, d.requestHeaders),
  FILTER,
  ['requestHeaders', 'extraHeaders'],
);
chrome.webRequest.onErrorOccurred.addListener((d) => sent.delete(d.requestId), FILTER);
chrome.webRequest.onHeadersReceived.addListener(
  (d) => {
    const headers = sent.get(d.requestId);
    sent.delete(d.requestId);
    const found = d.tabId >= 0 && classify(d.url, d.responseHeaders);
    if (!found) return;
    const item = { ...found, frameId: d.frameId, headers: replayHeaders(headers) };
    update(d.tabId, (list) => (list.some((i) => i.url === item.url) ? list : [item, ...list].slice(0, 30)));
  },
  FILTER,
  ['responseHeaders'],
);
chrome.webRequest.onBeforeRequest.addListener((d) => update(d.tabId, () => null), {
  urls: ['<all_urls>'],
  types: ['main_frame'],
});
chrome.tabs.onRemoved.addListener((tabId) => update(tabId, () => null));
