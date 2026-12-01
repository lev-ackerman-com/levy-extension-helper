// Levy Helper v1.1: adds the headers a video server wants (Referer / Origin) and lets the Levy page read the answer (CORS).
// It only acts on requests that START from the Levy site tab, and only for the video hosts the page asks for.
// v1.7: 'Block on all sites' (default OFF) + allowed-sites list. v1.6: new popup (master switch, counters, settings), popup/ad counters, JS popup blocking (popblock.js) + popbridge.js for the counts.
// v1.4: closes popup tabs opened by the video iframes inside the Levy tab (no sandbox needed, so servers can't detect it).
// v1.3: reads adblock_domains.txt AND adblock_domains_extra.txt (merged, duplicates removed).
// v1.2: ad-domain blocking (adblock_domains.txt) ONLY inside the Levy site tab, on by default, switch in the popup.
// v1.1: works even when the stream has NO headers (CORS only), and the page can register several hosts (playlist host + segment hosts).
const ALLOWED = ['referer', 'origin', 'user-agent'];
const MAX_RULES = 60;                       // oldest rules are dropped past this
const order = [];                           // rule ids, oldest first
const hostId = (h) => { let x = 7; for (const c of h) x = (x * 31 + c.charCodeAt(0)) >>> 0; return (x % 4000000) + 1000; };

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'set' || !sender.tab || !sender.url) return;
  (async () => {
    let u, site;
    try { u = new URL(msg.url); site = new URL(sender.url).hostname; } catch { return reply({ ok: false, error: 'bad url' }); }
    if (!/^https?:$/.test(u.protocol) || u.hostname === site) return reply({ ok: false, error: 'not allowed' });
    const req = [];
    for (const [k, v] of Object.entries(msg.headers || {})) {
      if (ALLOWED.includes(k.toLowerCase()) && typeof v === 'string' && v.length < 300) req.push({ header: k.toLowerCase(), operation: 'set', value: v });
    }
    const cors = [
      { header: 'access-control-allow-origin', operation: 'set', value: '*' },
      { header: 'access-control-allow-headers', operation: 'set', value: '*' },
      { header: 'access-control-allow-methods', operation: 'set', value: 'GET,HEAD,OPTIONS' },
      { header: 'access-control-expose-headers', operation: 'set', value: '*' }
    ];
    const build = (reqHeaders) => {
      const action = { type: 'modifyHeaders', responseHeaders: cors };
      if (reqHeaders.length) action.requestHeaders = reqHeaders;   // an empty list makes Chrome refuse the rule
      return {
        id: hostId(u.hostname + '|' + site),
        priority: 1,
        condition: { requestDomains: [u.hostname], initiatorDomains: [site], resourceTypes: ['xmlhttprequest', 'media', 'other'] },
        action
      };
    };
    const put = async (rule) => {
      const drop = [rule.id];
      const i = order.indexOf(rule.id); if (i >= 0) order.splice(i, 1);
      order.push(rule.id);
      while (order.length > MAX_RULES) drop.push(order.shift());
      await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: drop, addRules: [rule] });
    };
    try { await put(build(req)); reply({ ok: true }); }
    catch {
      // User-Agent is refused on some browsers: try again without it (Referer / Origin only)
      try { await put(build(req.filter((h) => h.header !== 'user-agent'))); reply({ ok: true }); }
      catch (e) { reply({ ok: false, error: String(e.message || e) }); }
    }
  })();
  return true;
});

/* ---------------- v1.6: settings, counters, ad blocking, popup closing, JS popup blocking ---------------- */
// master = the big switch at the top of the popup. When it is off, NOTHING below blocks anything (the header helper above keeps working).
// allsites = also protect every other website (default OFF); allow = hostnames left alone in that mode
const DEF = { master: true, adblock: true, popblock: true, jsblock: true, allsites: false, allow: [] };
const getSet = () => chrome.storage.local.get(DEF);
const LEVY_MATCHES = chrome.runtime.getManifest().content_scripts[0].matches;
const LEVY_HOSTS = LEVY_MATCHES.map((m) => new URL(m).hostname);
const isLevyUrl = (u) => { try { return LEVY_HOSTS.includes(new URL(u).hostname); } catch { return false; } };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
let queue = Promise.resolve();                      // one settings change at a time
const change = (fn) => (queue = queue.then(fn, fn).catch(() => {}));

