/* دوال مساعدة مشتركة: بناء عناصر آمنة، تنظيف الروابط، الثيم، الإشعارات */
(function () {
  'use strict';
  var IK = window.IK = window.IK || {};

  // إنشاء عنصر DOM بدون innerHTML (كل النصوص عبر textContent / text nodes)
  IK.h = function (tag, attrs) {
    var e = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    });
    for (var i = 2; i < arguments.length; i++) {
      var kids = [].concat(arguments[i]);
      for (var j = 0; j < kids.length; j++) {
        var c = kids[j];
        if (c === null || c === undefined || c === false) continue;
        e.appendChild(c && c.nodeType ? c : document.createTextNode(String(c)));
      }
    }
    return e;
  };

  IK.clear = function (n) { while (n.firstChild) n.removeChild(n.firstChild); };

  // يقبل http/https فقط
  IK.safeUrl = function (u) {
    try {
      var x = new URL(String(u || '').trim());
      return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : '';
    } catch (e) { return ''; }
  };

  IK.formatPrice = function (p) {
    var n = Number(p) || 0;
    var cur = (window.IK_CONFIG || {}).CURRENCY || '$';
    return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + cur;
  };

  // ===== الثيم =====
  IK.initTheme = function () {
    var t = null;
    try { t = localStorage.getItem('ik_theme'); } catch (e) {}
    if (t !== 'light' && t !== 'dark') {
      t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    document.documentElement.setAttribute('data-theme', t);
    var btn = document.getElementById('themeBtn');
    function label() {
      if (!btn) return;
      var cur = document.documentElement.getAttribute('data-theme');
      btn.textContent = cur === 'dark' ? '☀️ نهاري' : '🌙 ليلي';
      btn.setAttribute('aria-label', cur === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
    }
    label();
    if (btn) btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('ik_theme', next); } catch (e) {}
      label();
    });
  };

  // ===== الإشعارات المنبثقة (Toasts) =====
  IK.toast = function (msg, opts) {
    opts = opts || {};
    var box = document.getElementById('toasts');
    if (!box) return null;
    var t = IK.h('div', { class: 'toast' + (opts.type ? ' toast-' + opts.type : ''), role: 'status' },
      IK.h('span', { class: 'toast-msg', text: String(msg) }));
    function close() {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 250);
      if (opts.onClose) opts.onClose();
    }
    t.appendChild(IK.h('button', { class: 'toast-x', type: 'button', 'aria-label': 'إغلاق', text: '✕', onclick: close }));
    box.appendChild(t);
    if (!opts.sticky) setTimeout(function () { if (t.parentNode) close(); }, opts.duration || 3500);
    return t;
  };
})();
