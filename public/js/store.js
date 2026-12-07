// The prototype's whole "backend": dummy data in localStorage, shared live between the dashboard tab and the
// WhatsApp-demo tab (storage events + BroadcastChannel). The bot's scheduled messages (welcome, daily greetings,
// 1st/2nd free service) are worked out from each contact's dates, so moving the demo clock shows them arriving.

const KEY = 'vm-proto-v2';
export const DAY = 86400000;
const HOUR = 3600000;
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('vm-proto') : null;

export const BUSINESS = { name: 'Varun Motors', phone: '+91 89789 00000', label: 'Varun Motors Service' };
export const FOOTER = 'Send PAUSE to stop messages. Send STOP to opt out.';
export const VEHICLES = ['Swift', 'Baleno', 'Brezza', 'Dzire', 'Ertiga', 'Fronx', 'Grand Vitara', 'Wagon R', 'Alto K10', 'XL6', 'Celerio', 'Jimny'];
export const BRANCHES = ['Visakhapatnam – Gajuwaka', 'Visakhapatnam – NAD', 'Vizianagaram', 'Srikakulam', 'Rajahmundry', 'Hyderabad – Kukatpally'];

// Daily greetings, one a day in turn. `art` draws the picture at the top of the message.
export const GREETINGS = [
  { kind: 'wish', art: { emoji: '☀️', title: 'Good Morning!', sub: 'Have a safe drive today', theme: 'sun' }, body: (n) => `Good morning, ${n}! ☀️\n\nWishing you a smooth and safe drive today. Remember: seat belts on, phone down, and enjoy the road.\n\nTeam *Varun Motors* is always here for you, 24×7 roadside help included.` },
  { kind: 'tip', art: { emoji: '🛞', title: 'Tyre Tip of the Day', sub: 'Right pressure = more mileage', theme: 'sky' }, body: (n) => `Hi ${n}, here's today's car care tip 🛞\n\nCheck your tyre pressure every two weeks. The right pressure saves fuel, makes braking safer and helps your tyres last up to 20% longer.\n\nFree tyre check at any Varun Motors branch.` },
  { kind: 'wish', art: { emoji: '🌼', title: 'Happy New Week', sub: 'Fresh start, fresh drive', theme: 'flower' }, body: (n) => `Good morning, ${n}! 🌼\n\nA fresh week is a fresh start. We hope every trip this week is a happy one, with family, friends or just the open road.\n\nThank you for being part of the *Varun Motors* family.` },
  { kind: 'tip', art: { emoji: '❄️', title: 'Winter Care', sub: 'Warm up before you go', theme: 'ice' }, body: (n) => `Hi ${n}, winter mornings are here ❄️\n\nLet your engine run for 30 seconds before you drive, keep the windshield clear of fog with the AC on, and check your battery: cold mornings are hard on old batteries.\n\nFree battery check this month at Varun Motors.` },
  { kind: 'tip', art: { emoji: '⛽', title: 'Save Fuel Today', sub: 'Drive smooth, spend less', theme: 'fuel' }, body: (n) => `Good morning, ${n}! ⛽\n\nSmooth driving saves money: accelerate gently, keep a steady speed and avoid idling for long. These simple habits can save up to 15% fuel every month.\n\nDrive smart, drive safe!` },
  { kind: 'wish', art: { emoji: '🙏', title: 'Thank You', sub: 'From all of us at Varun Motors', theme: 'warm' }, body: (n) => `Dear ${n}, 🙏\n\nThank you for choosing *Varun Motors*. For 30 years, families like yours have trusted us, and that means the world to us.\n\nAnything you need for your car, just reply here.` },
  { kind: 'tip', art: { emoji: '🚗', title: 'Weekend Ready?', sub: 'Quick check before a trip', theme: 'road' }, body: (n) => `Hi ${n}, planning a weekend trip? 🚗\n\nBefore you go: check lights, wipers, tyre pressure and coolant. Carry your RC, insurance and PUC.\n\nHave a wonderful weekend from Team *Varun Motors*!` },
];

const SETTINGS = { greetings: true, service: true, greetTime: '09:00', s1Days: 30, s2Days: 180, remindBefore: 3, clockOffset: 0 };

// ---------- time helpers (everything uses the demo clock) ----------
let state = load();
export const simNow = () => Date.now() + (state.settings.clockOffset || 0);
export const midnight = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fromYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const fmtDate = (ms, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(ms).toLocaleDateString('en-IN', opts);
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
const at = (dayMs, hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return midnight(dayMs) + h * HOUR + m * 60000; };
const first = (c) => (c.name || '').trim().split(/\s+/)[0] || 'there';
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- storage ----------
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) return { ...s, settings: { ...SETTINGS, ...s.settings } };
  } catch { /* fresh */ }
  return null;
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  bc?.postMessage('changed');
  listeners.forEach((fn) => fn());
}
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const reload = () => { state = load() || state; listeners.forEach((fn) => fn()); };
window.addEventListener('storage', (e) => e.key === KEY && reload());
bc?.addEventListener('message', reload);

// Every change re-reads first, so the two tabs never overwrite each other's work.
export function mutate(fn) { state = load() || state; fn(state); save(); }
export const getState = () => state;
export const settings = () => state.settings;

