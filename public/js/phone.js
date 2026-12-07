// /whatsapp-demo: the customer's phone. Shows the Varun Motors chat the way WhatsApp draws it (dark theme), and
// sends the customer's taps and typing back through store.js, where the bot answers them.
import * as S from './store.js';

const { esc, fmtText, artHtml } = S;
const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
const ui = { who: null, screen: 'chat', expanded: new Set(), seenIds: new Set(), sig: '', known: new Set(S.contacts().map((c) => c.id)), sheet: null };

// ---------- icons (WhatsApp's own shapes) ----------
const I = {
  back: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z"/></svg>',
  kebab: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
  verified: (s = 16) => `<svg class="verified" viewBox="0 0 24 24" width="${s}" height="${s}"><path fill="#1d9bf0" d="M12 1.5l2.6 1.9 3.2-.2 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3.1L2.6 15.8l1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.2z"/><path d="m8 12.3 2.6 2.6L16.2 9.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  reply: '<svg viewBox="0 0 24 24" width="19" height="19"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M3 5h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7z"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  emoji: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 17.5a5.5 5.5 0 0 0 5-3.2H7a5.5 5.5 0 0 0 5 3.2z"/></svg>',
  clip: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6z" transform="rotate(45 12 12)"/></svg>',
  cam: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M2 21 23 12 2 3v7l15 2-15 2z"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6zm0 5L12 18.2l4.6-4.6L18 15l-6 6-6-6z" transform="translate(0 -4)"/></svg>',
  dl: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M11 4h2v9.2l3.6-3.6L18 11l-6 6-6-6 1.4-1.4 3.6 3.6z M5 19h14v2H5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M18 8h-1V6A5 5 0 0 0 7 6v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9z"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/></svg>',
  cam2: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M19 3H5a2 2 0 0 0-2 2v14l4-4h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-2 9H7v-2h10zm0-3H7V7h10z"/></svg>',
};
const ticks = () => `<svg class="wa-tick" viewBox="0 0 18 11" width="16" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 5.8 4.2 9 11 1.8"/><path d="M7.6 8.4 8.2 9 15 1.8"/></svg>`;
const avatar = (cls = '') => `<span class="av ${cls}"><img src="/brand/logo-mark.png" alt="" /></span>`;

// ---------- whose phone ----------
function pickDefault() {
  const id = new URLSearchParams(location.search).get('c') || sessionStorage.getItem('vm-who');
  const cs = S.contacts();
  return (cs.find((c) => c.id === id) || cs.find((c) => c.activeFrom) || cs[0])?.id || null;
}
function setWho(id, screen = 'chat') {
  ui.who = id;
  ui.screen = screen;
  ui.expanded.clear();
  ui.seenIds.clear();
  ui.sheet = null;
  closeDemo();
  sessionStorage.setItem('vm-who', id || '');
  const u = new URL(location.href);
  u.searchParams.set('c', id);
  history.replaceState({}, '', u);
  ui.sig = '';
  app.innerHTML = '';
  render();
}
function fillWho(sel) {
  sel.innerHTML = S.contacts().map((c) => `<option value="${c.id}" ${c.id === ui.who ? 'selected' : ''}>${esc(c.name)}${c.activeFrom ? '' : ' (messages off)'}</option>`).join('');
}
$('#who').onchange = (e) => setWho(e.target.value);
$('#next').onclick = () => S.skipToNextMorning();
$('#today').onclick = () => S.resetClock();
// Demo date: a calendar (SendON's) to jump to any day from today on.
$('#clockBtn').onclick = (e) => window.DatePick.open(e.currentTarget, {
  value: new Date(S.midnight(S.simNow())), min: new Date(S.midnight(Date.now())), today: new Date(S.midnight(Date.now())), title: 'Jump to a day',
  onPick: (d) => { S.jumpTo(d.getTime()); phoneToast(S.midnight(d.getTime()) <= S.midnight(Date.now()) ? 'Back to today' : `Moved to ${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, 9:30 AM`); },
});

// ---------- render ----------
function sig() {
  const c = S.contact(ui.who);
  if (!c) return 'none' + S.contacts().length;
  const t = S.thread(c);
  return JSON.stringify([ui.screen, c.id, c.activeFrom, S.contacts().map((x) => x.id + x.name + x.activeFrom).join(), t.length, t.at(-1)?.id, typing(c), [...ui.expanded].join()]);
}
const typing = (c) => (S.getState().events[c.id] || []).some((m) => m.dir === 'out' && m.ts > S.simNow() && m.ts - S.simNow() < 4000);

function render(force = false) {
  const now = S.simNow();
  const time = new Date(now).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false });
  $('#sbTime').textContent = time;
  $('#clock').textContent = new Date(now).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  $('#today').classList.toggle('hidden', Math.abs(S.settings().clockOffset) < 60000);
  fillWho($('#who'));
  // a customer just added in the dashboard: show their phone
  for (const c of S.contacts()) if (!ui.known.has(c.id)) { ui.known.add(c.id); if (c.activeFrom) return setWho(c.id); }
  if (!S.contact(ui.who)) { ui.who = pickDefault(); }
  const s = sig();
  if (!force && s === ui.sig) return;
  ui.sig = s;
  if (ui.screen === 'list') renderList(); else renderChat();
}
S.onChange(() => render());
setInterval(() => render(), 700);

