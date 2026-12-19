/* طبقة البيانات: Supabase (إنتاج) أو localStorage (تجريبي) بنفس الواجهة */
(function () {
  'use strict';
  var IK = window.IK = window.IK || {};
  var C = window.IK_CONFIG || {};

  var sb = null;
  if (C.MODE === 'supabase' && C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase) {
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  }
  var mode = sb ? 'supabase' : 'local';

  var LS = 'ik_local_db_v1';
  var DEFAULTS = {
    site_title: 'خدمات i.k',
    welcome_message: 'أهلاً بك في خدمات i.k 👋',
    support_url: C.TELEGRAM_URL || 'https://t.me/Ishakkax',
    announcement: '',
    whatsapp: ''
  };

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(16).slice(2);
  }

  function img(seed) { return 'https://picsum.photos/seed/' + seed + '/800/560'; }

  function seed() {
    var now = Date.now();
    var db = {
      items: [
        { id: uid(), title: 'تصميم شعار احترافي', price: 30, type: 'paid', tag: 'تصميم', image: img('ik1'), gallery: [img('ik1b'), img('ik1c')], description: 'تصميم شعار فريد لعلامتك التجارية مع ملفات جاهزة بصيغ متعددة.', duration: '3 أيام', stock: null, created_at: now },
        { id: uid(), title: 'إنشاء موقع تعريفي', price: 150, type: 'paid', tag: 'برمجة', image: img('ik2'), gallery: [img('ik2b')], description: 'موقع سريع ومتجاوب مع الهاتف مع لوحة تحكم بسيطة.', duration: '7 أيام', stock: 3, created_at: now - 1 },
        { id: uid(), title: 'استشارة مجانية', price: 0, type: 'free', tag: 'استشارة', image: img('ik3'), gallery: [], description: 'استشارة قصيرة مجانية حول فكرة مشروعك الرقمي.', duration: '15 دقيقة', stock: null, created_at: now - 2 }
      ],
      popups: [{ id: uid(), message: 'مرحباً بك! تصفّح خدماتنا وتواصل معنا مباشرة عبر تيليغرام.', active: true, created_at: now }],
      offers: [], reviews: [], downloads: [],
      settings: {},
      visits: 0
    };
    saveLocal(db);
    return db;
  }
  function loadLocal() {
    try {
      var d = JSON.parse(localStorage.getItem(LS));
      if (d && d.items) { d.offers = d.offers || []; d.reviews = d.reviews || []; d.downloads = d.downloads || []; return d; }
    } catch (e) {}
    return seed();
  }
  function saveLocal(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {} }

  function norm(r) {
    return {
      id: r.id, title: r.title, price: Number(r.price) || 0, type: r.type === 'free' ? 'free' : 'paid',
      tag: r.tag || '', image: r.image || '', gallery: Array.isArray(r.gallery) ? r.gallery : [],
      description: r.description || '', created_at: r.created_at,
      duration: r.duration || '',
      stock: (r.stock === null || r.stock === undefined || r.stock === '') ? null : Math.max(0, Math.floor(Number(r.stock)) || 0),
      views: Number(r.views) || 0, orders: Number(r.orders) || 0
    };
  }
  function normOffer(o) {
    return {
      id: o.id, title: o.title || '', message: o.message || '',
      discount: Math.min(90, Math.max(0, Math.floor(Number(o.discount)) || 0)),
      item_id: o.item_id || null, active: !!o.active, ends_at: o.ends_at || null, created_at: o.created_at
    };
  }
  function normDl(r) {
    return { id: r.id, title: r.title, kind: r.kind === 'game' ? 'game' : 'app', description: r.description || '', image: r.image || '',
      gallery: Array.isArray(r.gallery) ? r.gallery : [], link: r.link || '', platform: r.platform || '', version: r.version || '', size: r.size || '', created_at: r.created_at };
  }
  function normReview(r) {
    return {
      id: r.id, item_id: r.item_id, name: r.name || '', rating: Math.min(5, Math.max(1, Math.floor(Number(r.rating)) || 5)),
      comment: r.comment || '', approved: !!r.approved, created_at: r.created_at
    };
  }
  function fail(error) { if (error) throw new Error(error.message || 'خطأ في قاعدة البيانات'); }

  // مسار الملف داخل حاوية الصور (إن كان الرابط يخص تخزين Supabase)
  function storagePath(u) {
    var m = String(u || '').match(/\/storage\/v1\/object\/public\/images\/([^?#]+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  }
  async function removeFiles(paths) {
    if (!sb || !paths.length) return;
    try { await sb.storage.from('images').remove(paths); } catch (e) {}
  }

  var store = {
    mode: mode,

    init: function () { return Promise.resolve(); },

    // ===== السلع =====
    getItems: async function () {
      if (sb) {
        var r = await sb.from('items').select('*').order('created_at', { ascending: false });
        fail(r.error); return (r.data || []).map(norm);
      }
      return loadLocal().items.map(norm).sort(function (a, b) { return b.created_at - a.created_at; });
    },
    saveItem: async function (it) {
      var row = {
        title: it.title, price: it.price, type: it.type, tag: it.tag || null, image: it.image, gallery: it.gallery,
        description: it.description, duration: it.duration || null, stock: (it.stock === null || it.stock === undefined) ? null : it.stock
      };
      if (sb) {
        var old = null;
        if (it.id) {
          var o = await sb.from('items').select('image,gallery').eq('id', it.id).maybeSingle();
          old = o.data;
        }
        var q = it.id ? sb.from('items').update(row).eq('id', it.id) : sb.from('items').insert(row);
        var r = await q; fail(r.error);
        if (old) {
          var keep = [row.image].concat(row.gallery).map(storagePath).filter(Boolean);
          var gone = [old.image].concat(old.gallery || []).map(storagePath).filter(function (p) { return p && keep.indexOf(p) < 0; });
          await removeFiles(gone);
        }
        return;
      }
      var db = loadLocal();
      if (it.id) {
        db.items = db.items.map(function (x) { return x.id === it.id ? Object.assign({}, x, row, { tag: row.tag || '', duration: row.duration || '' }) : x; });
      } else {
        db.items.push(Object.assign({ id: uid(), created_at: Date.now() }, row, { tag: row.tag || '', duration: row.duration || '' }));
      }
      saveLocal(db);
    },
    deleteItem: async function (id) {
      if (sb) {
        var g = await sb.from('items').select('image,gallery').eq('id', id).maybeSingle();
        var r = await sb.from('items').delete().eq('id', id); fail(r.error);
        if (g.data) await removeFiles([g.data.image].concat(g.data.gallery || []).map(storagePath).filter(Boolean));
        return;
      }
      var db = loadLocal();
      db.items = db.items.filter(function (x) { return x.id !== id; });
      db.offers = db.offers.filter(function (x) { return x.item_id !== id; });
      db.reviews = db.reviews.filter(function (x) { return x.item_id !== id; });
      saveLocal(db);
    },

    // تتبّع مشاهدات السلعة وضغطات الطلب (kind: 'view' | 'order')
    trackItem: async function (id, kind) {
      if (kind !== 'view' && kind !== 'order') return;
      if (sb) { try { await sb.rpc('track_item', { p_id: id, p_kind: kind }); } catch (e) {} return; }
      var db = loadLocal();
      db.items = db.items.map(function (x) {
        if (x.id !== id) return x;
        var y = Object.assign({}, x);
        if (kind === 'view') y.views = (Number(y.views) || 0) + 1; else y.orders = (Number(y.orders) || 0) + 1;
        return y;
      });
      saveLocal(db);
    },

    // ===== رفع الصور (Supabase Storage) =====
    uploadImage: async function (blob) {
      if (!sb) throw new Error('رفع الصور من الهاتف يعمل في وضع Supabase فقط');
      var path = uid() + '.jpg';
      var r = await sb.storage.from('images').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      fail(r.error);
      var u = sb.storage.from('images').getPublicUrl(path);
      return u.data.publicUrl;
    },

    // ===== العروض والتخفيضات =====
    getOffers: async function () {
      if (sb) {
        var r = await sb.from('offers').select('*').order('created_at', { ascending: false });
        fail(r.error); return (r.data || []).map(normOffer);
      }
      return loadLocal().offers.map(normOffer);
    },
    saveOffer: async function (o) {
      var row = { title: o.title, message: o.message || null, discount: o.discount, item_id: o.item_id || null, active: !!o.active, ends_at: o.ends_at || null };
      if (sb) {
        var q = o.id ? sb.from('offers').update(row).eq('id', o.id) : sb.from('offers').insert(row);
        var r = await q; fail(r.error); return;
      }
      var db = loadLocal();
      if (o.id) db.offers = db.offers.map(function (x) { return x.id === o.id ? Object.assign({}, x, row) : x; });
      else db.offers.push(Object.assign({ id: uid(), created_at: Date.now() }, row));
      saveLocal(db);
    },
    deleteOffer: async function (id) {
      if (sb) { var r = await sb.from('offers').delete().eq('id', id); fail(r.error); return; }
      var db = loadLocal(); db.offers = db.offers.filter(function (x) { return x.id !== id; }); saveLocal(db);
    },

    // ===== ألعاب وتطبيقات =====
    getDownloads: async function () {
      if (sb) {
        var r = await sb.from('downloads').select('*').order('created_at', { ascending: false });
        fail(r.error); return (r.data || []).map(normDl);
      }
      return loadLocal().downloads.map(normDl).reverse();
    },
    saveDownload: async function (d) {
      var row = { title: d.title, kind: d.kind === 'game' ? 'game' : 'app', description: d.description || null, image: d.image, gallery: d.gallery || [],
        link: d.link, platform: d.platform || null, version: d.version || null, size: d.size || null };
      if (sb) {
        var old = null;
        if (d.id) { var o = await sb.from('downloads').select('image,gallery').eq('id', d.id).maybeSingle(); old = o.data; }
        var q = d.id ? sb.from('downloads').update(row).eq('id', d.id) : sb.from('downloads').insert(row);
        var r = await q; fail(r.error);
        if (old) {
          var keep = [row.image].concat(row.gallery).map(storagePath).filter(Boolean);
          await removeFiles([old.image].concat(old.gallery || []).map(storagePath).filter(function (p) { return p && keep.indexOf(p) < 0; }));
        }
        return;
      }
      var db = loadLocal();
      if (d.id) db.downloads = db.downloads.map(function (x) { return x.id === d.id ? Object.assign({}, x, row) : x; });
      else db.downloads.push(Object.assign({ id: uid(), created_at: Date.now() }, row));
      saveLocal(db);
    },
    deleteDownload: async function (id) {
      if (sb) {
        var g = await sb.from('downloads').select('image,gallery').eq('id', id).maybeSingle();
        var r = await sb.from('downloads').delete().eq('id', id); fail(r.error);
        if (g.data) await removeFiles([g.data.image].concat(g.data.gallery || []).map(storagePath).filter(Boolean));
        return;
      }
      var db = loadLocal(); db.downloads = db.downloads.filter(function (x) { return x.id !== id; }); saveLocal(db);
    },

    // ===== التقييمات =====
    getReviews: async function (itemId) {
      if (sb) {
        var r = await sb.from('reviews').select('*').eq('item_id', itemId).eq('approved', true).order('created_at', { ascending: false }).limit(30);
        fail(r.error); return (r.data || []).map(normReview);
      }
      return loadLocal().reviews.filter(function (x) { return x.item_id === itemId && x.approved; }).map(normReview).reverse();
    },
    submitReview: async function (rv) {
      var row = { item_id: rv.item_id, name: rv.name, rating: rv.rating, comment: rv.comment || null };
      if (sb) { var r = await sb.from('reviews').insert(row); fail(r.error); return; }
      var db = loadLocal();
      db.reviews.push(Object.assign({ id: uid(), approved: false, created_at: Date.now() }, row));
      saveLocal(db);
    },
    getAllReviews: async function () {
      if (sb) {
        var r = await sb.from('reviews').select('*').order('created_at', { ascending: false });
        fail(r.error); return (r.data || []).map(normReview);
      }
      return loadLocal().reviews.map(normReview).reverse();
    },
    setReviewApproved: async function (id, approved) {
      if (sb) { var r = await sb.from('reviews').update({ approved: !!approved }).eq('id', id); fail(r.error); return; }
      var db = loadLocal();
      db.reviews = db.reviews.map(function (x) { return x.id === id ? Object.assign({}, x, { approved: !!approved }) : x; });
      saveLocal(db);
    },
    deleteReview: async function (id) {
      if (sb) { var r = await sb.from('reviews').delete().eq('id', id); fail(r.error); return; }
      var db = loadLocal(); db.reviews = db.reviews.filter(function (x) { return x.id !== id; }); saveLocal(db);
    },

    // ===== الرسائل المنبثقة =====
    getPopups: async function () {
      if (sb) {
        var r = await sb.from('popups').select('*').order('created_at', { ascending: false });
        fail(r.error); return r.data || [];
      }
      return loadLocal().popups.slice().sort(function (a, b) { return b.created_at - a.created_at; });
    },
    savePopup: async function (p) {
      var row = { message: p.message, active: !!p.active };
      if (sb) {
        var q = p.id ? sb.from('popups').update(row).eq('id', p.id) : sb.from('popups').insert(row);
        var r = await q; fail(r.error); return;
      }
      var db = loadLocal();
      if (p.id) db.popups = db.popups.map(function (x) { return x.id === p.id ? Object.assign({}, x, row) : x; });
      else db.popups.push(Object.assign({ id: uid(), created_at: Date.now() }, row));
      saveLocal(db);
    },
    deletePopup: async function (id) {
      if (sb) { var r = await sb.from('popups').delete().eq('id', id); fail(r.error); return; }
      var db = loadLocal(); db.popups = db.popups.filter(function (x) { return x.id !== id; }); saveLocal(db);
    },

    // ===== الإعدادات =====
    getSettings: async function () {
      var out = Object.assign({}, DEFAULTS);
      if (sb) {
        var r = await sb.from('settings').select('key,value');
        fail(r.error);
        (r.data || []).forEach(function (x) { out[x.key] = x.value; });
        return out;
      }
      return Object.assign(out, loadLocal().settings || {});
    },
    saveSettings: async function (obj) {
      if (sb) {
        var rows = Object.keys(obj).map(function (k) { return { key: k, value: String(obj[k]) }; });
        var r = await sb.from('settings').upsert(rows); fail(r.error); return;
      }
      var db = loadLocal(); db.settings = Object.assign(db.settings || {}, obj); saveLocal(db);
    },

    // ===== نسخة احتياطية =====
    exportAll: async function () {
      return {
        exported_at: new Date().toISOString(),
        items: await store.getItems(),
        offers: await store.getOffers(),
        reviews: await store.getAllReviews(),
        downloads: await store.getDownloads(),
        popups: await store.getPopups(),
        settings: await store.getSettings()
      };
    },

    // ===== الإحصائيات =====
    trackVisit: async function () {
      try {
        if (sessionStorage.getItem('ik_visit')) return;
        sessionStorage.setItem('ik_visit', '1');
      } catch (e) {}
      if (sb) { try { await sb.rpc('increment_visits'); } catch (e) {} return; }
      var db = loadLocal(); db.visits = (db.visits || 0) + 1; saveLocal(db);
    },
    getStats: async function () {
      var items = await store.getItems();
      var visits = 0;
      if (sb) {
        var r = await sb.from('stats').select('visits').eq('id', 1).maybeSingle();
        visits = r.data ? Number(r.data.visits) : 0;
      } else visits = loadLocal().visits || 0;
      return {
        visits: visits,
        paid: items.filter(function (i) { return i.type === 'paid'; }).length,
        free: items.filter(function (i) { return i.type === 'free'; }).length,
        totalViews: items.reduce(function (s, i) { return s + i.views; }, 0),
        totalOrders: items.reduce(function (s, i) { return s + i.orders; }, 0),
        top: items.slice().sort(function (a, b) { return b.views - a.views; }).slice(0, 5)
      };
    },

    // ===== المصادقة =====
    auth: {
      needsSetup: function () { return mode === 'local' && !localStorage.getItem('ik_local_admin'); },
      signIn: async function (email, password) {
        if (sb) {
          var r = await sb.auth.signInWithPassword({ email: email, password: password });
          if (r.error) throw new Error('بيانات الدخول غير صحيحة');
          if (!(await store.auth.isAdmin())) { await sb.auth.signOut(); throw new Error('هذا الحساب ليس مديراً'); }
          return;
        }
        var salt, hash, saved = localStorage.getItem('ik_local_admin');
        if (!saved) {
          if (password.length < 8) throw new Error('كلمة المرور يجب ألا تقل عن 8 أحرف');
          salt = uid(); hash = await sha(salt + password);
          localStorage.setItem('ik_local_admin', JSON.stringify({ salt: salt, hash: hash }));
        } else {
          var o = JSON.parse(saved);
          if ((await sha(o.salt + password)) !== o.hash) throw new Error('كلمة المرور غير صحيحة');
        }
        sessionStorage.setItem('ik_local_session', '1');
      },
      signOut: async function () {
        if (sb) { await sb.auth.signOut(); return; }
        sessionStorage.removeItem('ik_local_session');
      },
      isAdmin: async function () {
        if (sb) {
          var s = await sb.auth.getSession();
          var u = s.data && s.data.session && s.data.session.user;
          if (!u) return false;
          var r = await sb.from('admins').select('user_id').eq('user_id', u.id).maybeSingle();
          return !!(r.data && r.data.user_id);
        }
        return sessionStorage.getItem('ik_local_session') === '1';
      }
    }
  };

  async function sha(s) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  IK.store = store;
})();
