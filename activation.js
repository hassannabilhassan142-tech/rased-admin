// activation.js — نظام أكواد التفعيل
// الكود الجديد: RSD2-XXXX-XXXX-XX  (يتحقق منه أوفلاين بدون إنترنت)
// الكود القديم: RSD-XXXX-XXXX      (بيتقبل ويتحول لكود جديد، عشان حق اللي دفع ما يروحش)
import { db, getSettings, saveSettings } from './db.js';
import { FEATURE_TIER, FREE_FEATURES as FREE_TIER_FEATURES, TIER_RANK, TRIAL_DAYS, TRIAL_FEATURES } from './pricing.js';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // Crockford base32 (من غير I,L,O,U)
const SECRET = 'rased::v2::activation::2026::teal-gold';
const TERM_BASE_YEAR = 2026;
const TERM_DAYS = 210;           // مدة الترم
const LEGACY_ISSUER = 'legacy';

const enc = new TextEncoder();

function toBase32(bits, chars){
  let out = '';
  let buf = 0, bitsLeft = 0;
  for (let i = 0; i < chars; i++) {
    const take = 5;
    buf = (buf << take) | (bits >>> (bitsLeft));
    bitsLeft -= take;
    out += ALPHABET[buf & 31];
  }
  return out;
}

/** 40 بت → 8 حروف */
function encodePayload({ term, days, serial }){
  let bits = '';
  bits += term.toString(2).padStart(6, '0');
  bits += days.toString(2).padStart(14, '0');
  bits += serial.toString(2).padStart(20, '0');
  let out = '';
  for (let i = 0; i < 8; i++) out += ALPHABET[parseInt(bits.slice(i * 5, i * 5 + 5), 2)];
  return out;
}

function decodePayload(str){
  let bits = '';
  for (const ch of str) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    bits += v.toString(2).padStart(5, '0');
  }
  if (bits.length !== 40) return null;
  return {
    term: parseInt(bits.slice(0, 6), 2),
    days: parseInt(bits.slice(6, 20), 2),
    serial: parseInt(bits.slice(20, 40), 2)
  };
}

async function hmac(text){
  const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return new Uint8Array(sig);
}

const DEVICE_KEY = 'rased-device-id';
const DEMO_KEY = 'rased-demo-mode';

/** وضع العرض (?demo=1): بيفتح كل الميزات للعرض بس، وبينتهي مع إغلاق التاب */
export function isDemoMode(){
  try { return sessionStorage.getItem(DEMO_KEY) === '1'; } catch { return false; }
}
export function setDemoMode(){ try { sessionStorage.setItem(DEMO_KEY, '1'); } catch {} }

/** رقم الجهاز: ثابت على الجهاز، بيتولد مرة واحدة ويفضل في التخزين المحلي */
export function deviceId(){
  let v = null;
  try { v = localStorage.getItem(DEVICE_KEY); } catch {}
  if (v && /^[A-Z0-9]{8,12}$/.test(v)) return v;
  const buf = new Uint8Array(8);
  crypto.getRandomValues(buf);
  v = Array.from(buf).map(b => ALPHABET[b % 32]).join('').slice(0, 8);
  try { localStorage.setItem(DEVICE_KEY, v); } catch {}
  return v;
}