// ---------- contacts ----------
export const contacts = () => state.contacts;
export const contact = (id) => state.contacts.find((c) => c.id === id);
// A customer can have several vehicles: the first is kept in c.vehicle / c.reg / c.boughtOn, the rest in c.more.
export const vehiclesOf = (c) => [{ vehicle: c.vehicle, reg: c.reg, boughtOn: c.boughtOn }, ...(c.more || [])].filter((v) => v.vehicle);
export const vehicleNames = (c) => { const n = [...new Set(vehiclesOf(c).map((v) => v.vehicle))]; return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] || 'car'; };
const splitVehicles = (list) => {
  const [v0, ...more] = list.map((v) => ({ vehicle: v.vehicle.trim(), reg: v.reg.trim().toUpperCase(), boughtOn: v.boughtOn })).filter((v) => v.vehicle);
  return { vehicle: v0?.vehicle || '', reg: v0?.reg || '', boughtOn: v0?.boughtOn || '', more };
};
// What each customer wants to get (changed from Contacts). Kept as a log, so a change only affects messages after it.
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const GREET_KINDS = { wish: 'Good-morning wishes', tip: 'Car-care tips' };
// Greetings per customer: on or off, which days of the week, what time ('' = the time in Settings), which kinds.
export const DEFAULT_PREFS = { greetOn: true, greetDays: ALL_DAYS, greetTime: '', greetKinds: ['wish', 'tip'], service: true, offers: true };
// (older saved choices said greetings: 'daily' | 'weekly' | 'off')
const normPrefs = (p) => {
  if (!p.greetings) return { ...DEFAULT_PREFS, ...p };
  const { greetings, ...rest } = p;
  return { ...DEFAULT_PREFS, ...rest, greetOn: greetings !== 'off', greetDays: greetings === 'weekly' ? [1] : ALL_DAYS };
};
export const greetSummary = (p, defTime) => {
  if (!p.greetOn || !p.greetDays.length || !p.greetKinds.length) return 'No greetings';
  const d = [...p.greetDays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const names = d.map((x) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x]);
  const days = d.length === 7 ? 'Every day' : d.join() === '1,2,3,4,5' ? 'Weekdays' : d.join() === '6,0' ? 'Weekends' : names.join(', ');
  const kinds = p.greetKinds.length === 2 ? '' : ` · ${p.greetKinds[0] === 'wish' ? 'wishes only' : 'car-care tips only'}`;
  return `${days} at ${to12(p.greetTime || defTime)}${kinds}`;
};
export const prefsAt = (c, ts) => { let p = DEFAULT_PREFS; for (const e of c.prefLog || []) { if (e.ts > ts) break; p = e.prefs; } return normPrefs(p); };
export const prefs = (c) => prefsAt(c, Infinity);
export function setPrefs(id, patch) {
  mutate((s) => { const c = s.contacts.find((x) => x.id === id); (c.prefLog ||= []).push({ ts: simNow(), prefs: { ...prefs(c), ...patch } }); });
}
export const serviceDates = (c) => {
  const b = fromYmd(c.boughtOn);
  return { s1: b + state.settings.s1Days * DAY, s2: b + state.settings.s2Days * DAY };
};

export function addContact(d) {
  const id = 'c' + uid();
  mutate((s) => {
    const now = simNow();
    s.contacts.unshift({
      id, name: d.name.trim(), phone: d.phone.trim(), ...splitVehicles(d.vehicles),
      branch: '', prefLog: d.prefs ? [{ ts: 0, prefs: { ...DEFAULT_PREFS, ...d.prefs } }] : [], createdAt: now, activeFrom: d.start ? ymd(now) : '', activatedAt: d.start ? now : 0, opt: [], needsYou: false,
    });
    s.events[id] = [];
  });
  return id;
}
export function updateContact(id, d) {
  const { vehicles, ...rest } = d;
  mutate((s) => Object.assign(s.contacts.find((c) => c.id === id), rest, vehicles ? splitVehicles(vehicles) : {}));
}
export function deleteContact(id) { mutate((s) => { s.contacts = s.contacts.filter((c) => c.id !== id); delete s.events[id]; }); }
export function startMessages(id) { mutate((s) => { const c = s.contacts.find((x) => x.id === id); const now = simNow(); c.activeFrom = ymd(now); c.activatedAt = now; c.opt = []; }); }
export function stopMessages(id) { mutate((s) => { const c = s.contacts.find((x) => x.id === id); c.activeFrom = ''; c.activatedAt = 0; }); }

// PAUSE / STOP / START: the last one before a moment decides whether scheduled messages go out then.
export function optAt(c, ts) {
  let st = 'active';
  for (const e of c.opt || []) {
    if (e.ts > ts) break;
    st = e.kind === 'pause' ? (ts < e.ts + 30 * DAY ? 'paused' : 'active') : e.kind === 'stop' ? 'stopped' : 'active';
  }
  return st;
}

