/* لوحة تحكم الأدمن */
(function () {
  'use strict';
  var IK = window.IK, h = IK.h, S = IK.store, C = window.IK_CONFIG || {};
  var app = document.getElementById('app');
  var logoutBtn = document.getElementById('logoutBtn');
  var current = 'stats';

  function ok(m) { IK.toast(m, { type: 'ok' }); }
  function err(e) { IK.toast(e && e.message ? e.message : String(e), { type: 'err', duration: 5000 }); }

  // ===== تسجيل الدخول =====
  function showLogin() {
    logoutBtn.hidden = true;
    IK.clear(app);
    var setup = S.auth.needsSetup();
    var email = h('input', { type: 'email', autocomplete: 'username', required: true, placeholder: 'البريد الإلكتروني' });
    var pass = h('input', { type: 'password', autocomplete: setup ? 'new-password' : 'current-password', required: true, minlength: '8', placeholder: 'كلمة المرور' });
    var msg = h('div', { class: 'msg-err', role: 'alert' });
    var form = h('form', { class: 'panel login' },
      h('h2', { text: setup ? 'إنشاء كلمة مرور المدير (وضع تجريبي)' : 'تسجيل دخول المدير' }),
      S.mode === 'supabase' ? [h('label', { text: 'البريد الإلكتروني' }), email] : null,
      h('label', { text: 'كلمة المرور' }), pass,
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { class: 'btn btn-primary', type: 'submit', text: setup ? 'حفظ ودخول' : 'دخول' })),
      msg,
      S.mode === 'local' ? h('p', { class: 'note', text: 'وضع تجريبي محلي: كلمة المرور تُحفظ مجزّأة في متصفحك فقط ولا تصلح للإنتاج. فعّل MODE: "supabase" في js/config.js للإنتاج.' }) : null);
    form.addEventListener('submit', async function (e) {
      e.preventDefault(); msg.textContent = '';
      try { await S.auth.signIn(email.value.trim(), pass.value); pass.value = ''; showDashboard(); }
      catch (x) { msg.textContent = x.message; }
    });
    app.appendChild(form);
  }

  // ===== الهيكل =====
  var TABS = [['stats', 'الإحصائيات'], ['items', 'السلع والخدمات'], ['popups', 'الرسائل المنبثقة'], ['settings', 'الإعدادات']];

  function showDashboard() {
    logoutBtn.hidden = false;
    IK.clear(app);
    var tabs = h('div', { class: 'tabs', role: 'tablist' });
    var body = h('div');
    TABS.forEach(function (t) {
      tabs.appendChild(h('button', { class: 'tab' + (t[0] === current ? ' on' : ''), type: 'button', role: 'tab', text: t[1], onclick: function () { current = t[0]; showDashboard(); } }));
    });
    app.appendChild(tabs); app.appendChild(body);
    var views = { stats: viewStats, items: viewItems, popups: viewPopups, settings: viewSettings };
    views[current](body).catch(err);
  }

  // ===== الإحصائيات =====
  async function viewStats(root) {
    var s = await S.getStats();
    function box(n, l) { return h('div', { class: 'panel stat' }, h('b', { text: String(n) }), h('span', { text: l })); }
    root.appendChild(h('div', { class: 'stats' },
      box(s.visits, 'عدد الزوار (جلسات)'), box(s.paid, 'الخدمات المدفوعة'), box(s.free, 'الخدمات المجانية'),
      box(s.totalViews, 'مشاهدات التفاصيل'), box(s.totalOrders, 'ضغطات زر الطلب')));
    var top = h('div', { class: 'panel' }, h('h3', { text: 'الأكثر مشاهدة' }));
    if (!s.top.length) top.appendChild(h('p', { class: 'note', text: 'لا توجد بيانات بعد.' }));
    s.top.forEach(function (it, i) {
      top.appendChild(h('div', { class: 'list-item' },
        h('div', { class: 'grow' }, h('b', { text: (i + 1) + '. ' + it.title }),
          h('small', { text: '👁 ' + it.views + '  •  🛒 ' + it.orders }))));
    });
    root.appendChild(top);
  }

  // ===== السلع =====
  function parseGallery(txt) {
    var out = [], lines = txt.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim(); if (!l) continue;
      var u = IK.safeUrl(l);
      if (!u) throw new Error('رابط صورة غير صالح في المعرض (يجب أن يبدأ بـ http:// أو https://): ' + l);
      out.push(u);
    }
    if (out.length > 12) throw new Error('الحد الأقصى 12 صورة في المعرض');
    return out;
  }

  // تصغير الصورة (حتى 1200px) وتحويلها JPEG قبل الرفع لتسريع الموقع
  function compress(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) return reject(new Error('الملف المختار ليس صورة'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error('الصورة كبيرة جداً (الحد 15MB)'));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var max = 1200, r = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * r)); c.height = Math.max(1, Math.round(im.height * r));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('تعذّر معالجة الصورة')); }, 'image/jpeg', 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('تعذّر قراءة الصورة')); };
      im.src = url;
    });
  }
  async function uploadFile(file) { return S.uploadImage(await compress(file)); }

  async function viewItems(root) {
    var items = await S.getItems();
    var submitBtn = h('button', { class: 'btn btn-primary', type: 'submit', text: 'حفظ' });
    var f = {
      fileMain: h('input', { type: 'file', accept: 'image/*' }),
      fileGallery: h('input', { type: 'file', accept: 'image/*', multiple: true }),
      id: h('input', { type: 'hidden' }),
      title: h('input', { type: 'text', maxlength: '100', required: true }),
      type: h('select', {}, h('option', { value: 'paid', text: 'مدفوعة' }), h('option', { value: 'free', text: 'مجانية' })),
      price: h('input', { type: 'number', min: '0', step: '0.01', value: '0' }),
      tag: h('input', { type: 'text', maxlength: '30' }),
      image: h('input', { type: 'url', placeholder: 'أو ضع رابط الصورة https://...' }),
      gallery: h('textarea', { placeholder: 'رابط واحد في كل سطر' }),
      description: h('textarea', { maxlength: '3000' })
    };
    var formTitle = h('h3', { text: 'إضافة سلعة / خدمة' });
    function reset() {
      Object.keys(f).forEach(function (k) { f[k].value = ''; });
      f.type.value = 'paid'; f.price.value = '0'; formTitle.textContent = 'إضافة سلعة / خدمة';
    }
    var form = h('form', { class: 'panel' }, formTitle,
      h('div', { class: 'form-grid' },
        h('div', {}, h('label', { text: 'العنوان' }), f.title),
        h('div', {}, h('label', { text: 'النوع' }), f.type),
        h('div', {}, h('label', { text: 'السعر (يُتجاهل للمجانية)' }), f.price),
        h('div', {}, h('label', { text: 'التصنيف / الوسم (اختياري)' }), f.tag)),
      h('label', { text: 'الصورة الرئيسية (اختر من هاتفك أو ضع رابطاً)' }), f.fileMain, f.image,
      h('label', { text: 'صور إضافية للمعرض (يمكنك اختيار عدة صور من هاتفك)' }), f.fileGallery,
      h('label', { text: 'أو روابط صور للمعرض (رابط في كل سطر)' }), f.gallery,
      h('label', { text: 'الوصف الكامل' }), f.description,
      f.id,
      h('div', { class: 'actions', style: 'margin-top:14px' },
        submitBtn,
        h('button', { class: 'btn', type: 'button', text: 'إلغاء / جديد', onclick: reset })));
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        var title = f.title.value.trim();
        if (!title || title.length > 100) throw new Error('العنوان مطلوب (حتى 100 حرف)');
        submitBtn.disabled = true; submitBtn.textContent = 'جارٍ الحفظ…';
        var image = IK.safeUrl(f.image.value);
        if (f.fileMain.files[0]) image = await uploadFile(f.fileMain.files[0]);
        if (!image) throw new Error('اختر صورة رئيسية من هاتفك أو ضع رابطاً صالحاً');
        var type = f.type.value === 'free' ? 'free' : 'paid';
        var price = type === 'free' ? 0 : Number(f.price.value);
        if (!isFinite(price) || price < 0) throw new Error('السعر غير صالح');
        var desc = f.description.value.trim();
        if (desc.length > 3000) throw new Error('الوصف طويل جداً (الحد 3000 حرف)');
        var tag = f.tag.value.trim();
        if (tag.length > 30) throw new Error('الوسم طويل جداً');
        var gal = parseGallery(f.gallery.value);
        for (var i = 0; i < f.fileGallery.files.length; i++) gal.push(await uploadFile(f.fileGallery.files[i]));
        if (gal.length > 12) throw new Error('الحد الأقصى 12 صورة في المعرض');
        await S.saveItem({ id: f.id.value || null, title: title, price: price, type: type, tag: tag, image: image, gallery: gal, description: desc });
        ok('تم الحفظ'); showDashboard();
      } catch (x) { submitBtn.disabled = false; submitBtn.textContent = 'حفظ'; err(x); }
    });

    var list = h('div', { class: 'panel' }, h('h3', { text: 'القائمة (' + items.length + ')' }));
    if (!items.length) list.appendChild(h('p', { class: 'note', text: 'لا توجد عناصر بعد.' }));
    items.forEach(function (it) {
      var src = IK.safeUrl(it.image);
      list.appendChild(h('div', { class: 'list-item' },
        src ? h('img', { src: src, alt: '', loading: 'lazy' }) : null,
        h('div', { class: 'grow' }, h('b', { text: it.title }),
          h('small', { text: (it.type === 'free' ? 'مجاني' : IK.formatPrice(it.price)) + (it.tag ? ' • ' + it.tag : '') + '  •  👁 ' + it.views + '  •  🛒 ' + it.orders })),
        h('button', { class: 'btn btn-sm', type: 'button', text: 'تعديل', onclick: function () {
          f.id.value = it.id; f.title.value = it.title; f.type.value = it.type; f.price.value = it.price;
          f.tag.value = it.tag; f.image.value = it.image; f.gallery.value = (it.gallery || []).join('\n');
          f.description.value = it.description; formTitle.textContent = 'تعديل: ' + it.title;
          form.scrollIntoView({ behavior: 'smooth' });
        } }),
        h('button', { class: 'btn btn-sm btn-danger', type: 'button', text: 'حذف', onclick: async function () {
          if (!confirm('حذف "' + it.title + '" نهائياً؟')) return;
          try { await S.deleteItem(it.id); ok('تم الحذف'); showDashboard(); } catch (x) { err(x); }
        } })));
    });
    root.appendChild(form); root.appendChild(list);
  }

  // ===== الرسائل المنبثقة =====
  async function viewPopups(root) {
    var ps = await S.getPopups();
    var text = h('textarea', { maxlength: '500', required: true, placeholder: 'نص الرسالة (حتى 500 حرف)' });
    var active = h('input', { type: 'checkbox', checked: true });
    var form = h('form', { class: 'panel' }, h('h3', { text: 'رسالة منبثقة جديدة' }),
      h('label', { text: 'النص' }), text,
      h('label', { class: 'check' }, active, h('span', { text: 'مفعّلة' })),
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { class: 'btn btn-primary', type: 'submit', text: 'إضافة' })));
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        var m = text.value.trim();
        if (!m || m.length > 500) throw new Error('النص مطلوب (حتى 500 حرف)');
        await S.savePopup({ message: m, active: active.checked }); ok('تمت الإضافة'); showDashboard();
      } catch (x) { err(x); }
    });
    var list = h('div', { class: 'panel' }, h('h3', { text: 'الرسائل (' + ps.length + ')' }));
    ps.forEach(function (p) {
      list.appendChild(h('div', { class: 'list-item' },
        h('div', { class: 'grow' }, h('span', { text: p.message }), h('small', { text: p.active ? 'مفعّلة' : 'متوقفة' })),
        h('button', { class: 'btn btn-sm', type: 'button', text: p.active ? 'إيقاف' : 'تفعيل', onclick: async function () {
          try { await S.savePopup({ id: p.id, message: p.message, active: !p.active }); showDashboard(); } catch (x) { err(x); }
        } }),
        h('button', { class: 'btn btn-sm btn-danger', type: 'button', text: 'حذف', onclick: async function () {
          if (!confirm('حذف الرسالة؟')) return;
          try { await S.deletePopup(p.id); showDashboard(); } catch (x) { err(x); }
        } })));
    });
    root.appendChild(form); root.appendChild(list);
  }

  // ===== الإعدادات =====
  async function viewSettings(root) {
    var st = await S.getSettings();
    var title = h('input', { type: 'text', maxlength: '60', value: st.site_title });
    var welcome = h('input', { type: 'text', maxlength: '200', value: st.welcome_message });
    var support = h('input', { type: 'url', value: st.support_url, placeholder: 'https://t.me/Ishakkax' });
    var form = h('form', { class: 'panel' }, h('h3', { text: 'إعدادات عامة' }),
      h('label', { text: 'عنوان الموقع' }), title,
      h('label', { text: 'رسالة الترحيب (اتركها فارغة لإخفائها)' }), welcome,
      h('label', { text: 'رابط الدعم' }), support,
      h('p', { class: 'note', text: 'إعدادات Google AdSense الخاصة بزر "هل تريد بيع شيء؟" تُضبط في الملف js/config.js (ADSENSE_CLIENT و ADSENSE_SLOT).' }),
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { class: 'btn btn-primary', type: 'submit', text: 'حفظ الإعدادات' })));
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        var t = title.value.trim(); if (!t) throw new Error('عنوان الموقع مطلوب');
        var u = IK.safeUrl(support.value); if (!u) throw new Error('رابط الدعم غير صالح (http/https فقط)');
        await S.saveSettings({ site_title: t, welcome_message: welcome.value.trim() || ' ', support_url: u });
        ok('تم حفظ الإعدادات');
      } catch (x) { err(x); }
    });
    root.appendChild(form);
  }

  logoutBtn.addEventListener('click', async function () { try { await S.auth.signOut(); } catch (e) {} showLogin(); });

  (async function init() {
    IK.initTheme();
    try { (await S.auth.isAdmin()) ? showDashboard() : showLogin(); } catch (e) { showLogin(); }
  })();
})();