/** بصمة قصيرة من رقم الجهاز — بتتحط جوه الكود عشان الرسالة تبقى واضحة */
export function deviceTag(device){
  const d = String(device || '').toUpperCase();
  let h = 2166136261;
  for (const ch of d){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const v = h >>> 0;
  return ALPHABET[v % 32] + ALPHABET[(v >>> 5) % 32];
}

async function checksum(payload, tier = 'B', device = ''){
  const mac = await hmac(`v2|${tier}|${payload}|${device || ''}`);
  // أول 10 بت من الـHMAC
  const v = ((mac[0] << 8) | mac[1]) >>> 6;
  return ALPHABET[(v >> 5) & 31] + ALPHABET[v & 31];
}

export function formatCode(n){
  if (n.length === 17) return `RSD2-${n.charAt(4)}-${n.slice(5, 9)}-${n.slice(9, 13)}-${n.slice(13, 15)}-${n.slice(15)}`;
  return `RSD2-${n.charAt(4)}-${n.slice(5, 9)}-${n.slice(9, 13)}-${n.slice(13)}`;
}

export function normalize(code){
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function looksLegacy(code){
  const n = normalize(code);
  return /^RSD[A-Z0-9]{8}$/.test(n) && !n.startsWith('RSD2');
}

export function looksNew(code){
  const n = normalize(code);
  return /^RSD2[BPS][A-Z0-9]{10}$/.test(n) || /^RSD2[BPS][A-Z0-9]{12}$/.test(n);
}

function tierOf(n){
  const t = n.charAt(4);
  return ['B', 'P', 'S'].includes(t) ? t : 'B';
}

/** يبني كود جديد — يستخدمه صاحب التطبيق عند البيع */
export async function mintCode({ term = currentTermIndex(), days = daysSinceBase(), serial, tier = 'B', device = '' } = {}){
  const t = ['B', 'P', 'S'].includes(tier) ? tier : 'B';
  const s = serial ?? Math.floor(Math.random() * (2 ** 20));
  const payload = encodePayload({ term, days, serial: s });
  const dev = String(device || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (dev){
    const sum = await checksum(payload, t, dev);
    return `RSD2-${t}-${payload.slice(0, 4)}-${payload.slice(4, 8)}-${deviceTag(dev)}-${sum}`;
  }
  const sum = await checksum(payload, t);
  return `RSD2-${t}-${payload.slice(0, 4)}-${payload.slice(4, 8)}-${sum}`;
}

export function currentTermIndex(d = new Date()){
  const m = d.getMonth();
  const schoolYearStart = m >= 8 ? d.getFullYear() : d.getFullYear() - 1;   // العام الدراسي يبدأ سبتمبر
  const half = (m >= 8 || m === 0) ? 0 : 1;                                  // سبتمبر–يناير ترم أول
  return Math.max(0, Math.min(63, (schoolYearStart - TERM_BASE_YEAR) * 2 + half));
}

/** عدد الأيام من 1 يناير 2026 (تشفير التاريخ) */
function daysSinceBase(d = new Date()){
  const base = Date.UTC(TERM_BASE_YEAR, 0, 1);
  return Math.max(0, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - base) / 86400000));
}

/** آخر يوم في الترم: الترم الأول بينتهي ٣١ يناير، والتاني ٣٠ يونيو */
export function termEnd(termIdx){
  const year = TERM_BASE_YEAR + Math.floor(termIdx / 2);
  const half = termIdx % 2;
  return half === 0 ? new Date(year + 1, 0, 31) : new Date(year + 1, 5, 30);
}

/** باقي كام يوم في الترم (الكود بيخلص بآخر الترم) */
/** تاريخ محلي بصيغة YYYY-MM-DD (بدون تحويل UTC) */
function localISO(d){
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function daysLeftInTerm(termIdx, d = new Date()){
  const end = termEnd(termIdx);
  const ms = end.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.ceil(ms / 86400000));
}

export function termLabel(termIdx){
  const year = TERM_BASE_YEAR + Math.floor(termIdx / 2);
  const half = termIdx % 2 === 0 ? 'الترم الأول' : 'الترم الثاني';
  return `${half} ${year}/${year + 1}`;
}

/** التحقق من كود جديد (أوفلاين) */
export async function verifyNewCode(code, d = new Date()){
  const n = normalize(code);
  if (!looksNew(n)) return { ok: false, reason: 'شكل الكود مش صح' };
  const tier = tierOf(n);
  const body = n.slice(5);                 // 10 حروف (كود قديم) أو 12 (كود مربوط بجهاز)
  const payload = body.slice(0, 8);
  const bound = body.length === 12;
  const tag = bound ? body.slice(8, 10) : '';
  const sum = body.slice(bound ? 10 : 8);
  if (bound){
    const mine = deviceId();
    if (tag !== deviceTag(mine)) return {
      ok: false, deviceMismatch: true, tier,
      reason: 'الكود ده متسجل على جهاز تاني — كل كود بيفتح جهاز واحد بس. ابعت «رقم الجهاز» اللي ظاهر في شاشة التفعيل وهنبعتلك كود بديل.'
    };
    const expectBound = await checksum(payload, tier, mine);
    if (sum !== expectBound) return { ok: false, reason: 'الكود مش صح — راجع اللي وصلك' };
  } else {
    const expect = await checksum(payload, tier);
    if (sum !== expect) return { ok: false, reason: 'الكود مش صح — راجع اللي وصلك' };
  }
  const p = decodePayload(payload);
  if (!p) return { ok: false, reason: 'الكود مش صح' };
  // الكود صالح لترم واحد وبينتهي بانتهاء الترم (مش دايم ولا شهري)
  const expiry = termEnd(p.term);
  const left = daysLeftInTerm(p.term, d);
  if (d > expiry) return {
    ok: false, expired: true, tier, term: p.term, termLabel: termLabel(p.term),
    reason: `الكود انتهى مع نهاية ${termLabel(p.term)} — جدّد الكود عشان تكمّل`
  };
  return {
    ok: true, tier, term: p.term, termLabel: termLabel(p.term), serial: p.serial,
    expires: localISO(expiry), daysLeft: left
  };
}

/** تحويل كود قديم لكود جديد ثابت (نفس الكود القديم → نفس الكود الجديد دايمًا) */
export async function convertLegacyCode(oldCode){
  const n = normalize(oldCode);
  const mac = await hmac(LEGACY_ISSUER + '|' + n);
  const serial = ((mac[0] << 12) | (mac[1] << 4) | (mac[2] >> 4)) & 0xFFFFF;
  const term = currentTermIndex();
  const payload = encodePayload({ term, days: daysSinceBase(), serial });
  const tier = 'B';
  const sum = await checksum(payload, tier);
  return { code: `RSD2-${tier}-${payload.slice(0, 4)}-${payload.slice(4, 8)}-${sum}`, term, serial, tier };
}

/** حالة التفعيل الحالية */
export async function getActivation(){
  if (isDemoMode()) return { active: true, tier: 'S', demo: true, termLabel: 'وضع العرض', daysLeft: null, source: 'demo' };
  const s = await getSettings();
  if (!s.activation?.code) return { active: false };
  // تفعيل بطلب من السيرفر: الإيصال متحقق منه وقت الاستلام، وهنا بنتأكد من الترم والجهاز
  if (s.activation.source === 'order' || s.activation.source === 'bundle'){
    const end = s.activation.payload?.end ? new Date(s.activation.payload.end) : null;
    const sameDevice = !s.activation.device || s.activation.device === deviceId();
    if (end && end > new Date() && sameDevice){
      return { active: true, tier: s.activation.tier || 'B', term: s.activation.payload.term,
        expires: s.activation.payload.end, daysLeft: Math.max(0, Math.ceil((end - new Date()) / 864e5)),
        code: s.activation.code, source: s.activation.source, activatedAt: s.activation.activatedAt };
    }
    return { active: false, expired: !!end && end <= new Date(), deviceMismatch: !sameDevice };
  }
  const res = await verifyNewCode(s.activation.code);
  return { active: !!res.ok, ...res, code: s.activation.code, source: s.activation.source, activatedAt: s.activation.activatedAt };
}

/**
 * تفعيل بكود (جديد أو قديم).
 * الكود القديم بيتقبل لو شكله صح، ويتحول لكود جديد بيتحفظ على الجهاز.
 */
export async function activate(rawCode){
  const n = normalize(rawCode);
  if (!n) return { ok: false, reason: 'اكتب الكود' };

  if (looksNew(n)) {
    const res = await verifyNewCode(n);
    if (!res.ok) return res;
    await saveSettings({ activation: { code: formatCode(n), tier: res.tier, source: 'new', device: deviceId(), activatedAt: new Date().toISOString() } });
    return res;
  }

  if (looksLegacy(n)) {
    const { code } = await convertLegacyCode(n);
    const res = await verifyNewCode(code);
    await saveSettings({ activation: { code, tier: 'B', source: 'legacy', legacyCode: n, device: deviceId(), activatedAt: new Date().toISOString() } });
    return { ...res, convertedFrom: n };
  }

  return { ok: false, reason: 'الكود مش بصيغة رصد (RSD2-B-XXXX-XXXX-XX) ولا القديمة (RSD-XXXX-XXXX)' };
}

export async function deactivate(){
  const s = await getSettings();
  const { activation, ...rest } = s;
  const { db } = await import('./db.js');
  await db.put('settings', { ...rest, k: 'app' });   // كتابة مباشرة: بتشيل التفعيل فعلاً
  return true;
}

export const FREE_FEATURES = FREE_TIER_FEATURES;

/** حالة التجربة: أسبوعين من أول تشغيل، والرصد بس */
export async function trialInfo(){
  const s = await getSettings();
  const started = s.trialStartedAt || s.createdAt || s.firstRunAt || '';
  if (!started) return { active: true, daysLeft: TRIAL_DAYS, started: '' };
  const start = new Date(started);
  const elapsed = Math.floor((Date.now() - start.getTime()) / 86400000);
  const left = Math.max(0, TRIAL_DAYS - elapsed);
  return { active: left > 0, daysLeft: left, started };
}

/** يسجل بداية التجربة أول مرة (مرة واحدة بس) */
export async function ensureTrialStarted(){
  const s = await getSettings();
  if (!s.trialStartedAt) {
    await saveSettings({ trialStartedAt: s.createdAt || new Date().toISOString() });
  }
}

/** هل الميزة دي مفتوحة دلوقتي؟ (كود مفعّل → حسب المستوى · من غير كود → الرصد في التجربة بس) */
export async function featureAllowed(feature){
  if (FREE_FEATURES.includes(feature)) return true;
  if (isDemoMode()) return true;      // وضع العرض: كل حاجة مفتوحة
  const a = await getActivation();
  if (a.active) {
    const need = FEATURE_TIER[feature];
    if (!need) return true;                                // أي كود مفتوح بيفتح الأساسيات
    return (TIER_RANK[a.tier] || 1) >= (TIER_RANK[need] || 1);
  }
  // مفيش كود: التجربة بتفتح الرصد بس
  const t = await trialInfo();
  return t.active && TRIAL_FEATURES.includes(feature);
}

/** تفاصيل مفيدة للشاشات المقفولة */
export async function accessInfo(){
  const a = await getActivation();
  const t = await trialInfo();
  return { active: !!a.active, tier: a.tier || null, termLabel: a.termLabel || '', daysLeft: a.daysLeft ?? null, trial: t };
}

/** مستوى التفعيل الحالي: 'B' | 'P' | 'S' | null */
export async function currentTier(){
  const a = await getActivation();
  return a.active ? (a.tier || 'B') : null;
}
