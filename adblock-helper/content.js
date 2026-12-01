// Bridge between the Levy page and the extension. The page talks with window.postMessage; only this window can talk to us.
(() => {
  const TAG = 'levy-helper';
  const hello = () => window.postMessage({ [TAG]: 'ready', version: chrome.runtime.getManifest().version }, location.origin);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.to !== TAG) return;
    if (d.type === 'ping') return hello();
    if (d.type === 'set') {
      chrome.runtime.sendMessage({ type: 'set', url: d.url, headers: d.headers }, (r) => {
        window.postMessage({ [TAG]: 'set-done', id: d.id, ok: !!(r && r.ok), error: r && r.error }, location.origin);
      });
    }
  });
  hello();
  // v1.2: tell the extension this tab shows the Levy site, so ad domains are blocked in it
  try { chrome.runtime.sendMessage({ type: 'adblock-attach' }, () => void chrome.runtime.lastError); } catch {}
})();