// ---------- messages ----------
// The bot's planned messages for a contact (all of them, past and future), newest last.
export function planned(c, horizon = simNow()) {
  const camp = (state.campaigns || []).filter((k) => k.ids.includes(c.id)).map((k) => campaignMsg(k, c)).filter((m) => optAt(c, m.ts) === 'active' && prefsAt(c, m.ts).offers);
  if (!c.activeFrom) return camp.sort((a, b) => a.ts - b.ts);
  const S = state.settings;
  const start = fromYmd(c.activeFrom);
  const n = first(c);
  const out = [];
  out.push({
    id: `w-${c.id}`, dir: 'out', ts: c.activatedAt >= start ? c.activatedAt + 1500 : start + 10 * HOUR, kind: 'tpl', tpl: 'welcome_branch',
    body: `Hi ${n}, welcome to *Varun Motors*! 🚗\n\n${vehiclesOf(c).length > 1 ? `Your ${vehiclesOf(c).map((v) => `*${v.vehicle}* (${v.reg})`).join(' and ')} are` : `Your *${c.vehicle}* (${c.reg}) is`} now registered for service updates on WhatsApp.\n\nChoose your nearest branch to get reminders and offers from there.`,
    footer: FOOTER, list: { button: 'Select Branch', title: 'Select Branch', options: BRANCHES },
  });
  if (S.greetings) {
    for (let i = 1; i < 400; i++) {
      const day = midnight(start + i * DAY);
      if (day > horizon) break;
      // the customer's own time that day (their choice as it stood then), else the time in Settings
      const t0 = at(day, prefsAt(c, day + DAY - 1).greetTime || S.greetTime);
      const pf = prefsAt(c, t0);
      const ts = at(day, pf.greetTime || S.greetTime);
      if (ts > horizon || !pf.greetOn || !pf.greetDays.includes(new Date(day).getDay())) continue;
      const pool = GREETINGS.filter((g) => pf.greetKinds.includes(g.kind));
      if (!pool.length) continue;
      const g = pool[(Math.floor(start / DAY) + i) % pool.length];
      out.push({ id: `g-${c.id}-${i}`, dir: 'out', ts, kind: 'tpl', tpl: 'daily_greeting', header: { kind: 'image', art: g.art }, body: g.body(n), footer: FOOTER, sched: true });
    }
  }
  if (S.service) vehiclesOf(c).forEach((v, vi) => {
    if (!v.boughtOn) return;
    const { s1, s2 } = serviceDates(v);
    const sfx = vi ? `-${vi}` : '';
    [[1, s1], [2, s2]].forEach(([k, due]) => {
      const nth = k === 1 ? '1st' : '2nd';
      const where = c.branch || 'your nearest Varun Motors branch';
      const rem = at(due - S.remindBefore * DAY, '10:00');
      if (rem >= start && prefsAt(c, rem).service) out.push({
        id: `s${k}r-${c.id}${sfx}`, dir: 'out', ts: rem, kind: 'tpl', tpl: `service_${k}_reminder`, sched: true,
        header: { kind: 'image', art: { emoji: '🔧', title: `${nth} Free Service`, sub: `Due on ${fmtDate(due, { day: 'numeric', month: 'short' })}`, theme: k === 1 ? 'service' : 'service2' } },
        body: `Dear ${n},\n\nYour *${nth} free service* for ${v.vehicle} (${v.reg}) is due on *${fmtDate(due)}*.\n\nBook your slot now at ${where} and skip the waiting line. Free labour, genuine parts and a free car wash.`,
        footer: FOOTER, buttons: [{ type: 'reply', text: 'Book Service' }, { type: 'phone', text: 'Call Branch' }],
      });
      const day = at(due, '09:30');
      if (day >= start && prefsAt(c, day).service) out.push({
        id: `s${k}d-${c.id}${sfx}`, dir: 'out', ts: day, kind: 'tpl', tpl: `service_${k}_due`, sched: true,
        header: { kind: 'doc', name: `${nth}_Free_Service_Checklist.pdf`, size: k === 1 ? '214 kB' : '238 kB' },
        body: `Dear ${n},\n\nToday is your ${v.vehicle}'s *${nth} free service* day 🛠️\n\nWe check engine oil, brakes, battery, tyres, lights and 40+ more points. The checklist is attached.\n\nVisit ${where} any time between 9 AM and 6 PM.`,
        footer: FOOTER, buttons: [{ type: 'reply', text: 'Book Service' }],
      });
    });
  });
  // Paused or stopped customers don't get scheduled messages.
  return [...out.filter((m) => !m.sched || optAt(c, m.ts) === 'active'), ...camp].sort((a, b) => a.ts - b.ts);
}

// Everything in the chat up to now: planned messages that are due, plus replies and the bot's answers.
export function thread(c) {
  const now = simNow();
  return [...planned(c, now), ...(state.events[c.id] || [])].filter((m) => m.ts <= now).sort((a, b) => a.ts - b.ts);
}
export const byId = (c, id) => [...planned(c), ...(state.events[c.id] || [])].find((m) => m.id === id);

// Ticks: read once the customer has opened the chat on the phone after it arrived.
export function status(c, m) {
  if (m.dir !== 'out') return '';
  if ((state.seen[c.id] || 0) >= m.ts) return 'read';
  return simNow() - m.ts > 2500 ? 'delivered' : 'sent';
}
export const markSeen = (id) => { if ((state.seen[id] || 0) < simNow() - 1000) mutate((s) => { s.seen[id] = simNow(); }); };
export const markInboxRead = (id) => { if ((state.ibRead[id] || 0) < simNow() - 1000) mutate((s) => { s.ibRead[id] = simNow(); }); };
export const unread = (c) => thread(c).filter((m) => m.dir === 'in' && m.ts > (state.ibRead[c.id] || 0)).length;

// A short line for lists: "📷 Good Morning!", "📄 1st_Free…", or the text.
export function preview(m) {
  if (!m) return '';
  const t = (m.body || '').replace(/[*_]/g, '').split('\n').find((x) => x.trim()) || '';
  if (m.header?.kind === 'image') return '📷 ' + t;
  if (m.header?.kind === 'doc') return '📄 ' + m.header.name;
  return t;
}

// ---------- staff (dashboard) ----------
export function staffSend(cid, text) {
  mutate((s) => {
    s.events[cid].push({ id: 'e' + uid(), dir: 'out', ts: simNow(), kind: 'text', body: text, by: 'staff' });
    s.contacts.find((c) => c.id === cid).needsYou = false;
  });
}

// ---------- customer (phone) + the bot's answers ----------
const nextDays = (now) => Array.from({ length: 6 }, (_, i) => fmtDate(midnight(now) + (i + 1) * DAY, { weekday: 'short', day: 'numeric', month: 'short' }));

export function customerSend(cid, text, quoteId = null) {
  mutate((s) => {
    const c = s.contacts.find((x) => x.id === cid);
    const now = simNow();
    const ev = s.events[cid];
    ev.push({ id: 'e' + uid(), dir: 'in', ts: now, kind: 'text', body: text, quote: quoteId });
    const q = quoteId ? [...planned(c), ...ev].find((m) => m.id === quoteId) : null;
    const replies = bot(c, text.trim(), q, now, ev);
    replies.forEach((r, i) => ev.push({ id: 'e' + uid(), dir: 'out', ts: now + 1400 + i * 1200, kind: r.kind || 'text', footer: r.footer, ...r, bot: true }));
  });
}

