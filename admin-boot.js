// admin-boot.js — بوّابة نسخة الأدمن: مفتاح البائع لازم قبل ما التطبيق يفتح
const UNLOCK = 'rased-admin-unlocked';
const KEY_STORE = 'rased-seller-key';
const URL_STORE = 'rased-cloud-url';

function gate(){
  const app = document.getElementById('app');
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
  app.hidden = false;
  app.innerHTML = `
    <div class="appbar"><div class="title">لوحة إدارة رصد برو<div class="sub">لصاحب التطبيق فقط</div></div></div>
    <main>
      <div class="card">
        <p class="small muted" style="margin-bottom:10px">الدخول بمفتاح البائع (SELLER_KEY) المسجل على السيرفر. من غير المفتاح مفيش وصول للطلبات ولا البيانات.</p>
        <div class="field"><label for="g-url">عنوان السيرفر (Worker)</label>
          <input id="g-url" class="input" dir="ltr" placeholder="https://rased-orders.xxxx.workers.dev" value="${localStorage.getItem(URL_STORE) || ''}"></div>
        <div class="field"><label for="g-key">مفتاح البائع</label>
          <input id="g-key" class="input" dir="ltr" type="password"></div>
        <button class="btn primary block" id="g-go">دخول</button>
        <p class="tiny muted" id="g-msg" style="margin-top:8px"></p>
      </div>
      <p class="tiny muted" style="text-align:center;margin-top:16px">نسخة الأدمن فيها كل شاشات المعلم + الطلبات والباقات وتوليد الأكواد.</p>
    </main>`;
  // لغة الواجهة على البوّابة كمان
  import('./i18n.js').then(m => { try { m.applyDir(); m.translateTree(app); } catch(e){} }).catch(()=>{});

  const go = async () => {
    const url = document.getElementById('g-url').value.trim();
    const key = document.getElementById('g-key').value.trim();
    const msg = document.getElementById('g-msg');
    if (!url || !key){ msg.textContent = 'اكتب عنوان السيرفر والمفتاح'; return; }
    msg.textContent = 'بيتحقق…';
    try {
      const res = await fetch(url.replace(/\/$/, '') + '/api/admin/orders', { headers: { Authorization: 'Bearer ' + key } });
      if (res.status === 401){ msg.textContent = 'المفتاح غلط — راجع مفتاح البائع (SELLER_KEY) وجرّب تاني.'; msg.style.color = 'var(--err)'; return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false){ msg.textContent = data.error || ('فشل (' + res.status + ')'); return; }
      localStorage.setItem('rased-admin-mode', '1');
      localStorage.setItem(URL_STORE, url);
      sessionStorage.setItem(KEY_STORE, key);
      sessionStorage.setItem(UNLOCK, '1');
      location.reload();
    } catch (e){
      msg.textContent = 'مش قادر أوصل للسيرفر — اتأكد من عنوان الـ Worker (لازم يبدأ بـ https:// وينتهي بـ workers.dev) ومن إن الإنترنت شغال، وبعدين جرّب تاني.';
      msg.style.color = 'var(--err)';
    }
  };
  document.getElementById('g-go').addEventListener('click', go);
  document.getElementById('g-key').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}

if (sessionStorage.getItem(UNLOCK) === '1') import('./app.js').catch(e => { document.getElementById('app').innerHTML = '<p style="padding:20px">خطأ: ' + e.message + '</p>'; });
else gate();
