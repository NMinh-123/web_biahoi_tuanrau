(function () {
  'use strict';

  const SITE = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const currencyFmt = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
  const dateFmt = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
  const NBSP = ' ';

  // Mọi chuỗi dữ liệu đều được chèn dưới dạng văn bản, không qua innerHTML.
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const c of [].concat(children)) if (c) node.append(c);
    return node;
  }

  /* ---------- Giỏ món đặt trước (dùng chung cho mọi trang) ---------- */
  const CART_KEY = 'tr_cart';
  const cartListeners = [];
  const Cart = {
    items: (() => {
      try {
        const raw = JSON.parse(localStorage.getItem(CART_KEY)) || {};
        const known = new Set((SITE.menu || []).map(d => d.id));
        return Object.fromEntries(Object.entries(raw).filter(([id, q]) => known.has(id) && Number.isInteger(q) && q > 0 && q <= 99));
      } catch { return {}; }
    })(),
    qty(id) { return this.items[id] || 0; },
    set(id, qty) {
      const q = Math.max(0, Math.min(99, Math.round(qty)));
      if (q) this.items[id] = q; else delete this.items[id];
      try { localStorage.setItem(CART_KEY, JSON.stringify(this.items)); } catch { /* trình duyệt chặn lưu trữ */ }
      cartListeners.forEach(fn => fn());
    },
    lines() { return Object.entries(this.items).map(([id, qty]) => ({ dish: SITE.menu.find(d => d.id === id), qty })).filter(l => l.dish); },
    count() { return Object.values(this.items).reduce((s, q) => s + q, 0); },
    onChange(fn) { cartListeners.push(fn); }
  };
  window.TR = { Cart, el, currencyFmt, bump: n => bump(n), openBooking: () => openBooking() };

  /* ---------- Mở trang: chữ tiêu đề chạy vào từng ký tự ---------- */
  // Tách mỗi dòng tiêu đề thành các ký tự để CSS cho chúng trồi lên lần lượt.
  // Trình đọc màn hình vẫn đọc nguyên câu qua aria-label; khi giảm chuyển động thì không tách.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let index = 0;
    $$('h1 .line > span').forEach(line => {
      const text = line.textContent.normalize('NFC');
      const heading = line.closest('h1');
      if (!heading.hasAttribute('aria-label')) heading.setAttribute('aria-label', $$('.line > span', heading).map(n => n.textContent.trim()).join(' '));
      line.classList.add('split');
      line.replaceChildren(...Array.from(text).map(ch => {
        const span = el('span', { class: ch === ' ' ? 'char space' : 'char', 'aria-hidden': 'true', text: ch === ' ' ? '\u00a0' : ch });
        span.style.setProperty('--c', index++);
        return span;
      }));
    });
    document.documentElement.style.setProperty('--chars', index);
  }

  /* ---------- Hiện dần khi cuộn tới (mỗi phần tử một lần) ---------- */
  const seen = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
  $$('.reveal, .stagger').forEach(n => seen.observe(n));

  // Nảy nhẹ một phần tử để báo giá trị vừa đổi; bỏ qua khi người dùng giảm chuyển động.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function bump(node) {
    if (!node || calm.matches || !node.animate) return;
    node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }

  /* ---------- Thông tin quán ---------- */
  const telHref = 'tel:' + SITE.hotline.replace(/\s+/g, '');
  $$('[data-hotline]').forEach(n => { n.textContent = SITE.hotline.replace(/ /g, NBSP); });
  $$('[data-tel]').forEach(n => { n.href = telHref; });
  $$('[data-address]').forEach(n => { n.textContent = SITE.address; });
  $$('[data-hours]').forEach(n => { n.textContent = SITE.hours; });
  $$('[data-messenger]').forEach(n => { n.href = SITE.messenger; });
  $$('[data-facebook]').forEach(n => { n.href = SITE.facebook; });
  const mapHref = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${SITE.name}, ${SITE.address}`);
  $$('#mapLink, [data-map]').forEach(n => { n.href = mapHref; });

  /* ---------- Trang chủ: chỗ ngồi và món nổi bật ---------- */
  if ($('#roomList')) $('#roomList').replaceChildren(...(SITE.spaces || []).map(t => el('li', { text: t })));
  if ($('#featuredList')) $('#featuredList').replaceChildren(...SITE.menu.filter(d => d.hot).map(d => el('li', { class: 'card' },
    el('a', { class: 'card-link', href: 'thuc-don.html#nhom-' + d.cat }, [
      el('img', { src: d.img, alt: '', width: '480', height: '360', loading: 'lazy', decoding: 'async' }),
      el('div', { class: 'card-main' }, [el('h3', { text: d.name }), d.note && el('p', { class: 'card-note', text: d.note })])
    ]))));

  /* ---------- Giữ bàn ---------- */
  const dialog = $('#bookingDialog');
  const form = $('#bookingForm');
  const fields = $('#bookingFields');
  const done = $('#bookingDone');
  const submitBtn = $('#bookingSubmit');
  const backBtn = $('#bookingBack');
  const copied = $('#bkCopied');
  const f = { date: $('#bkDate'), time: $('#bkTime'), guests: $('#bkGuests'), name: $('#bkName'), phone: $('#bkPhone'), note: $('#bkNote') };
  const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let ticketText = '';

  function showStep(step) {
    const editing = step === 'edit';
    fields.hidden = !editing;
    done.hidden = editing;
    submitBtn.hidden = !editing;
    backBtn.hidden = editing;
    copied.textContent = '';
  }

  function openBooking() {
    const today = new Date();
    const max = new Date(); max.setDate(max.getDate() + 60);
    f.date.min = isoDate(today);
    f.date.max = isoDate(max);
    if (!f.date.value || f.date.value < f.date.min) f.date.value = f.date.min;
    showStep('edit');
    renderCartLines();
    if (!dialog.open) dialog.showModal();
  }

  // Danh sách món đặt trước trong hộp giữ bàn, chỉnh số lượng tại chỗ.
  function stepper(dish, qty) {
    return el('div', { class: 'stepper' }, [
      Object.assign(el('button', { type: 'button', text: '−', 'aria-label': `Bớt một ${dish.name}` }), { onclick: () => Cart.set(dish.id, qty - 1) }),
      el('output', { text: String(qty), 'aria-label': `Số lượng ${dish.name}` }),
      Object.assign(el('button', { type: 'button', text: '+', 'aria-label': `Thêm một ${dish.name}` }), { onclick: () => Cart.set(dish.id, qty + 1) })
    ]);
  }
  function renderCartLines() {
    const box = $('#bkCart');
    if (!box) return;
    const lines = Cart.lines();
    box.hidden = !lines.length;
    $('#bkCartList').replaceChildren(...lines.map(({ dish, qty }) => el('li', {}, [el('span', { text: dish.name }), stepper(dish, qty)])));
  }
  Cart.onChange(renderCartLines);

  function setError(input, message) {
    const box = $('#' + input.id + 'Err');
    box.textContent = message || '';
    box.hidden = !message;
    if (message) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', box.id); }
    else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    return !message;
  }

  function validate() {
    const guests = Number(f.guests.value);
    const phone = f.phone.value.replace(/[\s.\-]/g, '');
    const checks = [
      [f.date, !f.date.value || f.date.value < f.date.min || f.date.value > f.date.max ? 'Chọn một ngày trong 60 ngày tới.' : ''],
      [f.time, !f.time.value ? 'Chọn giờ đến.' : ''],
      [f.guests, !Number.isInteger(guests) || guests < 1 || guests > 100 ? 'Nhập số khách từ 1 đến 100.' : ''],
      [f.name, f.name.value.trim().length < 2 ? 'Nhập họ tên để quán gọi lại.' : ''],
      [f.phone, !/^(0|\+84)\d{9}$/.test(phone) ? 'Nhập số 10 chữ số, ví dụ 0912 345 678.' : '']
    ];
    let first = null;
    for (const [input, message] of checks) if (!setError(input, message) && !first) first = input;
    if (first) first.focus();
    return !first;
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;
    const [y, m, d] = f.date.value.split('-').map(Number);
    const lines = [
      `Giữ bàn tại ${SITE.name}`,
      `Thời gian: ${f.time.value}, ${dateFmt.format(new Date(y, m - 1, d))}`,
      `Số khách: ${Number(f.guests.value)}`,
      `Người đặt: ${f.name.value.trim()}, ${f.phone.value.trim()}`
    ];
    const ordered = Cart.lines();
    const catOf = d => (SITE.categories.find(c => c.id === d.cat) || {}).name || '';
    const label = d => (SITE.menu.filter(x => x.name === d.name).length > 1 ? `${d.name} (${catOf(d).toLowerCase()})` : d.name);
    if (ordered.length) lines.push('Món đặt trước:', ...ordered.map(({ dish, qty }) => `  ${qty} × ${label(dish)}`));
    if (f.note.value.trim()) lines.push(`Ghi chú: ${f.note.value.trim()}`);
    ticketText = lines.join('\n');
    $('#bkTicket').textContent = ticketText;
    showStep('done');
    $('#bkTicket').focus();
  });

  $('#bkCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(ticketText);
      copied.textContent = 'Đã chép. Dán vào Messenger hoặc tin nhắn gửi quán.';
    } catch {
      copied.textContent = 'Trình duyệt không cho chép tự động. Bôi đen nội dung ở trên rồi chép tay.';
    }
  });

  Object.values(f).forEach(input => input.addEventListener('input', () => {
    if (input.hasAttribute('aria-invalid')) setError(input, '');
  }));
  backBtn.addEventListener('click', () => { showStep('edit'); f.date.focus(); });
  $('#bookingClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  $$('[data-open-booking]').forEach(b => b.addEventListener('click', openBooking));
})();