function bot(c, text, q, now, ev) {
  const t = text.toLowerCase();
  const n = first(c);
  const where = () => c.branch || 'your nearest Varun Motors branch';
  const menu = (body) => ({ body, buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'My Service Dates' }, { type: 'reply', text: 'Talk to Us' }] });

  if (t === 'stop') { c.opt.push({ ts: now, kind: 'stop' }); return [{ body: `You won't get any more messages from Varun Motors. 👋\n\nChanged your mind? Send *START* any time.` }]; }
  if (t === 'pause') { c.opt.push({ ts: now, kind: 'pause' }); return [{ body: `Messages are paused for 30 days. ⏸️\n\nService reminders and greetings will start again after that. Send *START* to resume now.` }]; }
  if (t === 'start') { c.opt.push({ ts: now, kind: 'start' }); return [{ body: `Welcome back, ${n}! ✅ Your service reminders and greetings are on again.` }]; }
  if (q?.list?.title === 'Select Branch' && BRANCHES.includes(text)) {
    c.branch = text;
    return [menu(`Thank you, ${n}! 🙌\n\n*${text}* is now your service branch. Begin your journey with Varun Motors right away:`)];
  }
  if (q?.list?.title === 'Choose a Day') {
    c.booking = { day: text, at: now };
    c.needsYou = true;
    return [{ body: `✅ *Service booked!*\n\n🚗 ${vehiclesOf(c).map((v) => `${v.vehicle} (${v.reg})`).join(', ')}\n📅 ${text}\n📍 ${where()}\n\nOur service advisor will call you to confirm the time. Reply *CANCEL* to cancel.` }];
  }
  if (/^(book a service|book service)$/.test(t)) {
    return [{ body: `Sure, ${n}! 📅 Pick a day that suits you for your ${vehicleNames(c)} service at ${where()}.`, list: { button: 'Choose a Day', title: 'Choose a Day', options: nextDays(now) } }];
  }
  if (t === 'my service dates') {
    const mark = (d) => (d < now ? ' (done ✅)' : '');
    const vs = vehiclesOf(c);
    const lines = vs.map((v) => { const { s1, s2 } = serviceDates(v); return `${vs.length > 1 ? `🚗 *${v.vehicle}* (${v.reg})\n` : ''}1st Free Service: *${fmtDate(s1)}*${mark(s1)}\n2nd Free Service: *${fmtDate(s2)}*${mark(s2)}`; });
    return [{ body: `🗓️ *Your free services*\n\n${lines.join('\n\n')}\n\nWe'll remind you ${state.settings.remindBefore} days before each one.` }];
  }
  if (t === 'talk to us' || t === 'call branch') {
    c.needsYou = true;
    return [{ body: `Sure! 📞 Our team at ${where()} will call you shortly on ${c.phone}.\n\nYou can also type your question here.` }];
  }
  if (t === 'cancel' && c.booking) { c.booking = null; return [{ body: 'Your service booking is cancelled. Book again any time. 👍' }]; }
  if (/^(hi|hello|hey|hii+|menu)\b/.test(t)) return [menu(`Hi ${n}! 👋 How can we help you today?`)];
  // Anything else goes to the team (Inbox shows "Needs you"); one auto-ack an hour.
  c.needsYou = true;
  const acked = ev.some((m) => m.ack && now - m.ts < HOUR);
  return acked ? [] : [{ body: `Thanks for your message, ${n}! 🙏 Our team will reply here soon.`, ack: true }];
}

// ---------- demo clock ----------
export function skipToNextMorning() {
  mutate((s) => {
    const now = Date.now() + s.settings.clockOffset;
    const target = midnight(now) + DAY + 9 * HOUR + 30 * 60000;
    s.settings.clockOffset = target - Date.now();
  });
}
// Jump the demo clock to a day (9:30 AM, after that morning's greeting); today puts it back to now.
export function jumpTo(dayMs) {
  mutate((s) => {
    const realToday = midnight(Date.now());
    s.settings.clockOffset = midnight(dayMs) <= realToday ? 0 : midnight(dayMs) + 9 * HOUR + 30 * 60000 - Date.now();
  });
}
// Set the demo clock to a time of day ('HH:MM') on the demo day it already shows; never before the real now.
export function setTimeOfDay(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  mutate((s) => { const day = midnight(Date.now() + s.settings.clockOffset); s.settings.clockOffset = Math.max(0, day + h * HOUR + m * 60000 - Date.now()); });
}
export const skipDays = (d) => mutate((s) => { s.settings.clockOffset += d * DAY; });
export const resetClock = () => mutate((s) => { s.settings.clockOffset = 0; });