// ---------- chats list ----------
function renderList() {
  const c = S.contact(ui.who);
  const t = c ? S.thread(c) : [];
  const last = t.at(-1);
  const unread = c ? t.filter((m) => m.dir === 'out' && m.ts > (S.getState().seen[c.id] || 0)).length : 0;
  const today = S.midnight(S.simNow());
  const when = !last ? '' : last.ts >= today ? S.fmtTime(last.ts) : last.ts >= today - S.DAY ? 'Yesterday' : new Date(last.ts).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' });
  app.innerHTML = `
    <div class="wl-head"><h1>WhatsApp</h1><span class="icons">${I.cam2}<button type="button" class="kebab" aria-label="Demo controls">${I.kebab}</button></span></div>
    <div class="wl-search">${I.search}<span>Ask Meta AI or Search</span></div>
    <div class="wl-chips"><span class="on">All</span><span>Unread${unread ? ' ' + unread : ''}</span><span>Favourites</span><span>Groups</span></div>
    ${last ? `<div class="wl-row ${unread ? 'unread' : ''}" id="openChat">${avatar()}
      <div class="wl-main"><div class="wl-top"><b>${S.BUSINESS.name}${I.verified(15)}</b><time>${when}</time></div>
      <div class="wl-bot"><span>${last.dir === 'in' ? ticks() : ''}${esc(S.preview(last))}</span>${unread ? `<i>${unread}</i>` : ''}</div></div></div>
      <div class="wl-note">${I.lock} Your personal messages are end-to-end encrypted</div>`
    : `<div class="wl-empty">No chats yet.<br>When Varun Motors starts messages for ${esc(c?.name || 'this customer')}, their chat shows up here.</div>`}
    <span class="wl-fab">${I.chat}</span>`;
  $('#openChat')?.addEventListener('click', () => { ui.screen = 'chat'; ui.sig = ''; app.innerHTML = ''; render(); });
}

