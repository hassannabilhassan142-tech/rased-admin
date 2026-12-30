// print.js — معاينة وطباعة سجل A4 (بدون نقط فاضية، وبدون تقطيع أسماء)
import { computeRows, sortStudents, sortAssessments, absenceCounts } from './calc.js';
import { escapeHtml, fmt, fmtDate, todayISO } from './util.js';

export const REQUIRED_FIELDS = [
  ['directorate', 'المديرية'],
  ['administration', 'الإدارة'],
  ['school', 'المدرسة'],
  ['subject', 'المادة'],
  ['teacher', 'اسم المعلم']
];

/** بيرجع قايمة الحقول الناقصة قبل الطباعة */
export function missingForPrint(settings, cls){
  const missing = REQUIRED_FIELDS.filter(([k]) => !String(settings[k] || '').trim()).map(([, label]) => label);
  if (!String(cls?.name || '').trim()) missing.push('اسم الفصل');
  return missing;
}

/** بيبني صفحات السجل (HTML) — كل صفحة A4 مستقلة */
export function buildRegisterHtml({ cls, students, assessments, grades, attendance, settings, invalidCount = 0 }){
  const sts = sortStudents(students);
  const ass = sortAssessments(assessments);
  const rows = computeRows(sts, ass, grades, { passGrade: Number(settings.passGrade) || 50 });
  const absMap = absenceCounts(attendance, cls?.legacyAbs);
  const totalAbs = rows.reduce((s, r) => s + (absMap.get(r.student.id) || 0), 0);
  const avg = rows.filter(r => r.count).length
    ? rows.filter(r => r.count).reduce((s, r) => s + r.percent, 0) / rows.filter(r => r.count).length
    : null;

  const perPage = ass.length > 14 ? 14 : ass.length > 8 ? 18 : 22;
  const pages = [];
  for (let i = 0; i < Math.max(rows.length, 1); i += perPage) pages.push(rows.slice(i, i + perPage));

  const head = `
    <div class="reg-head">
      <div class="l1">${escapeHtml(settings.directorate || '—')}</div>
      <div class="l2">${escapeHtml(settings.administration || '—')} &nbsp;—&nbsp; ${escapeHtml(settings.school || '—')}</div>
      <div class="title">سجل درجات ومتابعة الغياب</div>
      <div class="l2">${escapeHtml(settings.term || '')} — العام الدراسي ${escapeHtml(settings.year || '')}</div>
    </div>
    <div class="reg-meta">
      <div><b>الصف/الفصل:</b> ${escapeHtml(cls?.name || '—')}</div>
      <div><b>المرحلة:</b> ${escapeHtml(settings.stage || '—')}</div>
      <div><b>المادة:</b> ${escapeHtml(settings.subject || '—')}</div>
      <div><b>اسم المعلم:</b> ${escapeHtml(settings.teacher || '—')}</div>
      <div><b>عدد الطلاب:</b> ${rows.length}</div>
      <div><b>عدد أعمدة الدرجات:</b> ${ass.length}</div>
    </div>`;

  const tableHead = `
    <thead><tr>
      <th style="width:34px">م</th>
      <th class="nm">اسم الطالب</th>
      ${ass.map(a => `<th style="width:${ass.length > 14 ? 30 : 40}px">${escapeHtml(a.title)}<br><span style="font-weight:400">من ${a.max}</span></th>`).join('')}
      <th style="width:46px">المجموع</th>
      <th style="width:44px">المتوسط</th>
      <th style="width:44px">النسبة</th>
      <th style="width:72px">التقدير</th>
      <th style="width:44px">الغياب</th>
    </tr></thead>`;

  const bodyPages = pages.map((pageRows, pi) => {
    const startIndex = pi * perPage;
    return `
    <div class="reg-page">
      ${head}
      <table class="reg">
        ${tableHead}
        <tbody>
          ${pageRows.map((r, i) => `
            <tr>
              <td>${startIndex + i + 1}</td>
              <td class="nm">${escapeHtml(r.student.name)}</td>
              ${r.cells.map(c => `<td>${c.value === null ? '' : fmt(c.value)}</td>`).join('')}
              <td>${r.count ? fmt(r.sum) : ''}</td>
              <td>${r.average === null ? '' : fmt(r.average)}</td>
              <td>${r.percent === null ? '' : fmt(Math.round(r.percent * 10) / 10) + '%'}</td>
              <td>${r.percent === null ? '' : escapeHtml(r.grade)}</td>
              <td>${absMap.get(r.student.id) || ''}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="reg-foot">
        <div class="reg-sign">توقيع المعلم</div>
        <div class="reg-sign">مدير المدرسة</div>
        <div class="reg-sign">تاريخ الطباعة: ${fmtDate(todayISO())}</div>
      </div>
      <div style="font-size:11px;margin-top:6px;text-align:center">
        صفحة ${pi + 1} من ${pages.length}
        ${pi === pages.length - 1 ? ` — متوسط الفصل ${avg === null ? '—' : fmt(Math.round(avg * 10) / 10) + '%'} — إجمالي أيام الغياب ${totalAbs}` : ''}
      </div>
    </div>`;
  }).join('');

  return bodyPages;
}

export function printRegister(html){
  import('./telemetry.js').then(m => m.track('print_register')).catch(() => {});
  const root = document.getElementById('print-root');
  root.innerHTML = html;
  const done = () => { window.removeEventListener('afterprint', done); root.innerHTML = ''; };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 120);
}
