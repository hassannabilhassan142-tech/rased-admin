// pricing.js — مكان واحد للأسعار والمستويات (غيّر الرقم هنا وبس)
export const PRICES = {
  B: { code: 'B', name: 'أساسي', price: 50, period: 'الترم', note: 'الرصد وطباعة السجل بس' },
  P: { code: 'P', name: 'برو', price: 100, period: 'الترم', note: 'كل حاجة: الغياب والمتوسطات والإكسل والنسخة الاحتياطية والترحيل والتحليلات وكارت الطالب ورابط ولي الأمر والمساعد والإعلانات' },
  S: { code: 'S', name: 'مدرسة', price: null, period: 'حسب الاتفاق', note: 'كود لكل معلم في المدرسة + تقارير المدير' },
  BP5: { code: 'BP5', name: 'معلمين — ٥ معلمين', price: 450, period: 'الترم', seats: 5, note: '٥ مقاعد برو كاملة — كل معلم على جهازه' },
  BP10: { code: 'BP10', name: 'معلمين — ١٠ معلمين', price: 900, period: 'الترم', seats: 10, note: '١٠ مقاعد برو كاملة — كل معلم على جهازه' }
};

export const TIER_RANK = { B: 1, P: 2, S: 3 };

/** أقل مستوى بيفتح كل ميزة. الميزات اللي مش مذكورة = مجانية/أساسي */
export const FEATURE_TIER = {
  register: 'B',
  attendance: 'P',
  averages: 'P',
  excel: 'P',
  backup: 'P',
  migration: 'P',
  analytics: 'P',
  card: 'P',
  parent: 'P',
  assistant: 'P',
  ads: 'P',
  'manager-reports': 'S'
};

/** مدة التجربة المجانية: أسبوعين من أول تشغيل */
export const TRIAL_DAYS = 14;

/** اللي بيفتح في التجربة: الرصد فقط (إدخال وحفظ الدرجات) + إدارة الفصول والطلاب عشان يقدر يرصد.
    طباعة السجل مش ضمن التجربة — بتفتح مع الباقة الأساسية. */
export const TRIAL_FEATURES = ['classes', 'students', 'grade'];

/** مفيش أي حاجة مفتوحة بعد ما التجربة تخلص من غير كود */
export const FREE_FEATURES = [];

export function tierInfo(code){
  return PRICES[code] || null;
}

export function priceLabel(code){
  const t = PRICES[code];
  if (!t) return '';
  return t.price === null ? t.period : `${t.price} جنيه / ${t.period}`;
}
