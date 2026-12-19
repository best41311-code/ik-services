/* إعدادات الموقع — عدّل القيم هنا فقط.
   تنبيه: مفتاح anon الخاص بـ Supabase عام ومسموح وضعه هنا (الحماية تتم عبر RLS).
   لا تضع أبداً service_role key في هذا الملف. */
window.IK_CONFIG = {
  // 'local' = تشغيل تجريبي بـ localStorage | 'supabase' = قاعدة بيانات ومصادقة حقيقية
  MODE: 'local',

  SUPABASE_URL: '',        // مثال: https://xxxx.supabase.co
  SUPABASE_ANON_KEY: '',   // مفتاح anon public

  TELEGRAM_URL: 'https://t.me/Ishakkax',
  TELEGRAM_USER: '@Ishakkax',
  CURRENCY: '$',

  // ===== ربط زر "هل تريد بيع شيء؟" مع إعلانات Google AdSense =====
  // 1) ضع معرّف الناشر هنا، مثال: 'ca-pub-1234567890123456'
  ADSENSE_CLIENT: '',
  // 2) ضع معرّف وحدة الإعلان (رقم) من AdSense > الإعلانات > وحدات الإعلان
  ADSENSE_SLOT: ''
};
