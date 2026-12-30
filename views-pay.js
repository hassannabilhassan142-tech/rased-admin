// views-pay.js — صفحة الدفع: إنستاباي + خطوات + واتساب (باقات المعلم + باقات المدرسة)
import { PRICES, SCHOOL_BUNDLES, SCHOOL_PER_CLASS } from './pricing.js';
import { escapeHtml, toast } from './util.js';
import { icon } from './icons.js';

const INSTAPAY_LINK = 'https://ipn.eg/S/hassan.fatah2098/instapay/0VoBLC';
const INSTAPAY_HANDLE = 'hassan.fatah2098@instapay';
const SUPPORT = '201031006464';
const VODAFONE_CASH = '01031006464';

const SCHOOL_OPTS = SCHOOL_BUNDLES.map(b => ({
  code: b.code, name: `مدرسة — حتى ${b.classes} فصل`, price: b.price, classes: b.classes, school: true
}));
const OPTIONS = [PRICES.B, PRICES.P, ...SCHOOL_OPTS];

export function renderPayView(root){
  import('./telemetry.js').then(m => m.track('pay_opened')).catch(() => {});
  const qs = new URLSearchParams((location.hash.split('?')[1] || ''));
  const wanted = qs.get('school');
  let tier = SCHOOL_OPTS.some(o => o.code === wanted) ? wanted : 'P';

  root.innerHTML = `
    <div class="appbar">
      <button class="iconbtn" data-nav="#/activate" aria-label="رجوع">${icon('chevron', 20)}</button>
      <div class="title">الدفع<div class="sub">تحويل إنستاباي — وتفعيل في دقايق</div></div>
    </div>
    <main>
      <div class="card">
        <h3 style="margin-bottom:8px">الأسعار</h3>
        <div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)">
          <div style="min-width:0"><b>${escapeHtml(PRICES.B.name)}</b><div class="tiny muted">${escapeHtml(PRICES.B.note)}</div></div>
          <div style="font-family:var(--font-head);font-size:20px;color:var(--teal-700);white-space:nowrap;flex:0 0 auto;margin-inline-start:14px">${PRICES.B.price} <span class="tiny muted" style="font-size:12px">جنيه/الترم</span></div>
        </div>
        <div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)">
          <div style="min-width:0"><b>${escapeHtml(PRICES.P.name)}</b><div class="tiny muted">${escapeHtml(PRICES.P.note)}</div></div>
          <div style="font-family:var(--font-head);font-size:20px;color:var(--teal-700);white-space:nowrap;flex:0 0 auto;margin-inline-start:14px">${PRICES.P.price} <span class="tiny muted" style="font-size:12px">جنيه/الترم</span></div>
        </div>
        <p class="tiny muted" style="margin:12px 0 6px;font-weight:700;color:var(--teal-700)">باقات المدرسة — شاملة تقارير المدير</p>
        ${SCHOOL_OPTS.map(o => `
          <div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)">
            <div style="min-width:0"><b>${escapeHtml(o.name)}</b><div class="tiny muted">كود لكل معلم + تقارير المدير مجمّعة</div></div>
            <div style="font-family:var(--font-head);font-size:20px;color:var(--gold-700,var(--teal-700));white-space:nowrap;flex:0 0 auto;margin-inline-start:14px">${o.price} <span class="tiny muted" style="font-size:12px">جنيه/الترم</span></div>
          </div>`).join('')}
        <p class="tiny muted" style="margin-top:8px">أكتر من ٤٠ فصل: ${SCHOOL_PER_CLASS} جنيه للفصل في الترم.</p>
        <p class="tiny muted" style="margin-top:12px">التجربة المجانية ١٤ يوم بتفتح <b>الرصد بس</b> (إدخال وحفظ الدرجات). طباعة السجل بتبدأ من الباقة الأساسية، والباقي من برو.</p>
      </div>

      <div class="card" style="margin-top:12px">
        <h3 style="margin-bottom:10px">١ · حوّل المبلغ</h3>
        <p class="small muted" style="margin-bottom:12px" id="pay-amount-hint">اختار باقتك تحت الأول، وبعدين حوّل قيمتها.</p>
        <a class="btn primary block" href="${INSTAPAY_LINK}" target="_blank" rel="noopener">افتح إنستاباي</a>
        <div class="field" style="margin-top:14px">
          <label>أو اكتب العنوان في تطبيق إنستاباي</label>
          <input class="input" id="ipn-handle" dir="ltr" readonly value="${INSTAPAY_HANDLE}" style="font-size:14px">
        </div>
        <button class="btn ghost block" id="copy-handle">انسخ العنوان</button>

        <div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--line)">
          <h3 style="margin-bottom:8px">أو فودافون كاش</h3>
          <p class="small muted" style="margin-bottom:10px">حوّل على رقم المحفظة ده من تطبيق فودافون كاش اللي على موبايلك، وبعدها ابعت صورة التحويل.</p>
          <input class="input" id="vf-number" dir="ltr" readonly value="${VODAFONE_CASH}" style="font-size:16px;text-align:center;letter-spacing:1px">
          <button class="btn ghost block" id="copy-vf" style="margin-top:8px">انسخ رقم المحفظة</button>
          <p class="tiny muted" style="margin-top:8px">افتح محفظة فودافون كاش من موبايلك وحوّل على الرقم — مفيش لينك مباشر رسمي، الرقم هو اللي تنسخه.</p>
        </div>
      </div>

      <div class="card" style="margin-top:12px">
        <h3 style="margin-bottom:10px">٢ · ابعت صورة التحويل</h3>
        <div class="field"><label>الباقة المطلوبة</label>
          <div class="btnrow" id="tier-pick">
            ${OPTIONS.map(o => `<button class="btn sm" data-tier="${o.code}" aria-pressed="${o.code === tier}">${escapeHtml(o.school ? o.name : o.name)} — ${o.price} جنيه</button>`).join('')}
          </div>
        </div>
        <div class="field" id="school-box" hidden>
          <label for="school-name">اسم المدرسة</label>
          <input class="input" id="school-name" placeholder="مثال: مدرسة النور الابتدائية">
          <span class="hint">هيتكتب على تقارير المدير وعلى أكواد المعلمين.</span>
        </div>
        <div class="field"><label for="buyer-name" id="buyer-name-label">اسم المشتري</label>
          <input class="input" id="buyer-name" placeholder="اسمك بالكامل" autocomplete="name"></div>
        <div class="field"><label for="buyer-phone">رقم التليفون</label>
          <input class="input" id="buyer-phone" dir="ltr" inputmode="tel" maxlength="11" placeholder="01xxxxxxxxx"></div>
        <div class="field" id="classes-box" hidden>
          <label for="classes-n">عدد الفصول في المدرسة</label>
          <input class="input" id="classes-n" dir="ltr" inputmode="numeric" placeholder="مثال: 12">
        </div>
        <a class="btn block" id="wa-btn" href="https://wa.me/${SUPPORT}" target="_blank" rel="noopener" aria-disabled="true">ابعت على واتساب</a>
        <p class="tiny muted" id="wa-hint" style="margin-top:8px">اكتب الاسم ورقم الموبايل عشان الزرار يشتغل.</p>
      </div>

      <div class="card" style="margin-top:12px">
        <h3 style="margin-bottom:10px">٣ · استلم الكود وفعّله</h3>
        <p class="small muted" style="margin-bottom:12px">هيوصلك كود الترم على واتساب. افتح «رصد برو» والصقه واضغط تفعيل.</p>
        <a class="btn gold block" href="#/activate">عندي كود — فعّل</a>
      </div>

      <p class="tiny muted" style="text-align:center;margin-top:16px">الكود صالح لترم واحد، وبينتهي بآخر الترم. البيانات على جهازك ومش بتتأثر بالدفع.</p>
    </main>`;

  const nameEl = root.querySelector('#buyer-name');
  const phoneEl = root.querySelector('#buyer-phone');
  const schoolEl = root.querySelector('#school-name');
  const classesEl = root.querySelector('#classes-n');
  const schoolBox = root.querySelector('#school-box');
  const classesBox = root.querySelector('#classes-box');
  const nameLabel = root.querySelector('#buyer-name-label');
  const amountHint = root.querySelector('#pay-amount-hint');
  const waBtn = root.querySelector('#wa-btn');
  const waHint = root.querySelector('#wa-hint');
  const tierBtns = [...root.querySelectorAll('#tier-pick button')];
  const digits = v => String(v || '').replace(/\D/g, '');
  const phoneOk = v => /^01[0125]\d{8}$/.test(digits(v));

  function opt(){ return OPTIONS.find(o => o.code === tier) || PRICES.P; }

  function refreshWa(){
    const o = opt();
    const isSchool = !!o.school;
    schoolBox.hidden = !isSchool;
    classesBox.hidden = !isSchool;
    nameLabel.textContent = isSchool ? 'اسم مدير المدرسة' : 'اسم المشتري';
    nameEl.placeholder = isSchool ? 'اسم مدير المدرسة' : 'اسمك بالكامل';
    amountHint.textContent = `الباقة المختارة: ${o.name} — حوّل ${o.price} جنيه على إنستاباي أو فودافون كاش.`;

    const name = nameEl.value.trim();
    const phone = digits(phoneEl.value);
    const school = schoolEl.value.trim();
    const classes = Number(digits(classesEl.value)) || 0;
    const ok = name.length >= 3 && phoneOk(phone) && (!isSchool || (school.length >= 3 && classes >= 1 && classes <= 300));

    const lines = ['تحويل إنستاباي — تفعيل رصد برو'];
    if (isSchool) lines.push('نوع الطلب: باقة مدرسة');
    lines.push(`الاسم: ${name || '—'}`);
    lines.push(`الموبايل: ${phone || '—'}`);
    if (isSchool){
      lines.push(`المدرسة: ${school || '—'}`);
      lines.push(`عدد الفصول: ${classes || '—'}`);
    }
    lines.push(`الباقة: ${o.name} (${o.price} جنيه/الترم)`);
    lines.push('هبعت صورة التحويل هنا.');
    waBtn.href = `https://wa.me/${SUPPORT}?text=${encodeURIComponent(lines.join('\n'))}`;
    waBtn.setAttribute('aria-disabled', String(!ok));
    waBtn.style.pointerEvents = ok ? '' : 'none';
    waBtn.style.opacity = ok ? '' : '.5';
    waHint.textContent = ok
      ? 'الرسالة جاهزة فيها الاسم والرقم والباقة — ابعت صورة التحويل معاها.'
      : (name.length < 3 ? `اكتب ${isSchool ? 'اسم مدير المدرسة' : 'اسم المشتري'} الأول (٣ حروف على الأقل).`
        : (!phoneOk(phone) ? 'رقم الموبايل لازم يبقى مصري: ٠١ + ٩ أرقام.'
        : 'اكتب اسم المدرسة وعدد الفصول.'));
  }

  [nameEl, phoneEl, schoolEl, classesEl].forEach(el => el.addEventListener('input', refreshWa));
  tierBtns.forEach(b => b.addEventListener('click', () => {
    tier = b.dataset.tier;
    tierBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    refreshWa();
  }));
  waBtn.addEventListener('click', e => { if (waBtn.getAttribute('aria-disabled') === 'true') e.preventDefault(); });
  refreshWa();

  root.querySelector('#copy-vf').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(VODAFONE_CASH); toast('رقم المحفظة اتنسخ', 'ok'); }
    catch { toast('انسخ الرقم من الخانة'); }
  });

  root.querySelector('#copy-handle').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(INSTAPAY_HANDLE); toast('العنوان اتنسخ', 'ok'); }
    catch { toast('انسخ العنوان من الخانة'); }
  });
}
