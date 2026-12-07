// Dashboard: Overview, Inbox, Contacts, Campaigns, Numbers, Templates, Settings. Markup and class names follow SendON v2
// (legacy/public), so its style.css draws everything; data comes from store.js.
import * as S from './store.js';

const { esc, fmtText, artHtml } = S;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const icon = (name, size = 18) => window.LA.icon(name, size);
const TABS = ['overview', 'inbox', 'contacts', 'campaigns', 'numbers', 'templates', 'settings'];
const ui = { tab: 'overview', chat: null, ibFilter: 'all', ibQ: '', ctQ: '', ctOpen: null, sig: '' };

// ---------- small shared bits (same markup as SendON) ----------
const toggleHtml = ({ checked, attrs = '', size = '' }) =>
  `<span class="toggle ${size}"><input type="checkbox" ${checked ? 'checked' : ''} ${attrs} /><span class="track"><span class="lbl on">ON</span><span class="lbl off">OFF</span><span class="knob"></span></span></span>`;
const emptyState = ({ icon: ic, title, text, actions = '' }) =>
  `<div class="empty"><div class="empty-ico">${icon(ic, 28)}</div><h3>${title}</h3><p>${text}</p>${actions ? `<div class="row tight">${actions}</div>` : ''}</div>`;
const emptyMini = (ic, html) => `<div class="empty-mini"><span class="ico">${icon(ic, 18)}</span><span>${html}</span></div>`;
const hash = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const initials = (c) => { const p = (c.name || '').trim().split(/\s+/).filter(Boolean); return p.length ? esc((p[0][0] + (p[1]?.[0] || '')).toUpperCase()) : '?'; };
const avatar = (c, cls = '') => `<span class="ct-av ${cls}" style="--av:var(--file-${(hash(c.name || c.phone) % 6) + 1})">${initials(c)}</span>`;
const previewHtml = (m) => { const ic = m?.header?.kind === 'image' ? 'image' : m?.header?.kind === 'doc' ? 'file-text' : m?.list ? 'list' : null; const t = S.preview(m).replace(/^(📷|📄) /, ''); return `<span class="ib-pv">${ic ? icon(ic, 15) : ''}<span class="ib-pv-t">${esc(t)}</span></span>`; };
const ibAv = (c, cls = '') => `<span class="ib-av ${cls}" style="--av-h:${hash(c.phone) % 360}">${initials(c)}</span>`;
function relTime(ms) {
  const diff = ms - S.simNow(), abs = Math.abs(diff);
  const unit = abs < 3600e3 ? ['minute', 60e3] : abs < 86400e3 ? ['hour', 3600e3] : ['day', 86400e3];
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(diff / unit[1]), unit[0]);
}
function ticks(status) {
  const double = status === 'delivered' || status === 'read';
  return `<svg class="ib-tick ${status === 'read' ? 'read' : ''}" viewBox="0 0 18 11" width="17" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${double ? '<path d="M1 5.8 4.2 9 11 1.8"/><path d="M7.6 8.4 8.2 9 15 1.8"/>' : '<path d="M3 5.8 6.2 9 13 1.8"/>'}</svg>`;
}
function toast(msg, type = '', title = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `${icon(type === 'error' ? 'badge-alert' : 'circle-check', 16)}<div class="toast-text">${title ? `<b>${esc(title)}</b>` : ''}<span>${esc(msg)}</span></div><button type="button" class="toast-x" aria-label="Dismiss">${icon('x', 14)}</button>`;
  $('#toasts').append(el);
  const go = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.querySelector('.toast-x').onclick = go;
  setTimeout(go, 3800);
}
function openModal(title, html, cls = '') {
  $('#modalTitle').textContent = title;
  $('#modal .modal-box').className = 'modal-box ' + cls;
  $('#modalBody').innerHTML = html;
  $('#modal').classList.remove('hidden');
  return $('#modalBody');
}
const closeModal = () => $('#modal').classList.add('hidden');
$('#modalClose').onclick = closeModal;
$('#modal').addEventListener('mousedown', (e) => e.target.id === 'modal' && closeModal());
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal());

// How a contact's bot messages stand right now.
function msgState(c) {
  if (!c.activeFrom) return { cls: '', label: 'Off' };
  const st = S.optAt(c, S.simNow());
  if (st === 'stopped') return { cls: 'failed', label: 'Stopped by customer' };
  if (st === 'paused') return { cls: 'stopped', label: 'Paused by customer' };
  return { cls: 'delivered', label: `On since ${S.fmtDate(S.fromYmd(c.activeFrom), { day: 'numeric', month: 'short' })}` };
}

// ---------- WhatsApp message in SendON's chat bubble ----------
function bubbleInner(m, meta = '') {
  let h = '';
  if (m.header?.kind === 'image') h += artHtml(m.header.art);
  if (m.header?.kind === 'doc') h += `<a class="media media-doc" href="#" onclick="return false">${icon('file-text', 22)}<span>${esc(m.header.name)}</span><small>${esc(m.header.size)} · PDF</small></a>`;
  h += `<div>${fmtText(m.body)}</div>`;
  if (m.footer) h += `<div class="ftr">${esc(m.footer)}</div>`;
  h += meta;
  const btns = [...(m.buttons || []).map((b) => `<div>${icon(b.type === 'phone' ? 'phone' : b.type === 'url' ? 'external-link' : 'reply', 16)}${esc(b.text)}</div>`), ...(m.list ? [`<div>${icon('list', 16)}${esc(m.list.button)}</div>`] : [])];
  if (btns.length) h += `<div class="btns">${btns.join('')}</div>`;
  return h;
}
function msgHtml(c, m) {
  const meta = `${S.fmtTime(m.ts)}${m.dir === 'out' ? ticks(S.status(c, m)) : ''}`;
  let h = '';
  if (m.kind === 'tpl') h += `<div class="ib-label">${icon('send', 11)}${m.camp ? `Campaign · ${esc(m.campName)}` : `${m.sched ? 'Automatic' : 'Template'} · ${esc(m.tpl)}`}</div>`;
  else if (m.bot) h += `<div class="ib-label ib-auto">${icon('zap', 11)}Bot reply</div>`;
  if (m.kind === 'tpl' || m.buttons || m.list) return h + `<div class="bubble">${bubbleInner(m, `<span class="ib-meta static">${meta}</span>`)}</div>`;
  if (m.quote) {
    const q = S.byId(c, m.quote);
    h += `<div class="ib-quote"><b>${q?.dir === 'in' ? esc(c.name) : 'You'}</b><span>${esc(S.preview(q) || 'Message')}</span></div>`;
  }
  return h + `<div class="ib-text">${fmtText(m.body)}<span class="ib-spacer ${m.dir}"></span></div><span class="ib-meta">${meta}</span>`;
}

// ---------- routing ----------
function showTab(tab, push = true) {
  if (!TABS.includes(tab)) tab = 'overview';
  ui.tab = tab;
  $$('main > .tab').forEach((s) => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
  $$('.side-nav button[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#mbarTitle').textContent = tab[0].toUpperCase() + tab.slice(1);
  document.body.classList.toggle('inbox-open', tab === 'inbox');
  setMini(tab === 'inbox' || localStorage.getItem('navCollapsed') === '1');
  if (push && location.pathname !== '/' + tab) history.pushState({}, '', '/' + tab);
  document.body.classList.remove('drawer-open');
  render(true);
}
function setMini(mini) {
  document.body.classList.toggle('nav-mini', mini);
  $('#navToggle').setAttribute('aria-expanded', String(!mini));
}
$('#navToggle').onclick = () => {
  const mini = !document.body.classList.contains('nav-mini');
  if (ui.tab !== 'inbox') localStorage.setItem('navCollapsed', mini ? '1' : '0');
  setMini(mini);
};
$('#drawerOpen').onclick = () => document.body.classList.toggle('drawer-open');
$('#drawerScrim').onclick = () => document.body.classList.remove('drawer-open');
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (t) { e.preventDefault(); if (t.dataset.tab === 'campaigns') CP.open = null; showTab(t.dataset.tab); return; }
  const g = e.target.closest('[data-goto]');
  if (g) { e.preventDefault(); showTab(g.dataset.goto); }
  const add = e.target.closest('[data-act="add"]');
  if (add) { e.preventDefault(); addCustomerModal(); }
  const chat = e.target.closest('[data-chat]');
  if (chat) { e.preventDefault(); ui.chat = chat.dataset.chat; showTab('inbox'); }
});
window.addEventListener('popstate', () => showTab(location.pathname.slice(1), false));

