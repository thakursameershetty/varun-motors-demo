// A date picker in SendON's look (its schedule calendar, without the clock): the month, a month/year grid when you
// click its name, Today. Every <input type="date"> gets a button that opens it; the input stays the source of truth
// (value, 'input' / 'change'). DatePick.open() is also used on its own (the phone demo's date).
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const same = (a, b) => a && b && key(a) === key(b);
  const CAL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>';
  const CHEV = (rot) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(${rot}deg)"><path d="m6 9 6 6 6-6"/></svg>`;
  const long = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  // anchor: the element it opens under. opts: { value, min, max, today, title, onPick(date) }
  function open(anchor, opts) {
    const min = opts.min || null, max = opts.max || null, today = opts.today || new Date();
    let sel = opts.value || today;
    let view = new Date(sel.getFullYear(), sel.getMonth(), 1), picking = 'days';
    const r = anchor.getBoundingClientRect();
    const el = Sheet.Menu.panel(r.left, r.bottom + 6, `<div class="sch-body">${opts.title ? `<div class="vm-dp-title">${esc(opts.title)}</div>` : ''}<div class="sch-cal"></div>
      <div class="dt-foot"><span class="sch-sum"></span><button type="button" class="btn sm quiet" data-today>Today</button></div></div>`);
    el.classList.add('dt-pop', 'sch-pop', 'vm-dp');
    const off = (d) => (min && d < min) || (max && d > max);
    function draw() {
      const box = el.querySelector('.sch-cal');
      if (picking === 'months') {
        const y = view.getFullYear();
        box.innerHTML = `<div class="dt-head"><button type="button" class="dt-nav" data-year="-1" aria-label="Previous year" ${min && y - 1 < min.getFullYear() ? 'disabled' : ''}>${CHEV(90)}</button><button type="button" class="sch-title" data-pick="days">${y}${CHEV(180)}</button><button type="button" class="dt-nav" data-year="1" aria-label="Next year" ${max && y + 1 > max.getFullYear() ? 'disabled' : ''}>${CHEV(-90)}</button></div>
          <div class="sch-months">${[...Array(12)].map((_, m) => `<button type="button" class="sch-month ${y === sel.getFullYear() && m === sel.getMonth() ? 'on' : ''} ${y === today.getFullYear() && m === today.getMonth() ? 'today' : ''}" data-month="${m}" ${(min && new Date(y, m + 1, 0) < min) || (max && new Date(y, m, 1) > max) ? 'disabled' : ''}>${new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'short' })}</button>`).join('')}</div>`;
      } else {
        const first = view.getDay(), days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        let cells = '';
        for (let i = 0; i < Math.ceil((first + days) / 7) * 7; i++) {
          const d = new Date(view.getFullYear(), view.getMonth(), 1 - first + i);
          if (d.getMonth() !== view.getMonth()) { cells += `<span class="sch-cell out"><span class="dt-day">${d.getDate()}</span></span>`; continue; }
          cells += `<span class="sch-cell"><button type="button" class="dt-day ${same(d, sel) ? 'on' : ''} ${same(d, today) ? 'today' : ''}" data-d="${d.getDate()}" ${off(d) ? 'disabled' : ''}>${d.getDate()}</button></span>`;
        }
        box.innerHTML = `<div class="dt-head"><button type="button" class="dt-nav" data-nav="-1" aria-label="Previous month" ${min && new Date(view.getFullYear(), view.getMonth(), 0) < min ? 'disabled' : ''}>${CHEV(90)}</button><button type="button" class="sch-title" data-pick="months">${esc(view.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }))}${CHEV(0)}</button><button type="button" class="dt-nav" data-nav="1" aria-label="Next month" ${max && new Date(view.getFullYear(), view.getMonth() + 1, 1) > max ? 'disabled' : ''}>${CHEV(-90)}</button></div>
          <div class="dt-week">${[...Array(7)].map((_, i) => `<span>${new Date(2023, 0, 1 + i).toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2)}</span>`).join('')}</div>
          <div class="dt-grid">${cells}</div>`;
      }
      el.querySelector('.sch-sum').innerHTML = `<b>${esc(long(sel))}</b>`;
      el.querySelector('[data-today]').disabled = off(today);
    }
    const pick = (d) => { sel = d; opts.onPick(d); Sheet.Menu.close(); };
    draw();
    Sheet.Menu.fit(el, r);
    const swap = (to) => Sheet.Menu.morph(el, () => { picking = to; draw(); }, { zoom: to === 'months' ? 'out' : 'in', part: '.sch-cal' });
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t || t.disabled) return;
      if (t.dataset.nav) { view = new Date(view.getFullYear(), view.getMonth() + Number(t.dataset.nav), 1); draw(); }
      else if (t.dataset.year) { view = new Date(view.getFullYear() + Number(t.dataset.year), view.getMonth(), 1); draw(); }
      else if (t.dataset.pick) swap(t.dataset.pick);
      else if (t.dataset.month) { view = new Date(view.getFullYear(), Number(t.dataset.month), 1); swap('days'); }
      else if (t.dataset.d) pick(new Date(view.getFullYear(), view.getMonth(), Number(t.dataset.d)));
      else if ('today' in t.dataset) pick(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    });
    return el;
  }

  // <input type="date">: hidden, with SendON's date button in its place.
  function enhance(inp) {
    if (inp._dp) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dt-pick vm-dp-btn';
    inp.after(btn); inp.classList.add('dt-native'); inp._dp = btn;
    const label = () => { const d = parse(inp.value); btn.innerHTML = `${CAL}<span>${d ? esc(long(d)) : esc(inp.placeholder || 'Pick a date')}</span>`; };
    inp.addEventListener('input', label);
    new MutationObserver(label).observe(inp, { attributes: true, attributeFilter: ['value'] });
    label();
    btn.addEventListener('click', () => open(btn, {
      value: parse(inp.value), min: parse(inp.min), max: parse(inp.max), today: parse(inp.dataset.today) || new Date(),
      onPick: (d) => { inp.value = key(d); label(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); },
    }));
  }
  const scan = (root) => root.querySelectorAll?.('input[type="date"]').forEach(enhance);
  const start = () => { scan(document); new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n.parentNode || n); }).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.DatePick = { open, key, parse };
})();
