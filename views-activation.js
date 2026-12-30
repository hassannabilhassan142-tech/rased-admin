// views-activation.js — تفعيل رصد برو + أداة توليد الأكواد لصاحب التطبيق
import { activate, getActivation, deactivate, termLabel, currentTermIndex, deviceId } from './activation.js';
import { PRICES, priceLabel, tierInfo, SCHOOL_BUNDLES, SCHOOL_PER_CLASS } from './pricing.js';
import { escapeHtml, toast, modal, confirmDialog } from './util.js';
import { state } from './store.js';
import { getSettings, saveSettings } from './db.js';
import { icon } from './icons.js';
import { track } from './telemetry.js';

export async function renderActivationView(root){
  const a = await getActivation();
  root.innerHTML = `
    <div class="appbar">
      <button class="iconbtn" data-nav="#/more" aria-label="رجوع">›</button>
      <div class="title">رصد برو<div class="sub">تفعيل النسخة الكاملة</div></div>
    </div>
    <main>
      <div class="card" style="${a.active ? 'border-color:var(--ok);background:var(--ok-soft)' : ''}">
        <h3 style="margin-bottom:6px">${a.active ? `النسخة ${escapeHtml(tierInfo(a.tier)?.name || 'أساسي')} مفعّلة` : 'نسخة التجربة'}</h3>
        ${a.active
          ? `<p class="small">${escapeHtml(a.termLabel || '')} — ينتهي في ${escapeHtml(a.expires || '—')}</p>
             <p class="small" style="margin-top:4px;font-weight:700;color:${(a.daysLeft ?? 0) <= 14 ? 'var(--err)' : 'var(--ok)'}">باقي ${a.daysLeft ?? 0} يوم في الترم</p>
             ${(a.daysLeft ?? 0) <= 14 ? '<p class="tiny muted">الترم قرب يخلص — جهّز التجديد.</p>' : ''}
             <p class="tiny muted" style="margin-top:4px">${escapeHtml(tierInfo(a.tier)?.note || '')}</p>
             <p class="tiny muted" style="margin-top:6px">الكود: ${escapeHtml(a.code)}</p>
             <button class="btn danger block" id="deact" style="margin-top:12px">إلغاء التفعيل من الجهاز</button>`
          : `<p class="small muted">في نسخة التجربة: الفصول والطلاب والرصد بس. السجل والطباعة مع الأساسي (٥٠ جنيه/ترم)، والباقي مع برو (١٠٠).</p>
             <p class="small" style="margin-top:8px">التحليلات وكارت الطالب ورابط ولي الأمر وتقارير المدير محتاجة كود.</p>`}
      </div>

      <div class="card">
        <h3 style="margin-bottom:8px">المستويات</h3>
        <div class="list">
          ${['B', 'P', 'BP5', 'BP10'].map(code => PRICES[code]).filter(Boolean).map(t => `<div class="item" style="${a.active && a.tier === t.code ? 'border-color:var(--ok)' : ''}">
            <div class="avatar">${escapeHtml(t.name.slice(0,2))}</div>
            <div class="meta"><div class="t">${escapeHtml(t.name)} — ${escapeHtml(priceLabel(t.code))}</div>
              <div class="s">${escapeHtml(t.note)}</div></div>
            ${a.active && a.tier === t.code ? '<span class="badge ok">مفعّل</span>' : ''}
          </div>`).join('')}
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:4px">باقات المدرسة</h3>
        <p class="tiny muted" style="margin-bottom:10px">باقة واحدة للمدرسة كلها: كود لكل معلم + تقارير المدير (نظرة عامة، كل فصل، كل معلم، الغياب المجمّع، طباعة PDF).</p>
        <div class="list">
          ${SCHOOL_BUNDLES.map(b => `<div class="item">
            <div class="avatar">${icon('school', 20)}</div>
            <div class="meta">
              <div class="t">مدرسة — حتى ${b.classes} فصل</div>
              <div class="s">${b.price} جنيه في الترم</div>
              <div class="s" style="color:var(--teal-700)">شاملة تقارير المدير</div>
            </div>
            <button class="btn sm primary" data-nav="#/pay?school=${b.code}">اطلب</button>
          </div>`).join('')}
        </div>
        <p class="tiny muted" style="margin-top:10px">أكتر من ٤٠ فصل: ${SCHOOL_PER_CLASS} جنيه للفصل في الترم.</p>
      </div>



      <div class="card">
        <h3 style="margin-bottom:8px">رقم الجهاز</h3>
        <p class="small muted" style="margin-bottom:8px">الكود بيرتبط بالجهاز ده. ابعت الرقم ده مع صورة التحويل عشان يوصلك كود شغال عليه.</p>
        <div class="row between" style="gap:10px">
          <code id="dev-id" style="font-family:var(--font-head);font-size:20px;letter-spacing:2px;direction:ltr">${deviceId()}</code>
          <button class="btn sm" id="copy-dev">انسخ رقم الجهاز</button>
        </div>
        <p class="tiny muted" style="margin-top:8px">لو مسحت التطبيق أو غيّرت الموبايل، رقم الجهاز بيتغير — ساعتها اطلب كود بديل بنفس اسمك ورقمك.</p>
      </div>

      <div class="card">
        <h3 style="margin-bottom:8px">عندك كود؟</h3>
        <div class="field">
          <label for="code-in">الكود</label>
          <input id="code-in" class="input" placeholder="RSD2-B-XXXX-XXXX-XX أو RSD-XXXX-XXXX" dir="ltr" style="text-align:center;letter-spacing:1px">
          <span class="hint">الأكواد القديمة (RSD-XXXX-XXXX) بتتقبل وتتحول لكود جديد تلقائيًا — حقك محفوظ.</span>
        </div>
        <button class="btn primary block" id="do-activate">فعّل</button>
        <a class="btn ghost block" href="#/pay" style="margin-top:10px">مش عندك كود؟ ادفع بإنستاباي</a>
        <div id="act-msg" style="margin-top:10px"></div>
      </div>

    </main>`;



  root.querySelector('#copy-dev').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(deviceId()); toast('رقم الجهاز اتنسخ', 'ok'); }
    catch { toast('رقم الجهاز: ' + deviceId()); }
  });

  root.querySelector('#do-activate').addEventListener('click', async () => {
    const input = root.querySelector('#code-in');
    const msg = root.querySelector('#act-msg');
    const res = await activate(input.value);
    if (res && res.ok) track('activated', { tier: res.tier });
    if (res.ok) {
      msg.innerHTML = `<p class="small" style="color:var(--ok);font-weight:700">تم التفعيل${res.convertedFrom ? ' — الكود القديم اتحول لكود جديد' : ''} · ${escapeHtml(res.termLabel || '')}</p>`;
      toast('رصد برو اتفعّل', 'ok');
      setTimeout(() => { if (location.hash.startsWith('#/activate')) renderActivationView(root); }, 900);
    } else {
      msg.innerHTML = `<p class="small err-text">${escapeHtml(res.reason || 'الكود مش صح')}</p>`;
      toast(res.reason || 'الكود مش صح', 'err');
    }
  });

  root.querySelector('#deact')?.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'إلغاء التفعيل؟', body: 'البيانات هتفضل زي ما هي، بس مزايا رصد برو هتقفل.', ok: 'ألغِ التفعيل', danger: true });
    if (!ok) return;
    await deactivate();
    toast('اتلغى التفعيل');
    renderActivationView(root);
  });




}
