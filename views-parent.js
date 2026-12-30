// views-parent.js — صفحة ولي الأمر: قراءة فقط من رابط، بدون أي تعديل
import { escapeHtml, fmt, fmtDate } from './util.js';
import { decodeParentPayload } from './card.js';
import { icon } from './icons.js';

export function renderParentView(root, payloadStr){
  const data = decodeParentPayload(payloadStr);
  if (!data) {
    root.innerHTML = `<main><div class="empty" style="margin-top:40px"><div class="big">${icon('alert',34)}</div>
      <h3>الرابط مش صالح</h3><p class="small muted">اطلب من المعلم يبعتلك الرابط تاني.</p></div></main>`;
    return;
  }
  const { student, cls, subject, term, school, teacher, cells, sum, average, percent, grade, absences, issued } = data;

  root.innerHTML = `
    <div class="appbar">
      <div class="title">متابعة الطالب<div class="sub">${escapeHtml(school || '')}</div></div>
    </div>
    <main>
      <div class="card" style="border-color:var(--teal-500)">
        <div class="tiny muted">الطالب</div>
        <h2 style="margin:2px 0 6px">${escapeHtml(student)}</h2>
        <p class="small muted">${escapeHtml(cls)} · ${escapeHtml(subject || '')} · ${escapeHtml(term || '')}</p>
        <div class="row between" style="margin-top:14px">
          <div><div class="tiny muted">المجموع</div><div style="font-family:var(--font-head);font-size:22px">${fmt(sum)}</div></div>
          <div><div class="tiny muted">المتوسط</div><div style="font-family:var(--font-head);font-size:22px">${average === null ? '—' : fmt(average)}</div></div>
          <div><div class="tiny muted">النسبة</div><div style="font-family:var(--font-head);font-size:22px;color:var(--gold)">${percent === null ? '—' : fmt(percent) + '%'}</div></div>
          <div><div class="tiny muted">التقدير</div><div style="font-family:var(--font-head);font-size:22px;color:var(--teal-700)">${escapeHtml(grade)}</div></div>
        </div>
      </div>

      <h3 class="section-title">الدرجات</h3>
      <div class="card" style="padding:0;overflow:hidden">
        <table style="width:100%;border-collapse:collapse;font-size:15px">
          <thead><tr style="background:var(--teal-100)">
            <th style="text-align:start;padding:10px 12px;font-size:13px">العمود</th>
            <th style="padding:10px;font-size:13px">من</th>
            <th style="padding:10px;font-size:13px">الدرجة</th>
          </tr></thead>
          <tbody>
            ${(cells || []).map(c => `<tr style="border-top:1px solid var(--line)">
              <td style="padding:10px 12px">${escapeHtml(c.title)}</td>
              <td style="padding:10px;text-align:center">${c.max}</td>
              <td style="padding:10px;text-align:center;font-weight:700;color:${c.value === null ? 'var(--muted)' : 'var(--ink)'}">${c.value === null ? 'لم يُرصد' : fmt(c.value)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="row between">
          <div><div class="tiny muted">أيام الغياب</div><div style="font-family:var(--font-head);font-size:20px">${absences ?? 0}</div></div>
          <div><div class="tiny muted">المعلم</div><div style="font-weight:600">${escapeHtml(teacher || '—')}</div></div>
        </div>
      </div>

      <p class="tiny muted" style="text-align:center;margin-top:18px">
        ${issued ? 'اتحدثت في ' + escapeHtml(fmtDate(issued)) + ' · ' : ''}الصفحة دي للعرض بس — التعديل من عند المعلم.
      </p>
    </main>`;
}