// ---------- chat ----------
function renderChat() {
  const c = S.contact(ui.who);
  if (!c) { app.innerHTML = '<div class="wl-empty">No customers yet. Add one in the dashboard.</div>'; return; }
  if (!$('#waBody')) {
    app.innerHTML = `
      <header class="wa-head">
        <button class="back" id="back" aria-label="Back">${I.back}</button>${avatar('sm')}
        <div class="wa-title"><b>${S.BUSINESS.name}${I.verified(16)}</b><small id="waSub"></small></div>
        <button type="button" class="kebab" aria-label="Demo controls">${I.kebab}</button>
      </header>
      <div class="wa-body" id="waBody"></div>
      <button class="wa-jump hidden" id="jump" aria-label="Newest">${I.down}</button>
      <form class="wa-comp" id="comp" autocomplete="off">
        <div class="wa-field"><span class="ic">${I.emoji}</span><input id="txt" placeholder="Message" aria-label="Message" /><span class="ic">${I.clip}</span><span class="ic cam">${I.cam}</span></div>
        <button class="wa-send" id="sendBtn" aria-label="Send">${I.mic}</button>
      </form>`;
    $('#back').onclick = () => { ui.screen = 'list'; ui.sig = ''; render(); };
    const txt = $('#txt');
    txt.addEventListener('input', () => { $('#sendBtn').innerHTML = txt.value.trim() ? I.send : I.mic; $('.wa-field .cam').classList.toggle('hidden', Boolean(txt.value.trim())); });
    $('#comp').onsubmit = (e) => {
      e.preventDefault();
      const v = txt.value.trim();
      if (!v) return;
      txt.value = '';
      txt.dispatchEvent(new Event('input'));
      S.customerSend(c.id, v);
    };
    const body = $('#waBody');
    body.addEventListener('scroll', () => $('#jump').classList.toggle('hidden', body.scrollHeight - body.scrollTop - body.clientHeight < 200));
    $('#jump').onclick = () => body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
    body.addEventListener('click', onChatClick);
  }
  $('#waSub').textContent = typing(c) ? 'typing…' : 'Business account';
  $('#waSub').classList.toggle('typing', typing(c));

  const body = $('#waBody');
  const near = body.scrollHeight - body.scrollTop - body.clientHeight < 160 || !body.dataset.drawn;
  const msgs = S.thread(c);
  const first = !body.dataset.drawn;
  let html = `<div class="wa-sys">${I.lock} This business uses a secure service from Meta to manage this chat. Tap to learn more.</div>`;
  if (!c.activeFrom && !msgs.length) html += `<div class="wa-sys">Varun Motors hasn't messaged ${esc(c.name.split(' ')[0])} yet. Turn on WhatsApp messages for them in the dashboard.</div>`;
  let prevDay = null, prev = null;
  for (const m of msgs) {
    const d = S.midnight(m.ts);
    if (d !== prevDay) { html += `${prevDay ? '</section>' : ''}<section class="wa-dayblock"><div class="wa-day"><span>${dayLabel(m.ts)}</span></div>`; prevDay = d; prev = null; }
    const side = m.dir === 'out' ? 'in' : 'out'; // on the customer's phone, the business is on the left
    const gap = !prev || prev.dir !== m.dir;
    const fresh = !first && !ui.seenIds.has(m.id);
    ui.seenIds.add(m.id);
    html += `<div class="wa-row ${side} ${gap ? 'gap' : ''} ${fresh ? 'fresh' : ''}">${m.dir === 'out' ? businessMsg(c, m, msgs) : customerMsg(c, m)}</div>`;
    prev = m;
  }
  if (prevDay) html += '</section>';
  if (typing(c)) html += `<div class="wa-row in gap fresh"><div class="wa-card"><span class="wa-typing"><i></i><i></i><i></i></span></div></div>`;
  body.innerHTML = html;
  body.dataset.drawn = '1';
  if (near) body.scrollTop = body.scrollHeight;
  if (document.visibilityState === 'visible') S.markSeen(c.id);
  renderSheet();
}
function dayLabel(ms) {
  const today = S.midnight(S.simNow()), d = S.midnight(ms);
  if (d === today) return 'Today';
  if (d === today - S.DAY) return 'Yesterday';
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

// A message from Varun Motors: picture or PDF, text with "Read more", footer, time, then its buttons.
function businessMsg(c, m, msgs) {
  let h = '<div class="wa-card"><div class="wa-bub">';
  if (m.header?.kind === 'image') h += `<div class="wa-img">${artHtml(m.header.art)}</div>`;
  if (m.header?.kind === 'doc') h += `<div class="wa-doc"><span class="pdf">PDF</span><div><b>${esc(m.header.name)}</b><small>${esc(m.header.size)} • PDF</small></div><span class="dl">${I.dl}</span></div>`;
  const long = m.body.length > 230 && !ui.expanded.has(m.id);
  const text = long ? m.body.slice(0, m.body.lastIndexOf(' ', 170)) + '...' : m.body;
  h += `<div class="wa-text">${fmtText(text)}${long ? ` <span class="wa-more" data-more="${m.id}">Read more</span>` : ''}</div>`;
  if (m.footer) h += `<div class="wa-foot">${esc(m.footer)}</div>`;
  h += `<span class="wa-meta">${S.fmtTime(m.ts)}</span><div class="wa-clear"></div></div>`;
  const used = new Set(msgs.filter((x) => x.dir === 'in' && x.quote === m.id).map((x) => x.body));
  const btns = [
    ...(m.buttons || []).map((b) => `<button class="wa-btn ${used.has(b.text) ? 'used' : ''}" data-btn="${esc(b.text)}" data-type="${b.type}" data-mid="${m.id}">${b.type === 'phone' ? I.phone : I.reply}${esc(b.text)}</button>`),
    ...(m.list ? [`<button class="wa-btn" data-list="${m.id}">${I.list}${esc(m.list.button)}</button>`] : []),
  ];
  if (btns.length) h += `<div class="wa-btns">${btns.join('')}</div>`;
  return h + '</div>';
}
// The customer's own message: what they replied to (quoted), the text, time and blue ticks.
function customerMsg(c, m) {
  let h = '<div class="wa-card"><div class="wa-bub">';
  if (m.quote) {
    const q = S.byId(c, m.quote);
    if (q) {
      const lines = (q.body || '').replace(/[*_]/g, '').split('\n').filter((x) => x.trim()).slice(0, 2);
      h += `<div class="wa-quote"><div><b>${S.BUSINESS.name}${I.verified(12)}</b>${lines.map((l) => `<span>${esc(l)}</span>`).join('')}</div></div>`;
    }
  }
  h += `<div class="wa-text">${fmtText(m.body)}</div><span class="wa-meta">${S.fmtTime(m.ts)}${ticks()}</span><div class="wa-clear"></div></div></div>`;
  return h;
}

function onChatClick(e) {
  const c = S.contact(ui.who);
  const more = e.target.closest('[data-more]');
  if (more) { ui.expanded.add(more.dataset.more); render(true); return; }
  const b = e.target.closest('[data-btn]');
  if (b) {
    if (b.dataset.type === 'phone') return phoneToast(`Calling ${c.branch || 'Varun Motors'}…`);
    S.customerSend(c.id, b.dataset.btn, b.dataset.mid);
    return;
  }
  const l = e.target.closest('[data-list]');
  if (l) { ui.sheet = { mid: l.dataset.list, picked: null }; renderSheet(); }
}

// ---------- the list picker (bottom sheet) ----------
function renderSheet() {
  const screen = $('.screen');
  screen.querySelectorAll('.wa-scrim, .wa-sheet').forEach((el) => el.remove());
  if (!ui.sheet) return;
  const c = S.contact(ui.who);
  const m = S.byId(c, ui.sheet.mid);
  if (!m?.list) { ui.sheet = null; return; }
  screen.insertAdjacentHTML('beforeend', `<div class="wa-scrim" id="scrim"></div>
    <div class="wa-sheet" role="dialog" aria-label="${esc(m.list.title)}">
      <div class="grab"></div>
      <header><button id="sheetX" aria-label="Close">${I.close}</button><h2>${esc(m.list.title)}</h2></header>
      <div class="wa-opts">${m.list.options.map((o) => `<button class="wa-opt ${ui.sheet.picked === o ? 'on' : ''}" data-opt="${esc(o)}">${esc(o)}<span class="wa-radio"></span></button>`).join('')}</div>
      <div class="hint">Tap to select an item</div>
    </div>`);
  const close = () => { ui.sheet = null; renderSheet(); };
  $('#scrim').onclick = close;
  $('#sheetX').onclick = close;
  screen.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => {
    const opt = b.dataset.opt, mid = ui.sheet.mid;
    ui.sheet.picked = opt;
    b.classList.add('on');
    setTimeout(() => { ui.sheet = null; renderSheet(); S.customerSend(c.id, opt, mid); }, 280);
  }));
}