// ---------- campaigns: one message to many customers at once ----------
// Marketing templates a campaign can send. Buttons reuse the bot's words, so tapping them on the phone works.
const where = (c) => c.branch || 'your nearest Varun Motors branch';
export const CAMPAIGN_TPLS = {
  winter_checkup: {
    label: 'Free winter check-up', art: { emoji: '❄️', title: 'Free Winter Check-up', sub: 'Battery, heater, wipers & tyres', theme: 'ice' },
    body: (n, c) => `Hi ${n}, winter is here ❄️\n\nGet a *free winter check-up* for your ${vehicleNames(c)} this week at ${where(c)}: battery, heater, wipers, lights and tyres, done in 30 minutes.\n\nWalk in any day, or tap below to book a slot.`,
    buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'Talk to Us' }],
  },
  accessories_week: {
    label: 'Accessories week offer', art: { emoji: '🎁', title: 'Accessories Week', sub: 'Up to 20% off · free fitting', theme: 'warm' },
    body: (n, c) => `Hi ${n}! 🎁\n\nIt's *Accessories Week* at ${where(c)}: up to *20% off* seat covers, floor mats, music systems and more for your ${vehicleNames(c)}, with free fitting.\n\nOffer valid till Sunday.`,
    buttons: [{ type: 'reply', text: 'Talk to Us' }],
  },
  diwali_camp: {
    label: 'Diwali service camp', art: { emoji: '🪔', title: 'Diwali Service Camp', sub: 'Free 50-point check-up', theme: 'sun' },
    body: (n, c) => `Happy Diwali, ${n}! 🪔\n\nGet your ${vehicleNames(c)} festival-ready at our *Diwali Service Camp*: a free 50-point check-up, 15% off labour and a free car wash at ${where(c)}.\n\nCamp runs all this week.`,
    buttons: [{ type: 'reply', text: 'Book a Service' }],
  },
  year_end_offer: {
    label: 'Year-end service offer', art: { emoji: '🎉', title: 'Year-End Service Offer', sub: '25% off labour till 31 Dec', theme: 'flower' },
    body: (n, c) => `Hi ${n}! 🎉\n\nEnd the year with a healthy car: *25% off labour* on any paid service for your ${vehicleNames(c)} at ${where(c)}, till 31 December.\n\nTap below to pick a day.`,
    buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'Talk to Us' }],
  },
  new_year_wishes: {
    label: 'New Year wishes', art: { emoji: '🎆', title: 'Happy New Year!', sub: 'From all of us at Varun Motors', theme: 'sky' },
    body: (n) => `Happy New Year, ${n}! 🎆\n\nThank you for driving with *Varun Motors* this year. Wishing you and your family safe and happy journeys in the year ahead.`,
  },
};
// What each customer got from a campaign (staggered a second apart, like a real send).
export function campaignMsg(k, c) {
  const t = CAMPAIGN_TPLS[k.tpl];
  return {
    id: `cp-${k.id}-${c.id}`, dir: 'out', ts: k.ts + Math.max(0, k.ids.indexOf(c.id)) * 1200, kind: 'tpl', tpl: k.tpl, camp: k.id, campName: k.name,
    header: { kind: 'image', art: t.art }, body: t.body(first(c), c), footer: FOOTER, buttons: t.buttons, sched: true,
  };
}
export const campaigns = () => state.campaigns || [];
export const campaign = (id) => campaigns().find((k) => k.id === id);
const matches = (c, who) => !who || who.kind === 'all' || (who.kind === 'branch' ? c.branch === who.value : vehiclesOf(c).some((v) => v.vehicle.toLowerCase() === String(who.value).trim().toLowerCase()));
// Who a campaign would go to: customers with messages on (paused and stopped ones are skipped when it sends).
export const audience = (who, at = simNow()) => state.contacts.filter((c) => c.activeFrom && c.activatedAt && c.activatedAt <= at && matches(c, who));
export const whoLabel = (who) => (!who || who.kind === 'all' ? 'All customers' : who.kind === 'branch' ? who.value : `${who.value} owners`);
// Why someone in a campaign's audience won't get it right now (paused, stopped, or offers off), or '' if they will.
export const skipReason = (c, at = simNow()) => { const o = optAt(c, at); return o === 'stopped' ? 'opted out' : o === 'paused' ? 'paused' : !prefsAt(c, at).offers ? 'offers off' : ''; };
// Where each person's message got to: skipped, scheduled, sent, delivered, read or replied.
export function recipients(k) {
  const now = simNow();
  return k.ids.map((cid) => {
    const c = contact(cid);
    if (!c) return null;
    const m = campaignMsg(k, c);
    if (k.ts > now) return { c, m, state: 'pending' };
    const opt = optAt(c, m.ts);
    if (opt !== 'active') return { c, m, state: 'skipped', why: opt === 'stopped' ? 'Opted out (STOP)' : 'Paused (PAUSE)' };
    if (!prefsAt(c, m.ts).offers) return { c, m, state: 'skipped', why: 'Offers turned off' };
    const ev = state.events[cid] || [];
    const reply = ev.find((e) => e.dir === 'in' && e.ts > m.ts && e.ts <= now && (e.quote === m.id || e.ts - m.ts < DAY));
    return { c, m, state: reply ? 'replied' : status(c, m), reply };
  }).filter(Boolean);
}
export function campaignStats(k) {
  const rs = recipients(k);
  const n = (st) => rs.filter((r) => st.includes(r.state)).length;
  return { total: rs.length, pending: n(['pending']), skipped: n(['skipped']), sent: n(['sent', 'delivered', 'read', 'replied']), delivered: n(['delivered', 'read', 'replied']), read: n(['read', 'replied']), replied: n(['replied']) };
}
export const campaignStatus = (k) => { const now = simNow(); return k.ts > now ? 'scheduled' : now < k.ts + k.ids.length * 1200 + 2500 ? 'running' : 'completed'; };
export function createCampaign({ name, tpl, who, ts }) {
  const id = 'k' + uid();
  mutate((s) => {
    const at = Math.max(ts || 0, simNow() + 1500);
    const ids = audience(who, Math.max(at, simNow())).map((c) => c.id);
    s.campaigns.push({ id, name: name.trim(), tpl, who, ids, ts: at, createdAt: simNow(), colorIndex: s.campaigns.length });
  });
  return id;
}
export const cancelCampaign = (id) => mutate((s) => { s.campaigns = s.campaigns.filter((k) => k.id !== id); });
export const renameCampaign = (id, name) => mutate((s) => { s.campaigns.find((k) => k.id === id).name = name.trim(); });

