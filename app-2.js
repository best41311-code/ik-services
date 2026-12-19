/* منطق الواجهة العامة للزوار */
(function () {
  'use strict';
  var IK = window.IK, h = IK.h, C = window.IK_CONFIG || {}, S = IK.store;
  var settings = {}, allItems = [], offers = [], downloads = [], lastFocus = null;
  var view = { q: '', tag: '', sort: 'new' };
  var cart = loadCart();
  var fab = null, offerFab = null;
  var DAY = 86400000;

  function supportUrl() { return IK.safeUrl(settings.support_url) || C.TELEGRAM_URL || 'https://t.me/Ishakkax'; }
  function telegramWith(msg) {
    try { var u = new URL(supportUrl()); u.searchParams.set('text', msg); return u.href; }
    catch (e) { return supportUrl(); }
  }
  function waNumber() { var n = String(settings.whatsapp || '').replace(/\s+/g, ''); return /^\d{8,15}$/.test(n) ? n : ''; }
  function waWith(msg) { var n = waNumber(); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(msg) : ''; }
  function itemLink(it) { return location.origin + location.pathname + '?item=' + encodeURIComponent(it.id); }
  function stars(n) { var s = ''; for (var i = 1; i <= 5; i++) s += i <= n ? '★' : '☆'; return s; }

  // ===== العروض والأسعار والمخزون =====
  function activeOffers() {
    var now = Date.now();
    return offers.filter(function (o) { return o.active && (!o.ends_at || new Date(o.ends_at).getTime() > now); });
  }
  function discountOf(it) {
    if (it.type !== 'paid') return 0;
    var d = 0;
    activeOffers().forEach(function (o) { if (o.item_id === it.id && o.discount > d) d = o.discount; });
    return d;
  }
  function effPrice(it) {
    var d = discountOf(it);
    return d ? Math.round(it.price * (100 - d)) / 100 : it.price;
  }
  function soldOut(it) { return it.stock !== null && it.stock <= 0; }
  function isNew(it) { return it.created_at && (Date.now() - new Date(it.created_at).getTime()) < 7 * DAY; }
  function maxQty(it) { return it.stock === null ? 99 : Math.min(99, it.stock); }

  function priceNode(it) {
    if (it.type === 'free') return h('span', { class: 'badge badge-free', text: 'مجاني' });
    var d = discountOf(it);
    if (!d) return h('span', { class: 'price', text: IK.formatPrice(it.price) });
    return h('span', { class: 'price-wrap' },
      h('s', { class: 'old', text: IK.formatPrice(it.price) }),
      h('span', { class: 'price', text: IK.formatPrice(effPrice(it)) }));
  }
  function ribbons(it) {
    var r = h('div', { class: 'ribbons' });
    var d = discountOf(it);
    if (soldOut(it)) r.appendChild(h('span', { class: 'rb rb-out', text: 'نفدت الكمية' }));
    else {
      if (d) r.appendChild(h('span', { class: 'rb rb-sale', text: 'خصم ' + d + '%' }));
      if (isNew(it)) r.appendChild(h('span', { class: 'rb rb-new', text: 'جديد' }));
      if (it.stock !== null && it.stock <= 5) r.appendChild(h('span', { class: 'rb rb-low', text: 'باقي ' + it.stock + ' فقط' }));
    }
    return r.firstChild ? r : null;
  }

  // ===== رسائل الطلب الجاهزة =====
  function itemMessage(it) {
    var d = discountOf(it);
    var price = it.type === 'free' ? 'مجاني' : IK.formatPrice(effPrice(it)) + (d ? ' (بعد خصم ' + d + '%)' : '');
    var t = 'مرحباً 👋\nأريد طلب الخدمة التالية:\n• الخدمة: ' + it.title + '\n• السعر: ' + price;
    if (it.duration) t += '\n• المدة المتوقعة: ' + it.duration;
    return t + '\n• الرابط: ' + itemLink(it);
  }
  function contactButtons(msg, onClick, label) {
    var out = [h('a', { class: 'btn btn-primary', href: telegramWith(msg), target: '_blank', rel: 'noopener noreferrer', text: label || 'اطلب عبر تيليغرام',
      onclick: function () { if (onClick) onClick(); } })];
    var w = waWith(msg);
    if (w) out.push(h('a', { class: 'btn btn-wa', href: w, target: '_blank', rel: 'noopener noreferrer', text: 'واتساب',
      onclick: function () { if (onClick) onClick(); } }));
    return out;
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
      if (soldOut(it)) return;
      var q = Math.min(maxQty(it), Math.floor(Number(cart[it.id]) || 0));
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
  function addToCart(it) {
    var cur = Math.floor(Number(cart[it.id])) || 0;
    if (cur >= maxQty(it)) { IK.toast('وصلت للحد الأقصى المتاح من هذه السلعة', { type: 'err' }); return; }
    cart[it.id] = cur + 1;
    saveCart();
    IK.toast('أُضيفت إلى السلة ✅', { type: 'ok' });
  }
  function setQty(it, q) {
    if (q <= 0) delete cart[it.id]; else cart[it.id] = Math.min(q, maxQty(it));
    saveCart(); showCart();
  }
  function cartMessage(lines, total) {
    var t = 'مرحباً 👋\nأريد طلب الخدمات التالية:\n';
    lines.forEach(function (l, i) {
      var it = l.item, d = discountOf(it);
      t += (i + 1) + ') ' + it.title + ' × ' + l.qty + ' — ' + (it.type === 'free' ? 'مجاني' : IK.formatPrice(effPrice(it) * l.qty) + (d ? ' (خصم ' + d + '%)' : ''));
      if (it.duration) t += ' — المدة: ' + it.duration;
      t += '\n';
    });
    return t + 'المجموع: ' + IK.formatPrice(total);
  }
  function showCart() {
    var lines = cartLines();
    if (!lines.length) { closeModal(); return; }
    var list = h('div'), total = 0;
    lines.forEach(function (l) {
      if (l.item.type === 'paid') total += Math.round(effPrice(l.item) * l.qty * 100) / 100;
      list.appendChild(h('div', { class: 'list-item' },
        h('div', { class: 'grow' }, h('b', { text: l.item.title }), priceNode(l.item)),
        h('div', { class: 'qty' },
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'إنقاص', text: '−', onclick: function () { setQty(l.item, l.qty - 1); } }),
          h('b', { text: String(l.qty) }),
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'زيادة', text: '+', onclick: function () { setQty(l.item, l.qty + 1); } }))));
    });
    var msg = cartMessage(lines, total);
    function track() { lines.forEach(function (l) { S.trackItem(l.item.id, 'order'); }); }
    openModal('سلة الطلب', [
      list,
      h('div', { class: 'row', style: 'margin:14px 0' }, h('span', { text: 'المجموع' }), h('span', { class: 'price', text: IK.formatPrice(total) })),
      h('div', { class: 'actions' },
        contactButtons(msg, track, 'إرسال الطلب عبر تيليغرام'),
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
    var src = IK.safeUrl(item.image);
    var thumb = h('div', { class: 'thumb' },
      src ? h('img', { src: src, alt: item.title, loading: 'lazy', decoding: 'async' }) : null,
      ribbons(item));
    return h('button', { class: 'card' + (soldOut(item) ? ' is-out' : ''), type: 'button', onclick: function () { showItem(item); } },
      thumb,
      h('div', { class: 'body' },
        h('h3', { text: item.title }),
        item.duration ? h('div', { class: 'meta', text: '⏱ ' + item.duration }) : null,
        h('div', { class: 'row' },
          priceNode(item),
          item.tag ? h('span', { class: 'badge', text: item.tag }) : null)));
  }

  function trackView(id) {
    try { var k = 'ik_v_' + id; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
    S.trackItem(id, 'view');
  }

  function shareItem(item) {
    var url = itemLink(item);
    if (navigator.share) {
      navigator.share({ title: item.title, text: item.title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { IK.toast('تم نسخ رابط الخدمة ✅', { type: 'ok' }); }, function () { IK.toast('تعذّر النسخ', { type: 'err' }); });
    }
  }

  // ===== التقييمات =====
  function reviewsSection(item) {
    var box = h('div', { class: 'reviews' }, h('h3', { text: 'التقييمات' }));
    var listBox = h('div', { class: 'rev-list' }, h('p', { class: 'note', text: 'جارٍ التحميل…' }));
    box.appendChild(listBox);

    S.getReviews(item.id).then(function (rs) {
      IK.clear(listBox);
      if (!rs.length) { listBox.appendChild(h('p', { class: 'note', text: 'لا توجد تقييمات بعد. كن أول من يقيّم!' })); return; }
      var avg = rs.reduce(function (s, r) { return s + r.rating; }, 0) / rs.length;
      listBox.appendChild(h('div', { class: 'rev-avg' },
        h('span', { class: 'stars', text: stars(Math.round(avg)) }),
        h('b', { text: ' ' + avg.toFixed(1) }), h('small', { text: ' (' + rs.length + ' تقييم)' })));
      rs.forEach(function (r) {
        listBox.appendChild(h('div', { class: 'rev' },
          h('div', { class: 'rev-top' }, h('b', { text: r.name }), h('span', { class: 'stars', text: stars(r.rating) })),
          r.comment ? h('p', { text: r.comment }) : null));
      });
    }, function () { IK.clear(listBox); });

    var name = h('input', { type: 'text', maxlength: '40', required: true, placeholder: 'اسمك', 'aria-label': 'اسمك' });
    var rating = h('select', { 'aria-label': 'التقييم' });
    [5, 4, 3, 2, 1].forEach(function (n) { rating.appendChild(h('option', { value: String(n), text: stars(n) + ' (' + n + ')' })); });
    var comment = h('textarea', { maxlength: '500', placeholder: 'رأيك في الخدمة (اختياري)', 'aria-label': 'التعليق' });
    var hp = h('input', { type: 'text', class: 'hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', name: 'website' });
    var btn = h('button', { class: 'btn btn-sm', type: 'submit', text: 'إرسال التقييم' });
    var form = h('form', { class: 'rev-form' }, h('b', { text: 'أضف تقييمك' }), name, rating, comment, hp, btn);
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (hp.value) return;
      var last = 0;
      try { last = Number(localStorage.getItem('ik_rv_t')) || 0; } catch (x) {}
      if (Date.now() - last < 60000) { IK.toast('انتظر قليلاً قبل إرسال تقييم آخر', { type: 'err' }); return; }
      var n = name.value.trim(), c = comment.value.trim();
      if (!n || n.length > 40) { IK.toast('اكتب اسمك (حتى 40 حرفاً)', { type: 'err' }); return; }
      btn.disabled = true;
      try {
        await S.submitReview({ item_id: item.id, name: n, rating: Number(rating.value), comment: c.slice(0, 500) });
        try { localStorage.setItem('ik_rv_t', String(Date.now())); } catch (x) {}
        form.reset();
        IK.toast('شكراً! سيظهر تقييمك بعد المراجعة', { type: 'ok' });
      } catch (x) { IK.toast('تعذّر إرسال التقييم', { type: 'err' }); }
      btn.disabled = false;
    });
    box.appendChild(form);
    return box;
  }

  function showItem(item) {
    var free = item.type === 'free', out = soldOut(item);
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
    var nodes = [];
    if (imgs.length) { nodes.push(main); if (imgs.length > 1) nodes.push(thumbs); }
    var rb = ribbons(item);
    if (rb) { rb.classList.add('inline'); nodes.push(rb); }

    var metaRow = h('div', { class: 'meta-row' });
    if (item.duration) metaRow.appendChild(h('span', { class: 'badge', text: '⏱ المدة المتوقعة: ' + item.duration }));
    if (item.stock !== null && !out) metaRow.appendChild(h('span', { class: 'badge', text: 'المتوفر: ' + item.stock }));

    nodes.push(
      h('div', { class: 'row' }, priceNode(item), item.tag ? h('span', { class: 'badge', text: item.tag }) : null),
      metaRow.firstChild ? metaRow : null,
      h('p', { class: 'desc', text: item.description || 'لا يوجد وصف.' }));

    var actions = h('div', { class: 'actions' });
    if (out) {
      var nmsg = 'مرحباً 👋\nأبلغني عند توفر الخدمة التالية:\n• ' + item.title + '\n• ' + itemLink(item);
      actions.appendChild(h('a', { class: 'btn btn-primary', href: telegramWith(nmsg), target: '_blank', rel: 'noopener noreferrer', text: '🔔 أبلغني عند التوفر' }));
    } else {
      contactButtons(itemMessage(item), function () {
        S.trackItem(item.id, 'order'); IK.toast('جارٍ فتح المحادثة لإرسال طلبك…', { type: 'ok' });
      }, free ? 'احصل عليها عبر تيليغرام' : 'اطلب عبر تيليغرام').forEach(function (b) { actions.appendChild(b); });
      actions.appendChild(h('button', { class: 'btn', type: 'button', text: '🛒 أضف إلى السلة', onclick: function () { addToCart(item); } }));
    }
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '🔗 مشاركة', onclick: function () { shareItem(item); } }));
    nodes.push(actions, reviewsSection(item));

    openModal(item.title, nodes);
    if (imgs.length) setMain(0);
    trackView(item.id);
  }

  // ===== فقاعة العروض =====
  function showOffers() {
    var list = activeOffers();
    if (!list.length) { closeModal(); return; }
    var nodes = [];
    list.forEach(function (o) {
      var it = o.item_id ? allItems.filter(function (x) { return x.id === o.item_id; })[0] : null;
      var action;
      if (it) action = h('button', { class: 'btn btn-primary btn-sm', type: 'button', text: 'عرض الخدمة', onclick: function () { showItem(it); } });
      else {
        var m = 'مرحباً 👋\nأريد الاستفادة من العرض: ' + o.title + (o.discount ? ' (خصم ' + o.discount + '%)' : '');
        action = h('a', { class: 'btn btn-primary btn-sm', href: telegramWith(m), target: '_blank', rel: 'noopener noreferrer', text: 'استفد من العرض' });
      }
      nodes.push(h('div', { class: 'offer' },
        h('div', { class: 'offer-top' },
          h('b', { text: o.title }),
          o.discount ? h('span', { class: 'rb rb-sale inline', text: 'خصم ' + o.discount + '%' }) : null),
        o.message ? h('p', { text: o.message }) : null,
        it ? h('small', { text: 'على: ' + it.title }) : null,
        o.ends_at ? h('small', { text: 'ينتهي: ' + new Date(o.ends_at).toLocaleString('ar') }) : null,
        h('div', { class: 'actions' }, action)));
    });
    openModal('🔥 العروض والتخفيضات', nodes);
  }
  function updateOfferFab() {
    if (!offerFab) return;
    var n = activeOffers().length;
    offerFab.hidden = n === 0;
    offerFab.querySelector('b').textContent = String(n);
  }

  // ===== شريط الإعلان =====
  function showAnnouncement() {
    var t = (settings.announcement || '').trim();
    if (!t) return;
    try { if (sessionStorage.getItem('ik_ann') === t) return; } catch (e) {}
    var bar = h('div', { class: 'announce', role: 'status' },
      h('span', { text: t }),
      h('button', { type: 'button', 'aria-label': 'إغلاق الإعلان', text: '✕', onclick: function () {
        try { sessionStorage.setItem('ik_ann', t); } catch (e) {}
        bar.remove();
      } }));
    document.body.insertBefore(bar, document.body.firstChild);
  }

  // ===== ألعاب وتطبيقات =====
  function showDownload(d) {
    var imgs = [d.image].concat(d.gallery || []).map(IK.safeUrl).filter(Boolean);
    var main = h('div', { class: 'gallery-main' }), thumbs = h('div', { class: 'thumbs' });
    function setMain(i) {
      IK.clear(main);
      main.appendChild(h('img', { src: imgs[i], alt: d.title, loading: 'lazy' }));
      Array.prototype.forEach.call(thumbs.children, function (b, k) { b.classList.toggle('on', k === i); });
    }
    imgs.forEach(function (u, i) {
      thumbs.appendChild(h('button', { type: 'button', 'aria-label': 'صورة ' + (i + 1), onclick: function () { setMain(i); } }, h('img', { src: u, alt: '', loading: 'lazy' })));
    });
    var nodes = [];
    if (imgs.length) { nodes.push(main); if (imgs.length > 1) nodes.push(thumbs); }
    var meta = h('div', { class: 'meta-row' }, h('span', { class: 'badge', text: d.kind === 'game' ? '🎮 لعبة' : '📱 تطبيق' }));
    if (d.platform) meta.appendChild(h('span', { class: 'badge', text: d.platform }));
    if (d.version) meta.appendChild(h('span', { class: 'badge', text: 'الإصدار ' + d.version }));
    if (d.size) meta.appendChild(h('span', { class: 'badge', text: 'الحجم ' + d.size }));
    nodes.push(meta, h('p', { class: 'desc', text: d.description || 'لا يوجد وصف.' }));
    var link = IK.safeUrl(d.link);
    nodes.push(h('div', { class: 'actions' },
      link ? h('a', { class: 'btn btn-dl', href: link, target: '_blank', rel: 'noopener noreferrer nofollow', text: '⬇️ تحميل' }) : null,
      h('button', { class: 'btn', type: 'button', text: '🔗 مشاركة', onclick: function () {
        var u = location.origin + location.pathname + '#apps';
        if (navigator.share) navigator.share({ title: d.title, url: u }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { IK.toast('تم نسخ الرابط ✅', { type: 'ok' }); });
      } })),
      h('p', { class: 'note', text: 'الرابط يقود إلى موقع خارجي. حمّل دائماً من مصادر موثوقة.' }));
    openModal(d.title, nodes);
    if (imgs.length) setMain(0);
  }
  function renderDownloads() {
    var sec = document.getElementById('apps'), g = document.getElementById('appsGrid');
    if (!sec || !g) return;
    sec.hidden = !downloads.length;
    IK.clear(g);
    downloads.forEach(function (d) {
      var src = IK.safeUrl(d.image);
      g.appendChild(h('button', { class: 'card', type: 'button', onclick: function () { showDownload(d); } },
        h('div', { class: 'thumb' }, src ? h('img', { src: src, alt: d.title, loading: 'lazy', decoding: 'async' }) : null),
        h('div', { class: 'body' }, h('h3', { text: d.title }),
          h('div', { class: 'row' }, h('span', { class: 'badge', text: d.kind === 'game' ? '🎮 لعبة' : '📱 تطبيق' }),
            d.platform ? h('span', { class: 'meta', text: d.platform }) : null))));
    });
  }

  // ===== بطاقة "اطلب خدمة مخصصة" =====
  function buildCustom() {
    var box = document.getElementById('customBox');
    if (!box) return;
    IK.clear(box);
    var msg = 'مرحباً 👋\nما لقيتش الخدمة اللي نحوس عليها، تقدر تفصّلهالي؟\n• الخدمة المطلوبة: \n• الميزانية التقريبية: \n• المدة المطلوبة: ';
    box.appendChild(h('div', { class: 'custom-card' },
      h('div', {},
        h('h2', { text: '✨ اطلب خدمة مخصصة' }),
        h('p', { text: 'ما لقيتش الخدمة اللي تحوس عليها؟ راسلنا وفصّلوهالك' })),
      h('div', { class: 'actions' }, contactButtons(msg, null, 'راسلنا الآن'))));
  }

  // ===== البحث والفلترة والترتيب =====
  function visible(type) {
    var q = view.q.toLowerCase();
    var arr = allItems.filter(function (i) {
      return i.type === type && (!view.tag || i.tag === view.tag) &&
        (!q || (i.title + ' ' + i.tag + ' ' + i.description).toLowerCase().indexOf(q) > -1);
    });
    if (view.sort === 'price_asc') arr.sort(function (a, b) { return effPrice(a) - effPrice(b); });
    else if (view.sort === 'price_desc') arr.sort(function (a, b) { return effPrice(b) - effPrice(a); });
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
      var mk = function (label, value) {
        var b = h('button', { class: 'chip' + (view.tag === value ? ' on' : ''), type: 'button', text: label, onclick: function () {
          view.tag = value;
          btns.forEach(function (x) { x.b.classList.toggle('on', x.v === value); });
          renderGrids();
        } });
        btns.push({ b: b, v: value });
        chips.appendChild(b);
      };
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
      box.appendChild(h('span', { text: 'مساحة إعلان Google AdSense — فعّلها بإضافة ADSENSE_CLIENT و ADSENSE_SLOT في config.js' }));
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
      h('div', { class: 'actions' }, contactButtons('مرحباً، أريد بيع/عرض شيء على خدمات i.k', null, 'تواصل مع ' + (C.TELEGRAM_USER || '@Ishakkax')))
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
    offerFab = h('button', { class: 'offer-fab', type: 'button', hidden: true, 'aria-label': 'العروض والتخفيضات', onclick: showOffers },
      h('span', { text: '🔥 عروض' }), h('b', { text: '0' }));
    document.body.appendChild(fab);
    document.body.appendChild(offerFab);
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
      // العروض اختيارية: الموقع يعمل حتى لو لم تُنشأ الجداول بعد
      try { offers = await S.getOffers(); } catch (e) { offers = []; }

      try { downloads = await S.getDownloads(); } catch (e) { downloads = []; }

      buildToolbar();
      renderGrids();
      renderDownloads();
      buildCustom();
      updateFab();
      updateOfferFab();
      showAnnouncement();
      S.trackVisit();
      showPopups();

      var deep = new URLSearchParams(location.search).get('item');
      if (deep) {
        var target = allItems.filter(function (x) { return x.id === deep; })[0];
        if (target) showItem(target);
      }
    } catch (e) {
      IK.toast('تعذّر تحميل البيانات: ' + e.message, { type: 'err', sticky: true });
    }
  }
  init();
})();
