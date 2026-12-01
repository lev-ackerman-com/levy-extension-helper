// Levy Helper v1.7: "Block on all sites" mode. Registered ONLY when that switch is on (it is OFF by default).
// Looser than popblock.js, because normal sites open real popups (logins, payments): a popup is allowed only when
// a real click just happened AND the click was not on the empty page itself (ads hijack clicks on <body>/<html>).
(() => {
  const LEVY = ['levy-website.levyproject.workers.dev', 'localhost', '127.0.0.1'];
  try { if ([...location.ancestorOrigins].some((o) => LEVY.includes(new URL(o).hostname))) return; } catch {}   // Levy tab: popblock.js does it
  if (LEVY.includes(location.hostname)) return;
  const log = (...a) => { try { console.log('[Levy popblock all]', ...a); } catch {} };

  let lastReport = 0;
  const report = (kind, url) => {
    const now = Date.now(); if (now - lastReport < 250) return; lastReport = now;
    let u = ''; try { u = url ? new URL(String(url), location.href).href : ''; } catch {}
    try { window.postMessage({ __levyPop: 1, kind, url: u }, '*'); } catch {}
  };

  const gesture = () => { try { return navigator.userActivation ? navigator.userActivation.isActive : true; } catch { return true; } };
  let clickTarget = null, clickAt = 0;
  window.addEventListener('click', (e) => { if (e.isTrusted) { clickTarget = e.target; clickAt = Date.now(); } }, true);
  const hijacked = () => Date.now() - clickAt < 1500 && (clickTarget === document || clickTarget === document.documentElement || clickTarget === document.body);
  const deny = () => !gesture() || hijacked();

  const realOpen = window.open;
  const guarded = function (url) {
    if (deny()) { log('blocked window.open'); report('window.open', url); return null; }
    return realOpen.apply(window, arguments);
  };
  try { Object.defineProperty(window, 'open', { value: guarded, writable: true, configurable: true }); }
  catch { try { window.open = guarded; } catch {} }

  const newTab = (t) => t && !/^_(self|parent|top)$/i.test(t);
  try {
    const aClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (newTab(this.target) && deny()) { log('blocked a.click'); report('link', this.href); return; }
      return aClick.apply(this, arguments);
    };
    const fSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      if (newTab(this.target) && deny()) { log('blocked form.submit'); report('form', this.action); return; }
      return fSubmit.apply(this, arguments);
    };
  } catch {}
})();