function phoneToast(text) {
  const el = document.createElement('div');
  el.className = 'wa-toast';
  el.textContent = text;
  $('.screen').append(el);
  setTimeout(() => el.remove(), 2200);
}

// ---------- demo controls (the ⋮ button): whose phone, date and time; the side panel's controls, for small screens ----------
const DEMO_TIMES = Array.from({ length: 33 }, (_, i) => { const m = 6 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const to12 = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const CAL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>';
function closeDemo() { document.querySelectorAll('.wa-scrim.demo, .wa-sheet.demo').forEach((el) => el.remove()); }
function demoDayLabel() { return new Date(S.simNow()).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
function demoTimeOptions() {
  const now = S.simNow(), day = S.midnight(now), realNow = Date.now();
  const cur = new Date(now), curT = `${String(cur.getHours()).padStart(2, '0')}:${String(cur.getMinutes()).padStart(2, '0')}`;
  const list = DEMO_TIMES.includes(curT) ? DEMO_TIMES : [...DEMO_TIMES, curT].sort();
  return list.map((t) => { const [h, m] = t.split(':').map(Number); const past = day + h * 3600000 + m * 60000 < realNow - 60000;
    return `<option value="${t}" ${t === curT ? 'selected' : ''} ${past && t !== curT ? 'disabled' : ''}>${to12(t)}</option>`; }).join('');
}
function openDemo() {
  closeDemo();
  const screen = $('.screen');
  const moved = Math.abs(S.settings().clockOffset) >= 60000;
  screen.insertAdjacentHTML('beforeend', `<div class="wa-scrim demo" id="demoScrim"></div>
    <div class="wa-sheet demo" role="dialog" aria-label="Demo controls">
      <div class="grab"></div>
      <header><button type="button" id="demoX" aria-label="Close">${I.close}</button><h2>Demo controls</h2></header>
      <div class="dm-body">
        <label class="dm-field"><span>Whose phone</span><select id="demoWho"></select></label>
        <div class="dm-row">
          <div class="dm-field"><span>Date</span><button type="button" class="dm-date" id="demoDate">${CAL}<b>${esc(demoDayLabel())}</b></button></div>
          <label class="dm-field dm-time"><span>Time</span><select id="demoTime">${demoTimeOptions()}</select></label>
        </div>
        <div class="dm-acts"><button type="button" class="dm-btn primary" id="demoNext">Next day →</button>${moved ? '<button type="button" class="dm-btn" id="demoToday">Back to today</button>' : ''}</div>
        <p class="dm-note">Moving the date forward shows the greetings and service reminders that arrive on that day.</p>
        <a class="dm-link" href="/contacts" target="_blank" rel="noopener">Open the dashboard ↗</a>
      </div>
    </div>`);
  fillWho($('#demoWho'));
  const done = (msg) => { closeDemo(); if (msg) phoneToast(msg); };
  const at = () => new Date(S.simNow()).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  $('#demoScrim').onclick = () => closeDemo();
  $('#demoX').onclick = () => closeDemo();
  $('#demoWho').onchange = (e) => { const c = S.contact(e.target.value); setWho(e.target.value, ui.screen); phoneToast(`Now showing ${c?.name.split(' ')[0] || 'their'}'s phone`); };
  $('#demoDate').onclick = (e) => window.DatePick.open(e.currentTarget, {
    value: new Date(S.midnight(S.simNow())), min: new Date(S.midnight(Date.now())), today: new Date(S.midnight(Date.now())), title: 'Jump to a day',
    onPick: (d) => { S.jumpTo(d.getTime()); done(S.midnight(d.getTime()) <= S.midnight(Date.now()) ? 'Back to today' : `Moved to ${at()}`); },
  });
  $('#demoTime').onchange = (e) => { S.setTimeOfDay(e.target.value); done(`Moved to ${at()}`); };
  $('#demoNext').onclick = () => { S.skipToNextMorning(); done(`Moved to ${at()}`); };
  $('#demoToday')?.addEventListener('click', () => { S.resetClock(); done('Back to today'); });
}
app.addEventListener('click', (e) => { if (e.target.closest('.kebab')) openDemo(); });

// ---------- start ----------
ui.who = pickDefault();
render(true);
if (matchMedia('(max-width: 760px)').matches && !sessionStorage.getItem('vm-demo-tip')) { sessionStorage.setItem('vm-demo-tip', '1'); setTimeout(() => phoneToast('Tap ⋮ to change the date or the customer'), 900); }