/* ---- counters: all time (storage.local), this browser session + per tab (storage.session) ---- */
const newStats = () => ({ popups: 0, ads: 0, domains: {} });   // domains[name] = { p: popups, a: ads }
const pend = []; let timer = null, fq = Promise.resolve();
const trim = (d) => {
  const k = Object.keys(d); if (k.length <= 400) return;
  k.sort((a, b) => (d[b].p + d[b].a) - (d[a].p + d[a].a)).slice(300).forEach((x) => delete d[x]);
};
const doFlush = async () => {
  if (!pend.length) return;
  const items = pend.splice(0);
  const [a, b] = await Promise.all([chrome.storage.local.get({ stats: newStats() }), chrome.storage.session.get({ sess: newStats(), tabs: {} })]);
  const L = a.stats, S = b.sess, T = b.tabs;
  for (const it of items) {
    if (it.kind === 'reset') { if (it.tabId >= 0) T[it.tabId] = { popups: 0, ads: 0 }; continue; }
    if (it.kind === 'drop') { delete T[it.tabId]; continue; }
    const key = it.kind === 'popup' ? 'popups' : 'ads', dk = it.kind === 'popup' ? 'p' : 'a';
    for (const X of [L, S]) { X[key]++; const e = X.domains[it.domain] || (X.domains[it.domain] = { p: 0, a: 0 }); e[dk]++; }
    if (it.tabId >= 0) { const t = T[it.tabId] || (T[it.tabId] = { popups: 0, ads: 0 }); t[key]++; }
  }
  trim(L.domains); trim(S.domains);
  await Promise.all([chrome.storage.local.set({ stats: L }), chrome.storage.session.set({ sess: S, tabs: T })]);
};
const flushNow = () => (fq = fq.then(doFlush).catch(() => {}));
const enqueue = (it) => { pend.push(it); if (!timer) timer = setTimeout(() => { timer = null; flushNow(); }, 700); };
const record = (kind, domain, tabId) => enqueue({ kind, domain: (domain || '(blank)').slice(0, 100), tabId });

