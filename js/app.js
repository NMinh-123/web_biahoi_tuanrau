(function () {
  'use strict';

  const SITE = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const currencyFmt = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
  const NBSP = ' ';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const canObserve = 'IntersectionObserver' in window;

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

  window.TR = { el, currencyFmt };
  // Bản cũ của trang có giỏ món lưu trong trình duyệt; xoá đi vì trang không còn nhận đặt món.
  try { localStorage.removeItem('tr_cart'); } catch { /* trình duyệt chặn lưu trữ */ }

  /* ---------- Mở trang: chữ tiêu đề chạy vào từng ký tự ---------- */
  // Tách mỗi dòng tiêu đề thành các ký tự để CSS cho chúng trồi lên lần lượt.
  // Trình đọc màn hình vẫn đọc nguyên câu qua aria-label; khi giảm chuyển động thì không tách.
  if (!motion.matches) {
    let index = 0;
    $$('h1 .line > span').forEach(line => {
      const text = line.textContent.normalize('NFC');
      const heading = line.closest('h1');
      if (!heading.hasAttribute('aria-label')) heading.setAttribute('aria-label', $$('.line > span', heading).map(n => n.textContent.trim()).join(' '));
      line.classList.add('split');
      line.replaceChildren(...Array.from(text).map(ch => {
        const span = el('span', { class: ch === ' ' ? 'char char-space' : 'char', 'aria-hidden': 'true', text: ch === ' ' ? '\u00a0' : ch });
        span.style.setProperty('--c', index++);
        return span;
      }));
    });
    document.documentElement.style.setProperty('--chars', index);
  }

  /* ---------- Thông tin quán ---------- */
  const telHref = 'tel:' + SITE.hotline.replace(/\s+/g, '');
  $$('[data-hotline]').forEach(n => { n.textContent = SITE.hotline.replace(/ /g, NBSP); });
  $$('[data-tel]').forEach(n => { n.href = telHref; });
  $$('[data-address]').forEach(n => { n.textContent = SITE.address; });
  $$('[data-hours]').forEach(n => { n.textContent = SITE.hours; });
  $$('[data-year]').forEach(n => { n.textContent = String(new Date().getFullYear()); });
  $$('[data-messenger]').forEach(n => { n.href = SITE.messenger; });
  $$('[data-facebook]').forEach(n => { n.href = SITE.facebook; });
  $$('[data-slogan]').forEach(n => n.replaceChildren(...SITE.slogan.split(' – ').map(text => el('span', { text }))));
  const mapHref = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${SITE.name}, ${SITE.address}`);
  $$('#mapLink, [data-map]').forEach(n => { n.href = mapHref; });
  // Bản đồ nhúng chỉ để xem; bấm vào là mở Google Maps (lớp liên kết phủ lên trên).
  if ($('#mapFrame')) $('#mapFrame').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(SITE.address) + '&z=16&output=embed';

  /* ---------- Trang chủ: chỗ ngồi và món nổi bật ---------- */
  if ($('#roomList')) $('#roomList').replaceChildren(...(SITE.spaces || []).map(t => el('li', { text: t })));
  const featured = $('#featuredList');
  if (featured) {
    const dishes = SITE.menu.filter(d => d.hot);
    $('#mon-noi-bat').hidden = !dishes.length;
    const num = new Intl.NumberFormat('vi-VN');
    const priceText = d => (typeof d.price !== 'number' ? 'Hỏi giá tại quán' : d.priceMax ? `${num.format(d.price)} – ${num.format(d.priceMax)}\u00a0₫` : currencyFmt.format(d.price));
    featured.replaceChildren(...dishes.map(d => el('li', { class: 'feature-card' },
      el('a', { class: 'feature-link', href: 'thuc-don.html#nhom-' + d.cat }, [
        el('div', { class: 'feature-image' }, el('img', { src: d.img, alt: '', width: '640', height: '480', loading: 'lazy', decoding: 'async' })),
        el('div', { class: 'feature-copy' }, [el('h3', { text: d.name }), el('p', { class: 'feature-price', text: priceText(d) })])
      ]))));
    if (dishes.length) setupCarousel(featured);
  }

  const ticker = $('#dishTicker');
  if (ticker) {
    const days = { 3: 'thứ Tư', 5: 'thứ Sáu' };
    const labels = SITE.menu.filter(d => d.hot && days[d.day]).map(d => `${d.name} ${days[d.day]}`);
    labels.push('Bia hơi rót tại quán');
    const group = el('div', { class: 'marquee-group' }, labels.flatMap(text => [
      el('span', { text: text.toLocaleUpperCase('vi-VN') }), el('span', { text: '★', 'aria-hidden': 'true' })
    ]));
    const copy = group.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    ticker.replaceChildren(group, copy);
  }

  /* ---------- Hiện dần khi vào màn hình ---------- */
  const revealNodes = $$('.reveal, .stagger, .scroll-title');
  if (canObserve) {
    const seen = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        seen.unobserve(en.target);
      });
    }, { threshold: 0.08 });
    revealNodes.forEach(n => seen.observe(n));
  } else {
    revealNodes.forEach(n => n.classList.add('in'));
  }

  /* ---------- Cuộn trang: gom mọi cập nhật vào một khung hình ---------- */
  const top = $('.top');
  const backTop = $('.back-top');
  const parallaxNodes = $$('[data-parallax]');
  const visibleParallax = new Set();
  const shifts = new WeakMap();
  let scrollFrame = 0;
  if (backTop) backTop.hidden = false;
  function updateScroll() {
    scrollFrame = 0;
    if (top) top.classList.toggle('is-scrolled', window.scrollY > 40);
    if (backTop) {
      const show = window.scrollY > window.innerHeight;
      backTop.classList.toggle('is-visible', show);
      backTop.tabIndex = show ? 0 : -1;
      backTop.setAttribute('aria-hidden', String(!show));
    }
    if (motion.matches) return;
    const positions = Array.from(visibleParallax, node => {
      const rect = node.getBoundingClientRect();
      const baseTop = rect.top - (shifts.get(node) || 0);
      const shift = Math.max(-90, Math.min(90, (window.innerHeight / 2 - baseTop - rect.height / 2) * Number(node.dataset.parallax)));
      return { node, shift };
    });
    positions.forEach(({ node, shift }) => {
      node.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
      shifts.set(node, shift);
    });
  }
  function queueScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }
  if (canObserve) {
    const visibility = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) visibleParallax.add(en.target);
        else visibleParallax.delete(en.target);
      });
      queueScroll();
    });
    parallaxNodes.forEach(node => visibility.observe(node));
  }
  if (top || backTop || parallaxNodes.length) {
    window.addEventListener('scroll', queueScroll, { passive: true });
    window.addEventListener('resize', queueScroll, { passive: true });
    queueScroll();
  }
  if (backTop) backTop.addEventListener('click', event => {
    event.preventDefault();
    const main = $('#main');
    main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' });
  });
  motion.addEventListener('change', () => {
    parallaxNodes.forEach(node => { node.style.removeProperty('transform'); shifts.set(node, 0); });
    queueScroll();
  });

  /* ---------- Số liệu: giá trị cuối luôn có tên truy cập ổn định ---------- */
  $$('[data-count]').forEach(node => {
    const target = node.dataset.count === 'menu' ? SITE.menu.length : SITE.hallSeats;
    const unit = node.dataset.count === 'menu' ? ' món' : ' chỗ';
    const number = el('span', { class: 'count-number', text: String(target) });
    const visual = el('span', { 'aria-hidden': 'true' }, [number, document.createTextNode(unit)]);
    node.replaceChildren(el('span', { class: 'sr-only', text: target + unit }), visual);
    let frame = 0;
    let done = false;
    let observer;
    const finish = () => {
      done = true;
      cancelAnimationFrame(frame);
      number.textContent = String(target);
      if (observer) observer.disconnect();
    };
    const start = () => {
      if (done) return;
      if (motion.matches) { finish(); return; }
      done = true;
      const started = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - started) / 1200);
        number.textContent = String(Math.round(target * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      number.textContent = '0';
      frame = requestAnimationFrame(tick);
    };
    if (canObserve && !motion.matches) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { start(); observer.disconnect(); }
      }, { threshold: 0.5 });
      observer.observe(node);
    } else finish();
    motion.addEventListener('change', () => { if (motion.matches) finish(); });
  });

  /* ---------- Dãy món: cuộn thật, chấm theo các vị trí có thể tới ---------- */
  function setupCarousel(track) {
    const controls = $('#featuredControls');
    const dots = $('#featuredDots');
    const toggle = $('#featuredToggle');
    const region = $('#mon-noi-bat');
    let stops = [];
    let current = 0;
    let timer = 0;
    let frame = 0;
    let visible = false;
    let hovering = false;
    let touched = false;
    let paused = false;
    let needsMeasure = true;
    const behavior = () => motion.matches ? 'instant' : 'smooth';

    function schedule() {
      clearTimeout(timer);
      if (!visible || hovering || touched || paused || motion.matches || document.hidden || region.contains(document.activeElement) || stops.length < 2) return;
      timer = window.setTimeout(() => go(current === stops.length - 1 ? 0 : current + 1), 5000);
    }
    function go(index) {
      track.scrollTo({ left: stops[Math.max(0, Math.min(stops.length - 1, index))] || 0, behavior: behavior() });
      schedule();
    }
    function syncPlayback() {
      const stopped = paused || touched;
      toggle.textContent = stopped ? 'Tiếp tục' : 'Tạm dừng';
      toggle.setAttribute('aria-label', stopped ? 'Tiếp tục tự trượt' : 'Tạm dừng tự trượt');
      toggle.setAttribute('aria-pressed', String(stopped));
      schedule();
    }
    function pauseForTouch() { touched = true; syncPlayback(); }
    function updateDots() {
      frame = 0;
      if (needsMeasure) {
        const max = Math.max(0, track.scrollWidth - track.clientWidth);
        const left = track.getBoundingClientRect().left;
        stops = Array.from(track.children).map(card => Math.max(0, Math.min(max, Math.round(card.getBoundingClientRect().left - left + track.scrollLeft))));
        stops = stops.filter((pos, i) => !i || pos - stops[i - 1] > 2);
        dots.replaceChildren(...stops.map((pos, i) => {
          const dot = el('button', { type: 'button', class: 'carousel-dot', 'aria-label': `Trang món ${i + 1}`, 'aria-controls': track.id });
          dot.addEventListener('click', () => go(i));
          return dot;
        }));
        controls.hidden = stops.length < 2;
        needsMeasure = false;
      }
      current = stops.reduce((best, pos, i) => Math.abs(pos - track.scrollLeft) < Math.abs(stops[best] - track.scrollLeft) ? i : best, 0);
      Array.from(dots.children).forEach((dot, i) => {
        if (i === current) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      schedule();
    }
    function queueDots() { if (!frame) frame = requestAnimationFrame(updateDots); }
    $('#featuredPrev').addEventListener('click', () => go(current === 0 ? stops.length - 1 : current - 1));
    $('#featuredNext').addEventListener('click', () => go(current === stops.length - 1 ? 0 : current + 1));
    toggle.addEventListener('click', () => {
      paused = !(paused || touched);
      touched = false;
      syncPlayback();
    });
    track.addEventListener('scroll', queueDots, { passive: true });
    track.addEventListener('keydown', event => {
      if (event.target !== track || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      go(event.key === 'Home' ? 0 : event.key === 'End' ? stops.length - 1 : current + (event.key === 'ArrowRight' ? 1 : -1));
    });
    region.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovering = true; schedule(); } });
    region.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    track.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') pauseForTouch(); }, { passive: true });
    track.addEventListener('touchstart', pauseForTouch, { passive: true });
    region.addEventListener('focusin', schedule);
    region.addEventListener('focusout', () => requestAnimationFrame(schedule));
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', () => { toggle.hidden = motion.matches; schedule(); });
    toggle.hidden = motion.matches;
    if (canObserve) {
      const observer = new IntersectionObserver(entries => {
        visible = entries.some(en => en.isIntersecting);
        schedule();
      }, { threshold: 0.2 });
      observer.observe(track);
    }
    function resize() { needsMeasure = true; queueDots(); }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(track);
    else window.addEventListener('resize', resize, { passive: true });
    if (document.fonts) document.fonts.ready.then(resize);
    queueDots();
  }
})();
