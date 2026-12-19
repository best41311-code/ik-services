# خدمات i.k — موقع خدمات ومتجر رقمي

## هيكل الملفات
```
ik-site/
├─ index.html          الواجهة العامة
├─ admin.html          لوحة التحكم
├─ css/style.css
├─ js/config.js        الإعدادات (Supabase / AdSense / تيليغرام)
├─ js/lib.js           دوال آمنة (بدون innerHTML) + ثيم + Toasts
├─ js/store.js         طبقة البيانات (Supabase أو localStorage)
├─ js/app.js           منطق الزوار
├─ js/admin.js         منطق الأدمن
└─ supabase/schema.sql الجداول وسياسات RLS
```

## تشغيل تجريبي محلي
افتح المجلد بخادم محلي (مثلاً `python3 -m http.server`) ثم `index.html`.
في `admin.html` أول كلمة مرور (8 أحرف فأكثر) تُنشئها تُحفظ مجزّأة في متصفحك — للتجربة فقط.

## ربط Supabase (إنتاج)
1. أنشئ مشروعاً في supabase.com.
2. SQL Editor ← الصق `supabase/schema.sql` وشغّله.
3. Authentication ← Users ← Add user (بريدك وكلمة مرور قوية).
4. شغّل: `insert into public.admins (user_id) select id from auth.users where email = 'بريدك';`
5. Project Settings ← API: انسخ `Project URL` و `anon public key` إلى `js/config.js`، واضبط `MODE: 'supabase'`.
   لا تضع `service_role` أبداً في الملفات.
6. (اختياري) Authentication ← Providers: عطّل التسجيل الذاتي (Disable signups) حتى لا ينشئ أحد حساباً؛ حتى لو أنشأ، لن يكون مديراً بدون صف في `admins`.

## الرفع
- **GitHub Pages:** ارفع المجلد إلى مستودع ← Settings ← Pages ← Branch: main / root.
- **Cloudflare Pages / Vercel:** اربط المستودع، بدون أمر بناء، مجلد الإخراج هو الجذر `/`.

## ربط زر "هل تريد بيع شيء؟" مع Google AdSense
1. سجّل في Google AdSense وأضف نطاق موقعك وانتظر الموافقة.
2. أنشئ وحدة إعلان (Display ads) وانسخ رقم `data-ad-slot`.
3. في `js/config.js`:
   ```js
   ADSENSE_CLIENT: 'ca-pub-XXXXXXXXXXXXXXXX',
   ADSENSE_SLOT: '1234567890'
   ```
4. أضف ملف `ads.txt` في جذر الموقع بالسطر الذي تعطيه AdSense.
5. لن يظهر الإعلان على `localhost`؛ اختبره على نطاقك الحقيقي. قبل التفعيل تظهر مساحة نائبة فقط.

## ملاحظات أمان
- كل نص يدخله المستخدم/الأدمن يُعرض عبر `textContent`، والروابط تُقبل بـ http/https فقط.
- لا يوجد أي سر في الواجهة؛ الحماية عبر RLS ودالة `is_admin()`.
- إن أضفت سياسة CSP على الاستضافة فاسمح بـ `pagead2.googlesyndication.com` و `cdn.jsdelivr.net`.
