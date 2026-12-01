// Levy Helper v1.6: runs in the page's own world, inside video iframes ONLY when the Levy site is an ancestor.
// Blocks window.open (even with a click, because ad scripts hijack the player's play click) and links/forms that open a new tab.
(() => {
  if (window === window.top) return;                       // the Levy page itself: leave it alone
  const LEVY = ['levy-website.levyproject.workers.dev', 'localhost', '127.0.0.1'];
  let ok = false;
  try { ok = [...location.ancestorOrigins].some((o) => LEVY.includes(new URL(o).hostname)); } catch {}
  if (!ok) return;                                         // iframe of some other site: not ours
  const log = (...a) => { try { console.log('[Levy popblock]', ...a); } catch {} };
  log('on in', location.href);

  // tell popbridge.js (same frame, other JS world) so the popup can count it
  let lastReport = 0;
  const report = (kind, url) => {
    const now = Date.now(); if (now - lastReport < 250) return; lastReport = now;
    let u = ''; try { u = url ? new URL(String(url), location.href).href : ''; } catch {}
    try { window.postMessage({ __levyPop: 1, kind, url: u }, '*'); } catch {}
  };
  const blocked = (url) => { log('blocked window.open'); report('window.open', url); return null; };
  try { Object.defineProperty(window, 'open', { value: blocked, writable: false, configurable: false }); }
  catch { try { window.open = blocked; } catch {} }
  try { Window.prototype.open = blocked; } catch {}

  const newTab = (t) => t && !/^_(self|parent|top)$/i.test(t);
  try {
    // ads often build a link that is NOT in the page and click it: no event reaches the listeners below
    const aClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (newTab(this.target)) { log('blocked a.click'); report('link', this.href); return; } return aClick.apply(this, arguments); };
    const dispatch = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function (ev) {
      if (ev && ev.type === 'click' && this instanceof HTMLAnchorElement && newTab(this.target)) { log('blocked a.dispatchEvent'); report('link', this.href); return false; }
      return dispatch.apply(this, arguments);
    };
    const fSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () { if (newTab(this.target)) { log('blocked form.submit'); report('form', this.action); return; } return fSubmit.apply(this, arguments); };
    const fReq = HTMLFormElement.prototype.requestSubmit;
    HTMLFormElement.prototype.requestSubmit = function () { if (newTab(this.target)) { log('blocked form.requestSubmit'); report('form', this.action); return; } return fReq.apply(this, arguments); };
  } catch {}

  window.addEventListener('click', (e) => {
    const path = (e.composedPath && e.composedPath()) || [];
    const a = path.find((n) => n instanceof HTMLAnchorElement);
    if (a && newTab(a.target)) { log('blocked link click'); report('link', a.href); e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('submit', (e) => {
    if (e.target && newTab(e.target.target)) { log('blocked form submit'); report('form', e.target.action); e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
})();