(function () {
  'use strict';

  const SITE = window.SITE;
  const { Cart, el, currencyFmt, bump } = window.TR;
  let firstPaint = true;
  const $ = sel => document.querySelector(sel);
  const body = $('#menuBody');
  const catList = $('#catList');
  const search = $('#q');

  // Bỏ dấu để "ca qua" vẫn tìm ra "Cá quả".
  const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const num = new Intl.NumberFormat('vi-VN');
  const priceText = d => (typeof d.price !== 'number' ? 'Hỏi giá tại quán' : d.priceMax ? `${num.format(d.price)} – ${num.format(d.priceMax)}\u00a0₫` : currencyFmt.format(d.price));

  $('#sampleNote').hidden = !SITE.menu.some(d => d.guess);

  /* ---------- Trạng thái tìm kiếm nằm trong URL ---------- */
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  function syncUrl() {
    const q = search.value.trim();
    if (q) params.set('q', q); else params.delete('q');
    const qs = params.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  }

  /* ---------- Nhóm món ---------- */
  catList.replaceChildren(el('li', {}, el('a', { href: '#main', text: 'Tất cả' })), ...SITE.categories.map(c => el('li', {}, el('a', { href: '#nhom-' + c.id, 'data-cat': c.id, text: c.name }))));

  /* ---------- Danh sách món ---------- */
  function addButton(d) {
    const qty = Cart.qty(d.id);
    const btn = el('button', {
      class: 'add' + (qty ? ' has' : ''), type: 'button',
      text: qty ? `Đã thêm ${qty}` : 'Thêm',
      'aria-label': qty ? `${d.name}: đã thêm ${qty}, thêm một nữa` : `Thêm ${d.name} vào bàn`
    });
    btn.addEventListener('click', () => Cart.set(d.id, Cart.qty(d.id) + 1));
    return btn;
  }

  function card(d) {
    const open = el('button', { class: 'card-name', type: 'button', text: d.name, 'aria-haspopup': 'dialog' });
    open.addEventListener('click', () => openDish(d));
    return el('li', { class: 'card' + (d.img ? ' has-img' : '') + (d.src === 'art' ? ' is-art' : ''), 'data-id': d.id }, [
      d.img && el('img', { src: d.img, alt: d.name, width: '480', height: '360', loading: 'lazy', decoding: 'async' }),
      el('div', { class: 'card-main' }, [
        el('h3', {}, open),
        (d.hot || d.guess) && el('p', { class: 'tags' }, [
          d.hot && el('span', { class: 'tag tag-hot', text: 'Quán giới thiệu' }),
          d.guess && el('span', { class: 'tag', text: 'Tên tạm' })
        ]),
        d.note && el('p', { class: 'card-note', text: d.note })
      ]),
      el('div', { class: 'card-foot' }, [
        el('span', { class: 'card-price' + (typeof d.price === 'number' ? '' : ' ask'), text: priceText(d) }),
        addButton(d)
      ])
    ]);
  }

  function render() {
    const q = fold(search.value.trim());
    const groups = SITE.categories.map(c => ({
      cat: c,
      dishes: SITE.menu.filter(d => d.cat === c.id && (!q || fold(d.name + ' ' + (d.note || '')).includes(q)))
    })).filter(g => g.dishes.length);

    catList.querySelectorAll('a[data-cat]').forEach(a => { a.parentElement.hidden = !groups.some(g => g.cat.id === a.dataset.cat); });

    if (!groups.length) {
      const reset = el('button', { class: 'btn btn-line', type: 'button', text: 'Xem toàn bộ thực đơn' });
      reset.addEventListener('click', () => { search.value = ''; syncUrl(); render(); search.focus(); });
      body.replaceChildren(el('div', { class: 'empty' }, [
        el('h2', { text: 'Không tìm thấy món' }),
        el('p', { text: `Không có món nào khớp “${search.value.trim()}”. Thử từ ngắn hơn, hoặc gọi quán để hỏi.` }),
        reset
      ]));
      return;
    }
    body.replaceChildren(...groups.map(g => el('section', { class: 'group', id: 'nhom-' + g.cat.id, 'aria-labelledby': 'h-' + g.cat.id }, [
      el('h2', { id: 'h-' + g.cat.id }, [document.createTextNode(g.cat.name + ' '), el('span', { class: 'group-count', text: String(g.dishes.length) })]),
      el('ul', { class: 'cards' + (firstPaint ? ' enter' : '') }, g.dishes.map((d, i) => { const li = card(d); li.style.setProperty('--i', i); return li; }))
    ])));
    observeGroups();
    firstPaint = false;
  }

  // Chỉ vẽ lại nút của món vừa đổi, không dựng lại cả danh sách.
  function refreshButtons() {
    body.querySelectorAll('.card').forEach(li => {
      const d = SITE.menu.find(x => x.id === li.dataset.id);
      const old = li.querySelector('.add');
      const hadFocus = document.activeElement === old;
      const fresh = addButton(d);
      const changed = old.textContent !== fresh.textContent;
      old.replaceWith(fresh);
      if (hadFocus) fresh.focus();
      if (changed) bump(fresh);
    });
  }

  /* ---------- Đánh dấu nhóm đang xem ---------- */
  // Chỉ cuộn NGANG thanh nhóm món. Không dùng scrollIntoView: nó cuộn cả trang và làm khựng lúc người dùng đang cuộn.
  function keepChipVisible(a) {
    const left = a.offsetLeft - 16, right = a.offsetLeft + a.offsetWidth + 16;
    if (left < catList.scrollLeft) catList.scrollLeft = left;
    else if (right > catList.scrollLeft + catList.clientWidth) catList.scrollLeft = right - catList.clientWidth;
  }
  let spy;
  function observeGroups() {
    if (spy) spy.disconnect();
    spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const id = en.target.id.replace('nhom-', '');
        catList.querySelectorAll('a[data-cat]').forEach(a => {
          const on = a.dataset.cat === id;
          if (on) { a.setAttribute('aria-current', 'true'); keepChipVisible(a); }
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-30% 0px -65% 0px' });
    body.querySelectorAll('.group').forEach(g => spy.observe(g));
  }

  /* ---------- Thanh giỏ món ---------- */
  function renderCartBar() {
    const lines = Cart.lines();
    const count = Cart.count();
    $('#cartBar').hidden = !count;
    document.body.classList.toggle('has-cart', count > 0);
    if (!count) return;
    if ($('#cartCount').textContent !== `${count} món`) bump($('#cartCount'));
    $('#cartCount').textContent = `${count} món`;
    const priced = lines.filter(l => typeof l.dish.price === 'number');
    const total = priced.reduce((s, l) => s + l.dish.price * l.qty, 0);
    const unpriced = lines.length - priced.length;
    $('#cartTotal').textContent = !priced.length ? 'Giá hỏi tại quán'
      : `Tạm tính ${priced.some(l => l.dish.priceMax) ? 'từ ' : ''}${currencyFmt.format(total)}` + (unpriced ? `, chưa gồm ${unpriced} món chưa có giá` : '');
  }

  /* ---------- Hộp chi tiết món ---------- */
  const dishDialog = $('#dishDialog');
  let current = null;
  let qty = 1;
  const setQty = n => { qty = Math.max(1, Math.min(99, n)); $('#dishQty').textContent = String(qty); $('#dishMinus').disabled = qty <= 1; };
  function openDish(d) {
    current = d;
    $('#dishName').textContent = d.name;
    $('#dishNote').textContent = [d.note, { fb: 'Ảnh từ trang Facebook của quán.', menu: 'Ảnh minh hoạ trong thực đơn in của quán.', art: 'Hình vẽ minh hoạ theo tên món, không phải ảnh món thật.' }[d.src]].filter(Boolean).join(' ');
    $('#dishPrice').textContent = priceText(d);
    const photo = $('#dishImg');
    photo.hidden = !d.img;
    if (d.img) { photo.src = d.img; photo.alt = d.name; } else photo.removeAttribute('src');
    setQty(1);
    dishDialog.showModal();
  }
  $('#dishMinus').addEventListener('click', () => setQty(qty - 1));
  $('#dishPlus').addEventListener('click', () => setQty(qty + 1));
  $('#dishAdd').addEventListener('click', () => { Cart.set(current.id, Cart.qty(current.id) + qty); dishDialog.close(); });
  $('#dishClose').addEventListener('click', () => dishDialog.close());
  dishDialog.addEventListener('click', e => { if (e.target === dishDialog) dishDialog.close(); });

  /* ---------- Khởi tạo ---------- */
  search.addEventListener('input', () => { syncUrl(); render(); });
  Cart.onChange(() => { refreshButtons(); renderCartBar(); });
  render();
  renderCartBar();
  if (location.hash) { const target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView(); }
})();