// The sample campaigns: a few past ones and two scheduled.
function sampleCampaigns(s) {
  const today = midnight(Date.now());
  const ny = new Date(new Date(today).getFullYear() + 1, 0, 1, 8, 0).getTime();
  const defs = [
    ['k-diwali', 'Diwali service camp', 'diwali_camp', { kind: 'all' }, today - 29 * DAY + 11 * HOUR],
    ['k-winter', 'Winter check-up week', 'winter_checkup', { kind: 'all' }, today - 6 * DAY + 11 * HOUR],
    ['k-acc', 'Accessories week – Gajuwaka', 'accessories_week', { kind: 'branch', value: 'Visakhapatnam – Gajuwaka' }, today - 2 * DAY + 17 * HOUR],
    ['k-yearend', 'Year-end service offer', 'year_end_offer', { kind: 'all' }, today + 5 * DAY + 10 * HOUR],
    ['k-newyear', 'New Year wishes', 'new_year_wishes', { kind: 'all' }, ny],
  ];
  return defs.map(([id, name, tpl, who, ts], i) => ({
    id, name, tpl, who, ts, createdAt: Math.min(ts, Date.now()) - DAY, colorIndex: i,
    ids: s.contacts.filter((c) => c.activeFrom && c.activatedAt && c.activatedAt < Math.min(ts, Date.now()) && matches(c, who)).map((c) => c.id),
  }));
}

// ---------- templates (shown on the Templates page) ----------
export function templates() {
  const S = state.settings;
  const sample = { id: 'sample', name: 'Ravi Kumar', vehicle: 'Swift', reg: 'AP 31 CK 4521', boughtOn: ymd(midnight(simNow()) - 20 * DAY), activeFrom: ymd(midnight(simNow()) - 2 * DAY), activatedAt: 0, branch: 'Visakhapatnam – Gajuwaka', opt: [] };
  const p = planned(sample, Infinity);
  const pick = (tpl) => p.find((m) => m.tpl === tpl);
  return [
    { name: 'welcome_branch', category: 'utility', when: 'As soon as a customer is added with messages on', msg: pick('welcome_branch') },
    { name: 'daily_greeting', category: 'marketing', when: `Every day at ${to12(S.greetTime)} (a different greeting each day)`, msg: pick('daily_greeting') },
    { name: 'service_1_reminder', category: 'utility', when: `${S.remindBefore} days before the 1st free service (${S.s1Days} days after purchase)`, msg: pick('service_1_reminder') },
    { name: 'service_1_due', category: 'utility', when: 'On the day of the 1st free service', msg: pick('service_1_due') },
    { name: 'service_2_reminder', category: 'utility', when: `${S.remindBefore} days before the 2nd free service (${S.s2Days} days after purchase)`, msg: pick('service_2_reminder') },
    { name: 'service_2_due', category: 'utility', when: 'On the day of the 2nd free service', msg: pick('service_2_due') },
    ...Object.entries(CAMPAIGN_TPLS).map(([k, t]) => ({ name: k, category: 'marketing', when: `Sent with a campaign: ${t.label.toLowerCase()}`, msg: campaignMsg({ id: 'x', tpl: k, ts: 0, ids: [] }, sample) })),
  ];
}
export const to12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// ---------- message text: WhatsApp *bold* _italic_, links, line breaks ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const fmtText = (s) => esc(s)
  .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
  .replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>')
  .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
  .replace(/\n/g, '<br>');

// The picture at the top of greetings and reminders (drawn, not a photo).
export const artHtml = (a) => `<div class="vm-art vm-art-${esc(a.theme)}"><span class="vm-art-emoji">${a.emoji}</span><b>${esc(a.title)}</b><span>${esc(a.sub)}</span><i>VARUN MOTORS</i></div>`;

// ---------- reset / seed ----------
export function reset() { localStorage.removeItem(KEY); state = seed(); save(); }