/* ---- ad-domain blocking, only in tabs that show the Levy site ---- */
// One group of session rules (ids AD_BASE...) blocks every domain in the lists, but only for tabs in tabIds.
const AD_BASE = 100000000, CHUNK = 1000;
const AD_TYPES = ['sub_frame', 'script', 'image', 'stylesheet', 'font', 'xmlhttprequest', 'ping', 'media', 'websocket', 'object', 'other'];
let domains = null;
const LISTS = ['adblock_domains.txt', 'adblock_domains_extra.txt'];   // yours + the generated one (the 2nd is optional)
const DOMAIN_OK = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
const readList = async (name) => {
  try {
    const r = await fetch(chrome.runtime.getURL(name));
    if (!r.ok) return [];
    return (await r.text()).split('\n').map((x) => x.trim().toLowerCase()).filter((x) => DOMAIN_OK.test(x));
  } catch { return []; }                          // a missing file is fine
};
const loadDomains = async () => {
  if (domains) return domains;
  const all = new Set();
  for (const name of LISTS) for (const d of await readList(name)) all.add(d);
  domains = [...all];
  return domains;
};
const adRules = async () => (await chrome.declarativeNetRequest.getSessionRules()).filter((r) => r.id >= AD_BASE && r.id < AD_BASE + 100000);
const adCond = async () => ((await adRules())[0] || {}).condition || null;
// extra = null (off) | { tabIds } (Levy tabs only) | { excludedTabIds } or {} (all sites mode)
const setAdRules = async (extra) => {
  const removeRuleIds = (await adRules()).map((r) => r.id);
  if (!extra) return chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds });
  const list = await loadDomains(), addRules = [];
  for (let i = 0; i < list.length; i += CHUNK) {
    addRules.push({ id: AD_BASE + addRules.length, priority: 2, action: { type: 'block' },
      condition: { requestDomains: list.slice(i, i + CHUNK), resourceTypes: AD_TYPES, ...extra } });
  }
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds, addRules });
};
const setAdTabs = (tabIds) => setAdRules(tabIds.length ? { tabIds } : null);
const adTabs = async () => ((await adCond()) || {}).tabIds || [];
const adOn = async () => { const s = await getSet(); return s.master && s.adblock; };
const allowedHost = (host, allow) => allow.some((a) => host === a || host.endsWith('.' + a));
// is this page covered by the blocker? Levy always; any other site only in All sites mode and not on the allowed list
const inScope = async (url) => {
  if (isLevyUrl(url)) return true;
  const s = await getSet();
  return !!(s.master && s.allsites && /^https?:/i.test(url || '') && !allowedHost(hostOf(url), s.allow));
};
// Counting blocked requests: Chrome only reports them to extensions loaded unpacked (the way you install Levy Helper). Skipped elsewhere.
if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    const id = info.rule && info.rule.ruleId;
    if (id >= AD_BASE && id < AD_BASE + 100000) record('ad', hostOf(info.request.url), info.request.tabId);
  });
}
chrome.tabs.onRemoved.addListener((id) => {
  enqueue({ kind: 'drop', tabId: id });
  change(async () => {
    const c = await adCond(); if (!c) return;
    if (c.tabIds && c.tabIds.includes(id)) await setAdTabs(c.tabIds.filter((x) => x !== id));
    else if (c.excludedTabIds && c.excludedTabIds.includes(id)) {
      const r = c.excludedTabIds.filter((x) => x !== id); await setAdRules(r.length ? { excludedTabIds: r } : {});
    }
  });
});
// All sites mode: a tab that goes to / leaves an allowed site is added to / removed from the ad-block exclusions
chrome.tabs.onUpdated.addListener((id, info) => {
  if (!info.url) return;
  change(async () => {
    const s = await getSet(); if (!s.master || !s.allsites) return;
    if (!isLevyUrl(info.url)) enqueue({ kind: 'reset', tabId: id });          // "this tab" starts again on a new page
    if (!s.adblock) return;
    const c = await adCond(), cur = new Set((c && c.excludedTabIds) || []);
    const ex = allowedHost(hostOf(info.url), s.allow);
    if (ex === cur.has(id)) return;
    if (ex) cur.add(id); else cur.delete(id);
    await setAdRules(cur.size ? { excludedTabIds: [...cur] } : {});
  });
});

/* ---- popup blocking, layer 1: popblock.js (window.open etc. inside the video iframes) + popbridge.js (sends the count) ---- */
// popblock.js = strict, only video iframes under the Levy site. popblock_all.js = loose, every other site (All sites mode only).
const JS_SCRIPTS = [
  { id: 'levy-popblock', js: ['popblock.js'], world: 'MAIN' },
  { id: 'levy-popbridge', js: ['popbridge.js'], world: 'ISOLATED' },
  { id: 'levy-popblock-all', js: ['popblock_all.js'], world: 'MAIN', allOnly: true }
];
const allowPatterns = (allow) => allow.flatMap((h) => [`*://${h}/*`, `*://*.${h}/*`]);
const syncJs = async (force) => {
  const s = await getSet(), on = s.master && s.jsblock;
  const want = on ? JS_SCRIPTS.filter((x) => !x.allOnly || s.allsites) : [];
  const have = (await chrome.scripting.getRegisteredContentScripts()).map((x) => x.id).filter((id) => JS_SCRIPTS.some((x) => x.id === id));
  const drop = force ? have : have.filter((id) => !want.some((x) => x.id === id));
  if (drop.length) await chrome.scripting.unregisterContentScripts({ ids: drop });
  const add = want.filter((x) => force || !have.includes(x.id)).map(({ id, js, world, allOnly }) => ({ id, js, world, matches: ['<all_urls>'],
    ...(allOnly ? { excludeMatches: [...LEVY_MATCHES, ...allowPatterns(s.allow)] } : {}),
    allFrames: true, matchAboutBlank: true, matchOriginAsFallback: true, runAt: 'document_start' }));
  if (add.length) await chrome.scripting.registerContentScripts(add);
};

