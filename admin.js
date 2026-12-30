// admin.js — لوحة الإدارة: طلبات + باقات + توليد أكواد. محمية بكلمة سر + مفتاح البائع على السيرفر.
import { mintCode, currentTermIndex, termLabel, deviceId } from './activation.js';
import { PRICES, priceLabel } from './pricing.js';

// الحماية: مفتاح البائع نفسه (SELLER_KEY) — سر على السيرفر، مش موجود في أي ملف هنا.
// البوابة بتتأكد من المفتاح بطلب حقيقي للسيرفر؛ لو غلط مفيش دخول.
const UNLOCK_KEY = 'rased-admin-unlocked';
const KEY_STORE = 'rased-seller-key';
const URL_STORE = 'rased-cloud-url';

const $ = sel => document.querySelector(sel);
const el = (t, cls, txt) => { const n = document.createElement(t); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
const sha256 = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');

const root = $('#root');
let tab = 'orders';

function shell(){
  root.innerHTML = `
    <div class="adm-head"><h1>لوحة إدارة رصد برو</h1></div>
    <div class="tabs">
      <button data-tab="orders" aria-pressed="${tab === 'orders'}">الطلبات</button>
      <button data-tab="bundles" aria-pressed="${tab === 'bundles'}">الباقات</button>
      <button data-tab="codes" aria-pressed="${tab === 'codes'}">توليد الأكواد</button>
      <button data-tab="setup" aria-pressed="${tab === 'setup'}">الخروج</button>
    </div>
    <div id="pane"></div>`;
  root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; shell(); }));
  paint();
}

function cfg(){
  return { url: localStorage.getItem(URL_STORE) || '', key: sessionStorage.getItem(KEY_STORE) || '' };
}

