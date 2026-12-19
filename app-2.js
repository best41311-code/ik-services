/* منطق الواجهة العامة للزوار */
(function () {
  'use strict';
  var IK = window.IK, h = IK.h, C = window.IK_CONFIG || {}, S = IK.store;
  var settings = {}, allItems = [], lastFocus = null;
  var view = { q: '', tag: '', sort: 'new' };
  var cart = loadCart();
  var fab = null;

  function supportUrl() { return IK.safeUrl(settings.support_url) || C.TELEGRAM_URL || 'https://t.me/Ishakkax'; }

  function telegramWith(msg) {
    try { var u = new URL(supportUrl()); u.searchParams.set('text', msg); return u.href; }
    catch (e) { return supportUrl(); }
  }

  // ===== السلة =====
  function loadCart() {
    try {
      var c = JSON.parse(localStorage.getItem('ik_cart') || '{}');
      return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {};
    } catch (e) { return {}; }
  }
  function saveCart() {
    try { localStorage.setItem('ik_cart', JSON.stringify(cart)); } catch (e) {}
    updateFab();
  }
  function cartLines() {
    var out = [];
    allItems.forEach(function (it) {
      var q = Math.min(99, Math.floor(Number(cart[it.id]) || 0));
      if (q > 0) out.push({ item: it, qty: q });
    });
    return out;
  }
  function updateFab() {
    if (!fab) return;
    var n = cartLines().reduce(function (s, l) { return s + l.qty; }, 0);
    fab.hidden = n === 0;
    fab.querySelector('b').textContent = String(n);
  }
  function addToCart(id) {
    cart[id] = Math.min(99, (Math.floor(Number(cart[id])) || 0) + 1);
    saveCart();
    IK.toast('أُضيفت إلى السلة ✅', { type: 'ok' });
  }
  function setQty(id, q) {
    if (q <= 0) delete cart[id]; else cart[id] = Math.min(q, 99);
    saveCart(); showCart();
  }
  function orderMessage(lines, total) {
    var t = 'مرحباً، أريد طلب:\n';
    lines.forEach(function (l, i) {
      t += (i + 1) + ') ' + l.item.title + ' × ' + l.qty + ' — ' + (l.item.type === 'free' ? 'مجاني' : IK.formatPrice(l.item.price * l.qty)) + '\n';
    });
    return t + 'المجموع: ' + IK.formatPrice(total);
  }
  function showCart() {
    var lines = cartLines();
    if (!lines.length) { closeModal(); return; }
    var list = h('div'), total = 0;
    lines.forEach(function (l) {
      if (l.item.type === 'paid') total += l.item.price * l.qty;
      list.appendChild(h('div', { class: 'list-item' },
        h('div', { class: 'grow' }, h('b', { text: l.item.title }),
          h('small', { text: l.item.type === 'free' ? 'مجاني' : IK.formatPrice(l.item.price) })),
        h('div', { class: 'qty' },
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'إنقاص', text: '−', onclick: function () { setQty(l.item.id, l.qty - 1); } }),
          h('b', { text: String(l.qty) }),
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'زيادة', text: '+', onclick: function () { setQty(l.item.id, l.qty + 1); } }))));
    });
    openModal('سلة الطلب', [
      list,
      h('div', { class: 'row', style: 'margin:14px 0' }, h('span', { text: 'المجموع' }), h('span', { class: 'price', text: IK.formatPrice(total) })),
      h('div', { class: 'actions' },
        h('a', { class: 'btn btn-primary', href: telegramWith(orderMessage(lines, total)), target: '_blank', rel: 'noopener noreferrer', text: 'إرسال الطلب عبر تيليغرام',
          onclick: function () { lines.forEach(function (l) { S.trackItem(l.item.id, 'order'); }); } }),
        h('button', { class: 'btn btn-danger', type: 'button', text: 'تفريغ السلة', onclick: function () { cart = {}; saveCart(); closeModal(); } }))
    ]);
  }

  // ===== النافذة المنبثقة =====
  function closeModal() {
    var root = document.getElementById('modalRoot');
    IK.clear(root);
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e) { if (e.key === 'Escape') closeModal(); }
  function openModal(title, nodes) {
    var root = document.getElementById('modalRoot');
    if (!root.firstChild) lastFocus = document.activeElement;
    IK.clear(root);
    var box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('button', { class: 'modal-x', type: 'button', 'aria-label': 'إغلاق', text: '✕', onclick: closeModal }),
      h('h2', { text: title }), nodes);
    var ov = h('div', { class: 'overlay', onclick: function (e) { if (e.target === ov) closeModal(); } }, box);
    root.appendChild(ov);
    document.body.style.overflow = 'hidden';
    document.removeEventListener('keydown', onKey);
    document.addEventListener('keydown', onKey);
    box.querySelector('.modal-x').focus();
    return box;
  }

  // ===== بطاقات السلع =====
  function card(item) {
    var free = item.type === 'free';
    var src = IK.safeUrl(item.image);
    var thumb = h('div', { class: 'thumb' }, src ? h('img', { src: src, alt: item.title, loading: 'lazy', decoding: 'async' }) : null);
    return h('button', { class: 'card', type: 'button', onclick: function () { showItem(item); } },
      thumb,
      h('div', { class: 'body' },
        h('h3', { text: item.title }),
        h('div', { class: 'row' },
          free ? h('span', { class: 'badge badge-free', text: 'مجاني' }) : h('span', { class: 'price', text: IK.formatPrice(item.price) }),
          item.tag ? h('span', { class: 'badge', text: item.tag }) : null)));
  }

  function trackView(id) {
    try { var k = 'ik_v_' + id; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
    S.trackItem(id, 'view');
  }

  function showItem(item) {
    var free = item.type === 'free';
    var imgs = [item.image].concat(item.gallery || []).map(IK.safeUrl).filter(Boolean);
    var main = h('div', { class: 'gallery-main' });
    var thumbs = h('div', { class: 'thumbs' });
    function setMain(i) {
      IK.clear(main);
      main.appendChild(h('img', { src: imgs[i], alt: item.title, loading: 'lazy' }));
      Array.prototype.forEach.call(thumbs.children, function (b, k) { b.classList.toggle('on', k === i); });
    }
    imgs.forEach(function (u, i) {
      thumbs.appendChild(h('button', { type: 'button', 'aria-label': 'صورة ' + (i + 1), onclick: function () { setMain(i); } },
        h('img', { src: u, alt: '', loading: 'lazy' })));
    });
    var msg = (free ? 'مرحباً، أريد الحصول على الخدمة المجانية: ' : 'مرحباً، أريد طلب: ') + item.title;
    var nodes = [];
    if (imgs.length) { nodes.push(main); if (imgs.length > 1) nodes.push(thumbs); }
    nodes.push(
      h('div', { class: 'row' },
        free ? h('span', { class: 'badge badge-free', text: 'مجاني' }) : h('span', { class: 'price', text: IK.formatPrice(item.price) }),
        item.tag ? h('span', { class: 'badge', text: item.tag }) : null),
      h('p', { class: 'desc', text: item.description || 'لا يوجد وصف.' }),
      h('div', { class: 'actions' },
        h('a', { class: 'btn btn-primary', href: telegramWith(msg), target: '_blank', rel: 'noopener noreferrer',
          onclick: function () { S.trackItem(item.id, 'order'); IK.toast('جارٍ فتح تيليغرام لإرسال طلبك…', { type: 'ok' }); } },
          free ? 'احصل عليها عبر تيليغرام' : 'اطلب عبر تيليغرام'),
        h('button', { class: 'btn', type: 'button', text: '🛒 أضف إلى السلة', onclick: function () { addToCart(item.id); } }),
        h('button', { class: 'btn', type: 'button', text: 'نسخ اسم الخدمة', onclick: function () {
          if (navigator.clipboard) navigator.clipboard.writeText(item.title).then(function () { IK.toast('تم نسخ الاسم ✅', { type: 'ok' }); }, function () { IK.toast('تعذّر النسخ', { type: 'err' }); });
        } })));
    openModal(item.title, nodes);
    if (imgs.length) setMain(0);
    trackView(item.id);
  }

  // ===== البحث والفلترة والترتيب =====
  function visible(type) {
    var q = view.q.toLowerCase();
    var arr = allItems.filter(function (i) {
      return i.type === type && (!view.tag || i.tag === view.tag) &&
        (!q || (i.title + ' ' + i.tag + ' ' + i.description).toLowerCase().indexOf(q) > -1);
    });
    if (view.sort === 'price_asc') arr.sort(function (a, b) { return a.price - b.price; });
    else if (view.sort === 'price_desc') arr.sort(function (a, b) { return b.price - a.price; });
    else if (view.sort === 'popular') arr.sort(function (a, b) { return b.views - a.views; });
    return arr;
  }

  function renderGrid(id, items, emptyMsg) {
    var g = document.getElementById(id);
    IK.clear(g);
    var filtered = !!(view.q || view.tag);
    if (!items.length) { g.appendChild(h('div', { class: 'empty', text: filtered ? 'لا توجد نتائج مطابقة.' : emptyMsg })); return; }
    items.forEach(function (it) { g.appendChild(card(it)); });
  }

  function renderGrids() {
    renderGrid('paidGrid', visible('paid'), 'لا توجد خدمات مدفوعة حالياً.');
    renderGrid('freeGrid', visible('free'), 'لا توجد خدمات مجانية حالياً.');
  }

  function buildToolbar() {
    var box = document.getElementById('toolbar');
    if (!box) {
      box = h('div', { class: 'container toolbar', id: 'toolbar' });
      var mainEl = document.getElementById('top');
      mainEl.insertBefore(box, mainEl.firstChild);
    }
    IK.clear(box);
    if (!allItems.length) return;
    var search = h('input', { type: 'search', placeholder: '🔍 ابحث عن خدمة أو سلعة…', 'aria-label': 'بحث', maxlength: '60',
      oninput: function (e) { view.q = e.target.value.trim(); renderGrids(); } });
    var sort = h('select', { 'aria-label': 'الترتيب', onchange: function (e) { view.sort = e.target.value; renderGrids(); } },
      h('option', { value: 'new', text: 'الأحدث' }),
      h('option', { value: 'popular', text: 'الأكثر مشاهدة' }),
      h('option', { value: 'price_asc', text: 'السعر: الأقل أولاً' }),
      h('option', { value: 'price_desc', text: 'السعر: الأعلى أولاً' }));
    box.appendChild(h('div', { class: 'toolbar-row' }, search, sort));

    var tags = [];
    allItems.forEach(function (i) { if (i.tag && tags.indexOf(i.tag) < 0) tags.push(i.tag); });
    if (tags.length) {
      var chips = h('div', { class: 'chips' });
      var btns = [];
      function mk(label, value) {
        var b = h('button', { class: 'chip' + (view.tag === value ? ' on' : ''), type: 'button', text: label, onclick: function () {
          view.tag = value;
          btns.forEach(function (x) { x.b.classList.toggle('on', x.v === value); });
          renderGrids();
        } });
        btns.push({ b: b, v: value });
        chips.appendChild(b);
      }
      mk('الكل', '');
      tags.forEach(function (t) { mk(t, t); });
      box.appendChild(chips);
    }
  }

  // ===== زر "هل تريد بيع شيء؟" + إعلانات Google AdSense =====
  var adScriptLoaded = false;
  function mountAd(box) {
    var client = C.ADSENSE_CLIENT, slot = C.ADSENSE_SLOT;
    var valid = /^ca-pub-\d{10,20}$/.test(client || '') && /^\d{5,20}$/.test(slot || '');
    if (!valid) {
      box.appendChild(h('span', { text: 'مساحة إعلان Google AdSense — فعّلها بإضافة ADSENSE_CLIENT و ADSENSE_SLOT في js/config.js' }));
      return;
    }
    if (!adScriptLoaded) {
      adScriptLoaded = true;
      var s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
      document.head.appendChild(s);
    }
    box.appendChild(h('ins', { class: 'adsbygoogle', style: 'display:block', 'data-ad-client': client, 'data-ad-slot': slot, 'data-ad-format': 'auto', 'data-full-width-responsive': 'true' }));
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  }

  function showSell() {
    var adBox = h('div', { class: 'ad-slot', id: 'adSlot' });
    openModal('هل تريد بيع شيء؟', [
      h('p', { class: 'desc', text: 'تريد عرض سلعتك أو خدمتك هنا؟ تواصل معنا مباشرة وسنساعدك في نشرها.' }),
      adBox,
      h('div', { class: 'actions' },
        h('a', { class: 'btn btn-primary', href: telegramWith('مرحباً، أريد بيع/عرض شيء على خدمات i.k'), target: '_blank', rel: 'noopener noreferrer', text: 'تواصل مع ' + (C.TELEGRAM_USER || '@Ishakkax') }))
    ]);
    mountAd(adBox);
  }

  // ===== الرسائل المنبثقة من لوحة التحكم =====
  function dismissed() { try { return JSON.parse(sessionStorage.getItem('ik_dismissed') || '[]'); } catch (e) { return []; } }
  function dismiss(id) { var d = dismissed(); d.push(id); try { sessionStorage.setItem('ik_dismissed', JSON.stringify(d)); } catch (e) {} }

  async function showPopups() {
    if ((settings.welcome_message || '').trim()) IK.toast(settings.welcome_message, { duration: 5000 });
    var ps = await S.getPopups(), d = dismissed();
    ps.filter(function (p) { return p.active && d.indexOf(p.id) === -1; }).slice(0, 3).forEach(function (p, i) {
      setTimeout(function () { IK.toast(p.message, { sticky: true, onClose: function () { dismiss(p.id); } }); }, 800 + i * 400);
    });
  }

  async function init() {
    IK.initTheme();
    document.getElementById('year').textContent = new Date().getFullYear();
    fab = h('button', { class: 'cart-fab', type: 'button', hidden: true, 'aria-label': 'سلة الطلب', onclick: showCart },
      h('span', { text: '🛒 سلة الطلب' }), h('b', { text: '0' }));
    document.body.appendChild(fab);
    try {
      await S.init();
      settings = await S.getSettings();
      var title = settings.site_title || 'خدمات i.k';
      document.title = title;
      document.getElementById('logo').textContent = title;
      document.getElementById('footTitle').textContent = title;
      document.getElementById('supportUser').textContent = C.TELEGRAM_USER || '@Ishakkax';
      document.getElementById('supportBtn').setAttribute('href', supportUrl());
      document.getElementById('sellBtn').addEventListener('click', showSell);

      allItems = await S.getItems();
      buildToolbar();
      renderGrids();
      updateFab();
      S.trackVisit();
      showPopups();
    } catch (e) {
      IK.toast('تعذّر تحميل البيانات: ' + e.message, { type: 'err', sticky: true });
    }
  }
  init();
})();
