// admin-boot.js — بوّابة نسخة الأدمن: مفتاح البائع لازم قبل ما التطبيق يفتح
const UNLOCK = 'rased-admin-unlocked';
const FAILS = 'rased-admin-fails';
const LOCK_UNTIL = 'rased-admin-lock-until';
const SEEN = 'rased-admin-seen';
const SESSION_MIN = 20;            // الجلسة بتقفل بعد 20 دقيقة بدون استخدام
const KEY_STORE = 'rased-seller-key';
const URL_STORE = 'rased-cloud-url';

function gate(){
  const app = document.getElementById('app');
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
  app.hidden = false;
  const savedUrl = localStorage.getItem(URL_STORE) || '';
  const savedKey = localStorage.getItem(KEY_STORE) || '';
  const remember = localStorage.getItem('rased-remember-key') !== '0';
  app.innerHTML = `
    <div class="appbar"><div class="title">لوحة إدارة رصد برو<div class="sub">لصاحب التطبيق فقط</div></div></div>
    <main>
      <div class="card" style="border-color:var(--warn,#B8862B);background:var(--gold-soft,#FBF3E3)">
        <p class="small" style="font-weight:700;margin-bottom:6px">⚠️ دي بيانات عملاء حقيقية</p>
        <p class="tiny muted">اللوحة فيها أسماء وأرقام موبايلات ناس اشترت. متشاركهاش مع حد، واقفل الجلسة أول ما تخلص شغلك.</p>
      </div>
      <div class="card">
        <p class="small muted" style="margin-bottom:10px">الدخول بمفتاح البائع (SELLER_KEY) المسجل على السيرفر. البيانات بتتحفظ على الجهاز ده لوحده ومفيش حاجة بتتبعت لأي مكان.</p>
        <div class="field"><label for="g-url">عنوان السيرفر (Worker)</label>
          <div style="display:flex;gap:8px">
            <input id="g-url" class="input" dir="ltr" autocomplete="off" placeholder="https://rased-orders.xxxx.workers.dev" value="${savedUrl.replace(/"/g,'&quot;')}" style="flex:1;min-width:0">
            <button class="btn" type="button" id="g-url-paste" aria-label="لصق" style="flex:0 0 auto">لصق</button>
          </div></div>
        <div class="field"><label for="g-key">مفتاح البائع</label>
          <div style="display:flex;gap:8px">
            <input id="g-key" class="input" dir="ltr" type="password" autocomplete="off" value="${savedKey.replace(/"/g,'&quot;')}" style="flex:1;min-width:0">
            <button class="btn" type="button" id="g-eye" aria-label="إظهار المفتاح" aria-pressed="false" style="flex:0 0 auto">إظهار</button>
            <button class="btn" type="button" id="g-key-paste" aria-label="لصق" style="flex:0 0 auto">لصق</button>
          </div></div>
        <label class="row" style="gap:8px;align-items:center;margin:6px 0 12px;font-size:13px;color:var(--ink2)">
          <input type="checkbox" id="g-remember" ${remember ? 'checked' : ''} style="width:20px;height:20px">
          <span>تذكّر البيانات على الجهاز ده</span>
        </label>
        <button class="btn primary block" id="g-go">دخول</button>
        <button class="btn ghost block" id="g-clear" style="margin-top:8px">امسح البيانات المحفوظة</button>
        <p class="tiny muted" id="g-msg" style="margin-top:8px"></p>
      </div>
      <p class="tiny muted" style="text-align:center;margin-top:16px">نسخة الأدمن فيها كل شاشات المعلم + الطلبات والباقات وتوليد الأكواد.</p>
    </main>`;
  // لغة الواجهة على البوّابة كمان
  import('./i18n.js').then(m => { try { m.applyDir(); m.translateTree(app); } catch(e){} }).catch(()=>{});

  const urlEl = document.getElementById('g-url');
  const keyEl = document.getElementById('g-key');
  const remEl = document.getElementById('g-remember');
  const msgEl = document.getElementById('g-msg');

  // حفظ تلقائي مع كل كتابة — مفيش reload بيمسح اللي اتكتب
  const persist = () => {
    try {
      localStorage.setItem(URL_STORE, urlEl.value.trim());
      if (remEl.checked) localStorage.setItem(KEY_STORE, keyEl.value.trim());
      else localStorage.removeItem(KEY_STORE);
      localStorage.setItem('rased-remember-key', remEl.checked ? '1' : '0');
    } catch {}
  };
  urlEl.addEventListener('input', persist);
  keyEl.addEventListener('input', persist);
  remEl.addEventListener('change', persist);
  // أي كتابة قبل ما الصفحة تتقفل كمان
  window.addEventListener('beforeunload', persist);

  const pasteInto = async (el) => {
    try {
      const t = await navigator.clipboard.readText();
      if (t){ el.value = t.trim(); el.dispatchEvent(new Event('input', { bubbles: true })); msgEl.textContent = 'اتلصق'; msgEl.style.color = 'var(--ok, #17794C)'; }
      else { el.focus(); }
    } catch { el.focus(); msgEl.textContent = 'المتصفح مش سامح باللصق — اضغط مطوّل على الخانة واختار لصق'; msgEl.style.color = 'var(--ink2)'; }
  };
  document.getElementById('g-url-paste').addEventListener('click', () => pasteInto(urlEl));
  document.getElementById('g-key-paste').addEventListener('click', () => pasteInto(keyEl));
  document.getElementById('g-eye').addEventListener('click', (e) => {
    const show = keyEl.type === 'password';
    keyEl.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? 'إخفاء' : 'إظهار';
    e.currentTarget.setAttribute('aria-pressed', show ? 'true' : 'false');
  });
  document.getElementById('g-clear').addEventListener('click', () => {
    try { localStorage.removeItem(URL_STORE); localStorage.removeItem(KEY_STORE); } catch {}
    urlEl.value = ''; keyEl.value = '';
    msgEl.textContent = 'اتمسحت البيانات المحفوظة';
    msgEl.style.color = 'var(--ink2)';
  });

  const go = async () => {
    const url = document.getElementById('g-url').value.trim();
    const key = document.getElementById('g-key').value.trim();
    const msg = document.getElementById('g-msg');
    // قفل بعد 5 محاولات غلط لمدة 10 دقايق
    const lockUntil = Number(localStorage.getItem(LOCK_UNTIL) || 0);
    if (lockUntil && Date.now() < lockUntil){
      const mins = Math.ceil((lockUntil - Date.now()) / 60000);
      msg.textContent = `محاولات غلط كتير — استنى ${mins} دقيقة وجرّب تاني.`;
      msg.style.color = 'var(--err)'; return;
    }
    if (!url || !key){ msg.textContent = 'اكتب عنوان السيرفر والمفتاح'; return; }
    msg.textContent = 'بيتحقق…';
    try {
      const res = await fetch(url.replace(/\/$/, '') + '/api/admin/orders', { headers: { Authorization: 'Bearer ' + key } });
      if (res.status === 401){
        const fails = Number(localStorage.getItem(FAILS) || 0) + 1;
        localStorage.setItem(FAILS, String(fails));
        if (fails >= 5){
          localStorage.setItem(LOCK_UNTIL, String(Date.now() + 10 * 60000));
          localStorage.setItem(FAILS, '0');
          msg.textContent = 'المفتاح غلط ٥ مرات — الدخول مقفول ١٠ دقايق.';
        } else {
          msg.textContent = `المفتاح غلط — فاضل ${5 - fails} محاولة قبل ما الدخول يتقفل.`;
        }
        msg.style.color = 'var(--err)'; return;
      }
      localStorage.setItem(FAILS, '0'); localStorage.removeItem(LOCK_UNTIL);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false){ msg.textContent = data.error || ('فشل (' + res.status + ')'); return; }
      localStorage.setItem('rased-admin-mode', '1');
      localStorage.setItem(URL_STORE, url);
      try { if (remEl.checked) localStorage.setItem(KEY_STORE, key); } catch {}
      sessionStorage.setItem(KEY_STORE, key);
      sessionStorage.setItem(UNLOCK, '1');
      sessionStorage.setItem(SEEN, String(Date.now()));
      location.reload();
    } catch (e){
      msg.textContent = 'مش قادر أوصل للسيرفر — اتأكد من عنوان الـ Worker (لازم يبدأ بـ https:// وينتهي بـ workers.dev) ومن إن الإنترنت شغال، وبعدين جرّب تاني.';
      msg.style.color = 'var(--err)';
    }
  };
  document.getElementById('g-go').addEventListener('click', go);
  document.getElementById('g-key').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}