async function api(path, { method = 'GET', body } = {}){
  const { url, key } = cfg();
  if (!url || !key) throw new Error('ظبط عنوان السيرفر ومفتاح البائع من «الإعداد» الأول');
  const res = await fetch(url.replace(/\/$/, '') + path, {
    method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || ('فشل (' + res.status + ')'));
  return data;
}

function paint(){
  const pane = $('#pane');
  if (tab === 'orders') return paintOrders(pane);
  if (tab === 'bundles') return paintBundles(pane);
  if (tab === 'codes') return paintCodes(pane);
  return paintSetup(pane);
}

async function paintOrders(pane){
  pane.innerHTML = '<p class="s">بيحمّل…</p>';
  try {
    const { orders } = await api('/api/admin/orders');
    if (!orders.length){ pane.innerHTML = '<p class="s">مفيش طلبات لسه.</p>'; return; }
    pane.innerHTML = '';
    for (const o of orders){
      const box = el('div', 'row-item');
      box.innerHTML = `<div class="t">${o.name} · ${o.phone}</div>
        <div class="s">جهاز ${o.device} · ${(PRICES[o.tier] || {}).name || o.tier} · ${o.method === 'vodafone' ? 'فودافون كاش' : 'إنستاباي'}</div>
        <div class="s">${String(o.created_at || '').slice(0, 16).replace('T', ' ')}</div>`;
      const pill = el('span', 'pill' + (o.status === 'activated' ? ' ok' : ''), o.status === 'activated' ? 'مفعّل' : (o.status === 'paid' ? 'مدفوع' : 'جديد'));
      box.appendChild(pill);
      if (o.status !== 'activated'){
        const b = el('button', 'btn sm primary', 'فعّل');
        b.onclick = async () => { b.disabled = true; try { await api('/api/admin/activate', { method: 'POST', body: { id: o.id } }); paint(); } catch (e){ alert(e.message); b.disabled = false; } };
        box.appendChild(b);
      }
      pane.appendChild(box);
    }
  } catch (e){ pane.innerHTML = `<p class="s">${e.message}</p>`; }
}

async function paintBundles(pane){
  pane.innerHTML = '<p class="s">بيحمّل…</p>';
  try {
    const { bundles } = await api('/api/admin/bundles');
    if (!bundles.length){ pane.innerHTML = '<p class="s">مفيش باقات لسه.</p>'; return; }
    pane.innerHTML = '';
    for (const b of bundles){
      const used = (b.teachers || []).filter(t => t.device).length;
      const box = el('div', 'row-item');
      box.innerHTML = `<div class="t">${b.name} · ${b.phone}</div>
        <div class="s">${b.seats} مقاعد · مستخدم ${used}/${b.seats}</div>`;
      const pill = el('span', 'pill' + (b.status === 'activated' ? ' ok' : ''), b.status === 'activated' ? 'مفعّلة' : 'جديدة');
      box.appendChild(pill);
      if (b.status !== 'activated'){
        const btn = el('button', 'btn sm primary', 'فعّل الباقة');
        btn.onclick = async () => { btn.disabled = true; try { await api('/api/admin/activate-bundle', { method: 'POST', body: { id: b.id } }); paint(); } catch (e){ alert(e.message); btn.disabled = false; } };
        box.appendChild(btn);
      }
      for (const t of b.teachers || []){
        const line = el('div', 's');
        line.textContent = `${t.name} · ${t.phone} — ${t.device ? 'مفعّل على ' + t.device : 'لسه ماستلمش'}`;
        box.appendChild(line);
      }
      pane.appendChild(box);
    }
  } catch (e){ pane.innerHTML = `<p class="s">${e.message}</p>`; }
}

async function paintCodes(pane){
  const saved = JSON.parse(localStorage.getItem('rased-minted') || '[]');
  pane.innerHTML = `
    <div class="row-item">
      <div class="field"><label for="m-tier">المستوى</label>
        <select id="m-tier" class="input">${Object.values(PRICES).map(t => `<option value="${t.code}">${t.name} — ${priceLabel(t.code)}</option>`).join('')}</select></div>
      <div class="field"><label for="m-name">اسم المعلم</label><input id="m-name" class="input"></div>
      <div class="field"><label for="m-phone">رقمه</label><input id="m-phone" class="input" dir="ltr" inputmode="tel" maxlength="11" placeholder="01xxxxxxxxx"></div>
      <div class="field"><label for="m-device">رقم جهازه (من شاشة التفعيل عنده)</label><input id="m-device" class="input" dir="ltr" maxlength="12"></div>
      <button class="btn primary block" id="m-go">ولّد كود</button>
      <div id="m-out" style="margin-top:10px"></div>
    </div>
    <div class="field"><label for="m-search">دوّر في الأكواد بالاسم أو الرقم أو الجهاز</label><input id="m-search" class="input"></div>
    <div id="m-list"></div>`;

  const drawList = (q = '') => {
    const needle = q.trim().toLowerCase();
    const rows = saved.slice().reverse().filter(c => !needle || String(c.name || '').toLowerCase().includes(needle) || String(c.phone || '').includes(needle) || String(c.device || '').toLowerCase().includes(needle) || String(c.code || '').toLowerCase().includes(needle));
    $('#m-list').innerHTML = rows.slice(0, 50).map(c => `<div class="row-item">
      <div class="t" dir="ltr" style="text-align:left">${c.code}</div>
      <div class="s">${c.name || 'بدون اسم'}${c.phone ? ' · ' + c.phone : ''}${c.device ? ' · جهاز ' + c.device : ''}</div>
      <div class="s">${c.termLabel || ''}</div></div>`).join('') || '<p class="s">مفيش نتائج.</p>';
  };
  drawList();
  $('#m-search').addEventListener('input', e => drawList(e.target.value));

  $('#m-go').addEventListener('click', async () => {
    const tier = $('#m-tier').value;
    const name = $('#m-name').value.trim();
    const phone = $('#m-phone').value.replace(/\D/g, '');
    const device = $('#m-device').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const code = await mintCode({ term: currentTermIndex(), tier, device });
    saved.push({ code, tier, name, phone, device, termLabel: `${(PRICES[tier] || {}).name || ''} · ${termLabel(currentTermIndex())}`, at: Date.now() });
    localStorage.setItem('rased-minted', JSON.stringify(saved.slice(-500)));
    $('#m-out').innerHTML = `<div class="row-item"><div class="t" dir="ltr" style="text-align:left">${code}</div>
      <div class="s">${name || 'بدون اسم'}${phone ? ' · ' + phone : ''}${device ? ' · جهاز ' + device : ' · بدون رقم جهاز (هيفتح أي جهاز)'}</div></div>`;
    drawList($('#m-search').value);
  });
}

function paintSetup(pane){
  const c = cfg();
  pane.innerHTML = `
    <div class="row-item">
      <div class="field"><label for="s-url">عنوان الـ Worker</label><input id="s-url" class="input" dir="ltr" value="${c.url}" placeholder="https://rased-orders.xxxx.workers.dev"></div>
      <div class="field"><label for="s-key">مفتاح البائع (SELLER_KEY)</label><input id="s-key" class="input" dir="ltr" type="password" value="${c.key}"></div>
      <button class="btn primary block" id="s-save">حفظ المفتاح</button>
      <p class="tiny muted" style="margin-top:10px">رقم الجهاز بتاع الأدمن: <code dir="ltr">${deviceId()}</code></p>
      <button class="btn ghost block" id="s-lock" style="margin-top:10px">اقفل اللوحة (خروج)</button>
    </div>`;
  $('#s-save').addEventListener('click', () => {
    localStorage.setItem(URL_STORE, $('#s-url').value.trim());
    sessionStorage.setItem(KEY_STORE, $('#s-key').value.trim());
    shell();
  });
  $('#s-lock').addEventListener('click', () => { sessionStorage.removeItem(UNLOCK_KEY); sessionStorage.removeItem(KEY_STORE); gate(); });
}

function gate(){
  const c = cfg();
  root.innerHTML = `
    <div class="adm-head"><h1>لوحة إدارة رصد برو</h1></div>
    <div class="row-item">
      <p class="s" style="margin-bottom:10px">الصفحة دي لصاحب التطبيق بس. الدخول بمفتاح البائع (SELLER_KEY) اللي متسجل على السيرفر.</p>
      <div class="field"><label for="g-url">عنوان السيرفر (Worker)</label><input id="g-url" class="input" dir="ltr" value="${c.url}" placeholder="https://rased-orders.xxxx.workers.dev"></div>
      <div class="field"><label for="g-key">مفتاح البائع</label><input id="g-key" class="input" dir="ltr" type="password" value=""></div>
      <button class="btn primary block" id="g-go">دخول</button>
      <p class="tiny muted" id="g-msg" style="margin-top:8px"></p>
    </div>`;
  const go = async () => {
    const url = $('#g-url').value.trim();
    const key = $('#g-key').value.trim();
    if (!url || !key){ $('#g-msg').textContent = 'اكتب عنوان السيرفر والمفتاح'; return; }
    $('#g-msg').textContent = 'بيتحقق…';
    try {
      const res = await fetch(url.replace(/\/$/, '') + '/api/admin/orders', { headers: { Authorization: 'Bearer ' + key } });
      if (res.status === 401){ $('#g-msg').textContent = 'المفتاح غلط'; return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false){ $('#g-msg').textContent = data.error || ('فشل (' + res.status + ')'); return; }
      localStorage.setItem(URL_STORE, url);
      sessionStorage.setItem(KEY_STORE, key);
      sessionStorage.setItem(UNLOCK_KEY, '1');
      shell();
    } catch (e){ $('#g-msg').textContent = 'مش قادر أوصل للسيرفر: ' + e.message; }
  };
  $('#g-go').addEventListener('click', go);
  $('#g-key').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}

if (sessionStorage.getItem(UNLOCK_KEY) === '1') shell(); else gate();
