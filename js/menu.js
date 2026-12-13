(function () {
  'use strict';

  const SITE = window.SITE;
  const { el, currencyFmt } = window.TR;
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
  // Mỗi món một dòng: tên bên trái, giá bên phải. Chỉ món có ảnh chụp thật mới có ảnh nhỏ;
  // hình vẽ minh hoạ (src 'art') không hiện, để ảnh thật và hình vẽ không đứng lẫn nhau.
  const photoOf = d => (d.img && d.src !== 'art' ? d.img : null);
  function row(d) {
    const photo = photoOf(d);
    const open = el('button', { class: 'card-name', type: 'button', text: d.name, 'aria-haspopup': 'dialog' });
    open.addEventListener('click', () => openDish(d));
    return el('li', { class: 'dish-row' + (photo ? ' has-photo' : ''), 'data-id': d.id }, [
      photo && el('img', { class: 'dish-thumb', src: photo, alt: '', width: '96', height: '72', loading: 'lazy', decoding: 'async' }),
      el('div', { class: 'dish-main' }, [
        el('h3', {}, open),
        (d.hot || d.guess) && el('p', { class: 'tags' }, [
          d.hot && el('span', { class: 'tag tag-hot', text: 'Quán giới thiệu' }),
          d.guess && el('span', { class: 'tag', text: 'Tên tạm' })
        ]),
        d.note && el('p', { class: 'card-note', text: d.note })
      ]),
      el('span', { class: 'dish-row-price' + (typeof d.price === 'number' ? '' : ' ask'), text: priceText(d) })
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
      el('ul', { class: 'dish-list' + (firstPaint ? ' enter' : '') }, g.dishes.map((d, i) => { const li = row(d); li.style.setProperty('--i', i); return li; }))
    ])));
    observeGroups();
    firstPaint = false;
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

  /* ---------- Hộp chi tiết món ---------- */
  const dishDialog = $('#dishDialog');
  function openDish(d) {
    $('#dishName').textContent = d.name;
    const img = photoOf(d);
    $('#dishNote').textContent = [d.note, img ? { fb: 'Ảnh từ trang Facebook của quán.', menu: 'Ảnh minh hoạ trong thực đơn in của quán.' }[d.src] : 'Món này chưa có ảnh chụp.'].filter(Boolean).join(' ');
    $('#dishPrice').textContent = priceText(d);
    const photo = $('#dishImg');
    photo.hidden = !img;
    if (img) { photo.src = img; photo.alt = d.name; } else photo.removeAttribute('src');
    dishDialog.showModal();
  }
  $('#dishClose').addEventListener('click', () => dishDialog.close());
  dishDialog.addEventListener('click', e => { if (e.target === dishDialog) dishDialog.close(); });

  /* ---------- Khởi tạo ---------- */
  search.addEventListener('input', () => { syncUrl(); render(); });
  render();
  if (location.hash) { const target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView(); }
})();