/* ---- popup blocking, layer 2: close a tab that a video iframe inside the Levy tab managed to open ---- */
// (Levy tabs only, on purpose: on other sites a closed tab could be a real login popup.)
// sourceFrameId != 0 = the video server iframe, not the Levy page itself. No sandbox, so servers cannot detect it.
chrome.webNavigation.onCreatedNavigationTarget.addListener(async (d) => {
  try {
    if (!d.sourceFrameId) return;
    const s = await getSet(); if (!(s.master && s.popblock)) return;
    const levy = await chrome.tabs.query({ url: LEVY_MATCHES });
    if (!levy.some((t) => t.id === d.sourceTabId)) return;
    await chrome.tabs.remove(d.tabId);
    record('popup', hostOf(d.url), d.sourceTabId);
  } catch {}
});

/* ---- apply the settings ---- */
const apply = async (force) => {
  const s = await getSet();
  if (s.master && s.adblock) {
    if (s.allsites) {
      const ids = (await chrome.tabs.query({})).filter((t) => t.id >= 0 && t.url && allowedHost(hostOf(t.url), s.allow)).map((t) => t.id);
      await setAdRules(ids.length ? { excludedTabIds: ids } : {});
    } else await setAdTabs((await chrome.tabs.query({ url: LEVY_MATCHES })).map((t) => t.id));
  } else await setAdRules(null);
  await syncJs(force);
};
chrome.runtime.onInstalled.addListener(() => change(() => apply(true)));
chrome.runtime.onStartup.addListener(() => change(() => apply(false)));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const t = msg?.type;
  if (t === 'adblock-attach' && sender.tab) {              // from content.js on every Levy page load
    enqueue({ kind: 'reset', tabId: sender.tab.id });      // "this tab" counter starts again with the page
    change(async () => {
      const s = await getSet(); if (!(s.master && s.adblock) || s.allsites) return;   // all sites mode already covers this tab
      const tabs = await adTabs(); if (!tabs.includes(sender.tab.id)) await setAdTabs([...tabs, sender.tab.id]);
    }).then(async () => reply({ ok: true, on: await adOn() }));
    return true;
  }
  if (t === 'popup-blocked' && sender.tab) {                // from popbridge.js
    inScope(sender.tab.url).then((ok) => { if (ok) record('popup', hostOf(String(msg.url || '')), sender.tab.id); });
    return;
  }
  if (t === 'get-all') {                                   // from popup.js
    (async () => {
      await flushNow();
      const [set, a, b, list] = await Promise.all([getSet(), chrome.storage.local.get({ stats: newStats() }),
        chrome.storage.session.get({ sess: newStats(), tabs: {} }), loadDomains()]);
      reply({ settings: set, all: a.stats, session: b.sess, tab: b.tabs[msg.tabId] || { popups: 0, ads: 0 },
        adCount: list.length, version: chrome.runtime.getManifest().version });
    })();
    return true;
  }
  if (t === 'set-settings') {
    const p = msg.patch || {}, patch = {};
    for (const k of ['master', 'adblock', 'popblock', 'jsblock', 'allsites']) if (typeof p[k] === 'boolean') patch[k] = p[k];
    if (Array.isArray(p.allow)) patch.allow = [...new Set(p.allow.filter((x) => typeof x === 'string' && DOMAIN_OK.test(x)))].slice(0, 200);
    change(async () => { await chrome.storage.local.set(patch); await apply('allow' in patch || 'allsites' in patch); }).then(() => reply({ ok: true }));
    return true;
  }
  if (t === 'reset-stats') {
    pend.splice(0);
    fq = fq.then(async () => { await chrome.storage.local.set({ stats: newStats() }); await chrome.storage.session.set({ sess: newStats(), tabs: {} }); }).catch(() => {});
    fq.then(() => reply({ ok: true }));
    return true;
  }
});