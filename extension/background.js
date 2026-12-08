import { classify } from './detect.js';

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

chrome.webRequest.onHeadersReceived.addListener(
  (d) => {
    const item = d.tabId >= 0 && classify(d.url, d.responseHeaders);
    if (item) update(d.tabId, (list) => (list.some((i) => i.url === item.url) ? list : [item, ...list].slice(0, 30)));
  },
  { urls: ['<all_urls>'], types: ['media', 'xmlhttprequest', 'other'] },
  ['responseHeaders'],
);
chrome.webRequest.onBeforeRequest.addListener((d) => update(d.tabId, () => null), {
  urls: ['<all_urls>'],
  types: ['main_frame'],
});
chrome.tabs.onRemoved.addListener((tabId) => update(tabId, () => null));
