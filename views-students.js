// views-students.js — إدارة طلاب الفصل: إضافة، تعديل، حذف، لصق قايمة، استيراد ملف
import { db } from './db.js';
import { state, loadClass, invalidate } from './store.js';
import { escapeHtml, toast, modal, confirmDialog, promptDialog, pickFile, readTextFile, sortArabic, flashSaved } from './util.js';
import { speechSupported, listenOnce, parseSpokenEntry } from './voice.js';
import { icon } from './icons.js';

function parseNames(text){
  return String(text || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*\d+\s*[).\-–]\s*/, '').trim())   // يشيل ترقيم في أول السطر
    .filter(Boolean);
}

export async function renderStudentsView(root, classId){
  const data = await loadClass(classId, { force: true });
  if (!data) { root.innerHTML = '<div class="empty">الفصل مش موجود</div>'; return; }
  const { cls, students } = data;

  root.innerHTML = `
    <div class="appbar">
      <button class="iconbtn" data-nav="#/class/${cls.id}" aria-label="رجوع">›</button>
      <div class="title">${escapeHtml(cls.name)}<div class="sub">${students.length} طالب</div></div>
    </div>
    <main>
      <div class="btnrow" style="margin-bottom:14px">
        <button class="btn primary" id="add-one">＋ طالب جديد</button>
        <button class="btn" id="stu-mic" aria-label="إضافة طالب بالصوت">${icon('mic', 18)} بالصوت</button>
        <button class="btn" id="paste-list">لصق قايمة أسماء</button>
        <button class="btn" id="import-file">استيراد ملف</button>
      </div>
      <div id="stu-list" class="list"></div>
    </main>`;

  const list = root.querySelector('#stu-list');
  const draw = () => {
    if (!students.length) {
      list.innerHTML = `<div class="empty"><div class="big">${icon('users',34)}</div><p>مفيش طلاب لسه. أسهل طريقة: «لصق قايمة أسماء» وحط كل اسم في سطر.</p></div>`;
      return;
    }
    list.innerHTML = students.map((s, i) => `
      <div class="item" data-id="${s.id}">
        <div class="avatar">${i + 1}</div>
        <div class="meta"><div class="t">${escapeHtml(s.name)}</div>
          <div class="s">${s.seat ? 'رقم الجلوس ' + escapeHtml(String(s.seat)) : 'بدون رقم جلوس'}</div></div>
        <button class="btn sm ghost" data-act="edit">تعديل</button>
        <button class="btn sm danger" data-act="del">حذف</button>
      </div>`).join('');
  };
  draw();

  root.querySelector('#stu-mic')?.addEventListener('click', () => {
    if (!speechSupported()) { toast('المتصفح ده مش بيدعم الإدخال بالصوت. اكتب الاسم عادي.', 'err'); return; }
    toast('اتكلم: اسم الطالب');
    listenOnce({
      onPartial: t => toast('بيسجل: ' + t),
      onResult: async t => {
        const parsed = parseSpokenEntry(t);
        let draftName = (parsed.name || t || '').trim();
        if (!draftName) { toast('مسمعتش اسم واضح', 'err'); return; }
        const res = await modal({
          title: 'تأكيد الاسم',
          body: `<p class="small muted">سمعت: «${escapeHtml(t)}»</p>
                 <div class="field"><label for="v-name">اسم الطالب</label><input id="v-name" class="input" value="${escapeHtml(draftName)}"></div>`,
          actions: [{ label: 'إلغاء', value: null }, { label: 'ضيف الطالب', value: 'ok', primary: true }],
          onMount(back){ const el = back.querySelector('#v-name'); el?.addEventListener('input', () => { draftName = el.value; }); }
        });
        if (res !== 'ok') return;
        const nm = String(draftName || '').trim();
        if (!nm) { toast('الاسم فاضي', 'err'); return; }
        await addStudents(classId, [nm], students.length);
        toast('اتضاف: ' + nm, 'ok');
        await refresh(root, classId);
      },
      onError: e => toast(e === 'not-allowed' ? 'لازم تسمح للميكروفون من إعدادات المتصفح' : 'مسمعتش بوضوح — جرّب تاني', 'err')
    });
  });

  root.querySelector('#add-one').addEventListener('click', async () => {
    const name = await promptDialog({ title: 'طالب جديد', label: 'اسم الطالب', placeholder: 'الاسم بالكامل' });
    if (!name || !name.trim()) return;
    await addStudents(classId, [name.trim()], students.length);
    await refresh(root, classId);
  });

  root.querySelector('#paste-list').addEventListener('click', async () => {
    let text = '';
    const res = await modal({
      title: 'لصق قايمة أسماء',
      body: `<p class="small muted" style="margin-bottom:10px">حط كل اسم في سطر لوحده. أي ترقيم في أول السطر بيتشال لوحده.</p>
             <textarea id="paste-ta" class="input" placeholder="محمد أحمد&#10;سارة محمود&#10;..."></textarea>`,
      actions: [{ label: 'إلغاء', value: null }, { label: 'ضيف الأسماء', value: 'ok', primary: true }],
      onMount(back){ const ta = back.querySelector('#paste-ta'); ta.addEventListener('input', () => { text = ta.value; }); setTimeout(() => ta.focus(), 80); }
    });
    if (res !== 'ok') return;
    const names = parseNames(text);
    if (!names.length) { toast('مفيش أسماء في النص', 'err'); return; }
    await addStudents(classId, names, students.length);
    toast(`اتضاف ${names.length} طالب`, 'ok');
    await refresh(root, classId);
  });

  root.querySelector('#import-file').addEventListener('click', async () => {
    const file = await pickFile({ accept: '.txt,.csv,text/plain,text/csv' });
    if (!file) return;
    const text = await readTextFile(file);
    // CSV: أول عمود هو الاسم، والتاني (لو موجود) رقم الجلوس
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    const names = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;]/).map(p => p.trim().replace(/^"|"$/g, ''));
      const nm = parts.find(p => p && !/^\d+$/.test(p));
      if (nm && !/^(الاسم|name|اسم الطالب)$/i.test(nm)) names.push(nm);
    }
    if (!names.length) { toast('ملفيش أسماء واضحة في الملف', 'err'); return; }
    await addStudents(classId, names, students.length);
    toast(`اتضاف ${names.length} طالب من الملف`, 'ok');
    await refresh(root, classId);
  });

  list.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const item = btn.closest('.item');
    const id = item.dataset.id;
    const st = students.find(s => s.id === id);
    if (!st) return;
    if (btn.dataset.act === 'edit') {
      const name = await promptDialog({ title: 'تعديل الاسم', label: 'اسم الطالب', value: st.name });
      if (name === null || !name.trim()) return;
      await db.put('students', { ...st, name: name.trim() });
      flashSaved();
      await refresh(root, classId);
    }
    if (btn.dataset.act === 'del') {
      const ok = await confirmDialog({ title: `حذف ${st.name}؟`, body: 'هيتشال الطالب وكل درجاته وحضوره. مفيش رجوع.', ok: 'احذف', danger: true });
      if (!ok) return;
      const grades = await db.byIndex('grades', 'sid', st.id);
      await db.bulkDelete('grades', grades.map(g => g.id));
      const att = (await db.byIndex('attendance', 'classId', classId)).filter(a => a.studentId === st.id);
      await db.bulkDelete('attendance', att.map(a => a.id));
      await db.del('students', st.id);
      flashSaved();
      toast('الطالب اتحذف');
      await refresh(root, classId);
    }
  });
}

async function addStudents(classId, names, startOrder){
  const rows = names.map((name, i) => ({
    id: 'st-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    classId, name, order: startOrder + i, createdAt: Date.now()
  }));
  await db.bulkPut('students', rows);
  invalidate(classId);
  flashSaved();
}

async function refresh(root, classId){
  invalidate(classId);
  await renderStudentsView(root, classId);
}