function seed() {
  const now = Date.now();
  const today = midnight(now);
  const s = { v: 1, contacts: [], events: {}, seen: {}, ibRead: {}, campaigns: [], settings: { ...SETTINGS } };
  state = s; // planned() reads settings from here
  const mk = (id, name, phone, vehicle, reg, boughtAgo, activeAgo, branch, extra = {}) => {
    const start = activeAgo == null ? 0 : today - activeAgo * DAY;
    const c = { id, name, phone, vehicle, reg, boughtOn: ymd(today - boughtAgo * DAY), branch, createdAt: start || now - 2 * DAY, activeFrom: start ? ymd(start) : '', activatedAt: start ? start + 10 * HOUR : 0, opt: [], needsYou: false, ...extra };
    s.contacts.push(c);
    s.events[id] = [];
    return c;
  };
  const say = (c, offset, dir, body, more = {}) => s.events[c.id].push({ id: 'e' + uid(), dir, ts: fromYmd(c.activeFrom) + offset, kind: 'text', body, ...more });

  const ravi = mk('c-ravi', 'Ravi Kumar', '+91 98480 12345', 'Swift', 'AP 31 CK 4521', 40, 38, 'Visakhapatnam – Gajuwaka');
  say(ravi, 10 * HOUR + 4 * 60000, 'in', 'Visakhapatnam – Gajuwaka', { quote: `w-${ravi.id}` });
  say(ravi, 10 * HOUR + 4 * 60000 + 1500, 'out', 'Thank you, Ravi! 🙌\n\n*Visakhapatnam – Gajuwaka* is now your service branch. Begin your journey with Varun Motors right away:', { bot: true, buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'My Service Dates' }, { type: 'reply', text: 'Talk to Us' }] });

  const sneha = mk('c-sneha', 'Sneha Reddy', '+91 99890 54321', 'Baleno', 'AP 39 DN 7788', 28, 20, 'Visakhapatnam – NAD');
  say(sneha, 10 * HOUR + 12 * 60000, 'in', 'Visakhapatnam – NAD', { quote: `w-${sneha.id}` });
  say(sneha, 10 * HOUR + 12 * 60000 + 1500, 'out', 'Thank you, Sneha! 🙌\n\n*Visakhapatnam – NAD* is now your service branch. Begin your journey with Varun Motors right away:', { bot: true, buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'My Service Dates' }, { type: 'reply', text: 'Talk to Us' }] });

  const irfan = mk('c-irfan', 'Mohammed Irfan', '+91 90000 11223', 'Brezza', 'TS 08 GH 1029', 6, 5, 'Hyderabad – Kukatpally', { needsYou: true });
  say(irfan, 10 * HOUR + 9 * 60000, 'in', 'Hyderabad – Kukatpally', { quote: `w-${irfan.id}` });
  say(irfan, 10 * HOUR + 9 * 60000 + 1500, 'out', 'Thank you, Mohammed! 🙌\n\n*Hyderabad – Kukatpally* is now your service branch. Begin your journey with Varun Motors right away:', { bot: true, buttons: [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'My Service Dates' }, { type: 'reply', text: 'Talk to Us' }] });
  s.events[irfan.id].push({ id: 'e' + uid(), dir: 'in', ts: now - 25 * 60000, kind: 'text', body: 'Is the first service completely free? Or do I pay for oil?' });
  s.events[irfan.id].push({ id: 'e' + uid(), dir: 'out', ts: now - 25 * 60000 + 1400, kind: 'text', body: 'Thanks for your message, Mohammed! 🙏 Our team will reply here soon.', bot: true, ack: true });

  mk('c-lakshmi', 'Lakshmi Devi', '+91 94401 66778', 'Dzire', 'AP 35 BC 3344', 2, null, '');

  // More customers, each with a different kind of chat.
  const MENU = [{ type: 'reply', text: 'Book a Service' }, { type: 'reply', text: 'My Service Dates' }, { type: 'reply', text: 'Talk to Us' }];
  const at2 = (c, ts, dir, body, more = {}) => { const e = { id: 'e' + uid(), dir, ts, kind: 'text', body, ...more }; s.events[c.id].push(e); return e; };
  const branchPick = (c, branch, min) => {
    const t0 = fromYmd(c.activeFrom) + 10 * HOUR + min * 60000;
    at2(c, t0, 'in', branch, { quote: `w-${c.id}` });
    return at2(c, t0 + 1500, 'out', `Thank you, ${c.name.split(' ')[0]}! 🙌\n\n*${branch}* is now your service branch. Begin your journey with Varun Motors right away:`, { bot: true, buttons: MENU });
  };

  const priya = mk('c-priya', 'Priya Sharma', '+91 98661 23456', 'Ertiga', 'AP 31 EF 2468', 15, 14, 'Vizianagaram');
  const pm = branchPick(priya, 'Vizianagaram', 3);
  at2(priya, now - 3 * HOUR, 'in', 'My Service Dates', { quote: pm.id });
  at2(priya, now - 3 * HOUR + 1400, 'out', `🗓️ *Your free services*\n\n1st Free Service: *${fmtDate(fromYmd(priya.boughtOn) + 30 * DAY)}*\n2nd Free Service: *${fmtDate(fromYmd(priya.boughtOn) + 180 * DAY)}*\n\nWe'll remind you 3 days before each one.`, { bot: true });

  const venky = mk('c-venky', 'Venkatesh Rao', '+91 99490 87654', 'Grand Vitara', 'AP 31 GV 1122', 178, 60, 'Visakhapatnam – NAD', { needsYou: true, booking: { day: fmtDate(today + DAY, { weekday: 'short', day: 'numeric', month: 'short' }), at: now - 50 * 60000 } });
  branchPick(venky, 'Visakhapatnam – NAD', 20);
  const rem = `s2r-${venky.id}`;
  at2(venky, now - 55 * 60000, 'in', 'Book Service', { quote: rem });
  const dl = at2(venky, now - 55 * 60000 + 1400, 'out', 'Sure, Venkatesh! 📅 Pick a day that suits you for your Grand Vitara service at Visakhapatnam – NAD.', { bot: true, list: { button: 'Choose a Day', title: 'Choose a Day', options: Array.from({ length: 6 }, (_, i) => fmtDate(today + (i + 1) * DAY, { weekday: 'short', day: 'numeric', month: 'short' })) } });
  at2(venky, now - 50 * 60000, 'in', venky.booking.day, { quote: dl.id });
  at2(venky, now - 50 * 60000 + 1400, 'out', `✅ *Service booked!*\n\n🚗 Grand Vitara (AP 31 GV 1122)\n📅 ${venky.booking.day}\n📍 Visakhapatnam – NAD\n\nOur service advisor will call you to confirm the time. Reply *CANCEL* to cancel.`, { bot: true });
  at2(venky, now - 12 * 60000, 'in', 'Can I come at 10 am? Also please check the AC, it is not cooling well.');
  at2(venky, now - 12 * 60000 + 1400, 'out', 'Thanks for your message, Venkatesh! 🙏 Our team will reply here soon.', { bot: true, ack: true });

  venky.more = [{ vehicle: 'Swift', reg: 'AP 31 SW 9087', boughtOn: ymd(today - 24 * DAY) }];
  priya.prefLog = [{ ts: 0, prefs: { ...DEFAULT_PREFS, greetDays: [1, 3, 5], greetTime: '07:30', greetKinds: ['tip'] } }];

  const anil = mk('c-anil', 'Anil Kumar', '+91 90100 34567', 'Wagon R', 'AP 30 WR 5566', 10, 9, 'Srikakulam');
  branchPick(anil, 'Srikakulam', 40);
  anil.opt.push({ ts: today - 3 * DAY + 19 * HOUR, kind: 'stop' });
  at2(anil, today - 3 * DAY + 19 * HOUR, 'in', 'STOP');
  at2(anil, today - 3 * DAY + 19 * HOUR + 1400, 'out', "You won't get any more messages from Varun Motors. 👋\n\nChanged your mind? Send *START* any time.", { bot: true });

  const kavya = mk('c-kavya', 'Kavya Nair', '+91 97000 45678', 'Celerio', 'AP 05 KN 7890', 3, 3, 'Rajahmundry', { prefLog: [{ ts: 0, prefs: { ...DEFAULT_PREFS, offers: false } }] });
  branchPick(kavya, 'Rajahmundry', 7);
  at2(kavya, now - 26 * HOUR, 'in', 'Hi, what is the price of the accessories kit for Celerio? Seat covers and floor mats');
  at2(kavya, now - 26 * HOUR + 1400, 'out', 'Thanks for your message, Kavya! 🙏 Our team will reply here soon.', { bot: true, ack: true });
  at2(kavya, now - 25 * HOUR, 'out', 'Hi Kavya, the Celerio accessories kit (seat covers, 3D floor mats, mud flaps) is ₹6,450 at our Rajahmundry branch. Fitting is free and takes about 30 minutes 😊', { by: 'staff' });
  at2(kavya, now - 24.5 * HOUR, 'in', 'Thank you! I will come on Saturday.');

  const suresh = mk('c-suresh', 'Suresh Babu', '+91 98490 56789', 'XL6', 'AP 31 XL 3030', 33, 33, 'Visakhapatnam – NAD', { needsYou: true });
  const sm = branchPick(suresh, 'Visakhapatnam – NAD', 15);
  at2(suresh, now - 2 * HOUR, 'in', 'Talk to Us', { quote: sm.id });
  at2(suresh, now - 2 * HOUR + 1400, 'out', "Sure! 📞 Our team at Visakhapatnam – NAD will call you shortly on +91 98490 56789.\n\nYou can also type your question here.", { bot: true });
  at2(suresh, now - 2 * HOUR + 5 * 60000, 'in', 'I missed the 1st free service date because I was travelling. Can I still get it free next week?');

  mk('c-fatima', 'Fatima Begum', '+91 91234 67890', 'Jimny', 'TS 09 FB 4545', 1, 0, '');

  const rahul = mk('c-rahul', 'Rahul Verma', '+91 95500 78901', 'Fronx', 'AP 39 RV 6767', 22, 21, 'Visakhapatnam – Gajuwaka');
  branchPick(rahul, 'Visakhapatnam – Gajuwaka', 30);
  rahul.opt.push({ ts: today - 5 * DAY + 8 * HOUR, kind: 'pause' });
  at2(rahul, today - 5 * DAY + 8 * HOUR, 'in', 'PAUSE');
  at2(rahul, today - 5 * DAY + 8 * HOUR + 1400, 'out', 'Messages are paused for 30 days. ⏸️\n\nService reminders and greetings will start again after that. Send *START* to resume now.', { bot: true });

  s.campaigns = sampleCampaigns(s);
  const winter = s.campaigns.find((k) => k.id === 'k-winter');
  const wSneha = campaignMsg(winter, sneha);
  at2(sneha, wSneha.ts + 2 * HOUR, 'in', 'Book a Service', { quote: wSneha.id });
  at2(sneha, wSneha.ts + 2 * HOUR + 1400, 'out', 'Sure, Sneha! 📅 Pick a day that suits you for your Baleno service at Visakhapatnam – NAD.', { bot: true, list: { button: 'Choose a Day', title: 'Choose a Day', options: Array.from({ length: 6 }, (_, i) => fmtDate(midnight(wSneha.ts) + (i + 1) * DAY, { weekday: 'short', day: 'numeric', month: 'short' })) } });
  const wRavi = campaignMsg(winter, ravi);
  at2(ravi, wRavi.ts + 5 * HOUR, 'in', 'Does the check-up include the AC gas?', { quote: wRavi.id });
  at2(ravi, wRavi.ts + 5 * HOUR + 1400, 'out', 'Thanks for your message, Ravi! 🙏 Our team will reply here soon.', { bot: true, ack: true });
  at2(ravi, wRavi.ts + 6 * HOUR, 'out', 'Hi Ravi, yes! We check the AC gas pressure for free during the winter check-up. A top-up, if needed, is ₹1,200.', { by: 'staff' });
  const acc = s.campaigns.find((k) => k.id === 'k-acc');
  const aRavi = campaignMsg(acc, ravi);
  at2(ravi, aRavi.ts + 40 * 60000, 'in', 'Talk to Us', { quote: aRavi.id });
  at2(ravi, aRavi.ts + 40 * 60000 + 1400, 'out', 'Sure! 📞 Our team at Visakhapatnam – Gajuwaka will call you shortly on +91 98480 12345.\n\nYou can also type your question here.', { bot: true });

  const fatima = s.contacts.find((c) => c.id === 'c-fatima');
  fatima.activatedAt = Math.min(now - 2 * HOUR, today + 9 * HOUR);

  for (const c of s.contacts) s.seen[c.id] = ['c-irfan', 'c-venky', 'c-suresh'].includes(c.id) ? now - 3 * HOUR : now - 60000;
  s.ibRead = Object.fromEntries(s.contacts.filter((c) => !['c-irfan', 'c-venky', 'c-suresh'].includes(c.id)).map((c) => [c.id, now]));
  return s;
}

if (!state) { state = seed(); localStorage.setItem(KEY, JSON.stringify(state)); }
else if (!state.campaigns) { state.campaigns = sampleCampaigns(state); localStorage.setItem(KEY, JSON.stringify(state)); }