function adminError(msg){
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = `
    <div class="appbar"><div class="title">لوحة الإدارة</div></div>
    <main>
      <div class="card" style="text-align:center">
        <h3 style="margin-bottom:8px">اللوحة محتاجة تحديث</h3>
        <p class="small muted" style="line-height:1.9">حصل تعارض في النسخة المحفوظة على الجهاز. البيانات على السيرفر سليمة — اضغط «حدّث الصفحة».</p>
        <button class="btn primary block" id="ae-reload" style="margin-top:14px">حدّث الصفحة</button>
        <p class="tiny muted" style="margin-top:10px">لو فضلت المشكلة، امسح بيانات الموقع من إعدادات المتصفح وادخل تاني.</p>
      </div>
    </main>`;
  app.querySelector('#ae-reload')?.addEventListener('click', async () => {
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch {}
    location.reload();
  });
  console.error('admin boot error:', msg);
}
window.addEventListener('unhandledrejection', e => { const m = String(e.reason?.message || e.reason || ''); if (/version|indexeddb|database/i.test(m)) adminError(m); });

// الجلسة بتقفل لوحدها بعد 20 دقيقة بدون استخدام
const lastSeen = Number(sessionStorage.getItem(SEEN) || 0);
if (sessionStorage.getItem(UNLOCK) === '1' && lastSeen && (Date.now() - lastSeen) > SESSION_MIN * 60000){
  sessionStorage.removeItem(UNLOCK);
  sessionStorage.removeItem(KEY_STORE);
  sessionStorage.removeItem(SEEN);
}
if (sessionStorage.getItem(UNLOCK) === '1'){
  const touch = () => { try { sessionStorage.setItem(SEEN, String(Date.now())); } catch {} };
  ['click', 'keydown', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, touch, { passive: true }));
  setInterval(() => {
    const seen = Number(sessionStorage.getItem(SEEN) || 0);
    if (seen && Date.now() - seen > SESSION_MIN * 60000){
      sessionStorage.removeItem(UNLOCK); sessionStorage.removeItem(KEY_STORE); sessionStorage.removeItem(SEEN);
      location.reload();
    }
  }, 60000);
  import('./app.js').catch(e => adminError(e.message));
} else gate();
