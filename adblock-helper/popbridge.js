// Levy Helper v1.7: carries the "popup blocked" count from popblock.js / popblock_all.js (page world) to the extension.
// background.js only counts it when the tab is in scope (Levy tab, or All sites mode on and the site not allowed).
(() => {
  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const d = e.data;
    if (!d || d.__levyPop !== 1) return;
    try { chrome.runtime.sendMessage({ type: 'popup-blocked', kind: String(d.kind).slice(0, 20), url: String(d.url || '').slice(0, 500) }, () => void chrome.runtime.lastError); } catch {}
  });
})();