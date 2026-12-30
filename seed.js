// seed.js — ثوابت وبيانات تجريبية (للعرض فقط، بتتحمّل لو المستخدم طلب)
export const STAGES = ['ابتدائي', 'إعدادي'];

export const DEMO_NAMES = [
  'محمد أحمد عبد الرحمن', 'سارة محمود السيد', 'عمر خالد إبراهيم', 'ملك حسين علي',
  'يوسف طارق محمد', 'نور الدين مصطفى', 'حبيبة أشرف فؤاد', 'أحمد سمير حسن',
  'مريم عادل رشاد', 'كريم وليد صابر', 'جنى إسلام فتحي', 'زياد ماهر أنور',
  'روان سامح رمضان', 'عبد الرحمن ياسر', 'هنا أيمن كمال', 'مازن شريف لطفي',
  'سلمى مجدي فايز', 'حمزة رمضان سعد', 'لمار هشام زكي', 'مروان عصام نبيل'
];

/** بيانات تجريبية: فصل 20 طالب + 4 أعمدة درجات + 5 أيام غياب */
export async function seedDemoData(db, settings){
  const classId = 'cl-demo';
  const now = Date.now();
  await db.put('classes', { id: classId, name: '٣/١ (تجريبي)', grade: 'الثالث الابتدائي', stage: settings.stage || 'ابتدائي', createdAt: now, demo: true });
  const students = DEMO_NAMES.map((name, i) => ({
    id: `st-demo-${i}`, classId, name, order: i, seat: 100 + i, createdAt: now
  }));
  await db.bulkPut('students', students);

  const weeks = [
    { title: 'الأسبوع الأول', max: 10, date: '2026-09-24' },
    { title: 'الأسبوع الثاني', max: 10, date: '2026-10-01' },
    { title: 'الأسبوع الثالث', max: 10, date: '2026-10-08' },
    { title: 'اختبار الشهر', max: 20, date: '2026-10-15' }
  ];
  const assessments = weeks.map((w, i) => ({
    id: `as-demo-${i}`, classId, title: w.title, max: w.max, date: w.date, kind: i === 3 ? 'شهري' : 'أسبوعي', createdAt: now + i
  }));
  await db.bulkPut('assessments', assessments);

  const grades = [];
  students.forEach((s, si) => {
    assessments.forEach((a, ai) => {
      if ((si + ai) % 7 === 3) return; // بعض الخانات فاضية زي الواقع
      const ratio = 0.5 + ((si * 7 + ai * 13) % 50) / 100;
      grades.push({ id: `${a.id}::${s.id}`, aid: a.id, sid: s.id, value: Math.round(a.max * ratio), at: now });
    });
  });
  await db.bulkPut('grades', grades);

  const dates = ['2026-10-18', '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22'];
  const att = [];
  students.forEach((s, si) => {
    dates.forEach((d, di) => {
      const absent = (si * 3 + di) % 17 === 0;
      att.push({ id: `${classId}::${d}::${s.id}`, classId, date: d, studentId: s.id, status: absent ? 'absent' : 'present', at: now });
    });
  });
  await db.bulkPut('attendance', att);
  return { classId, students: students.length };
}
