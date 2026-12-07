// SendON's floating menu/panel (legacy/public/sheet.js, the Menu part only), for select.js and the date pickers.
(() => {
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const Menu = (() => {
    let el = null;
    function close() {
      el?.remove();
      el = null;
    }
    function place(node, x, y) {
      document.body.append(node);
      const r = node.getBoundingClientRect();
      node.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
      node.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    }
    function open(x, y, items) {
      close();
      el = document.createElement('div');
      el.className = 'sg-menu-pop';
      el.setAttribute('role', 'menu');
      // A choice menu (any item with `checked`): a check column on the left, the chosen item marked.
      const choice = items.some((it) => it && typeof it.checked === 'boolean');
      el.classList.toggle('choice', choice);
      const TICK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
      items.filter(Boolean).forEach((it) => {
        if (it === '-') return el.insertAdjacentHTML('beforeend', '<hr />');
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', choice ? 'menuitemradio' : 'menuitem');
        if (choice) b.setAttribute('aria-checked', String(Boolean(it.checked)));
        b.className = `${it.danger ? 'danger' : ''} ${it.checked ? 'on' : ''}`.trim();
        b.disabled = Boolean(it.disabled);
        b.innerHTML = `${choice ? `<i class="mi-check">${it.checked ? TICK : ''}</i>` : ''}${it.pre || ''}<span>${escHtml(it.label)}</span>${it.kbd ? `<kbd>${escHtml(it.kbd)}</kbd>` : ''}`;
        b.addEventListener('click', () => { close(); it.action?.(); });
        el.append(b);
      });
      place(el, x, y);
      openedAt = Date.now();
      (el.querySelector('button.on:not(:disabled)') || el.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
    }
    function panel(x, y, html) {
      close();
      el = document.createElement('div');
      el.className = 'sg-menu-pop sg-pop';
      el.innerHTML = html;
      place(el, x, y);
      openedAt = Date.now();
      return el;
    }
    // Re-places a panel once its contents are in (a panel filled after it opens was measured nearly empty): below the
    // anchor when it fits, above it when there's room there instead, and never off screen; taller than the window, it
    // scrolls inside itself.
    function fit(node, anchor, gap = 6) {
      node.style.maxHeight = innerHeight - 16 + 'px';
      node.style.overflowY = 'auto';
      const { width: w, height: h } = node.getBoundingClientRect();
      const below = anchor.bottom + gap, above = anchor.top - gap - h;
      if (below + h <= innerHeight - 8 || above < 8) {
        node.style.bottom = '';
        node.style.top = (below + h <= innerHeight - 8 ? below : Math.max(8, innerHeight - h - 8)) + 'px';
      } else {
        // above its button: held by its bottom edge, so when its content gets shorter or taller it stays on the button
        node.style.top = 'auto';
        node.style.bottom = innerHeight - (anchor.top - gap) + 'px';
      }
      // the page's width without its scrollbar; a panel that doesn't fit to the right of its button lines up with the
      // button's right edge instead (so it opens leftward, as a menu at the end of a toolbar should)
      const vw = document.documentElement.clientWidth;
      const left = anchor.left + w <= vw - 12 ? anchor.left : (anchor.right ?? anchor.left) - w;
      node.style.left = Math.max(12, Math.min(left, vw - w - 12)) + 'px';
    }
    document.addEventListener('mousedown', (e) => { if (el && !el.contains(e.target)) close(); }, true);
    document.addEventListener('keydown', (e) => {
      if (!el) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (el.classList.contains('sg-pop')) return;
      const items = [...el.querySelectorAll('button:not(:disabled)')];
      const i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    }, true);
    addEventListener('resize', close);
    // A popup is pinned to where it opened; if the page scrolls underneath it, close it rather than leave it floating.
    // (The first moments after opening don't count: the page may still be easing into place.)
    let openedAt = 0;
    addEventListener('scroll', (e) => { if (el && Date.now() - openedAt > 400 && !(e.target instanceof Node && el.contains(e.target))) close(); }, { capture: true, passive: true });
    // Swap what a panel shows (days ↔ months, say) as one movement: its height glides from the old size to the new,
    // and the new content zooms in ('out': from a little larger, as when stepping back to a wider view; 'in': from a
    // little smaller, as when stepping into one).
    function morph(node, render, { zoom = 'out', part = null } = {}) {
      if (window.Motion?.reduce?.()) return render();
      const h0 = node.getBoundingClientRect().height;
      render();
      const h1 = node.getBoundingClientRect().height;
      const ease = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
      if (Math.abs(h1 - h0) > 1) {
        const ov = node.style.overflowY;
        node.style.overflowY = 'hidden';
        node.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 280, easing: ease }).finished.finally(() => { node.style.overflowY = ov; });
      }
      const target = typeof part === 'string' ? node.querySelector(part) : part || node.firstElementChild;
      target?.animate([{ opacity: 0, transform: `scale(${zoom === 'out' ? 1.06 : 0.94})`, filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 260, easing: ease });
    }
    return { open, panel, close, fit, morph };
  })();
  window.Sheet = Object.assign(window.Sheet || {}, { Menu });
  window.Motion = window.Motion || {};
})();
