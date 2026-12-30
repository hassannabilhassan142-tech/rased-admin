// views-admin.js — تبويبات الإدارة: الطلبات + الباقات + توليد الأكواد
import { adminList, adminActivate, adminBundles, adminActivateBundle, adminLeads } from './cloud.js';
import { mintCode, currentTermIndex, termLabel } from './activation.js';
import { PRICES, priceLabel } from './pricing.js';
import { escapeHtml, toast } from './util.js';
import { icon } from './icons.js';
import { getSettings } from './db.js';

const KEY_STORE = 'rased-seller-key';

export async function renderAdminView(root){
  const settings = await getSettings();
  const key = sessionStorage.getItem(KEY_STORE) || '';
  let tab = 'orders';

  root.innerHTML = `
    <div class="appbar">
      <button class="iconbtn" data-nav="#/more" aria-label="رجوع">${icon('chevron', 20)}</button>
      <div class="title">الإدارة<div class="sub">طلبات · باقات · أكواد</div></div>
    </div>
    <main>
      <div class="btnrow" id="adm-tabs">
        <button class="btn sm" data-tab="orders" aria-pressed="true">الطلبات</button>
        <button class="btn sm" data-tab="bundles" aria-pressed="false">الباقات</button>
        <button class="btn sm" data-tab="leads" aria-pressed="false">العملاء المحتملون</button>
        <button class="btn sm" data-tab="codes" aria-pressed="false">توليد الأكواد</button>
      </div>
      <div id="adm-pane" style="margin-top:12px"></div>
    </main>`;

  if (!key){
    root.querySelector('#adm-pane').innerHTML = '<div class="card"><p class="small">مفيش مفتاح بائع محفوظ. اقفل التطبيق وادخل تاني من البوّابة.</p></div>';
    return;
  }

  const pane = root.querySelector('#adm-pane');
  root.querySelectorAll('#adm-tabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    root.querySelectorAll('#adm-tabs button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));

  async function draw(){
    if (tab === 'orders') return drawOrders();
    if (tab === 'bundles') return drawBundles();
    if (tab === 'leads') return drawLeads();
    return drawCodes();
  }

  async function drawOrders(){
    pane.innerHTML = '<p class="small muted">بيحمّل…</p>';
    try {
      const { orders } = await adminList(settings, key);
      if (!orders.length){ pane.innerHTML = '<p class="small muted">مفيش طلبات لسه.</p>'; return; }
      pane.innerHTML = orders.map(o => `
        <div class="card" style="margin-bottom:10px">
          <div class="row between"><b>${escapeHtml(o.name)}</b>
            <span class="badge ${o.status === 'activated' ? 'ok' : 'info'}">${o.status === 'activated' ? 'مفعّل' : (o.status === 'paid' ? 'مدفوع' : 'جديد')}</span></div>
          <div class="small muted">${escapeHtml(o.phone)} · جهاز ${escapeHtml(o.device)}</div>
          <div class="small muted">${escapeHtml((PRICES[o.tier] || {}).name || o.tier)} · ${o.method === 'vodafone' ? 'فودافون كاش' : 'إنستاباي'} · ${escapeHtml(String(o.created_at || '').slice(0, 16).replace('T', ' '))}</div>
          ${o.status !== 'activated' ? `<button class="btn sm primary" data-act="order" data-id="${escapeHtml(o.id)}" style="margin-top:8px">فعّل</button>` : ''}
        </div>`).join('');
    } catch (e){ pane.innerHTML = `<p class="small" style="color:var(--err)">${escapeHtml(String(e.message || e))}</p>`; }
  }

  async function drawBundles(){
    pane.innerHTML = '<p class="small muted">بيحمّل…</p>';
    try {
      const { bundles } = await adminBundles(settings, key);
      if (!bundles.length){ pane.innerHTML = '<p class="small muted">مفيش باقات لسه.</p>'; return; }
      pane.innerHTML = bundles.map(b => {
        const used = (b.teachers || []).filter(t => t.device).length;
        return `<div class="card" style="margin-bottom:10px">
          <div class="row between"><b>${escapeHtml(b.name)}</b>
            <span class="badge ${b.status === 'activated' ? 'ok' : 'info'}">${b.status === 'activated' ? 'مفعّلة' : 'جديدة'}</span></div>
          <div class="small muted">${escapeHtml(b.phone)} · ${b.seats} مقاعد · مستخدم ${used}/${b.seats}</div>
          <div class="list" style="margin-top:8px">
            ${(b.teachers || []).map(t => `<div class="item" style="padding:6px 8px"><div class="meta">
              <div class="t" style="font-size:14px">${escapeHtml(t.name)} · ${escapeHtml(t.phone)}</div>
              <div class="s">${t.device ? 'مفعّل على ' + escapeHtml(t.device) : 'لسه ماستلمش'}</div></div></div>`).join('')}
          </div>
          ${b.status !== 'activated' ? `<button class="btn sm primary" data-act="bundle" data-id="${escapeHtml(b.id)}" style="margin-top:8px">فعّل الباقة</button>` : ''}
        </div>`;
      }).join('');
    } catch (e){ pane.innerHTML = `<p class="small" style="color:var(--err)">${escapeHtml(String(e.message || e))}</p>`; }
  }

  async function drawLeads(){
    pane.innerHTML = '<p class="small muted">بيحمّل…</p>';
    try {
      const { leads } = await adminLeads(settings, key);
      if (!leads || !leads.length){ pane.innerHTML = '<p class="small muted">مفيش عملاء محتملين لسه.</p>'; return; }
      const waLink = l => 'https://wa.me/2' + String(l.phone || '').replace(/^0/, '') + '?text=' + encodeURIComponent('أهلاً ' + (l.name || '') + '، معاك رصد برو. تحب أشرحلك الباقات؟');
      pane.innerHTML = leads.map(l => `
        <div class="card" style="margin-bottom:10px">
          <div class="row between"><b>${escapeHtml(l.name)}</b>
            <span class="badge info">${escapeHtml(String(l.created_at || '').slice(0, 16).replace('T', ' '))}</span></div>
          <div class="small muted">${escapeHtml(l.phone)}${l.device ? ' · جهاز ' + escapeHtml(l.device) : ''}</div>
          ${l.tier ? `<div class="tiny muted">الباقة اللي اختارها: ${escapeHtml((PRICES[l.tier] || {}).name || l.tier)}</div>` : ''}
          <a class="btn sm" style="margin-top:8px" href="${waLink(l)}" target="_blank" rel="noopener">كلّمه على واتساب</a>
        </div>`).join('');
    } catch (e){ pane.innerHTML = `<p class="small" style="color:var(--err)">${escapeHtml(String(e.message || e))}</p>`; }
  }

  function drawCodes(){
    const saved = JSON.parse(localStorage.getItem('rased-minted') || '[]');
    pane.innerHTML = `
      <div class="card">
        <div class="field"><label for="m-tier">المستوى</label>
          <select id="m-tier" class="input">${Object.values(PRICES).map(t => `<option value="${t.code}">${escapeHtml(t.name)} — ${escapeHtml(priceLabel(t.code))}</option>`).join('')}</select></div>
        <div class="field"><label for="m-name">اسم المعلم</label><input id="m-name" class="input"></div>
        <div class="field"><label for="m-phone">رقمه</label><input id="m-phone" class="input" dir="ltr" inputmode="tel" maxlength="11" placeholder="01xxxxxxxxx"></div>
        <div class="field"><label for="m-device">رقم جهازه</label><input id="m-device" class="input" dir="ltr" maxlength="12" placeholder="من شاشة التفعيل عنده"></div>
        <button class="btn primary block" id="m-go">ولّد كود</button>
        <div id="m-out" style="margin-top:10px"></div>
      </div>
      <div class="field" style="margin-top:12px"><label for="m-search">دوّر بالاسم أو الرقم أو الجهاز</label><input id="m-search" class="input"></div>
      <div id="m-list"></div>`;

    const listEl = pane.querySelector('#m-list');
    const drawList = (q = '') => {
      const needle = q.trim().toLowerCase();
      const rows = saved.slice().reverse().filter(c => !needle || String(c.name || '').toLowerCase().includes(needle) || String(c.phone || '').includes(needle) || String(c.device || '').toLowerCase().includes(needle) || String(c.code || '').toLowerCase().includes(needle));
      listEl.innerHTML = rows.slice(0, 50).map(c => `<div class="card" style="margin-bottom:8px">
        <div style="direction:ltr;text-align:left;font-family:var(--font-head)">${escapeHtml(c.code)}</div>
        <div class="small muted">${escapeHtml(c.name || 'بدون اسم')}${c.phone ? ' · ' + escapeHtml(c.phone) : ''}${c.device ? ' · جهاز ' + escapeHtml(c.device) : ' · بدون رقم جهاز'}</div>
        <div class="tiny muted">${escapeHtml(c.termLabel || '')}</div></div>`).join('') || '<p class="small muted">مفيش نتائج.</p>';
    };
    drawList();
    pane.querySelector('#m-search').addEventListener('input', e => drawList(e.target.value));
    pane.querySelector('#m-go').addEventListener('click', async () => {
      const tier = pane.querySelector('#m-tier').value;
      const name = pane.querySelector('#m-name').value.trim();
      const phone = pane.querySelector('#m-phone').value.replace(/\D/g, '');
      const device = pane.querySelector('#m-device').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!device) toast('من غير رقم الجهاز الكود هيفتح أي جهاز', 'err');
      const code = await mintCode({ term: currentTermIndex(), tier, device });
      saved.push({ code, tier, name, phone, device, termLabel: `${(PRICES[tier] || {}).name || ''} · ${termLabel(currentTermIndex())}`, at: Date.now() });
      localStorage.setItem('rased-minted', JSON.stringify(saved.slice(-500)));
      pane.querySelector('#m-out').innerHTML = `<div class="card"><div style="direction:ltr;text-align:left;font-family:var(--font-head)">${escapeHtml(code)}</div>
        <div class="small muted">${escapeHtml(name || 'بدون اسم')}${phone ? ' · ' + phone : ''}${device ? ' · جهاز ' + device : ''}</div></div>`;
      drawList(pane.querySelector('#m-search').value);
    });
  }

  pane.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    btn.disabled = true;
    try {
      if (btn.dataset.act === 'order') await adminActivate(settings, key, btn.dataset.id);
      else await adminActivateBundle(settings, key, btn.dataset.id);
      toast('اتفعّل', 'ok');
      draw();
    } catch (err){ toast(String(err.message || err), 'err'); btn.disabled = false; }
  });

  await draw();
}
