# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Static, no-build landing site for the Vietnamese beer restaurant "Bia Hơi Tuấn Râu" (79 Ngọc Hồi, Hoàng Mai, Hà Nội). Plain HTML/CSS/vanilla JS: no package manager, bundler, linter or tests. Run it by opening `index.html` or serving the folder (`python -m http.server`). All user-facing copy is Vietnamese (`lang="vi"`); keep new text in Vietnamese.

**Introduction only.** The site explains *how* to book (call / Messenger) but must not take bookings or orders: no booking form, no cart, no "add" buttons. They were removed on purpose; don't reintroduce them. Keep the colour scheme (cam `--bia` #fd6d00, đen than `--bien` #231f20, trắng `--bot`).

## Pages

- `index.html` (`<body class="page-home">`), one long page, in order: hero (title + floating dish photos, address, hours, "Xem thực đơn" / "Chỉ đường tới quán" which opens Google Maps directly) → one-line slogan (`[data-slogan]`) → `#mon-noi-bat` featured-dish carousel → ticker marquee → `#khong-gian` (photo mosaic + seating list `#roomList` + seat count) → `#mon` signature dish (cá quả nướng muối tuyết, with its 4 eating steps) → `#dat-ban` how to book (short text + call / Messenger buttons) → `#tim-quan` (shop facts + embedded map + Messenger / Facebook buttons) → footer.
- `thuc-don.html` (`<body class="page-menu">`) is the full view-only menu.
- Header nav (both pages): Thực đơn, Không gian, Đặt bàn, Tìm quán. Only "Thực đơn" is a separate page; the rest are anchors on the homepage (`index.html#…` from the menu page). Header and footer markup are duplicated in both HTML files; change both together.
- On ≤860px the nav hides and a fixed bottom `.tabbar` appears (Thực đơn, Gọi đặt bàn, Nhắn tin, Chỉ đường). The header "Gọi đặt bàn" button and the back-to-top button are hidden on small screens because the tabbar covers those actions.

## Scripts

Global-namespace chain, no modules; order matters:

- `index.html`: `js/data.js` → `js/app.js`
- `thuc-don.html`: `js/data.js` → `js/app.js` → `js/menu.js`

**`js/data.js`** defines `window.SITE`, the single source of truth: shop info (name, address, hours, hotline, Facebook/Messenger links, `slogan`, `hallSeats`), `dishes` (homepage featured), `spaces`, `categories`, `menu` (every dish: `id`, `cat`, `price`, optional `priceMax`, `hot`, `guess`, `note`, `img`). A trailing IIFE sets each dish's `img` and `src`: `fb` (Facebook photo), `menu` (photo from the printed menu, ids listed in `MENU_PHOTOS`), or `art` (fallback SVG illustration `images/mon/<id>.svg`). Adding a real photo = add `images/mon/<id>.jpg` AND its id to `MENU_PHOTOS`.

**`js/app.js`** runs on both pages and exposes `window.TR` (`el`, `currencyFmt`). It:
- fills shop info into `data-*` hooks: `data-hotline`, `data-tel`, `data-address`, `data-hours`, `data-messenger`, `data-facebook`, `data-map`, `data-slogan`, `data-year`, `data-count="menu|hall"` (count-up number);
- sets the map iframe `#mapFrame`, renders `#roomList` and the featured carousel;
- runs the motion: hero character split, `.reveal` / `.stagger` / `.scroll-title` via IntersectionObserver, one rAF scroll handler (header `.is-scrolled` shrink on every page, back-to-top, `[data-parallax]`);
- removes the old `tr_cart` localStorage key left by the removed cart.

**`js/menu.js`** renders the menu page as a list: one row per dish (name left, price right). Only dishes with a real photo (`src !== 'art'`) show a thumbnail; SVG illustrations are deliberately not shown. The whole row opens the dish dialog (stretched `::after` on the `.card-name` button). Search folds Vietnamese diacritics (`fold()`) and keeps the query in `?q=`.

## Conventions

- Build DOM with `el()` and `textContent`, never `innerHTML`, so data strings are never parsed as HTML.
- Prices are integers in VND; a dish without a numeric `price` shows "Hỏi giá tại quán". Don't invent prices, dishes or shop info: unpublished info is intentionally left blank, and `guess: true` marks names awaiting the shop's confirmation (shown as "Tên tạm").
- Motion only animates `transform` / `opacity`, is gated behind the `.js` class, and is disabled under `prefers-reduced-motion`.
- CSS lives in one file, `css/style.css`, built up in layered blocks; later blocks override earlier ones (e.g. "Bố cục gọn", "Chân trang", "Sửa giao diện điện thoại" at the end). Check the cascade before editing and test at 320 / 375 px and desktop: no horizontal overflow.
- Map: `#mapFrame` is a keyless embed (`maps.google.com/maps?q=<address>&output=embed`) with `pointer-events: none`; the `.map-open` link over it opens Google Maps search. All map / Facebook / Messenger URLs come from `SITE`.

## Assets

`images/quan/` holds the logo and shop photos. `images/mon/` holds per-dish images named `<dish-id>.jpg|svg` (the id ends with its category number, e.g. `-7`). The `.svg` illustrations are still the `art` fallback in `data.js` but are no longer displayed on the menu page.
