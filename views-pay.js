// views-pay.js — صفحة الدفع: إنستاباي + خطوات + واتساب
import { PRICES, priceLabel } from './pricing.js';
import { escapeHtml, toast } from './util.js';
import { icon } from './icons.js';

const INSTAPAY_LINK = 'https://ipn.eg/S/hassan.fatah2098/instapay/0VoBLC';
const INSTAPAY_HANDLE = 'hassan.fatah2098@instapay';
const SUPPORT = '201031006464';
const VODAFONE_CASH = '01031006464';

export function renderPayView(root){
  root.innerHTML = `
    <div class="appbar">
      <button class="iconbtn" data-nav="#/activate" aria-label="رجوع">${icon('chevron', 20)}</button>
      <div class="title">الدفع<div class="sub">تحويل إنستاباي — وتفعيل في دقايق</div></div>
    </div>
    <main>
      <div class="card">
        <h3 style="margin-bottom:8px">السعر</h3>
        ${Object.values(PRICES).filter(t => t.price !== null).map(t => `
          <div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)">
            <div style="min-width:0"><b>${escapeHtml(t.name)}</b><div class="tiny muted">${escapeHtml(t.note)}</div></div>
            <div style="font-family:var(--font-head);font-size:20px;color:var(--teal-700);white-space:nowrap;flex:0 0 auto;margin-inline-start:14px">${t.price} <span class="tiny muted" style="font-size:12px">جنيه/الترم</span></div>
          </div>`).join('')}
        <p class="tiny muted" style="margin-top:12px">التجربة المجانية ١٤ يوم بتفتح <b>الرصد بس</b> (إدخال وحفظ الدرجات). طباعة السجل بتبدأ من الباقة الأساسية، والباقي من برو.</p>
      </div>

      <div class="card" style="margin-top:12px">
        <h3 style="margin-bottom:10px">١ · حوّل المبلغ</h3>
        <p class="small muted" style="margin-bottom:12px">افتح إنستاباي وحوّل قيمة باقتك (٥٠ للأساسي / ١٠٠ للبرو).</p>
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
        <div class="field"><label for="buyer-name">اسم المشتري</label>
          <input class="input" id="buyer-name" placeholder="اسمك بالكامل" autocomplete="name"></div>
        <div class="field"><label for="buyer-phone">رقم التليفون</label>
          <input class="input" id="buyer-phone" dir="ltr" inputmode="tel" maxlength="11" placeholder="01xxxxxxxxx"></div>
        <div class="field"><label>الباقة المطلوبة</label>
          <div class="btnrow" id="tier-pick">
            <button class="btn sm" data-tier="B" aria-pressed="false">أساسي — ${PRICES.B.price} جنيه</button>
            <button class="btn sm" data-tier="P" aria-pressed="true">برو — ${PRICES.P.price} جنيه</button>
          </div>
        </div>
        <a class="btn block" id="wa-btn" href="https://wa.me/${SUPPORT}" target="_blank" rel="noopener" aria-disabled="true">ابعت على واتساب</a>
        <p class="tiny muted" id="wa-hint" style="margin-top:8px">اكتب اسم المشتري ورقم الموبايل عشان الزرار يشتغل.</p>
      </div>

      <div class="card" style="margin-top:12px">
        <h3 style="margin-bottom:10px">٣ · استلم الكود وفعّله</h3>
        <p class="small muted" style="margin-bottom:12px">هيوصلك كود الترم على واتساب. افتح «رصد برو» والصقه واضغط تفعيل.</p>
        <a class="btn gold block" href="#/activate">عندي كود — فعّل</a>
      </div>

      <p class="tiny muted" style="text-align:center;margin-top:16px">الكود صالح لترم واحد، وبينتهي بآخر الترم. البيانات على جهازك ومش بتتأثر بالدفع.</p>
    </main>`;

  // بيانات المشتري → رسالة واتساب جاهزة فيها الاسم والرقم والباقة
  const nameEl = root.querySelector('#buyer-name');
  const phoneEl = root.querySelector('#buyer-phone');
  const waBtn = root.querySelector('#wa-btn');
  const waHint = root.querySelector('#wa-hint');
  const tierBtns = [...root.querySelectorAll('#tier-pick button')];
  let tier = 'P';
  const digits = v => String(v || '').replace(/\D/g, '');
  const phoneOk = v => /^01[0125]\d{8}$/.test(digits(v));
  function refreshWa(){
    const name = nameEl.value.trim();
    const phone = digits(phoneEl.value);
    const ok = name.length >= 3 && phoneOk(phone);
    const t = PRICES[tier] || PRICES.P;
    const msg = `تحويل إنستاباي — تفعيل رصد برو\nالاسم: ${name || '—'}\nالموبايل: ${phone || '—'}\nالباقة: ${t.name} (${t.price} جنيه/الترم)\nهبعت صورة التحويل هنا.`;
    waBtn.href = `https://wa.me/${SUPPORT}?text=${encodeURIComponent(msg)}`;
    waBtn.setAttribute('aria-disabled', String(!ok));
    waBtn.style.pointerEvents = ok ? '' : 'none';
    waBtn.style.opacity = ok ? '' : '.5';
    waHint.textContent = ok
      ? 'الرسالة جاهزة فيها اسمك ورقمك والباقة — ابعت صورة التحويل معاها.'
      : (name.length < 3 ? 'اكتب اسم المشتري الأول (٣ حروف على الأقل).' : 'رقم الموبايل لازم يبقى مصري: ٠١ + ٩ أرقام.');
  }
  nameEl.addEventListener('input', refreshWa);
  phoneEl.addEventListener('input', refreshWa);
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
