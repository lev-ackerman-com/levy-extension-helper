const $ = (id) => document.getElementById(id);
const fmt = (n) => (n || 0).toLocaleString();
const send = (m) => new Promise((res) => chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r); }));
const LEVY_HOSTS = chrome.runtime.getManifest().content_scripts[0].matches.map((m) => new URL(m).hostname);
let tabId = -1, tabHost = '', tabUrl = '', curAllow = [];
const allowedHost = (h, allow) => allow.some((a) => h === a || h.endsWith('.' + a));

const render = (r) => {
  const s = r.settings, on = s.master;
  $('ver').textContent = 'v' + r.version;
  $('master').checked = on;
  $('banner').className = 'banner ' + (on ? 'on' : 'off');
  $('banner').textContent = on ? (s.allsites ? 'PROTECTION ACTIVE · ALL SITES' : 'PROTECTION ACTIVE') : 'PROTECTION DISABLED';
  curAllow = s.allow || [];
  $('p-session').textContent = fmt(r.session.popups); $('p-tab').textContent = fmt(r.tab.popups); $('p-all').textContent = fmt(r.all.popups);
  $('a-session').textContent = fmt(r.session.ads); $('a-tab').textContent = fmt(r.tab.ads); $('a-all').textContent = fmt(r.all.ads);

  const levy = LEVY_HOSTS.includes(tabHost), web = /^https?:/i.test(tabUrl), host = tabHost.replace(/^www\./, '');
  const allowed = web && allowedHost(host, curAllow), covered = levy || (s.allsites && web && !allowed);
  $('host').textContent = tabHost || 'No page';
  $('dot').className = 'dot ' + (on && covered ? 'on' : (levy || (s.allsites && web)) ? 'off' : '');
  $('hoststate').textContent = levy ? (on ? 'Levy tab, protected' : 'Levy tab, protection paused')
    : (s.allsites && web) ? (allowed ? 'Allowed, left alone' : on ? 'All sites mode, protected' : 'Protection paused')
    : 'Not a Levy tab, left alone';
  $('allowbtn').hidden = !(on && s.allsites && web && !levy);
  $('allowbtn').textContent = allowed ? 'Allowed ✓' : 'Allow site';
  $('allowbtn').title = allowed ? 'Click to protect this site again' : 'Stop blocking on this site';
  $('s-allsites').checked = !!s.allsites;
  const al = $('allowlist'); al.textContent = ''; al.hidden = !curAllow.length;
  for (const h of curAllow) {
    const li = document.createElement('li'), n = document.createElement('span'), x = document.createElement('button');
    n.className = 'n'; n.textContent = h + ' (allowed)'; x.className = 'x'; x.textContent = '✕'; x.title = 'Remove';
    x.onclick = () => patch({ allow: curAllow.filter((a) => a !== h) });
    li.append(n, x); al.append(li);
  }

  for (const k of ['adblock', 'jsblock', 'popblock']) $('s-' + k).checked = s[k];
  $('settings').classList.toggle('paused', !on);
  $('adhint').textContent = `Blocks ${fmt(r.adCount)} known Ad domains`;

  const rows = Object.entries(r.all.domains).sort((a, b) => (b[1].p + b[1].a) - (a[1].p + a[1].a));
  $('uniq').textContent = rows.length ? fmt(rows.length) + ' unique' : '';
  const ul = $('list'); ul.textContent = '';
  if (!rows.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Nothing blocked yet'; ul.append(li); }
  for (const [name, v] of rows.slice(0, 12)) {
    const li = document.createElement('li'), n = document.createElement('span'), c = document.createElement('span');
    n.className = 'n'; n.textContent = name; n.title = name;
    c.className = 'c'; c.textContent = fmt(v.p + v.a);
    li.append(n);
    if (v.p) { const t = document.createElement('span'); t.className = 'chip'; t.textContent = 'popup'; li.append(t); }
    if (v.a) { const t = document.createElement('span'); t.className = 'chip a'; t.textContent = 'ad'; li.append(t); }
    li.append(c); ul.append(li);
  }
};
const refresh = async () => { const r = await send({ type: 'get-all', tabId }); if (r) render(r); };
const patch = async (p) => { await send({ type: 'set-settings', patch: p }); refresh(); };

$('master').onchange = (e) => patch({ master: e.target.checked });
for (const k of ['adblock', 'jsblock', 'popblock']) $('s-' + k).onchange = (e) => patch({ [k]: e.target.checked });
$('s-allsites').onchange = (e) => {
  if (e.target.checked && !confirm('Warning: this blocks popups and ads on EVERY website you open, not just Levy.\n\nIt can break logins, payments and some pages. You can press "Allow site" on any page that breaks.\n\nTurn on All sites mode?')) { e.target.checked = false; return; }
  patch({ allsites: e.target.checked });
};
$('allowbtn').onclick = () => {
  const host = tabHost.replace(/^www\./, '');
  patch({ allow: allowedHost(host, curAllow) ? curAllow.filter((a) => !(host === a || host.endsWith('.' + a))) : [...curAllow, host] });
};
$('reset').onclick = async () => { await send({ type: 'reset-stats' }); refresh(); };
document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  $('home').hidden = b.dataset.view !== 'home'; $('settings').hidden = b.dataset.view !== 'settings';
});

(async () => {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = t?.id ?? -1;
  tabUrl = t?.url || '';
  try { tabHost = new URL(tabUrl).hostname; } catch {}
  refresh();
  setInterval(refresh, 1000);                       // live counters while the popup is open
})();