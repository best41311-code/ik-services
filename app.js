/* منطق الواجهة العامة للزوار */
(function () {
  'use strict';
  var IK = window.IK, h = IK.h, C = window.IK_CONFIG || {}, S = IK.store;
  var settings = {};
  var lastFocus = null;

  function supportUrl() { return IK.safeUrl(settings.support_url) || C.TELEGRAM_URL || 'https://t.me/Ishakkax'; }

  function telegramWith(msg) {
    try { var u = new URL(supportUrl()); u.searchParams.set('text', msg); return u.href; }
    catch (e) { return supportUrl(); }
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
    lastFocus = document.activeElement;
    IK.clear(root);
    var box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('button', { class: 'modal-x', type: 'button', 'aria-label': 'إغلاق', text: '✕', onclick: closeModal }),
      h('h2', { text: title }), nodes);
    var ov = h('div', { class: 'overlay', onclick: function (e) { if (e.target === ov) closeModal(); } }, box);
    root.appendChild(ov);
    document.body.style.overflow = 'hidden';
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

  function showItem(item) {
    var free = item.type === 'free';
    var imgs = [item.image].concat(item.gallery || []).map(IK.safeUrl).filter(Boolean);
    var main = h('div', { class: 'gallery-main' });
    function setMain(i) {
      IK.clear(main);
      main.appendChild(h('img', { src: imgs[i], alt: item.title, loading: 'lazy' }));
      Array.prototype.forEach.call(thumbs.children, function (b, k) { b.classList.toggle('on', k === i); });
    }
    var thumbs = h('div', { class: 'thumbs' });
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
          onclick: function () { IK.toast('جارٍ فتح تيليغرام لإرسال طلبك…', { type: 'ok' }); } },
          free ? 'احصل عليها عبر تيليغرام' : 'اطلب عبر تيليغرام'),
        h('button', { class: 'btn', type: 'button', text: 'نسخ اسم الخدمة', onclick: function () {
          if (navigator.clipboard) navigator.clipboard.writeText(item.title).then(function () { IK.toast('تم نسخ الاسم ✅', { type: 'ok' }); }, function () { IK.toast('تعذّر النسخ', { type: 'err' }); });
        } })));
    openModal(item.title, nodes);
    if (imgs.length) setMain(0);
  }

  function renderGrid(id, items, emptyMsg) {
    var g = document.getElementById(id);
    IK.clear(g);
    if (!items.length) { g.appendChild(h('div', { class: 'empty', text: emptyMsg })); return; }
    items.forEach(function (it) { g.appendChild(card(it)); });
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

      var items = await S.getItems();
      renderGrid('paidGrid', items.filter(function (i) { return i.type === 'paid'; }), 'لا توجد خدمات مدفوعة حالياً.');
      renderGrid('freeGrid', items.filter(function (i) { return i.type === 'free'; }), 'لا توجد خدمات مجانية حالياً.');
      S.trackVisit();
      showPopups();
    } catch (e) {
      IK.toast('تعذّر تحميل البيانات: ' + e.message, { type: 'err', sticky: true });
    }
  }
  init();
})();