// ---------- the demo clock (banner) ----------
function renderClock() {
  const now = S.simNow();
  $('#clockNow').textContent = new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  // the time list: half-hour slots plus the current minute; times before the real now can't be picked
  const cur = new Date(now), curT = `${String(cur.getHours()).padStart(2, '0')}:${String(cur.getMinutes()).padStart(2, '0')}`;
  const key = S.midnight(now) + curT + (Date.now() - Date.now() % 60000);
  const sel = $('#clockTime');
  if (sel.dataset.key !== key && !(document.querySelector('.ss-pop') && document.activeElement === sel)) {
    sel.dataset.key = key;
    const day = S.midnight(now), slots = Array.from({ length: 33 }, (_, i) => { const m = 360 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
    sel.innerHTML = [...new Set([...slots, curT])].sort().map((t) => { const [h, m] = t.split(':').map(Number); const past = t !== curT && day + h * 3600000 + m * 60000 < Date.now() - 60000;
      return `<option value="${t}" ${t === curT ? 'selected' : ''} ${past ? 'disabled' : ''}>${esc(S.fmtTime(day + h * 3600000 + m * 60000))}</option>`; }).join('');
  }
  $('#clockReset').classList.toggle('hidden', Math.abs(S.settings().clockOffset) < 60000);
}
$('#clockNext').onclick = () => { S.skipToNextMorning(); toast('Moved to tomorrow 9:30 AM. Today\'s greeting has gone out.', '', 'Next day'); };
const clockAt = () => new Date(S.simNow()).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
$('#clockDate').onclick = (e) => window.DatePick.open(e.currentTarget, {
  value: new Date(S.midnight(S.simNow())), min: new Date(S.midnight(Date.now())), today: new Date(S.midnight(Date.now())), title: 'Jump to a day',
  onPick: (d) => { S.jumpTo(d.getTime()); toast(S.midnight(d.getTime()) <= S.midnight(Date.now()) ? 'The demo clock is back to now.' : `Moved to ${clockAt()}. That morning's messages have gone out.`, '', 'Demo date'); },
});
$('#clockTime').onchange = (e) => { S.setTimeOfDay(e.target.value); toast(`Moved to ${clockAt()}.`, '', 'Demo time'); };
$('#clockReset').onclick = () => { S.resetClock(); toast('The demo clock is back to now.'); };

// SendON's fitHead: a header's toolbar sits beside the title while it fits, else it moves to its own row below.
function fitHead(h) {
  const bar = h.querySelector(':scope > .in-head');
  if (!bar || !h.offsetParent) return;
  h.classList.remove('tools-below');
  const kids = [...bar.children].filter((k) => k.getClientRects().length);
  const cs = getComputedStyle(h), gap = parseFloat(cs.columnGap) || 0, bgap = parseFloat(getComputedStyle(bar).columnGap) || 0;
  const need = kids.reduce((a, k) => a + (k.classList.contains('search-wrap') ? 210 : k.scrollWidth), 0) + bgap * (kids.length - 1);
  const acts = h.lastElementChild !== bar ? h.lastElementChild : null;
  const avail = h.clientWidth - h.firstElementChild.scrollWidth - (acts ? acts.offsetWidth + gap : 0) - gap;
  h.classList.toggle('tools-below', need > avail);
}
const fitHeads = () => $$('main > .tab:not(.hidden) .section-head.has-tools').forEach(fitHead);
window.addEventListener('resize', fitHeads);

// ---------- render loop: redraw when data or the clock changes what's on screen ----------
function signature() {
  const s = S.getState();
  return JSON.stringify([ui.tab, ui.chat, ui.ctOpen, CP.open, ['inbox', 'campaigns'].includes(ui.tab) ? Math.floor(S.simNow() / 60000) : 0, s.settings, (s.campaigns || []).map((k) => k.id + k.ts + k.name + k.ids.length), ui.tab === 'campaigns' ? S.campaigns().map((k) => S.campaignStatus(k) + JSON.stringify(S.campaignStats(k))) : 0, CP.show, CP.msgOpen, s.contacts.map((c) => [c.id, c.name, c.phone, c.vehicle, c.reg, c.boughtOn, JSON.stringify(c.more || []), (c.prefLog || []).length, c.branch, c.activeFrom, c.needsYou, c.opt.length, S.thread(c).map((m) => m.id + S.status(c, m)).join('').length, S.thread(c).length, S.unread(c)])]);
}
function render(force = false) {
  renderClock();
  const sig = signature();
  if (!force && sig === ui.sig) return;
  ui.sig = sig;
  const total = S.contacts().reduce((n, c) => n + S.unread(c), 0);
  $('#inboxBadge').textContent = total;
  $('#inboxBadge').classList.toggle('hidden', !total);
  ({ overview: renderOverview, inbox: renderInbox, contacts: renderContacts, campaigns: renderCampaigns, numbers: renderNumbers, templates: renderTemplates, settings: renderSettings })[ui.tab]();
  fitHeads();
}
S.onChange(() => render());
setInterval(() => render(), 1000);

// ---------- Overview (SendON's layout: filters, KPI tiles with area charts, chart, where they ended up, number health, upcoming) ----------
const OV = { range: Number(localStorage.getItem('vm-ov-range')) || 14, kind: localStorage.getItem('vm-ov-kind') || '', metric: localStorage.getItem('vm-ov-metric') || 'sent' };
const KINDS = { '': 'All messages', welcome_branch: 'Welcome', daily_greeting: 'Daily greetings', service: 'Service reminders', campaign: 'Campaigns', bot: 'Bot replies', staff: 'Team replies' };
const METRICS = {
  sent: { label: 'Messages sent', short: 'Sent', icon: 'send', kind: 'count' },
  deliveryRate: { label: 'Delivery rate', short: 'Delivery rate', icon: 'check-check', kind: 'rate', num: 'delivered', den: 'sent' },
  readRate: { label: 'Read rate', short: 'Read rate', icon: 'eye', kind: 'rate', num: 'read', den: 'delivered' },
  replies: { label: 'Customer replies', short: 'Replies', icon: 'message-circle', kind: 'count' },
};
const kindOf = (m) => (m.by === 'staff' ? 'staff' : m.bot ? 'bot' : m.camp ? 'campaign' : (m.tpl || '').startsWith('service') ? 'service' : m.tpl || '');
const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const rateOf = (b, m) => (b[m.den] ? (100 * b[m.num]) / b[m.den] : null);
const valueOf = (key, b) => (METRICS[key].kind === 'count' ? b[key] : rateOf(b, METRICS[key]));
const waMark = (kind) => {
  const tick = (two, cls = '') => `<svg class="cd-tick ${cls}" viewBox="0 0 16 11" width="15" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${two ? 'M1 5.8 4.2 9 11 1.8M7.6 8.4l.6.6L15 1.8' : 'M1 5.8 4.2 9 11 1.8'}"/></svg>`;
  return `<span class="wa-mk">${{ sent: tick(false), delivered: tick(true), read: tick(true, 'blue') }[kind] || ''}</span>`;
};
// A smooth line through the points (what d3's monotone curve draws in SendON).
function smooth(pts) {
  if (pts.length < 2) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], mx = (x1 - x0) / 2.2;
    d += ` C${x0 + mx},${y0} ${x1 - mx},${y1} ${x1},${y1}`;
  }
  return d;
}
function stats(range) {
  const now = S.simNow(), today = S.midnight(now);
  const msgs = S.contacts().flatMap((c) => S.thread(c).map((m) => ({ c, m, st: S.status(c, m) })));
  const pick = (x) => !OV.kind || kindOf(x.m) === OV.kind;
  const bucket = (from, to) => {
    const out = msgs.filter((x) => x.m.dir === 'out' && x.m.ts >= from && x.m.ts < to && pick(x));
    const b = { sent: out.length, delivered: out.filter((x) => x.st !== 'sent').length, read: out.filter((x) => x.st === 'read').length };
    b.replies = msgs.filter((x) => x.m.dir === 'in' && x.m.ts >= from && x.m.ts < to).length;
    return b;
  };
  const days = Array.from({ length: range }, (_, i) => today - (range - 1 - i) * S.DAY);
  const bs = days.map((d) => ({ d, label: d === today ? 'Today' : S.fmtDate(d, { day: 'numeric', month: 'short' }), ...bucket(d, d + S.DAY) }));
  const start = days[0];
  return { bs, total: bucket(start, today + S.DAY), prev: bucket(start - range * S.DAY, start) };
}
function deltaChip(cur, prev, rate) {
  if (cur == null || prev == null || (!rate && !prev)) return `<span class="delta-chip">${!cur && !prev ? 'No change' : 'New this period'}</span>`;
  const diff = rate ? cur - prev : ((cur - prev) / prev) * 100;
  if (Math.abs(diff) < 0.5) return `<span class="delta-chip">${rate ? '±0.0 pts' : '0%'}</span>`;
  const up = diff > 0;
  return `<span class="delta-chip ${up ? 'good' : 'bad'}">${icon(up ? 'trending-up' : 'trending-down', 13)}${up ? '+' : '−'}${rate ? fmt1(Math.abs(diff)) + ' pts' : Math.round(Math.abs(diff)) + '%'}</span>`;
}
function areaTile(bs, key) {
  const VW = 300, VH = 78, TOP = 10, BOT = 4;
  const vals = bs.map((b) => valueOf(key, b));
  const present = vals.filter((v) => v != null);
  if (!present.length) return '<div class="kpi-empty">No data in this period</div>';
  let lo = 0, hi = Math.max(...present, 1);
  if (METRICS[key].kind === 'rate') { lo = Math.max(0, Math.min(...present) - 6); hi = Math.min(100, Math.max(...present) + 3); if (hi - lo < 8) lo = Math.max(0, hi - 8); }
  const n = vals.length;
  const xAt = (i) => (n === 1 ? VW / 2 : (i / (n - 1)) * (VW - 9));
  const yAt = (v) => VH - BOT - ((v - lo) / (hi - lo || 1)) * (VH - TOP - BOT);
  const pts = vals.map((v, i) => (v == null ? null : [xAt(i), yAt(v)])).filter(Boolean);
  const line = smooth(pts);
  const area = `${line} L${pts.at(-1)[0]},${VH} L${pts[0][0]},${VH} Z`;
  const last = pts.at(-1);
  const labels = [0, Math.round((n - 1) / 2), n - 1];
  return `<div class="kpi-area" data-key="${key}">
    <svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="kv-${key}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--chart)" stop-opacity="0.22"/><stop offset="1" stop-color="var(--chart)" stop-opacity="0"/></linearGradient></defs>
      <path class="ka-fill" d="${area}" fill="url(#kv-${key})"/>
      <path class="ka-line" d="${line}" stroke="var(--chart)" vector-effect="non-scaling-stroke"/>
    </svg>
    <i class="ka-now" style="left:${(last[0] / VW) * 100}%;top:${(last[1] / VH) * 100}%"></i>
  </div>
  <div class="ka-x">${labels.map((i) => `<span class="${i === n - 1 ? 'now' : ''}" style="left:${(xAt(i) / VW) * 100}%">${esc(bs[i].label)}</span>`).join('')}</div>`;
}
function chartSvg(bs, key) {
  const W = 640, H = 200, padL = 28, m = METRICS[key];
  const stacked = key === 'sent';
  const vals = bs.map((b) => valueOf(key, b) ?? 0);
  const max = m.kind === 'rate' ? 100 : Math.max(2, ...vals);
  const step = (W - padL) / bs.length, bw = Math.min(30, step * 0.62);
  const y = (v) => H - (v / max) * (H - 8);
  const ticks = m.kind === 'rate' ? [0, 50, 100] : [0, Math.round(max / 2), max];
  const every = Math.ceil(bs.length / 7);
  return `<svg class="fl-svg" viewBox="0 0 ${W} ${H + 26}" preserveAspectRatio="none">
    <g class="grid">${ticks.map((t) => `<line x1="${padL}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`).join('')}</g>
    ${ticks.map((t) => `<text class="tick" x="${padL - 8}" text-anchor="end" y="${y(t) + 4}">${t}${m.kind === 'rate' ? '%' : ''}</text>`).join('')}
    ${bs.map((b, i) => {
      const x = padL + i * step + (step - bw) / 2;
      const title = `<title>${esc(b.label)}: ${m.kind === 'rate' ? (valueOf(key, b) == null ? 'no messages' : fmt1(valueOf(key, b)) + '%') : vals[i]}</title>`;
      let bars;
      if (stacked && b.sent) {
        const parts = [['read', b.read], ['delivered', b.delivered - b.read], ['sent', b.sent - b.delivered]].filter(([, v]) => v);
        let top = H;
        bars = parts.map(([k, v], j) => { const h = (v / max) * (H - 8); top -= h; return `<rect data-sw="${k}" x="${x}" y="${top}" width="${bw}" height="${Math.max(1, h - (j < parts.length - 1 ? 1.5 : 0))}" rx="2.5">${title}</rect>`; }).join('');
      } else {
        const h = Math.max(vals[i] ? 2 : 0, (vals[i] / max) * (H - 8));
        bars = vals[i] ? `<rect class="bar" x="${x}" y="${H - h}" width="${bw}" height="${h}" rx="2.5">${title}</rect>` : `<rect class="bar zero" x="${x}" y="${H - 2}" width="${bw}" height="2" rx="1"/>`;
      }
      return `<g class="fl-col">${bars}${i % every === (bs.length - 1) % every ? `<text class="tick" text-anchor="middle" x="${x + bw / 2}" y="${H + 20}">${esc(b.label)}</text>` : ''}</g>`;
    }).join('')}
  </svg>`;
}
function funnelHtml(t) {
  if (!t.sent) return emptyMini('send', 'No messages in this period yet.');
  const parts = [['read', 'Read', t.read, 'Opened (blue ticks)'], ['delivered', 'Delivered', t.delivered - t.read, 'On their phone, not opened yet'], ['sent', 'Sent', t.sent - t.delivered, 'Accepted, phone not reached yet']].filter(([, , n]) => n > 0);
  const pct = (n) => Math.round((100 * n) / t.sent) + '%';
  const r = (i) => { const a = i === 0 ? 6 : 2, z = i === parts.length - 1 ? 6 : 2; return `${a}px ${z}px ${z}px ${a}px`; };
  return `<div class="fs"><div class="fl-figure"><b class="fl-num cx-num">${t.sent.toLocaleString()}</b><span class="fl-of">messages tried</span></div>
    <div class="cx-bar fs-bar">${parts.map(([k, , n], i) => `<i class="cx-seg" data-kind="${k}" data-sw="${k}" style="flex-grow:${n};border-radius:${r(i)}"></i>`).join('')}</div>
    <div class="fs-rows">${parts.map(([k, l, n, what]) => `<div class="fs-row" data-kind="${k}"><i class="cx-sw" data-sw="${k}"></i>${waMark(k)}<span class="fs-l"><b>${l}</b><small>${what}</small></span><span class="fs-n"><b>${n.toLocaleString()}</b><small>${pct(n)}</small></span></div>`).join('')}</div></div>`;
}

function renderOverview() {
  const st = stats(OV.range);
  const t = st.total, p = st.prev;
  const cs = S.contacts();
  const now = S.simNow(), today = S.midnight(now);
  const active = cs.filter((c) => c.activeFrom && S.optAt(c, now) === 'active');
  const ups = active.flatMap((c) => { const d = S.serviceDates(c); return [[1, d.s1], [2, d.s2]].filter(([, due]) => due >= today).map(([k, due]) => ({ c, k, due })); }).sort((a, b) => a.due - b.due);
  const needs = cs.filter((c) => c.needsYou);
  const allOut = cs.flatMap((c) => S.thread(c).filter((m) => m.dir === 'out').map((m) => S.status(c, m)));
  const caption = {
    sent: `${fmt1(t.sent / OV.range)} a day on average`,
    deliveryRate: `${t.delivered} of ${t.sent} sent`,
    readRate: `${t.read} of ${t.delivered} delivered`,
    replies: `from ${new Set(cs.filter((c) => S.thread(c).some((m) => m.dir === 'in' && m.ts >= today - (OV.range - 1) * S.DAY)).map((c) => c.id)).size} customers`,
  };
  const kpis = Object.entries(METRICS).map(([key, m]) => {
    const rate = m.kind === 'rate';
    const cur = rate ? rateOf(t, m) : t[key], prev = rate ? rateOf(p, m) : p[key];
    const value = cur == null ? '—' : rate ? `${fmt1(cur)}<small>%</small>` : cur.toLocaleString();
    return `<div class="kpi ${OV.metric === key ? 'on' : ''}" data-metric="${key}" role="button" tabindex="0" aria-pressed="${OV.metric === key}" title="Show ${m.label.toLowerCase()} in the chart">
      <div class="kpi-top"><div class="kpi-label"><span class="kpi-icon">${icon(m.icon, 15)}</span>${m.label}</div><span title="Compared with the previous ${OV.range} days">${deltaChip(cur, prev, rate)}</span></div>
      <div class="kpi-value">${value}</div><div class="kpi-caption">${caption[key]}</div>
      <div class="kpi-viz">${areaTile(st.bs, key)}</div></div>`;
  }).join('');
  const m = METRICS[OV.metric];
  const legend = OV.metric === 'sent'
    ? [['read', 'Read', t.read], ['delivered', 'Delivered', t.delivered - t.read], ['sent', 'Sent', t.sent - t.delivered]].filter(([, , n]) => n).map(([k, l, n]) => `<span class="fl-li"><i class="cx-sw" data-sw="${k}"></i>${waMark(k)}${l} <b>(${n})</b></span>`).join('')
    : `<span class="fl-li">${esc(m.short)}: <b>${OV.metric === 'replies' ? t.replies : rateOf(t, m) == null ? '—' : fmt1(rateOf(t, m)) + '%'}</b></span>`;

  $('#tab-overview').innerHTML = `
    <div class="section-head has-tools">
      <div><h1>Overview</h1></div>
      <div class="in-head filter-bar">
        <label class="inline"><select id="ovRange" title="The period shown">${[7, 14, 30].map((d) => `<option value="${d}" ${OV.range === d ? 'selected' : ''}>Last ${d} days</option>`).join('')}</select></label>
        <label class="inline"><select id="ovKind" title="Which messages">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${OV.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <div class="row tight"><button class="btn primary" data-act="add">${icon('plus', 16)}Add customer</button></div>
    </div>
    <div class="kpis" id="kpis">${kpis}</div>
    <div class="grid-ov">
      <div class="card chart-card">
        <div class="card-head">
          <div><h2>${icon('chart-column-increasing', 18)}${esc(m.label)}</h2><p class="sub">Per day, last ${OV.range} days${OV.kind ? ' · ' + esc(KINDS[OV.kind].toLowerCase()) : ''}</p></div>
          <div class="chart-ctl"><div class="seg seg-metric" id="metricSeg">${Object.entries(METRICS).map(([k, x]) => `<button data-metric="${k}" class="${OV.metric === k ? 'active' : ''}">${x.short}</button>`).join('')}</div></div>
        </div>
        <div class="chart">${chartSvg(st.bs, OV.metric)}</div>
        <div class="fl-legend">${legend}</div>
      </div>
      <div class="card la-host funnel-card">
        <div class="card-head"><div><h2>${icon('split', 18)}Where they ended up</h2><p class="sub">Where messages ended up · last ${OV.range} days</p></div></div>
        ${funnelHtml(t)}
      </div>
    </div>
    <div class="grid-ov">
      <div class="card">
        <div class="card-head"><div><h2>${icon('phone', 18)}Number health</h2><p class="sub">People reached in 24h vs Meta's limit</p></div><a href="#" class="btn quiet sm" data-goto="numbers">${icon('settings', 15)}Manage numbers</a></div>
        <div class="health-row">
          <div><div class="health-name"><span>${S.BUSINESS.label}</span><i class="q-dot GREEN" title="Quality: High"></i></div><div class="health-phone">${S.BUSINESS.phone}</div></div>
          <div class="health-meter"><div class="meter"><span style="width:${Math.max(1, (active.length / 1000) * 100)}%"></span></div><div class="meter-label"><span><b>${active.length}</b> / 1,000 people</span></div></div>
          <div class="health-total"><b>${allOut.length.toLocaleString()}</b>sent · ${allOut.length ? Math.round((100 * allOut.filter((s) => s !== 'sent').length) / allOut.length) : 0}% delivered</div>
        </div>
        <p class="sub health-cap">Each customer gets at most <b>2 automatic messages a day</b>, between 9 AM and 8 PM.</p>
      </div>
      <div class="card la-host">
        <h2>${icon('calendar-days', 18)}Upcoming</h2>
        ${ups.length ? `<div class="mini">${ups.slice(0, 4).map((u) => `<div class="mini-item up-item" data-open-contact="${u.c.id}">
          <div class="when-chip"><b>${new Date(u.due).getDate()}</b><small>${new Date(u.due).toLocaleDateString('en-IN', { month: 'short' })}</small></div>
          <div class="mini-title">${u.k === 1 ? '1st' : '2nd'} free service · ${esc(u.c.name)}</div>
          <div class="mini-meta">${esc(u.c.vehicle)} · reminder ${S.settings().remindBefore} days before</div>
          <div class="mini-right"><b>${u.due < today + S.DAY ? 'today' : relTime(u.due + 10 * 3600e3)}</b></div>
        </div>`).join('')}</div>` : emptyMini('calendar', 'No free services coming up. <b>Add a customer</b> to start.')}
      </div>
    </div>
    <div class="card ov-recent">
      <div class="card-head" style="margin-bottom:10px"><h2>${icon('history', 18)}Customers waiting for you</h2><a href="#" class="btn quiet sm" data-goto="inbox">View all${icon('arrow-right', 15)}</a></div>
      ${needs.length ? `<div class="mini">${needs.map((c) => { const last = S.thread(c).filter((x) => x.dir === 'in').pop(); return `<div class="mini-item" data-chat="${c.id}">
        <div class="mini-title">${esc(c.name)} <span class="ib-flag need">Needs you</span></div>
        <div class="mini-right"><b>${last ? relTime(last.ts) : ''}</b></div>
        <div class="mini-meta">${esc(S.preview(last) || '')}</div></div>`; }).join('')}</div>` : emptyMini('circle-check', 'Nobody is waiting. The bot is handling every chat.')}
    </div>`;
  const sec = $('#tab-overview');
  $('#ovRange', sec).onchange = (e) => { OV.range = Number(e.target.value); localStorage.setItem('vm-ov-range', OV.range); render(true); };
  $('#ovKind', sec).onchange = (e) => { OV.kind = e.target.value; localStorage.setItem('vm-ov-kind', OV.kind); render(true); };
  $$('[data-metric]', sec).forEach((el) => (el.onclick = () => { OV.metric = el.dataset.metric; localStorage.setItem('vm-ov-metric', OV.metric); render(true); }));
  $$('[data-open-contact]', sec).forEach((el) => (el.onclick = () => { ui.ctOpen = el.dataset.openContact; showTab('contacts'); }));
}

// ---------- Inbox ----------
function renderInbox() {
  const q = ui.ibQ.trim().toLowerCase();
  const list = S.contacts()
    .map((c) => ({ c, t: S.thread(c) }))
    .filter(({ t }) => t.length)
    .filter(({ c }) => !q || c.name.toLowerCase().includes(q) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')))
    .filter(({ c }) => ui.ibFilter === 'all' || (ui.ibFilter === 'unread' ? S.unread(c) : c.needsYou))
    .sort((a, b) => b.t.at(-1).ts - a.t.at(-1).ts);
  if (ui.chat && !S.contact(ui.chat)) ui.chat = null;
  $('#ibConvs').innerHTML = list.length ? list.map(({ c, t }) => {
    const l = t.at(-1), n = S.unread(c);
    const today = S.midnight(S.simNow());
    const when = l.ts >= today ? S.fmtTime(l.ts) : l.ts >= today - S.DAY ? 'Yesterday' : S.fmtDate(l.ts, { day: 'numeric', month: 'short' });
    return `<button class="ib-conv la-host ${c.id === ui.chat ? 'active' : ''} ${n ? 'unread' : ''}" data-key="${c.id}" role="listitem">
      ${ibAv(c)}
      <span class="ib-conv-main">
        <span class="ib-conv-top"><b>${esc(c.name)}</b>${c.needsYou ? '<span class="ib-flag need">Needs you</span>' : ''}<time>${when}</time></span>
        <span class="ib-conv-bot"><span class="ib-prev">${l.dir === 'out' ? ticks(S.status(c, l)) : ''}${previewHtml(l)}</span>${n ? `<span class="ib-count">${n}</span>` : ''}</span>
      </span></button>`;
  }).join('') : `<div class="ib-none">${q || ui.ibFilter !== 'all' ? 'No chats match.' : 'No conversations yet.'}</div>`;
  $$('#ibConvs .ib-conv').forEach((b) => (b.onclick = () => { ui.chat = b.dataset.key; renderInbox(); }));
  renderChat();
}
$('#ibSearch').addEventListener('input', (e) => { ui.ibQ = e.target.value; renderInbox(); });
$$('#ibFilter button').forEach((b) => (b.onclick = () => { ui.ibFilter = b.dataset.f; $$('#ibFilter button').forEach((x) => x.classList.toggle('active', x === b)); renderInbox(); }));

// WhatsApp's 24-hour rule: free-form replies only within 24h of the customer's last message.
function replyWindow(c) {
  const lastIn = S.thread(c).filter((m) => m.dir === 'in').pop();
  const left = lastIn ? lastIn.ts + S.DAY - S.simNow() : 0;
  if (left <= 0) return { open: false, label: 'Template only' };
  const h = Math.floor(left / 3600e3);
  return { open: true, label: h >= 1 ? `${h}h left to reply` : `${Math.max(1, Math.round(left / 60e3))}m left to reply` };
}
function renderChat() {
  const pane = $('#ibChat');
  const c = ui.chat && S.contact(ui.chat);
  $('#inbox').classList.toggle('chat-open', Boolean(c));
  if (!c) {
    pane.dataset.key = '';
    pane.innerHTML = `<div class="ib-empty"><div><div class="ib-empty-ico">${icon('message-circle', 30)}</div><h3>WhatsApp Inbox</h3>
      <p>Pick a conversation to read and reply. The bot answers button taps by itself; chats marked <b>Needs you</b> are waiting for the team.</p></div></div>`;
    return;
  }
  const w = replyWindow(c);
  if (pane.dataset.key !== c.id) {
    pane.dataset.key = c.id;
    pane.dataset.open = '';
    pane.innerHTML = `
      <header class="ib-head">
        <button class="icon-btn ib-back" id="ibBack" aria-label="Back to chats">${icon('arrow-left', 18)}</button>
        ${ibAv(c)}
        <div class="ib-who"><b>${esc(c.name)}</b><span>${esc(c.phone)} · ${esc(S.vehiclesOf(c).map((v) => `${v.vehicle} ${v.reg}`).join(', '))}</span></div>
        <div class="ib-headx"><a class="btn sm quiet" href="/whatsapp-demo?c=${c.id}" target="_blank" rel="noopener">${icon('smartphone', 15)}See their phone</a></div>
        <span class="ib-window" id="ibWindow"></span>
      </header>
      <div class="ib-msgs" id="ibMsgs"></div>
      <div id="ibFoot"></div>`;
    $('#ibBack').onclick = () => { ui.chat = null; renderInbox(); };
    pane.dataset.count = '';
  }
  const chip = $('#ibWindow');
  chip.className = 'ib-window ' + (w.open ? 'open' : 'closed');
  chip.innerHTML = icon(w.open ? 'clock' : 'file-text', 13) + esc(w.label);
  chip.title = w.open ? 'WhatsApp allows free-form replies for 24 hours after their last message' : 'More than 24 hours since their last message: only approved templates can be sent';
  if (pane.dataset.open !== String(w.open)) {
    pane.dataset.open = String(w.open);
    const foot = $('#ibFoot');
    if (!w.open) {
      foot.innerHTML = `<div class="ib-closed"><div><b>Reply window closed</b><span>WhatsApp only allows free-form replies within 24 hours of the customer's last message. Send an approved template to restart the conversation.</span></div>
        <button class="btn primary sm" id="ibTplBtn">${icon('file-text', 14)}Send template</button></div>`;
      $('#ibTplBtn').onclick = () => templatePicker(c);
    } else {
      foot.innerHTML = `<div class="ib-compose"><div class="ib-compose-row">
        <button class="icon-btn la-host" id="ibTplBtn" title="Send a template" aria-label="Send a template">${icon('file-text', 18)}</button>
        <textarea id="ibText" rows="1" placeholder="Type a message" aria-label="Message"></textarea>
        <button class="ib-send" id="ibSendBtn" aria-label="Send" title="Send (Enter)">${icon('send', 18)}</button>
      </div></div>`;
      const send = () => { const ta = $('#ibText'); const v = ta.value.trim(); if (!v) return; S.staffSend(c.id, v); ta.value = ''; };
      $('#ibSendBtn').onclick = send;
      $('#ibTplBtn').onclick = () => templatePicker(c);
      $('#ibText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    }
  }
  const box = $('#ibMsgs');
  const msgs = S.thread(c);
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 120 || !pane.dataset.count;
  let html = '', prevDay = null, prev = null;
  for (const m of msgs) {
    const d = S.midnight(m.ts);
    if (d !== prevDay) { html += `${html ? '</section>' : ''}<section class="ib-dayblock"><div class="ib-day">${dayLabel(m.ts)}</div>`; prevDay = d; prev = null; }
    const firstOf = !prev || prev.dir !== m.dir;
    html += `<div class="ib-row ${m.dir} ${firstOf ? 'first' : ''}"><div class="ib-bubble ${m.kind === 'tpl' ? 'template' : 'text'}">${msgHtml(c, m)}</div></div>`;
    prev = m;
  }
  box.innerHTML = html + (html ? '</section>' : '');
  if (near || pane.dataset.count !== String(msgs.length)) box.scrollTop = box.scrollHeight;
  pane.dataset.count = msgs.length;
  if (ui.tab === 'inbox' && document.visibilityState === 'visible') S.markInboxRead(c.id);
}
// Send template: the approved templates, filled in for this customer.
function templatePicker(c) {
  const all = S.planned({ ...c, activeFrom: c.activeFrom || S.ymd(S.simNow()), activatedAt: c.activatedAt || S.simNow() }, Infinity);
  const seen = new Set();
  const opts = all.filter((m) => m.tpl && !seen.has(m.tpl) && seen.add(m.tpl));
  const body = openModal(`Send a template to ${c.name}`, `<p class="sub">Approved by Meta. The customer's name, vehicle and dates are filled in.</p>
    <div class="cards vm-tpl-pick">${opts.map((m, i) => `<button type="button" class="card tpl-card vm-tpl-opt" data-i="${i}"><div class="li-head"><h3 class="tpl-title"><span class="tpl-name">${esc(m.tpl)}</span></h3><span class="pill APPROVED">Approved</span></div><div class="tpl-chat"><div class="bubble">${bubbleInner(m)}</div></div></button>`).join('')}</div>`, 'wide');
  $$('.vm-tpl-opt', body).forEach((b) => (b.onclick = () => {
    const m = opts[Number(b.dataset.i)];
    S.mutate((s) => s.events[c.id].push({ ...m, id: 'e' + Math.random().toString(36).slice(2, 10), ts: S.simNow(), sched: false, camp: undefined, campName: undefined }));
    closeModal();
    toast(`${m.tpl} sent to ${c.name.split(' ')[0]}`);
  }));
}
function dayLabel(ms) {
  const today = S.midnight(S.simNow());
  const d = S.midnight(ms);
  return d === today ? 'Today' : d === today - S.DAY ? 'Yesterday' : S.fmtDate(ms, { weekday: d > today - 7 * S.DAY ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric' });
}

// ---------- Contacts (SendON's page: toolbar, list or cards, selection bar, side panel) ----------
const CT = { q: '', show: '', branch: '', sort: localStorage.getItem('vm-ct-sort') || 'name:asc', view: localStorage.getItem('vm-ct-view') || 'table', per: Number(localStorage.getItem('vm-ct-per') || 100), page: 0, selected: new Set() };
const SHOW = { '': 'All contacts', on: 'Messages on', off: 'Messages off', needs: 'Needs you', booked: 'Service booked', optout: 'Paused or opted out' };
const SORT_OPTS = [['name:asc', 'Name A → Z'], ['name:desc', 'Name Z → A'], '-', ['added:desc', 'Newest added'], ['added:asc', 'Oldest added'], ['message:desc', 'Last message'], '-', ['service:asc', 'Next free service'], ['status:asc', 'Status'], ['vehicle:asc', 'Vehicle A → Z']];
const TAG_COLORS = ['blue', 'violet', 'teal', 'orange', 'pink', 'indigo'];
const tagChip = (name, color) => `<span class="tag-chip tag-${color}" title="${esc(name)}">${esc(name)}</span>`;
const shortBranch = (b) => b.split('–').pop().trim();
function contactTags(c) {
  const t = [];
  if (c.branch) t.push(tagChip(shortBranch(c.branch), TAG_COLORS[S.BRANCHES.indexOf(c.branch) % TAG_COLORS.length]));
  if (c.booking) t.push(tagChip('Service booked', 'green'));
  if (c.needsYou) t.push(tagChip('Needs you', 'amber'));
  return t;
}
function statusOf(c) {
  if (!c.activeFrom) return { k: 0, cls: '', label: 'Messages off' };
  const st = S.optAt(c, S.simNow());
  if (st === 'stopped') return { k: 3, cls: 'failed', label: 'Opted out' };
  if (st === 'paused') return { k: 2, cls: 'stopped', label: 'Paused' };
  return { k: 1, cls: 'delivered', label: 'Messages on' };
}
// The soonest free service still to come, across all their vehicles.
function nextService(c) {
  const today = S.midnight(S.simNow()), vs = S.vehiclesOf(c);
  let best = { at: Infinity, text: 'Free services done' };
  for (const v of vs) {
    const d = S.serviceDates(v);
    for (const [nth, at] of [['1st', d.s1], ['2nd', d.s2]]) {
      if (at >= today && at < best.at) best = { at, text: `${nth} free service${vs.length > 1 ? ` (${v.vehicle})` : ''} · ${S.fmtDate(at, { day: 'numeric', month: 'short' })}` };
    }
  }
  return best;
}
const vehCell = (c) => { const vs = S.vehiclesOf(c); return `${esc(c.vehicle)}${vs.length > 1 ? ` <span class="tag-chip tag-gray vm-more" title="${esc(vs.slice(1).map((v) => `${v.vehicle} ${v.reg}`).join(', '))}">+${vs.length - 1}</span>` : ''} <span class="muted">· ${esc(c.reg)}</span>`; };
const lastAt = (c) => S.thread(c).at(-1)?.ts || 0;
function ctFiltered() {
  const q = CT.q.trim().toLowerCase();
  const [key, dir] = CT.sort.split(':');
  const val = { name: (c) => c.name.toLowerCase(), added: (c) => c.createdAt, message: lastAt, service: (c) => nextService(c).at, status: (c) => statusOf(c).k, vehicle: (c) => c.vehicle.toLowerCase() }[key];
  return S.contacts()
    .filter((c) => !q || [c.name, c.phone, c.phone.replace(/\s/g, ''), ...S.vehiclesOf(c).flatMap((v) => [v.vehicle, v.reg]), c.branch].join(' ').toLowerCase().includes(q))
    .filter((c) => !CT.branch || c.branch === CT.branch)
    .filter((c) => {
      const st = statusOf(c);
      return { '': true, on: st.k === 1, off: st.k === 0, needs: c.needsYou, booked: Boolean(c.booking), optout: st.k >= 2 }[CT.show];
    })
    .sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'asc' ? 1 : -1); });
}
// SendON's small dropdown menu (Sheet.Menu): a check column, the chosen item marked.
function menu(anchor, items) {
  document.querySelector('.sg-menu-pop')?.remove();
  const el = document.createElement('div');
  el.className = 'sg-menu-pop choice';
  el.setAttribute('role', 'menu');
  const TICK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  items.forEach((it) => {
    if (it === '-') return el.insertAdjacentHTML('beforeend', '<hr />');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = it.checked ? 'on' : '';
    b.innerHTML = `<i class="mi-check">${it.checked ? TICK : ''}</i><span>${esc(it.label)}</span>`;
    b.onclick = () => { el.remove(); it.action(); };
    el.append(b);
  });
  document.body.append(el);
  const r = anchor.getBoundingClientRect(), m = el.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(r.left, innerWidth - m.width - 8)) + 'px';
  el.style.top = r.bottom + 6 + 'px';
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!el.contains(e.target)) { el.remove(); document.removeEventListener('pointerdown', off); } }), 0);
}
function exportCsv(list) {
  const rows = [['Name', 'WhatsApp', 'Vehicle', 'Registration', 'Bought on', 'Branch', '1st free service', '2nd free service', 'Messages']];
  for (const c of list) for (const v of S.vehiclesOf(c)) { const d = S.serviceDates(v); rows.push([c.name, c.phone, v.vehicle, v.reg, v.boughtOn, c.branch, S.ymd(d.s1), S.ymd(d.s2), statusOf(c).label]); }
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'varun-motors-contacts.csv' });
  a.click();
  toast(`${list.length} contacts exported`);
}

function renderContacts() {
  const all = S.contacts();
  const list = ctFiltered();
  for (const id of [...CT.selected]) if (!S.contact(id)) CT.selected.delete(id);
  const per = CT.per || list.length || 1;
  const pages = Math.max(1, Math.ceil(list.length / per));
  CT.page = Math.min(CT.page, pages - 1);
  const slice = list.slice(CT.page * per, CT.page * per + per);
  const sec = $('#tab-contacts');
  const had = $('#ctSearch', sec);
  const focus = had && document.activeElement === had;
  const scroller = $('.ct-scroll', sec)?.scrollTop || 0;
  const sortLabel = SORT_OPTS.find((o) => o[0] === CT.sort)?.[1] || 'Name A → Z';
  const empty = all.length
    ? emptyState({ icon: 'search', title: 'No contacts match', text: 'Try another search, or change the filters.', actions: '<button class="btn" data-ct-clear>Clear filters</button>' })
    : emptyState({ icon: 'users', title: 'No contacts yet', text: 'Add a Varun Motors customer with their vehicle details. The bot welcomes them on WhatsApp straight away.', actions: `<button class="btn primary" data-act="add">${icon('plus', 16)}Add customer</button>` });
  const opted = all.filter((c) => statusOf(c).k >= 2).length;

  sec.innerHTML = `
    <div class="section-head has-tools">
      <div>
        <h1>Contacts <span class="ct-total">(<span class="ct-total-n">${all.length}</span>)</span></h1>
        <p class="sub" id="ctSub">Varun Motors customers, with their vehicles. ${all.length} contact${all.length === 1 ? '' : 's'}${opted ? ` · ${opted} paused or opted out` : ''}</p>
      </div>
      <div class="in-head ct-bar">
        <div class="search-wrap">${icon('search', 15)}<input autocomplete="off" class="search" id="ctSearch" placeholder="Search contacts" title="Search by name, phone, vehicle or registration" aria-label="Search contacts" value="${esc(CT.q)}" /></div>
        <button type="button" class="ct-sortbtn ct-numbtn ${CT.show ? 'on' : ''}" id="ctShowBtn" aria-haspopup="menu" title="Which contacts to show">${icon('layers', 14)}<span>${SHOW[CT.show]}</span>${icon('chevron-down', 14)}</button>
        <button type="button" class="ct-sortbtn ct-numbtn ${CT.branch ? 'on' : ''}" id="ctBranchBtn" aria-haspopup="menu" title="Filter by service branch">${icon('map-pin', 14)}<span>${esc(CT.branch ? shortBranch(CT.branch) : 'All branches')}</span>${icon('chevron-down', 14)}</button>
        <button type="button" class="ct-sortbtn" id="ctSortBtn" aria-haspopup="menu" title="Sorted by ${sortLabel}. Click to change.">${icon('arrow-up-down', 14)}<span>${sortLabel}</span>${icon('chevron-down', 14)}</button>
        <select id="ctPer" aria-label="Contacts per page" title="How many contacts a page shows">${[25, 50, 100, 0].map((n) => `<option value="${n}" ${n === CT.per ? 'selected' : ''}>${n ? `${n} / page` : 'Show all'}</option>`).join('')}</select>
        <div class="seg seg-icons ct-view" id="ctView" role="radiogroup" aria-label="View">${[['table', 'List', 'list'], ['cards', 'Cards', 'layout-grid']].map(([k, l, ic]) => `<button data-view="${k}" class="${CT.view === k ? 'active' : ''}" title="${l}" aria-label="${l}" role="radio" aria-checked="${CT.view === k}">${icon(ic, 15)}</button>`).join('')}</div>
        <button type="button" class="ct-sortbtn ct-filterbtn" id="ctExport" title="Export to CSV" aria-label="Export">${icon('download', 16)}</button>
      </div>
      <div class="row tight"><button class="btn primary" data-act="add" title="Add a customer">${icon('plus', 16)}Add customer</button></div>
    </div>
    <div class="ct-sel ${CT.selected.size ? '' : 'hidden'}" id="ctSel">
      <b>${CT.selected.size} selected</b>
      <span class="ct-sel-actions">
        <button class="btn sm" data-bulk="start">${icon('send', 13)}Start messages</button>
        <button class="btn sm" data-bulk="stop">Stop messages</button>
        <button class="btn sm quiet danger" data-bulk="delete">${icon('delete', 13)}Delete</button>
        <button class="btn sm quiet" data-bulk="clear">Clear</button>
      </span>
    </div>
    <div class="ct-layout ${ui.ctOpen ? 'has-panel' : ''}" id="ctLayout">
      <div class="card ct-card">
        <div class="ct-scroll ${CT.view === 'cards' ? 'ct-scroll-grid' : ''}" id="ctList">${CT.view === 'cards' ? gridHtml(slice, empty) : tableHtml(slice, empty)}</div>
        ${pages > 1 ? `<div class="ct-foot vm-foot"><span class="muted">${CT.page * per + 1}–${Math.min(list.length, CT.page * per + per)} of ${list.length}</span><span class="row tight"><button class="btn sm quiet" data-page="-1" ${CT.page ? '' : 'disabled'}>${icon('arrow-left', 14)}Previous</button><button class="btn sm quiet" data-page="1" ${CT.page < pages - 1 ? '' : 'disabled'}>Next${icon('arrow-right', 14)}</button></span></div>` : ''}
      </div>
      <aside class="card ct-panel ${ui.ctOpen ? '' : 'hidden'}" id="ctPanel" aria-label="Contact"></aside>
    </div>`;

  const s = $('#ctSearch', sec);
  s.addEventListener('input', (e) => { CT.q = e.target.value; CT.page = 0; renderContacts(); });
  if (focus) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  if ($('.ct-scroll', sec)) $('.ct-scroll', sec).scrollTop = scroller;
  $('#ctShowBtn', sec).onclick = (e) => menu(e.currentTarget, Object.entries(SHOW).map(([k, l]) => ({ label: l, checked: CT.show === k, action: () => { CT.show = k; CT.page = 0; renderContacts(); } })));
  $('#ctBranchBtn', sec).onclick = (e) => menu(e.currentTarget, [{ label: 'All branches', checked: !CT.branch, action: () => { CT.branch = ''; renderContacts(); } }, '-', ...S.BRANCHES.map((b) => ({ label: b, checked: CT.branch === b, action: () => { CT.branch = b; CT.page = 0; renderContacts(); } }))]);
  $('#ctSortBtn', sec).onclick = (e) => menu(e.currentTarget, SORT_OPTS.map((o) => (o === '-' ? '-' : { label: o[1], checked: o[0] === CT.sort, action: () => setSort(o[0]) })));
  $('#ctPer', sec).onchange = (e) => { CT.per = Number(e.target.value); CT.page = 0; localStorage.setItem('vm-ct-per', CT.per); renderContacts(); };
  $$('#ctView button', sec).forEach((b) => (b.onclick = () => { CT.view = b.dataset.view; localStorage.setItem('vm-ct-view', CT.view); renderContacts(); }));
  $('#ctExport', sec).onclick = () => exportCsv(CT.selected.size ? list.filter((c) => CT.selected.has(c.id)) : list);
  $$('[data-page]', sec).forEach((b) => (b.onclick = () => { CT.page += Number(b.dataset.page); renderContacts(); }));
  $('[data-ct-clear]', sec)?.addEventListener('click', () => { CT.q = ''; CT.show = ''; CT.branch = ''; renderContacts(); });
  $$('[data-sort]', sec).forEach((b) => (b.onclick = () => { const [k, d] = CT.sort.split(':'); setSort(`${b.dataset.sort}:${k === b.dataset.sort && d === 'asc' ? 'desc' : 'asc'}`); }));
  $$('[data-jump]', sec).forEach((b) => (b.onclick = () => $(`.ct-letter[data-letter="${b.dataset.jump}"]`, sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  // select: the boxes, "select all shown", and the bar's actions
  $('#ctAll', sec)?.addEventListener('change', (e) => { slice.forEach((c) => (e.target.checked ? CT.selected.add(c.id) : CT.selected.delete(c.id))); renderContacts(); });
  $$('[data-id] input.cb', sec).forEach((cb) => cb.addEventListener('click', (e) => { e.stopPropagation(); const id = cb.closest('[data-id]').dataset.id; cb.checked ? CT.selected.add(id) : CT.selected.delete(id); renderContacts(); }));
  $$('.ct-pcheck', sec).forEach((l) => l.addEventListener('click', (e) => e.stopPropagation()));
  $$('[data-bulk]', sec).forEach((b) => (b.onclick = () => {
    const ids = [...CT.selected];
    const k = b.dataset.bulk;
    if (k === 'clear') { CT.selected.clear(); return renderContacts(); }
    if (k === 'delete') { if (!confirm(`Delete ${ids.length} contact${ids.length === 1 ? '' : 's'}? Their chats are removed too.`)) return; ids.forEach(S.deleteContact); CT.selected.clear(); if (ids.includes(ui.ctOpen)) ui.ctOpen = null; return toast(`${ids.length} deleted`); }
    if (k === 'start') { const off = ids.filter((id) => !S.contact(id).activeFrom); off.forEach(S.startMessages); toast(off.length ? `Welcome messages going out to ${off.length} customer${off.length === 1 ? '' : 's'}` : 'Messages were already on for everyone selected'); }
    if (k === 'stop') { ids.forEach(S.stopMessages); toast(`No more automatic messages to ${ids.length} customer${ids.length === 1 ? '' : 's'}`); }
    CT.selected.clear();
  }));
  $$('[data-id]', sec).forEach((row) => (row.onclick = (e) => {
    if (e.target.closest('input, label, button')) return;
    ui.ctOpen = ui.ctOpen === row.dataset.id ? null : row.dataset.id;
    renderContacts();
  }));
  $$('[data-start]', sec).forEach((b) => (b.onclick = () => { S.startMessages(b.dataset.start); toast('The welcome message is on its way to their WhatsApp.', '', 'Messages started'); }));
  renderPanel();
  fitHeads();
}
function setSort(v) { CT.sort = v; localStorage.setItem('vm-ct-sort', v); renderContacts(); }

function tableHtml(slice, empty) {
  const [sk, sd] = CT.sort.split(':');
  const allOn = slice.length && slice.every((c) => CT.selected.has(c.id));
  const cols = `<colgroup>${[48, 240, 210, 250, 150].map((w) => `<col style="width:${w}px">`).join('') + '<col>'}</colgroup>`;
  const heads = [['name', 'Name', ''], ['vehicle', 'Vehicle', 'ct-c-co'], [null, 'Tags', ''], ['status', 'Status', ''], ['service', 'Next free service', 'ct-c-lead']];
  return `<div class="ct-hscroll"><table class="data-table ct-table ct-cols">${cols}
    <thead><tr class="heads"><th class="sel"><input type="checkbox" class="cb" id="ctAll" ${allOn ? 'checked' : ''} aria-label="Select all shown" /></th>${heads.map(([k, label, cls]) => k ? `<th class="${cls} ct-sortable ${sk === k ? 'on' : ''}"><button type="button" data-sort="${k}" title="Sort by ${label.toLowerCase()}">${label}<i class="ct-arrow ${sk === k ? sd : ''}" aria-hidden="true"></i></button></th>` : `<th class="${cls}">${label}</th>`).join('')}</tr></thead>
    <tbody>${slice.length ? slice.map((c, i) => { const st = statusOf(c), ns = nextService(c); return `<tr data-id="${c.id}" style="--i:${i}" class="${CT.selected.has(c.id) ? 'selected' : ''} ${st.k === 3 ? 'ct-opted' : ''} ${ui.ctOpen === c.id ? 'open' : ''}">
      <td class="sel"><input type="checkbox" class="cb" ${CT.selected.has(c.id) ? 'checked' : ''} aria-label="Select ${esc(c.name)}" /></td>
      <td><div class="ct-who">${avatar(c, 'sm')}<div class="ct-name"><b>${esc(c.name)}</b><span>${esc(c.phone)}</span></div></div></td>
      <td class="ct-c-co">${vehCell(c)}</td>
      <td><div class="ct-chips">${contactTags(c).join('')}</div></td>
      <td>${c.activeFrom ? `<span class="pill ${st.cls}">${st.label}</span>` : `<button class="btn sm vm-start-btn" data-start="${c.id}">${icon('send', 13)}Start messages</button>`}</td>
      <td class="ct-lead ct-c-lead">${esc(ns.text)}</td>
    </tr>`; }).join('') : `<tr><td colspan="6" class="ct-empty">${empty}</td></tr>`}</tbody></table></div>`;
}
function gridHtml(slice, empty) {
  if (!slice.length) return `<div class="ct-empty">${empty}</div>`;
  const byName = CT.sort.startsWith('name');
  const groups = new Map();
  for (const c of slice) { const l = byName ? (/[a-z]/i.test(c.name[0]) ? c.name[0].toUpperCase() : '#') : statusOf(c).label; if (!groups.has(l)) groups.set(l, []); groups.get(l).push(c); }
  const first = groups.keys().next().value;
  const card = (c) => { const st = statusOf(c); return `<div class="ct-person ${CT.selected.has(c.id) ? 'selected' : ''} ${ui.ctOpen === c.id ? 'open' : ''}" data-id="${c.id}" role="button" tabindex="0" aria-label="${esc(c.name)}">
    <label class="ct-pcheck" title="Select"><input type="checkbox" class="cb" ${CT.selected.has(c.id) ? 'checked' : ''} aria-label="Select ${esc(c.name)}" /></label>
    ${avatar(c, 'lg')}<b>${esc(c.name)}</b><span class="ct-psub">${esc(S.vehicleNames(c))}</span>
    <span class="ct-pmeta"><span class="pill ${st.cls}">${st.label}</span></span></div>`; };
  return `<div class="ct-book">${[...groups].map(([l, list]) => `<section class="ct-letter" data-letter="${esc(l)}"><h3>${esc(l)}${byName ? '' : ` <span>${list.length}</span>`}</h3><div class="ct-grid">${list.map(card).join('')}</div></section>`).join('')}</div>
    ${byName && groups.size > 1 ? `<nav class="ct-az" aria-label="Jump to letter">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map((l) => `<button type="button" data-jump="${l}" ${groups.has(l) ? '' : 'disabled aria-hidden="true"'} class="${l === first ? 'on' : ''}">${l}</button>`).join('')}</nav>` : ''}`;
}

function svcCell(due) {
  const today = S.midnight(S.simNow());
  const tag = due < today ? '<span class="muted">done</span>' : due < today + S.DAY ? '<span class="pill scheduled">today</span>' : due < today + 8 * S.DAY ? `<span class="pill stopped">${relTime(due + 10 * 3600e3)}</span>` : '';
  return `<div class="ct-name"><b class="vm-date">${S.fmtDate(due)}</b><span>${tag}</span></div>`;
}
// Daily greetings for one customer: on or off, which days, what time, which kinds; and when the next one goes out.
const DAY_KEYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function greetHtml(c, pf, G) {
  const off = !G.greetings;
  const next = c.activeFrom && !off ? S.planned(c, S.simNow() + 15 * S.DAY).find((m) => m.tpl === 'daily_greeting' && m.ts > S.simNow()) : null;
  const preset = (days) => pf.greetDays.length === days.length && days.every((d) => pf.greetDays.includes(d));
  return `<div class="vm-greet ${pf.greetOn && !off ? 'on' : ''}">
    <label class="vm-pref"><div class="vm-pref-t"><b>Daily greetings</b><small>${off ? 'Turned off for everyone in Settings' : esc(S.greetSummary(pf, G.greetTime))}</small></div>${toggleHtml({ checked: pf.greetOn, attrs: `data-greet-on ${off ? 'disabled' : ''}`, size: 'sm' })}</label>
    ${pf.greetOn && !off ? `<div class="vm-gopts">
      <div class="vm-gopt"><span class="vm-gl">Days</span><div class="vm-gctl">
        <div class="vm-days" role="group" aria-label="Days">${DAY_KEYS.map((d) => `<button type="button" data-day="${d}" class="${pf.greetDays.includes(d) ? 'on' : ''}" aria-pressed="${pf.greetDays.includes(d)}" title="${DAY_NAMES[d]}">${'SMTWTFS'[d]}</button>`).join('')}</div>
        <div class="vm-presets">${[['Every day', S.ALL_DAYS], ['Weekdays', [1, 2, 3, 4, 5]], ['Weekends', [6, 0]]].map(([l, days]) => `<button type="button" data-days="${days.join(',')}" class="${preset(days) ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div></div>
      <div class="vm-gopt"><span class="vm-gl">Time</span><div class="vm-gctl"><select data-greet-time aria-label="Greeting time"><option value="" ${pf.greetTime ? '' : 'selected'}>Same as everyone (${S.to12(G.greetTime)})</option>${TIMES.map((t) => `<option value="${t}" ${pf.greetTime === t ? 'selected' : ''}>${S.to12(t)}</option>`).join('')}</select></div></div>
      <div class="vm-gopt"><span class="vm-gl">Send</span><div class="vm-gctl vm-kinds">${Object.entries(S.GREET_KINDS).map(([k, l]) => `<button type="button" data-kind="${k}" class="${pf.greetKinds.includes(k) ? 'on' : ''}" aria-pressed="${pf.greetKinds.includes(k)}">${pf.greetKinds.includes(k) ? icon('circle-check', 13) : ''}${l}</button>`).join('')}</div></div>
      ${next ? `<div class="vm-gnext">${icon('clock', 13)}<span>Next greeting <b>${esc(S.fmtDate(next.ts, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(S.fmtTime(next.ts))}</b></span></div>` : ''}
    </div>` : ''}
  </div>`;
}
function wireGreet(c) {
  const box = $('#ctPanel .vm-greet');
  if (!box) return;
  const pf = () => S.prefs(S.contact(c.id));
  const save = (patch, msg) => { S.setPrefs(c.id, patch); toast(msg || S.greetSummary(pf(), S.settings().greetTime), '', `Greetings for ${c.name.split(' ')[0]}`); };
  $('[data-greet-on]', box).onchange = (e) => save({ greetOn: e.target.checked }, e.target.checked ? null : 'No greetings for now');
  $$('[data-day]', box).forEach((b) => (b.onclick = () => {
    const d = Number(b.dataset.day), days = pf().greetDays;
    const nextDays = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    if (!nextDays.length) return toast('Pick at least one day, or turn greetings off', 'error');
    save({ greetDays: nextDays });
  }));
  $$('[data-days]', box).forEach((b) => (b.onclick = () => save({ greetDays: b.dataset.days.split(',').map(Number) })));
  const tSel = $('[data-greet-time]', box);
  if (tSel) tSel.onchange = (e) => save({ greetTime: e.target.value });
  $$('[data-kind]', box).forEach((b) => (b.onclick = () => {
    const k = b.dataset.kind, kinds = pf().greetKinds;
    const next = kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k];
    if (!next.length) return toast('Pick at least one kind, or turn greetings off', 'error');
    save({ greetKinds: next });
  }));
}
function renderPanel() {
  const panel = $('#ctPanel');
  const c = ui.ctOpen && S.contact(ui.ctOpen);
  if (!c) { ui.ctOpen = null; return; }
  const st = msgState(c), pf = S.prefs(c), G = S.settings();
  const details = [['Phone', c.phone], ['Branch', c.branch || 'Not chosen yet (they pick it on WhatsApp)'], ['Added', S.fmtDate(c.createdAt)], ['Service booking', c.booking ? `${c.booking.day} (booked on WhatsApp)` : '']].filter(([, v]) => v);
  const vehicles = S.vehiclesOf(c).map((v) => { const d = S.serviceDates(v); return `<div class="vm-pveh"><span class="vm-pveh-ic">${icon('tag', 15)}</span><div><b>${esc(v.vehicle)}</b> <span class="muted">${esc(v.reg)}</span>
    <small>Bought ${esc(S.fmtDate(S.fromYmd(v.boughtOn)))} · 1st free service ${esc(S.fmtDate(d.s1, { day: 'numeric', month: 'short' }))} · 2nd ${esc(S.fmtDate(d.s2, { day: 'numeric', month: 'short', year: 'numeric' }))}</small></div></div>`; }).join('');
  const prefRow = (title, sub, ctl) => `<label class="vm-pref"><div class="vm-pref-t"><b>${title}</b><small>${sub}</small></div>${ctl}</label>`;
  const prefsHtml = `<div class="vm-prefs ${c.activeFrom ? '' : 'off'}">
    ${greetHtml(c, pf, G)}
    ${prefRow('Free service reminders', G.service ? `${G.remindBefore} days before, and on the day` : 'Turned off for everyone in Settings', toggleHtml({ checked: pf.service, attrs: `data-pref="service" ${G.service ? '' : 'disabled'}`, size: 'sm' }))}
    ${prefRow('Offers &amp; campaigns', 'Festival offers, service camps and wishes', toggleHtml({ checked: pf.offers, attrs: 'data-pref="offers"', size: 'sm' }))}
  </div>`;
  panel.innerHTML = `
    <button type="button" class="ct-pclose" id="ctPClose" title="Close" aria-label="Close">${icon('x', 16)}</button>
    <div class="ct-phead">${avatar(c, 'xl')}<h2>${esc(c.name)}</h2><p>${esc(c.phone)} · ${esc(S.vehicleNames(c))}</p></div>
    <div class="ct-pacts">
      <button type="button" class="ct-pact" data-chat="${c.id}">${icon('message-circle', 17)}<span>Chat</span></button>
      <a class="ct-pact" href="/whatsapp-demo?c=${c.id}" target="_blank" rel="noopener">${icon('smartphone', 17)}<span>Phone</span></a>
      <button type="button" class="ct-pact" id="ctPEdit">${icon('square-pen', 17)}<span>Edit</span></button>
      <button type="button" class="ct-pact" id="ctPDel">${icon('delete', 17)}<span>Delete</span></button>
    </div>
    <div class="ct-psec">
      <label class="ct-poptout"><span>WhatsApp messages <span class="opt">${esc(st.label)}</span></span>${toggleHtml({ checked: Boolean(c.activeFrom), attrs: 'id="ctPOn"', size: 'sm' })}</label>
      ${c.activeFrom ? '' : '<p class="sub vm-psub">Turn on to send the welcome message now. The choices below apply once messages are on.</p>'}
    </div>
    <div class="ct-psec"><div class="field-label">What ${esc(c.name.split(' ')[0])} gets</div>${prefsHtml}</div>
    <div class="ct-psec"><div class="field-label">Vehicles <span class="opt">${S.vehiclesOf(c).length}</span></div>${vehicles}</div>
    <div class="ct-psec"><div class="field-label">Details</div><dl class="ct-pdl">${details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
  $('#ctPClose').onclick = () => { ui.ctOpen = null; renderContacts(); };
  $('#ctPOn').onchange = (e) => {
    if (e.target.checked) { S.startMessages(c.id); toast('The welcome message is on its way to their WhatsApp.', '', 'Messages started'); }
    else { S.stopMessages(c.id); toast('No more automatic messages to ' + c.name.split(' ')[0] + '.'); }
  };
  wireGreet(c);
  $$('#ctPanel [data-pref]').forEach((t) => (t.onchange = () => { S.setPrefs(c.id, { [t.dataset.pref]: t.checked }); toast(`${t.dataset.pref === 'service' ? 'Service reminders' : 'Offers and campaigns'} ${t.checked ? 'on' : 'off'}`, '', c.name); }));
  $('#ctPEdit').onclick = () => addCustomerModal(c);
  $('#ctPDel').onclick = () => { if (confirm(`Delete ${c.name}? Their chat is removed too.`)) { S.deleteContact(c.id); ui.ctOpen = null; toast('Contact deleted'); } };
}

// Add / edit customer: SendON's contact page, with Varun's vehicle fields. The model is typed (with suggestions), and
// a customer can have as many vehicles as they own: each gets its own free-service reminders.
function addCustomerModal(c = null) {
  const today = S.ymd(S.simNow());
  const row = (ico, input, label) => `<label class="cte-row"><span class="cte-ico" title="${label}">${icon(ico, 16)}</span>${input}</label>`;
  const vehHtml = (v, i) => `<div class="vm-veh" data-veh>
      <div class="vm-veh-h"><span class="vm-veh-n">Vehicle ${i + 1}</span><button type="button" class="icon-btn vm-veh-x" data-veh-x title="Remove this vehicle" aria-label="Remove this vehicle">${icon('x', 15)}</button></div>
      <div class="cte-rows">
        ${row('tag', `<input class="v-model" list="vmModels" value="${esc(v.vehicle || '')}" placeholder="Model, e.g. Swift, Baleno, Brezza" aria-label="Vehicle model" autocomplete="off" />`, 'Vehicle model')}
        ${row('file-text', `<input class="v-reg" value="${esc(v.reg || '')}" placeholder="Registration no., e.g. AP 31 CK 4521" aria-label="Registration number" autocomplete="off" />`, 'Registration number')}
        ${row('calendar-days', `<input class="v-date" type="date" value="${esc(v.boughtOn || today)}" max="${today}" data-today="${today}" placeholder="Bought on" aria-label="Bought on" />`, 'Bought on')}
      </div>
      <p class="sub vm-svc"></p>
    </div>`;
  const vehicles = c ? S.vehiclesOf(c) : [{}];
  const body = openModal(c ? 'Edit customer' : 'Add customer', `
    <form id="ctForm" class="cte vm-cte" novalidate>
      <div class="cte-head">
        ${c ? avatar(c, 'xl') : `<span class="ct-av xl cte-av-new">${icon('user', 26)}</span>`}
        <div class="cte-id">
          <input class="cte-name" name="name" value="${esc(c?.name || '')}" placeholder="Customer name" aria-label="Name" autocomplete="off" />
          <span class="cte-sub">${c ? esc(c.phone) : 'A new Varun Motors customer'}</span>
        </div>
      </div>
      <div class="cte-sec">
        <div class="cte-label">Contact</div>
        <div class="cte-rows">
          ${row('phone', `<input name="phone" value="${esc(c?.phone || '+91 ')}" inputmode="tel" maxlength="22" placeholder="WhatsApp number, e.g. +91 98765 43210" aria-label="WhatsApp number" />`, 'WhatsApp number')}
        </div>
      </div>
      <div class="cte-sec">
        <div class="cte-label">Vehicles</div>
        <div class="vm-vehs" id="ctVehs">${vehicles.map(vehHtml).join('')}</div>
        <button type="button" class="btn sm quiet vm-veh-add" id="ctVehAdd">${icon('plus', 15)}Add another vehicle</button>
        <datalist id="vmModels">${S.VEHICLES.map((v) => `<option value="${esc(v)}"></option>`).join('')}</datalist>
      </div>
      ${c ? '' : `<label class="cte-optout vm-start"><span class="cte-ico">${icon('send', 16)}</span><span class="cte-optout-t"><b>Start WhatsApp messages from today</b><small>Welcome message now, a greeting every morning, and reminders before each vehicle's 1st and 2nd free service. Change what they get later in Contacts.</small></span>${toggleHtml({ checked: true, attrs: 'name="start"', size: 'sm' })}</label>`}
      <div class="modal-actions cte-actions">
        <button type="button" class="btn quiet" id="ctCancel">Cancel</button>
        <button class="btn primary">${c ? 'Save' : 'Add customer'}</button>
      </div>
    </form>`, 'cte-box');
  const f = $('#ctForm', body), box = $('#ctVehs', body);
  // Number the vehicles, show each one's free-service dates, and hide "remove" when there's only one.
  const sync = () => {
    const blocks = $$('[data-veh]', box);
    blocks.forEach((b, i) => {
      $('.vm-veh-n', b).textContent = blocks.length > 1 ? `Vehicle ${i + 1}` : 'Vehicle';
      $('[data-veh-x]', b).classList.toggle('hidden', blocks.length < 2);
      const v = $('.v-date', b).value;
      const d = v && S.serviceDates({ boughtOn: v });
      $('.vm-svc', b).innerHTML = d ? `${icon('calendar-days', 14)} 1st free service <b>${S.fmtDate(d.s1)}</b> · 2nd <b>${S.fmtDate(d.s2)}</b>` : '';
    });
  };
  box.addEventListener('input', sync);
  box.addEventListener('change', sync);
  box.addEventListener('click', (e) => { const x = e.target.closest('[data-veh-x]'); if (x) { x.closest('[data-veh]').remove(); sync(); } });
  $('#ctVehAdd', body).onclick = () => { box.insertAdjacentHTML('beforeend', vehHtml({}, 0)); sync(); $$('.v-model', box).at(-1).focus(); };
  sync();
  $('#ctCancel', body).onclick = closeModal;
  if (!c) f.name.focus();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const vehicles = $$('[data-veh]', box).map((b) => ({ vehicle: $('.v-model', b).value.trim(), reg: $('.v-reg', b).value.trim(), boughtOn: $('.v-date', b).value }));
    const bad = (msg, el) => { toast(msg, 'error'); el?.focus(); };
    if (!f.name.value.trim()) return bad('Enter the customer’s name', f.name);
    if (f.phone.value.replace(/\D/g, '').length < 10) return bad('Enter the full WhatsApp number', f.phone);
    const i = vehicles.findIndex((v) => !v.vehicle || !v.reg);
    if (i >= 0) { const b = $$('[data-veh]', box)[i]; return bad(`Enter the ${vehicles[i].vehicle ? 'registration number' : 'model'} of ${vehicles.length > 1 ? `vehicle ${i + 1}` : 'the vehicle'}`, $(vehicles[i].vehicle ? '.v-reg' : '.v-model', b)); }
    const data = { name: f.name.value, phone: f.phone.value, vehicles };
    closeModal();
    if (c) { S.updateContact(c.id, data); toast('Saved'); return; }
    const id = S.addContact({ ...data, start: f.start.checked });
    ui.ctOpen = id;
    if (ui.tab !== 'contacts') showTab('contacts'); else render(true);
    toast(f.start.checked ? 'The welcome message is going out on WhatsApp now. Open the phone demo to see it.' : 'Turn on WhatsApp messages when you are ready.', '', 'Customer added');
  });
}

// ---------- Campaigns (SendON's page: folders, table or calendar; a campaign's message, results and recipients) ----------
// Folders take the brand colours (blue, sky, navy, ink) in turn instead of SendON's rainbow; set per theme in proto.css.
const FOLDER_COLORS = ['var(--vm-f1)', 'var(--vm-f2)', 'var(--vm-f3)', 'var(--vm-f4)'];
const colorOf = (k) => FOLDER_COLORS[(k.colorIndex ?? 0) % FOLDER_COLORS.length];
const CP = { q: '', filter: 'all', sort: 'new', view: localStorage.getItem('vm-cp-view') || 'cards', open: null, show: 'all', calMonth: null };
const CP_SORTS = { new: 'Newest', old: 'Oldest', name: 'Name', replies: 'Most replies' };
const CP_STATUS = { completed: 'Sent', scheduled: 'Scheduled', running: 'Sending' };
const pctOf = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const shortDate = (ms) => S.fmtDate(ms, { day: 'numeric', month: 'short', ...(new Date(ms).getFullYear() !== new Date(S.simNow()).getFullYear() ? { year: 'numeric' } : {}) });
const fullDate = (ms) => `${S.fmtDate(ms, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, ${S.fmtTime(ms)}`;
const ficon = (k, cls = '') => `<span class="cp-ficon ${cls}" style="--c:${colorOf(k)}" aria-hidden="true"><i class="cf-tab"></i><i class="cf-paper"></i><i class="cf-body"></i></span>`;
const miniFolder = (k) => `<span class="cp-pin-folder" style="--c:${colorOf(k)}" aria-hidden="true"><svg viewBox="0 0 40 32"><path class="f-back" d="M3 6a3 3 0 0 1 3-3h9l4 4h15a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><rect class="f-paper" x="8" y="9" width="24" height="12" rx="2"/><path class="f-front" d="M3 13a3 3 0 0 1 3-3h28a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/></svg></span>`;

function cpList() {
  const q = CP.q.toLowerCase();
  const list = S.campaigns().map((k) => ({ k, st: S.campaignStats(k), status: S.campaignStatus(k) }))
    .filter((x) => (CP.filter === 'all' || x.status === CP.filter || (CP.filter === 'completed' && x.status === 'running')) && (!q || x.k.name.toLowerCase().includes(q) || x.k.tpl.includes(q)));
  const by = { new: (a, b) => b.k.ts - a.k.ts, old: (a, b) => a.k.ts - b.k.ts, name: (a, b) => a.k.name.localeCompare(b.k.name), replies: (a, b) => b.st.replied - a.st.replied };
  return list.sort(by[CP.sort]);
}

function renderCampaigns() {
  const sec = $('#tab-campaigns');
  if (sec.contains(document.activeElement) && document.activeElement.matches('#cpSearch')) {
    // typing in the search: redraw only the results, so the box keeps focus
    const box = $('#cpResults', sec);
    if (box) { box.innerHTML = cpResultsHtml(); return; }
  }
  if (CP.open && S.campaign(CP.open)) return renderCampaign(sec, S.campaign(CP.open));
  CP.open = null;
  const all = S.campaigns();
  if (!all.length) {
    sec.innerHTML = `<div id="campaignList"><div class="section-head"><div><h1>Campaigns</h1></div><button class="btn primary" data-cp="new">${icon('plus', 16)}New campaign</button></div>${emptyState({ icon: 'send', title: 'No campaigns yet', text: 'Send one message to many customers at once: an offer, a service camp or festival wishes.', actions: `<button class="btn primary" data-cp="new">${icon('plus', 16)}Create a campaign</button>` })}</div>`;
    return wireCampaigns(sec);
  }
  // The last 30 days, for the summary under the chart icon.
  const now = S.simNow();
  const recent = all.filter((k) => k.ts <= now && k.ts > now - 30 * S.DAY).map(S.campaignStats);
  const T = recent.reduce((a, s) => ({ sent: a.sent + s.sent, del: a.del + s.delivered, read: a.read + s.read, rep: a.rep + s.replied }), { sent: 0, del: 0, read: 0, rep: 0 });
  const count = (f) => all.filter((k) => f === 'all' || S.campaignStatus(k) === f || (f === 'completed' && S.campaignStatus(k) === 'running')).length;
  const wasBelow = $('#campaignList > .section-head', sec)?.classList.contains('tools-below');
  sec.innerHTML = `<div id="campaignList">
    <div class="section-head has-tools${wasBelow ? ' tools-below' : ''}"><div><h1>Campaigns</h1>
      <button type="button" class="cp-sum-btn" aria-label="Last 30 days summary">${icon('chart-column-increasing', 15)}</button>
      <div class="sub cp-summary"><div class="cps-h">Last 30 days</div>${[[T.sent, 'sent'], [pctOf(T.del, T.sent) + '%', 'delivered'], [pctOf(T.read, T.del) + '%', 'read'], [T.rep, T.rep === 1 ? 'reply' : 'replies']].map(([n, l]) => `<div class="cps-row"><span>${l}</span><b>${n}</b></div>`).join('')}</div></div>
      <div class="in-head cp-tools">
        <div class="search-wrap">${icon('search', 15)}<input class="search" id="cpSearch" type="search" placeholder="Search campaigns" autocomplete="off" value="${esc(CP.q)}" aria-label="Search campaigns" /></div>
        <select id="cpFilter" aria-label="Status">${[['all', 'All campaigns'], ['completed', 'Sent'], ['scheduled', 'Scheduled']].map(([k, l]) => `<option value="${k}" ${CP.filter === k ? 'selected' : ''}>${l} (${count(k)})</option>`).join('')}</select>
        <button type="button" class="ct-sortbtn" id="cpSortBtn" aria-haspopup="menu">${icon('arrow-up-down', 14)}<span>${CP_SORTS[CP.sort]}</span>${icon('chevron-down', 14)}</button>
        <div class="seg seg-icons cp-view" id="cpView" role="radiogroup" aria-label="View">${[['cards', 'layout-grid', 'Cards'], ['table', 'list', 'Table'], ['calendar', 'calendar-days', 'Calendar']].map(([k, ic, l]) => `<button type="button" data-view="${k}" class="${CP.view === k ? 'active' : ''}" title="${l}" aria-label="${l}" role="radio" aria-checked="${CP.view === k}">${icon(ic, 15)}</button>`).join('')}</div>
      </div>
      <div class="row tight cp-head-actions"><button class="btn primary" data-cp="new">${icon('plus', 16)}New campaign</button></div>
    </div>
    <div id="cpResults">${cpResultsHtml()}</div>
  </div>`;
  wireCampaigns(sec);
}

function cpResultsHtml() {
  const list = cpList();
  if (CP.view === 'calendar') return calendarHtml(S.campaigns());
  const none = `<p class="sub cp-none">${CP.q || CP.filter !== 'all' ? 'No campaigns match.' : 'Nothing here yet.'}</p>`;
  if (CP.view === 'cards') return `<div class="cp-folders">${list.map(folderHtml).join('')}</div>${list.length ? '' : none}`;
  return `<div class="card cp-card"><table class="data-table cp-table">
    <thead><tr class="heads"><th>Campaign</th><th class="num">Recipients</th><th>Delivered</th><th class="num">Read</th><th class="num">Replies</th><th>Date</th></tr></thead>
    <tbody>${list.length ? list.map(rowHtml).join('') : `<tr><td colspan="6" class="table-empty">${CP.q ? 'No campaigns match.' : 'Nothing here yet.'}</td></tr>`}</tbody></table></div>`;
}

// Where every message got to, as one bar in the folder's colour.
function folderBar(st, total) {
  const parts = [['read', st.read], ['del', st.delivered - st.read], ['sent', st.sent - st.delivered]].filter(([, n]) => n);
  const tip = parts.length ? `${st.read} read · ${st.delivered - st.read} delivered, not read yet${st.skipped ? ` · ${st.skipped} skipped` : ''}` : 'Nothing sent yet';
  return `<span class="cf-bar" title="${esc(tip)}">${parts.map(([k, n]) => `<i class="cf-${k}" style="width:${(100 * n) / Math.max(total, 1)}%"></i>`).join('')}</span>`;
}
function folderHtml({ k, st, status }) {
  return `<button type="button" class="cp-folder" data-open="${k.id}" style="--c:${colorOf(k)}" title="${esc(k.name)}">
    <span class="cf-tab"></span><span class="cf-paper"></span><span class="cf-body"></span>
    <span class="cp-folder-top">${status !== 'completed' ? `<span class="pill ${status}">${CP_STATUS[status]}</span>` : ''}</span>
    <span class="cp-folder-body"><b>${esc(k.name)}</b><small>${esc(k.tpl)} · ${esc(status === 'scheduled' ? `${shortDate(k.ts)}, ${S.fmtTime(k.ts)}` : shortDate(k.ts))}</small></span>
    ${folderBar(st, st.total)}
    <span class="cf-stats">
      <span><b>${st.total}</b>Recipient${st.total === 1 ? '' : 's'}</span>
      <span><b>${status === 'scheduled' ? '—' : pctOf(st.delivered, st.sent) + '%'}</b>Delivered</span>
      <span class="${st.replied ? 'has' : ''}"><b>${st.replied}</b>Repl${st.replied === 1 ? 'y' : 'ies'}</span>
    </span>
  </button>`;
}
function rowHtml({ k, st, status }) {
  return `<tr data-open="${k.id}" style="--c:${colorOf(k)}">
    <td><div class="cp-who">${ficon(k)}<div class="cp-name"><b>${esc(k.name)}</b><span>${esc(k.tpl)} · ${esc(S.whoLabel(k.who))}${status === 'scheduled' ? ' · <span class="pill scheduled">Scheduled</span>' : ''}</span></div></div></td>
    <td class="num">${st.total}</td>
    <td><div class="cp-bar"><span><i style="width:${pctOf(st.delivered, st.sent)}%"></i></span><b>${st.sent ? pctOf(st.delivered, st.sent) + '%' : '—'}</b></div></td>
    <td class="num">${st.delivered ? pctOf(st.read, st.delivered) + '%' : '—'}</td>
    <td class="num">${st.replied || '<span class="muted">0</span>'}</td>
    <td class="cp-date" title="${esc(fullDate(k.ts))}">${esc(shortDate(k.ts))}</td>
  </tr>`;
}
function calendarHtml(list) {
  const now = S.simNow();
  const m = CP.calMonth || new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1);
  CP.calMonth = m;
  const first = new Date(m.getFullYear(), m.getMonth(), 1 - m.getDay());
  const weeks = Math.ceil((m.getDay() + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7);
  const today = S.ymd(now);
  const inMonth = list.filter((k) => { const d = new Date(k.ts); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }).length;
  const chip = (k) => {
    const st = S.campaignStats(k), status = S.campaignStatus(k);
    const note = status === 'scheduled' ? S.fmtTime(k.ts) : st.delivered ? pctOf(st.read, st.delivered) + '% read' : 'Sent';
    return `<button type="button" class="cp-cal-chip ${status}" data-open="${k.id}" style="--c:${colorOf(k)}" title="${esc(k.name)} · ${st.total} recipients">${miniFolder(k)}<span class="cp-cal-t"><b>${esc(k.name)}</b><small>${esc(note)}</small></span></button>`;
  };
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i), key = S.ymd(d.getTime());
    const cs = list.filter((k) => S.ymd(k.ts) === key);
    cells += `<div class="cp-cal-day ${d.getMonth() !== m.getMonth() ? 'out' : ''} ${key === today ? 'today' : ''}"><span class="cp-cal-n">${d.getDate()}</span>${cs.map(chip).join('')}</div>`;
  }
  return `<div class="card cp-cal">
    <div class="cp-cal-head">
      <button type="button" class="dt-nav" data-calnav="-1" aria-label="Previous month">‹</button>
      <b>${esc(m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }))}</b>
      <button type="button" class="dt-nav" data-calnav="1" aria-label="Next month">›</button>
      <span class="sub">${inMonth ? `${inMonth} campaign${inMonth === 1 ? '' : 's'} this month` : 'No campaigns this month'}</span>
      <button type="button" class="btn sm quiet" data-calnav="0">Today</button>
    </div>
    <div class="cp-cal-week">${[...Array(7)].map((_, i) => `<span>${new Date(2023, 0, 1 + i).toLocaleDateString('en-IN', { weekday: 'short' })}</span>`).join('')}</div>
    <div class="cp-cal-grid">${cells}</div>
  </div>`;
}

// ---- one campaign ----
const CX = [
  { id: 'replied', name: 'Replied', mark: () => icon('reply', 14), what: 'Wrote back to this message.' },
  { id: 'read', name: 'Read', mark: () => waMark('read'), what: 'Opened it (blue ticks), no reply yet.' },
  { id: 'delivered', name: 'Delivered', mark: () => waMark('delivered'), what: 'On their phone, not opened yet.' },
  { id: 'sent', name: 'Sent', mark: () => waMark('sent'), what: 'Accepted by WhatsApp, phone not reached yet.' },
  { id: 'pending', name: 'Scheduled', mark: () => icon('clock', 14), what: 'Goes out at the scheduled time.' },
  { id: 'skipped', name: 'Skipped', mark: () => icon('ban', 14), what: 'Paused or stopped messages, so nothing was sent.' },
];
const CX_LABEL = Object.fromEntries(CX.map((x) => [x.id, x.name]));
function renderCampaign(sec, k) {
  const rs = S.recipients(k), status = S.campaignStatus(k), t = S.CAMPAIGN_TPLS[k.tpl];
  const n = Object.fromEntries(CX.map((x) => [x.id, rs.filter((r) => r.state === x.id).length]));
  const total = rs.length;
  const parts = CX.filter((x) => n[x.id]);
  const r = (i) => { const a = i === 0 ? 6 : 2, z = i === parts.length - 1 ? 6 : 2; return `${a}px ${z}px ${z}px ${a}px`; };
  const sample = rs[0]?.m || S.campaignMsg(k, { id: 'x', name: 'Ravi Kumar', vehicle: 'Swift', reg: '', branch: '' });
  const shows = [['all', 'All', total], ['replied', 'Replied', n.replied], ['notread', 'Not read', n.delivered + n.sent], ['skipped', 'Skipped', n.skipped]].filter(([key, , c]) => key === 'all' || c);
  if (!shows.some(([key]) => key === CP.show)) CP.show = 'all';
  const shown = rs.filter((x) => CP.show === 'all' || (CP.show === 'notread' ? ['delivered', 'sent'].includes(x.state) : x.state === CP.show));
  sec.innerHTML = `<div id="campaignDetail">
    <div class="cd-head">
      <div class="cd-title">
        <div class="cd-name"><button type="button" class="icon-btn cd-back" data-cp="back" title="Back to campaigns" aria-label="Back to campaigns">${icon('arrow-left', 22)}</button>${miniFolder(k)}<div>
          <h1>${esc(k.name)} <span class="pill ${status}">${CP_STATUS[status]}</span></h1>
          <p class="sub">Template <code>${esc(k.tpl)}</code> · ${esc(S.whoLabel(k.who))} · ${status === 'scheduled' ? `sends ${esc(relTime(k.ts))} (${esc(fullDate(k.ts))})` : `sent ${esc(fullDate(k.ts))}`}</p></div></div>
        <div class="cd-actions">
          ${status === 'scheduled' ? `<button class="btn primary" data-cp="now">${icon('send', 16)}Send now</button><button class="btn quiet danger" data-cp="cancel">Cancel campaign</button>` : `<button class="btn" data-cp="again" ${n.delivered + n.sent ? '' : 'disabled'}>${icon('refresh-cw', 15)}Send again to people who didn't read</button>`}
          <button class="btn quiet" data-cp="rename">${icon('square-pen', 15)}Rename</button>
        </div>
      </div>
    </div>
    <div class="cd-top">
      <div class="card cd-msg"><div class="cd-label">Message</div><div class="phone ${CP.msgOpen ? 'open' : ''}"><div class="bubble">${bubbleInner(sample)}</div></div>
        <div class="cd-msg-foot"><p class="sub">${rs[0] ? `As sent to <b>${esc(rs[0].c.name)}</b>` : `${esc(t.label)}`}</p><button type="button" class="btn sm quiet" data-cp="msgmore">${CP.msgOpen ? 'Show less' : 'Show full message'}</button></div></div>
      <div class="card cd-funnel"><div class="cx">
        <div class="cx-head"><span class="cd-label">Results</span></div>
        <div class="cx-figure"><span class="cx-num">${total}</span><span class="cx-of">${total === 1 ? 'customer in this campaign' : 'customers in this campaign'}</span></div>
        <div class="cx-bar">${parts.map((x, i) => `<i class="cx-seg" data-kind="${x.id}" data-sw="${x.id}" style="flex-grow:${n[x.id]};border-radius:${r(i)}" title="${x.name}: ${n[x.id]}"></i>`).join('')}</div>
        <div class="cx-chips">${parts.map((x) => `<span class="cx-chip" data-kind="${x.id}"><i class="cx-sw" data-sw="${x.id}"></i><span class="cx-mk">${x.mark()}</span>${x.name}<span class="cx-chip-n">(${n[x.id]})</span></span>`).join('')}</div>
        <div class="cx-rows vm-cx-rows">${parts.map((x) => `<div class="cx-row" data-kind="${x.id}"><i class="cx-sw" data-sw="${x.id}"></i><div class="cx-row-t"><b><span class="cx-mk">${x.mark()}</span>${x.name}</b><p>${x.what}</p></div><div class="cx-row-n"><b>${n[x.id]}</b><span>${pctOf(n[x.id], total)}%</span></div></div>`).join('')}</div>
      </div></div>
    </div>
    <div class="card cd-recips">
      <div class="cd-recips-head"><h2>Recipients</h2><div class="seg" id="cdShow">${shows.map(([key, l, c]) => `<button type="button" data-show="${key}" class="${CP.show === key ? 'active' : ''}">${l} <span class="n">${c}</span></button>`).join('')}</div></div>
      <table class="data-table vm-cd-table"><thead><tr class="heads"><th>Customer</th><th>Vehicle</th><th>Branch</th><th>Status</th><th>Reply</th></tr></thead>
        <tbody>${shown.map((x) => `<tr data-chat="${x.c.id}" title="Open the chat">
          <td><div class="ct-who">${avatar(x.c, 'sm')}<div class="ct-name"><b>${esc(x.c.name)}</b><span>${esc(x.c.phone)}</span></div></div></td>
          <td>${esc(x.c.vehicle)}</td><td>${esc(x.c.branch || '—')}</td>
          <td class="cd-st-${x.state}"><span class="vm-cd-st">${CX.find((y) => y.id === x.state).mark()}${x.state === 'skipped' ? esc(x.why) : CX_LABEL[x.state]}</span></td>
          <td class="vm-cd-reply">${x.reply ? esc(x.reply.body) : '<span class="muted">—</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="table-empty">Nobody here.</td></tr>'}</tbody></table>
      <p class="sub cd-grid-note">Click someone to open their chat.</p>
    </div>
  </div>`;
  wireCampaigns(sec);
}

function wireCampaigns(sec) {
  sec.onclick = (e) => {
    const open = e.target.closest('[data-open]');
    if (open) { CP.open = open.dataset.open; CP.show = 'all'; scrollTo(0, 0); return renderCampaigns(); }
    const nav = e.target.closest('[data-calnav]');
    if (nav) { const d = Number(nav.dataset.calnav), m = CP.calMonth; CP.calMonth = d ? new Date(m.getFullYear(), m.getMonth() + d, 1) : null; return renderCampaigns(); }
    const v = e.target.closest('#cpView [data-view]');
    if (v) { CP.view = v.dataset.view; localStorage.setItem('vm-cp-view', CP.view); return renderCampaigns(); }
    const sh = e.target.closest('#cdShow [data-show]');
    if (sh) { CP.show = sh.dataset.show; return renderCampaigns(); }
    const act = e.target.closest('[data-cp]')?.dataset.cp;
    const k = CP.open && S.campaign(CP.open);
    if (act === 'new') return newCampaignModal();
    if (act === 'back') { CP.open = null; return renderCampaigns(); }
    if (act === 'msgmore') { CP.msgOpen = !CP.msgOpen; return renderCampaigns(); }
    if (act === 'now') { S.mutate((s) => { s.campaigns.find((x) => x.id === k.id).ts = S.simNow() + 1000; }); toast(`Sending to ${k.ids.length} customers`, '', k.name); }
    if (act === 'cancel' && confirm(`Cancel “${k.name}”? Nobody will get it.`)) { S.cancelCampaign(k.id); CP.open = null; toast('Campaign cancelled'); }
    if (act === 'rename') { const name = prompt('Campaign name', k.name); if (name?.trim()) S.renameCampaign(k.id, name); }
    if (act === 'again') {
      const ids = S.recipients(k).filter((x) => ['delivered', 'sent'].includes(x.state)).map((x) => x.c.id);
      const id = S.createCampaign({ name: `${k.name} (again)`, tpl: k.tpl, who: k.who, ts: 0 });
      S.mutate((s) => { s.campaigns.find((x) => x.id === id).ids = ids; });
      CP.open = id;
      toast(`Sent again to ${ids.length} customer${ids.length === 1 ? '' : 's'} who didn't read it`);
    }
  };
  const search = $('#cpSearch', sec);
  if (search) search.oninput = () => { CP.q = search.value.trim(); $('#cpResults', sec).innerHTML = cpResultsHtml(); };
  const filter = $('#cpFilter', sec);
  if (filter) filter.onchange = () => { CP.filter = filter.value; renderCampaigns(); };
  const sort = $('#cpSortBtn', sec);
  if (sort) sort.onclick = (e) => { e.stopPropagation(); menu(e.currentTarget, Object.entries(CP_SORTS).map(([key, label]) => ({ label, checked: CP.sort === key, action: () => { CP.sort = key; renderCampaigns(); } }))); };
  const sum = $('.cp-sum-btn', sec);
  if (sum) {
    const show = () => { headTip.innerHTML = $('.cp-summary', sec).innerHTML; headTip.classList.remove('hidden'); const r = sum.getBoundingClientRect(); headTip.style.left = Math.max(8, Math.min(r.left, innerWidth - headTip.offsetWidth - 8)) + 'px'; headTip.style.top = r.bottom + 8 + 'px'; };
    const hide = () => headTip.classList.add('hidden');
    sum.onmouseenter = show; sum.onfocus = show; sum.onmouseleave = hide; sum.onblur = hide;
  }
}
const headTip = Object.assign(document.createElement('div'), { className: 'chart-tip head-tip hidden' });
document.body.append(headTip);

// New campaign: name, template, who gets it and when. Customers get it in WhatsApp (the phone demo shows it).
function newCampaignModal() {
  const now = S.simNow();
  const later = new Date(S.midnight(now) + S.DAY + 10 * 3600e3);
  const local = (d) => `${S.ymd(d.getTime())}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const row = (ico, input, label) => `<label class="cte-row"><span class="cte-ico" title="${label}">${icon(ico, 16)}</span>${input}</label>`;
  const body = openModal('New campaign', `
    <form id="cpForm" class="cte vm-cp-form">
      <div class="cte-sec">
        <div class="cte-label">Campaign</div>
        <div class="cte-rows">
          ${row('square-pen', `<input name="name" required placeholder="Campaign name, e.g. Sankranti service camp" aria-label="Campaign name" autocomplete="off" />`, 'Name')}
          ${row('file-text', `<select name="tpl" class="vm-sel" aria-label="Template">${Object.entries(S.CAMPAIGN_TPLS).map(([key, t]) => `<option value="${key}">${esc(t.label)}</option>`).join('')}</select>`, 'Template')}
        </div>
      </div>
      <div class="cte-sec">
        <div class="cte-label">Send to</div>
        <div class="seg vm-cp-seg" id="cpWho">${[['all', 'All customers'], ['branch', 'One branch'], ['vehicle', 'One model']].map(([key, l], i) => `<button type="button" data-who="${key}" class="${i ? '' : 'active'}">${l}</button>`).join('')}</div>
        <div class="cte-rows hidden" id="cpWhoPick">${row('map-pin', `<select name="branch" class="vm-sel" aria-label="Branch">${S.BRANCHES.map((b) => `<option>${esc(b)}</option>`).join('')}</select>`, 'Branch')}</div>
        <div class="cte-rows hidden" id="cpModelPick">${row('tag', `<input name="vehicle" list="vmModelsCp" value="Swift" placeholder="Model, e.g. Swift" aria-label="Model" autocomplete="off" />`, 'Model')}<datalist id="vmModelsCp">${S.VEHICLES.map((v) => `<option value="${esc(v)}"></option>`).join('')}</datalist></div>
        <p class="sub vm-cp-count" id="cpCount"></p>
      </div>
      <div class="cte-sec">
        <div class="cte-label">When</div>
        <div class="seg vm-cp-seg" id="cpWhen"><button type="button" data-when="now" class="active">Send now</button><button type="button" data-when="later">Schedule</button></div>
        <div class="cte-rows hidden" id="cpLater">${row('calendar-days', `<input name="at" type="datetime-local" value="${local(later)}" min="${local(new Date(now))}" aria-label="Send on" />`, 'Send on')}</div>
      </div>
      <div class="cte-sec"><div class="cte-label">Preview</div><div class="tpl-chat vm-cp-preview"><div class="bubble" id="cpPreview"></div></div></div>
      <div class="modal-actions cte-actions">
        <button type="button" class="btn quiet" id="cpCancel">Cancel</button>
        <button class="btn primary" id="cpGo">${icon('send', 15)}Send campaign</button>
      </div>
    </form>`, 'cte-box');
  const f = $('#cpForm', body);
  let who = 'all', when = 'now';
  const whoObj = () => (who === 'all' ? { kind: 'all' } : who === 'branch' ? { kind: 'branch', value: f.branch.value } : { kind: 'vehicle', value: f.vehicle.value });
  const update = () => {
    const list = S.audience(whoObj());
    const why = list.map((c) => S.skipReason(c)).filter(Boolean);
    const skip = why.length;
    const kinds = [['paused', 'paused'], ['opted out', 'opted out'], ['offers off', 'turned offers off']].map(([k, l]) => { const n = why.filter((w) => w === k).length; return n ? `${n} ${l}` : ''; }).filter(Boolean).join(', ');
    $('#cpCount', body).innerHTML = list.length ? `${icon('users', 14)} Goes to <b>${list.length - skip} customer${list.length - skip === 1 ? '' : 's'}</b> with WhatsApp messages on${skip ? ` · skipped: ${kinds}` : ''}` : `${icon('users', 14)} No customers with messages on match this.`;
    const c = list[0] || { id: 'x', name: 'Ravi Kumar', vehicle: 'Swift', branch: '' };
    $('#cpPreview', body).innerHTML = bubbleInner(S.campaignMsg({ id: 'x', tpl: f.tpl.value, ts: 0, ids: [] }, c));
    $('#cpGo', body).innerHTML = `${icon('send', 15)}${when === 'now' ? 'Send campaign' : 'Schedule campaign'}`;
    $('#cpGo', body).disabled = !(list.length - skip);
    if (!f.name.dataset.touched) f.name.value = S.CAMPAIGN_TPLS[f.tpl.value].label;
  };
  f.name.oninput = () => (f.name.dataset.touched = '1');
  $$('#cpWho [data-who]', body).forEach((b) => (b.onclick = () => {
    who = b.dataset.who;
    $$('#cpWho button', body).forEach((x) => x.classList.toggle('active', x === b));
    $('#cpWhoPick', body).classList.toggle('hidden', who !== 'branch');
    $('#cpModelPick', body).classList.toggle('hidden', who !== 'vehicle');
    update();
  }));
  $$('#cpWhen [data-when]', body).forEach((b) => (b.onclick = () => {
    when = b.dataset.when;
    $$('#cpWhen button', body).forEach((x) => x.classList.toggle('active', x === b));
    $('#cpLater', body).classList.toggle('hidden', when !== 'later');
    update();
  }));
  f.tpl.onchange = f.branch.onchange = f.vehicle.onchange = update;
  f.vehicle.oninput = update;
  $('#cpCancel', body).onclick = closeModal;
  update();
  f.name.select();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const ts = when === 'later' ? new Date(f.at.value).getTime() : 0;
    if (when === 'later' && !(ts > S.simNow())) { toast('Pick a time in the future', 'error'); return; }
    const id = S.createCampaign({ name: f.name.value || S.CAMPAIGN_TPLS[f.tpl.value].label, tpl: f.tpl.value, who: whoObj(), ts });
    closeModal();
    CP.open = id;
    renderCampaigns();
    toast(when === 'later' ? `Scheduled for ${fullDate(ts)}` : 'Customers are getting it on WhatsApp now. Open the phone demo to see it.', '', f.name.value || 'Campaign');
  });
}

// ---------- Numbers ----------
function renderNumbers() {
  const cs = S.contacts();
  const out = cs.flatMap((c) => S.thread(c).filter((m) => m.dir === 'out').map((m) => S.status(c, m)));
  const read = out.filter((s) => s === 'read').length;
  $('#tab-numbers').innerHTML = `
    <div class="section-head"><div><h1>Sender numbers</h1><p class="sub">The WhatsApp number your customers see messages from.</p></div></div>
    <div class="cards">
      <div class="card sender-card">
        <div class="sender-id">
          <span class="sender-photo vm-sender-photo"><img src="/brand/logo-mark.png" alt="" /></span>
          <div class="sender-who"><span class="sender-vrow"><b class="sender-vname">${S.BUSINESS.name}</b><span class="vm-verified" title="Verified business">${verifiedSvg(15)}</span></span><span class="sender-num">${S.BUSINESS.phone}</span></div>
          <label title="Number is in use">${toggleHtml({ checked: true, size: 'sm' })}</label>
        </div>
        <div class="num-stats">
          <div class="num-stat"><b>${cs.filter((c) => c.activeFrom).length}<small> / 1,000</small></b><span>customers today</span><div class="meter"><span style="width:${Math.max(2, cs.length / 10)}%"></span></div></div>
          <div class="num-stat"><b>${out.length}</b><span>sent in total</span></div>
          <div class="num-stat"><b>${out.length ? Math.round((100 * read) / out.length) + '%' : '—'}</b><span>read</span></div>
        </div>
        <dl class="kv">
          <dt>Label</dt><dd>${S.BUSINESS.label}</dd>
          <dt>Display name</dt><dd><span class="tag good">Approved</span></dd>
          <dt>Quality</dt><dd><span class="tag good">High</span></dd>
          <dt>Meta limit</dt><dd>1,000 customers a day</dd>
          <dt>Connection</dt><dd><span class="tag good">Connected</span></dd>
        </dl>
        <div class="row tight"><button class="btn sm" id="numTest">${icon('zap', 15)}Test connection</button></div>
      </div>
    </div>`;
  $('#numTest').onclick = () => toast('Varun Motors Service is connected to WhatsApp.', '', 'Connected');
}
export const verifiedSvg = (s = 16) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true"><path fill="#1d9bf0" d="M12 1.5l2.6 1.9 3.2-.2 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3.1L2.6 15.8l1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.2z"/><path d="m8 12.3 2.6 2.6L16.2 9.3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---------- Templates ----------
function renderTemplates() {
  $('#tab-templates').innerHTML = `
    <div class="section-head"><div><h1>Templates</h1><p class="sub">The messages the bot sends by itself. Meta approved each one; the bot fills in the customer's name, vehicle and dates.</p></div></div>
    <div class="cards">${S.templates().map((t) => `
      <div class="card tpl-card">
        <div class="li-head"><h3 class="tpl-title"><span class="tpl-name">${esc(t.name)}</span></h3><span class="tpl-head-r"><span class="pill APPROVED">Approved</span></span></div>
        <div class="li-meta">English · ${t.category}</div>
        <div class="vm-when">${icon('clock', 14)}<span>${esc(t.when)}</span></div>
        <div class="tpl-chat"><div class="bubble">${bubbleInner(t.msg)}</div></div>
      </div>`).join('')}</div>`;
}

// ---------- Settings ----------
// SendON's settings layout: tabs on top, each panel made of groups (title + line on the left, a card of rows on the right).
const SET_TABS = [['messages', 'send', 'Bot messages'], ['demo', 'clock', 'Demo'], ['appearance', 'sun-moon', 'Appearance']];
let setTab = 'messages';
const TIMES = Array.from({ length: 30 }, (_, i) => { const m = 6 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const unitInput = (key, val, unit, max) => `<div class="set-ctl sm"><div class="set-unit"><input type="number" min="1" ${max ? `max="${max}"` : ''} data-set="${key}" value="${val}" aria-label="${unit}" /><span>${unit}</span></div></div>`;
function renderSettings() {
  const s = S.settings();
  const theme = document.documentElement.dataset.theme;
  const sec = $('#tab-settings');
  if (sec.contains(document.activeElement) && document.activeElement.matches('input, select')) return; // don't redraw under the cursor
  const row = (title, sub, ctl) => `<div class="setting-row"><div><div class="setting-title">${title}</div><div class="sub">${sub}</div></div>${ctl}</div>`;
  const panels = {
    messages: `
      <section class="set-group">
        <header class="set-gh"><h3>Daily greetings</h3><p>A short good-morning or car-care tip, a different one each day.</p><p>Each customer can get them every day, once a week or not at all: change it on their contact.</p></header>
        <div class="card la-host set-gc">
          ${row('Send daily greetings', 'To every customer with WhatsApp messages on.', toggleHtml({ checked: s.greetings, attrs: 'data-set="greetings"' }))}
          ${row('Send at', 'India time, every day.', `<div class="set-ctl sm"><select data-set="greetTime" aria-label="Send at" ${s.greetings ? '' : 'disabled'}>${TIMES.map((t) => `<option value="${t}" ${t === s.greetTime ? 'selected' : ''}>${S.to12(t)}</option>`).join('')}</select></div>`)}
        </div>
      </section>
      <section class="set-group">
        <header class="set-gh"><h3>Free service reminders</h3><p>Counted from the day the customer bought the vehicle. A reminder goes out before each service, and a checklist on the day.</p></header>
        <div class="card la-host set-gc">
          ${row('Send service reminders', 'For the 1st and 2nd free service.', toggleHtml({ checked: s.service, attrs: 'data-set="service"' }))}
          ${row('1st free service', 'Days after purchase.', unitInput('s1Days', s.s1Days, 'days'))}
          ${row('2nd free service', 'Days after purchase.', unitInput('s2Days', s.s2Days, 'days'))}
          ${row('Remind them', 'Days before each service.', unitInput('remindBefore', s.remindBefore, 'days', 14))}
        </div>
      </section>`,
    demo: `
      <section class="set-group">
        <header class="set-gh"><h3>Demo clock</h3><p>Only for this prototype: move time forward to watch the bot's messages arrive.</p></header>
        <div class="card la-host set-gc">
          ${row('Move time', `Now: ${esc(new Date(S.simNow()).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}`, `<div class="row tight"><button class="btn sm" data-clock="next">Next day</button><button class="btn sm" data-clock="week">+7 days</button><button class="btn sm quiet" data-clock="reset">Back to today</button></div>`)}
        </div>
      </section>
      <section class="set-group set-danger">
        <header class="set-gh"><h3>Start over</h3><p>Put the sample customers back.</p></header>
        <div class="card la-host set-gc">
          ${row('Reset demo data', 'Removes every customer and message you added.', `<button class="btn quiet danger" id="resetAll">${icon('delete', 14)}Reset</button>`)}
        </div>
      </section>`,
    appearance: `
      <section class="set-group">
        <header class="set-gh"><h3>Theme</h3><p>Just for you, on this browser.</p></header>
        <div class="card la-host set-gc">
          ${row('Theme', "Match system follows your computer's light or dark mode.", `<div class="seg" role="radiogroup" aria-label="Theme">${[['light', 'sun', 'Light'], ['auto', 'sun-moon', 'Match system'], ['dark', 'moon', 'Dark']].map(([k, ic, l]) => `<button type="button" data-theme-set="${k}" class="${theme === k ? 'active' : ''}">${icon(ic, 15)}${l}</button>`).join('')}</div>`)}
        </div>
      </section>`,
  };
  sec.innerHTML = `
    <div class="section-head set-head"><div><h1>Settings</h1><p class="sub">When the bot messages customers, and how this prototype behaves.</p></div></div>
    <div class="set-top"><nav class="set-tabs" role="tablist" aria-label="Settings sections">${SET_TABS.map(([k, ic, l]) => `<button type="button" role="tab" data-stab="${k}" class="${setTab === k ? 'active' : ''}" aria-selected="${setTab === k}">${icon(ic, 15)}${l}</button>`).join('')}</nav></div>
    <div class="set-panel" role="tabpanel">${panels[setTab]}</div>`;
  const tabs = $('.set-tabs', sec);
  const placeBar = () => { const on = $('.active', tabs); if (on && on.offsetWidth) { tabs.style.setProperty('--bar-x', on.offsetLeft - 4 + 'px'); tabs.style.setProperty('--bar-w', on.offsetWidth + 'px'); } };
  placeBar(); requestAnimationFrame(placeBar);
  $$('[data-stab]', sec).forEach((b) => (b.onclick = () => { setTab = b.dataset.stab; renderSettings(); }));
  $$('[data-set]', sec).forEach((el) => (el.onchange = () => {
    const k = el.dataset.set;
    const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(1, Number(el.value) || 1) : el.value;
    S.mutate((st) => { st.settings[k] = v; });
    toast('Saved');
    if (el.type === 'checkbox') { el.blur(); renderSettings(); }
  }));
  $$('[data-clock]', sec).forEach((b) => (b.onclick = () => ({ next: S.skipToNextMorning, week: () => S.skipDays(7), reset: S.resetClock })[b.dataset.clock]()));
  $('#resetAll')?.addEventListener('click', () => { if (confirm('Reset the prototype to its sample customers?')) { S.reset(); ui.chat = ui.ctOpen = null; toast('Demo data reset'); } });
  $$('[data-theme-set]', sec).forEach((b) => (b.onclick = () => { localStorage.setItem('theme', b.dataset.themeSet); window.applyTheme(b.dataset.themeSet); renderSettings(); }));
}

// ---------- start ----------
showTab(location.pathname.slice(1) || 'overview', false);
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('nav-instant')));
