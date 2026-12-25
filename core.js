/* ===========================================================
   ساحلي — النواة: التخزين، التوجيه، الأغلفة، التنبيهات
   =========================================================== */
'use strict';

/* ---------- الوضع الليلي / النهاري ---------- */
const THEME_KEY = 'sahely_theme';
function currentTheme() { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } }
function applyTheme(v) {
  const t = v === 'dark' ? 'dark' : 'light';
  try { document.documentElement.setAttribute('data-theme', t); localStorage.setItem(THEME_KEY, t); } catch (e) {}
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'dark' ? '#0a1315' : '#08333c');
}
applyTheme(currentTheme());

const APP = document.getElementById('app');
const DAY = 86400000;

/* ---------- أدوات ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR_NUMS = '٠١٢٣٤٥٦٧٨٩';
const toAr = (v) => String(v == null ? '' : v).replace(/[0-9]/g, (d) => AR_NUMS[+d]);
const EN_ON = () => (typeof isEN === 'function' && isEN());
const fmt = (n) => EN_ON() ? Number(n || 0).toLocaleString('en-US') : toAr(Number(n || 0).toLocaleString('en-US')).replace(/,/g, '\u066C');
/* أرقام الفلوس: كسور بس لما تكون موجودة فعلًا — عمرها ما تطلع .00 */
const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
const fmtNum = (n) => {
  const v = r2(n);
  const frac = Math.abs(v - Math.round(v)) > 0.004;
  const s = v.toLocaleString('en-US', { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 });
  return EN_ON() ? s : toAr(s).replace(/,/g, '\u066C');
};
const money = (n) => fmtNum(n) + (EN_ON() ? ' EGP' : ' ج.م');

/* مبلغ بإشارة: الإشارة قبل الرقم وبمسافة (عشان تطلع على يمينه في العربي)،
   والناقص بعلامة − الحقيقية. الصفر رمادي من غير إشارة. */
const amt = (v, dir, tone, bare) => {
  const n = Math.round(Number(v) || 0);
  const sg = n === 0 ? '' : (dir === 'in' ? '+' : dir === 'out' ? '−' : '');
  const col = n === 0 ? 'var(--muted)'
    : (tone || (dir === 'in' ? 'var(--m-in)' : dir === 'out' ? 'var(--m-out)' : dir === 'hold' ? 'var(--m-hold)' : 'inherit'));
  return '<span style="color:' + col + ';white-space:nowrap">' + (sg ? sg + '&nbsp;' : '') + (bare ? fmtNum(n) : money(n)) + '</span>';
};
const dateArrow = () => (typeof isEN === 'function' && isEN() ? '→' : '←');
const uid = (p) => (p || 'id') + '-' + Math.random().toString(36).slice(2, 8);
const isoDate = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => isoDate(Date.now());
const addDays = (iso, n) => isoDate(new Date(iso + 'T12:00:00').getTime() + n * DAY);
const nightsBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DAY);
const weekdayOf = (iso) => new Date(iso + 'T12:00:00').getDay();
const DFar = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
const DFen = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const DF = { format: (d) => (EN_ON() ? DFen : DFar).format(d) };
const DFshortAr = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' });
const DFshortEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const DFshort = { format: (d) => (EN_ON() ? DFshortEn : DFshortAr).format(d) };
const fmtMonthYear = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  try { return new Intl.DateTimeFormat(EN_ON() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }).format(d); } catch (e) { return isoDate(d); }
};
const DFyAr = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const DFyEn = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const DFysAr = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });
const DFysEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sameYear = (d) => d.getFullYear() === new Date().getFullYear();
/* السنة بتظهر بس لما التاريخ مش في السنة الحالية */
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  if (sameYear(d)) return DF.format(d);
  return (EN_ON() ? DFyEn : DFyAr).format(d);
};
const fmtDateShort = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  if (sameYear(d)) return DFshort.format(d);
  return (EN_ON() ? DFysEn : DFysAr).format(d);
};
/* ترتيب التنبيهات: رقمي دايمًا، عشان أي صيغة تاريخ مختلفة ما تقلبش الترتيب */
const nfTs = (x) => { const t = Date.parse(x); return isNaN(t) ? 0 : t; };
const fmtTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const tz = (typeof CONFIG !== 'undefined' && CONFIG.POLICY) ? CONFIG.POLICY.TZ : 'Africa/Cairo';
  const arLbl = (typeof CONFIG !== 'undefined' && CONFIG.POLICY) ? CONFIG.POLICY.TZ_LABEL : 'بتوقيت مصر';
  const loc = EN_ON() ? 'en-GB' : 'ar-EG';
  const lbl = EN_ON() ? 'Cairo time' : arLbl;
  const opts = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  try {
    return new Intl.DateTimeFormat(loc, Object.assign({ timeZone: tz }, opts)).format(d) + (EN_ON() ? ', ' : ' ') + lbl;
  } catch (e) {
    return new Intl.DateTimeFormat(loc, opts).format(d) + (EN_ON() ? ', ' : ' ') + lbl;
  }
};

/* ---------- التخزين ---------- */
const KEY = 'sahely_demo_v1';
let DB;

function loadDB() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.version === 20) return d;
    }
  } catch (e) { /* ignore */ }
  return seedData();
}
function saveDB() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast('تعذر الحفظ على الجهاز'); }
}
/* تحويل الأرقام العربية/الفارسية لاتينية عشان الحقول والتحقق */
function toLatinDigits(v) {
  return String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

/* ---------- حقل تاريخ عربي (يوم/شهر/سنة) والقيمة تتخزن ISO ---------- */
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const EN_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthNames = () => (EN_ON() ? EN_MONTHS : AR_MONTHS);
function dateField(id, iso, extraAttr) {
  const v = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? iso : '';
  const parts = v ? v.split('-') : ['', '', ''];
  const y = parts[0], m = parts[1] ? String(Number(parts[1])) : '', d = parts[2] ? String(Number(parts[2])) : '';
  const nowY = new Date().getFullYear();
  const years = [nowY, nowY + 1, nowY + 2];
  const opt = (val, sel, label) => '<option value="' + val + '"' + (String(val) === String(sel) ? ' selected' : '') + '>' + label + '</option>';
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const selBase = 'min-width:0;padding:9px 2px;border:1px solid var(--line);border-radius:10px;background:var(--card);font:inherit;font-size:13px;text-align:center;text-align-last:center';
  const selD = selBase + ';flex:0 0 62px';
  const selM = selBase + ';flex:1 1 auto;min-width:104px';
  const selY = selBase + ';flex:0 0 92px';
  return '<div class="dfield" data-dfield="' + id + '" style="display:flex;gap:5px;direction:' + ((typeof isEN === 'function' && isEN()) ? 'ltr' : 'rtl') + '">'
    + '<select data-part="d" aria-label="يوم" style="' + selD + '">' + opt('', d, 'يوم') + days.map((x) => opt(x, d, toAr(x))).join('') + '</select>'
    + '<select data-part="m" aria-label="شهر" style="' + selM + '">' + opt('', m, 'شهر') + monthNames().map((n, i) => opt(i + 1, m, n)).join('') + '</select>'
    + '<select data-part="y" aria-label="سنة" style="' + selY + '">' + opt('', y, 'سنة') + years.map((x) => opt(x, y, toAr(x))).join('') + '</select>'
    + '<input type="hidden" id="' + id + '" value="' + v + '"' + (extraAttr ? ' ' + extraAttr : '') + '>'
    + '</div>';
}
/* ضبط خانة تاريخ (ثلاث قوائم) من قيمة ISO — بنستخدمها لما التقويم يختار */
function dfieldSet(id, iso) {
  const box = document.querySelector('[data-dfield="' + id + '"]');
  if (!box) return;
  const v = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? String(iso) : '';
  const parts = v ? v.split('-') : ['', '', ''];
  const set = (part, val) => {
    const sel = box.querySelector('[data-part="' + part + '"]');
    if (sel) sel.value = val === '' ? '' : String(Number(val));
  };
  set('y', parts[0]); set('m', parts[1]); set('d', parts[2]);
  const hid = box.querySelector('input[type="hidden"]');
  if (hid) hid.value = v;
}

document.addEventListener('change', function (e) {
  const s = e.target && e.target.closest ? e.target.closest('[data-dfield] select') : null;
  if (!s) return;
  const box = s.closest('[data-dfield]');
  const dv = box.querySelector('[data-part="d"]').value;
  const mv = box.querySelector('[data-part="m"]').value;
  const yv = box.querySelector('[data-part="y"]').value;
  const hid = box.querySelector('input[type="hidden"]');
  let iso = '';
  if (dv && mv && yv) {
    const cand = yv + '-' + String(mv).padStart(2, '0') + '-' + String(dv).padStart(2, '0');
    const dt = new Date(cand + 'T00:00:00');
    const ok = dt.getFullYear() === Number(yv) && dt.getMonth() + 1 === Number(mv) && dt.getDate() === Number(dv);
    const past = cand < today();
    if (ok && !past) iso = cand;
  }
  hid.value = iso;
  box.style.outline = (dv && mv && yv && !iso) ? '2px solid var(--danger)' : 'none';
  box.style.borderRadius = '12px';
  hid.dispatchEvent(new Event('change', { bubbles: true }));
  hid.dispatchEvent(new Event('input', { bubbles: true }));
});

function resetDB() {
  DB = seedData();
  saveDB();
  go('#/home');
  toast('تم تصفير البيانات التجريبية');
}

/* ---------- استعلامات ---------- */
const prop = (id) => DB.properties.find((p) => p.id === id);
const user = (id) => DB.users.find((u) => u.id === id);
const booking = (id) => DB.bookings.find((b) => b.id === id);
const me = () => (DB.session ? user(DB.session.userId) : null);
const isOwner = () => !!me() && me().role === 'owner';
const isAdmin = () => !!me() && me().role === 'admin';
/* البيانات اللي تتعرّض للواجهة: من غير رقم تليفون ولا إيميل ولا رقم قومي */
const publicUser = (u) => (u ? { id: u.id, name: u.name, role: u.role, since: u.since, verified: u.verified } : null);
const ownerProps = (uid2) => DB.properties.filter((p) => p.ownerId === uid2);
const myBookings = () => DB.bookings.filter((b) => b.tenantId === (me() ? me().id : ''));

function pushNotif(toUserId, text) {
  DB.notifs.unshift({ id: uid('n'), to: toUserId, text, at: new Date().toISOString(), read: false, local: true });
  saveDB();
}
function notifsFor(userId) {
  return DB.notifs.filter((n) => n.to === userId);
}
function unreadCount() {
  const u = me();
  return u ? notifsFor(u.id).filter((n) => !n.read).length : 0;
}

/* ---------- حالات الحجز ---------- */
const STATES = {
  awaiting_owner: { label: 'بانتظار تأكيد المالك', tone: 'warn' },
  confirmed: { label: 'مؤكد — بانتظار التسليم', tone: 'ok' },
  handed_over: { label: 'تم التسليم — بانتظار تأكيد الاستلام', tone: 'info' },
  completed: { label: 'مكتمل', tone: 'ok' },
  cancelled_tenant: { label: 'ملغي بواسطة المستأجر', tone: 'muted' },
  cancelled_owner: { label: 'ملغي بواسطة المالك', tone: 'danger' },
  declined: { label: 'مرفوض من المالك', tone: 'danger' },
  cancelled_timeout: { label: 'ملغي — المالك ما أكدش خلال ٢٤ ساعة', tone: 'danger' },
  cancelled_late_payment: { label: 'ملغي — مرحلة سداد لم تُدفَع في موعدها', tone: 'danger' }
};
const stateOf = (b) => STATES[b.state] || { label: b.state, tone: 'muted' };

/* ---------- مهلة تأكيد المالك: ٢٤ ساعة (قرار صاحب المشروع) ----------
   لو المالك ما أكدش الحجز خلال ٢٤ ساعة من طلبه:
   الحجز يتلغي تلقائيًا، ويُسترد للمستأجر المبلغ كامل (جدية الحجز + الـ١٠٪)،
   والمستأجر والمالك يتبلغوا. (الضمان اتشال من التطبيق، فمفيش قفل للوحدة.) */
const OWNER_CONFIRM_MS = 24 * 60 * 60 * 1000;
const ownerDeadline = (b) => new Date(b.confirmDeadline || (new Date(b.createdAt).getTime() + OWNER_CONFIRM_MS));

function sweepOwnerTimeouts() {
  const now = Date.now();
  let changed = 0;
  (DB.bookings || []).forEach((b) => {
    if (b.state !== 'awaiting_owner') return;
    if (ownerDeadline(b).getTime() > now) return;
    const p = prop(b.propertyId);
    b.state = 'cancelled_timeout';
    if (typeof pushBooking === 'function') pushBooking(b);
    b.cancelledAt = new Date(now).toISOString();
    (b.pays || []).forEach((x) => { if (x.kind === 'deposit' || x.kind === 'fee') x.status = 'refunded'; });
    const full = (b.deposit || 0) + (b.fee || 0);
    pushNotif(b.tenantId, 'انتهت مهلة تأكيد المالك لحجزك ' + b.code + ' على «' + (p ? p.title : '') + '». أُلغي الحجز ورجع إليك المبلغ كاملًا ' + money(full) + ' (جدية الحجز + المصاريف الإدارية).');
    pushNotif(b.ownerId, 'حجز ' + b.code + ' على «' + (p ? p.title : '') + '» اتلغى تلقائيًا لأنك ما أكدتوش خلال ٢٤ ساعة، والمبلغ رجع للمستأجر كامل.');
    b.log = b.log || [];
    b.log.push({ at: new Date(now).toISOString(), text: 'انتهت مهلة الـ٢٤ ساعة بدون تأكيد المالك: إلغاء تلقائي واسترداد كامل (جدية الحجز + المصاريف الإدارية).' });
    changed++;
  });
  if (changed) saveDB();
  return changed;
}
function deadlineText(b) {
  const ms = ownerDeadline(b).getTime() - Date.now();
  if (ms <= 0) return 'انتهت المهلة';
  let h = Math.floor(ms / 3600000), m = Math.round((ms % 3600000) / 60000);
  if (m === 60) { h += 1; m = 0; }
  if (h >= 1) return 'فاضل ' + toAr(h) + ' ساعة' + (m ? ' و' + toAr(m) + ' دقيقة' : '');
  return 'فاضل ' + toAr(m) + ' دقيقة';
}
function unlockUnit(propertyId) {
  const p = prop(propertyId);
  if (p && p.lockReason) { delete p.lockReason; saveDB(); }
}

/* قفل/فتح وحدة على السيرفر كمان — القفل بعد إلغاء المالك، والفتح للإدارة بس */
async function setUnitLock(propertyId, locked, reason) {
  const p = prop(propertyId);
  if (!p) return false;
  try {
    const res = await apiReq('POST', '/api/properties/' + propertyId + '/lock', { locked: !!locked, reason: reason || 'owner_cancelled' });
    if (res && res.property) Object.assign(p, res.property);
  } catch (e) {
    toast(e && e.message ? e.message : 'تعذر تحديث حالة الوحدة');
    return false;
  }
  if (locked) { p.lockReason = reason || 'owner_cancelled'; p.lockedAt = new Date().toISOString(); }
  else { delete p.lockReason; delete p.lockedAt; }
  saveDB();
  return true;
}

/* ---------- سياسة الحجز والإلغاء: الحساب في مكان واحد ----------
   كل الأرقام في CONFIG.POLICY (config.js). الدالة دي هي المرجع الوحيد
   اللي شاشة الإلغاء وصفحة السياسة بيقروا منه، عشان الأرقام ما تختلفش. */
const P = () => CONFIG.POLICY;

/* تاريخ اليوم بتوقيت مصر (YYYY-MM-DD) — مش بتوقيت جهاز المستخدم */
function todayCairo() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: P().TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) { return isoDate(Date.now()); }
}

/* وقت وميعاد مكتوب صريح إنه بتوقيت مصر */
function cairoStamp(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ar-EG', { timeZone: P().TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) + ' ' + P().TZ_LABEL;
  } catch (e) { return fmtTime(iso); }
}

/* الموسم اللي تاريخ الدخول واقع فيه */
function holidayOn(iso) {
  const list = (CONFIG.PAYMENT || {}).HOLIDAY_DATES || [];
  for (let i = 0; i < list.length; i++) {
    const h = list[i];
    const d = typeof h === 'string' ? h : h.date;
    if (d === iso) return typeof h === 'string' ? { date: d, name: 'إجازة رسمية' } : h;
  }
  return null;
}
/* أي ليلة من ليالي الحجز واقعة في إجازة رسمية؟ */
function bookingHoliday(from, nights) {
  for (let i = 0; i < (nights || 0); i++) {
    const h = holidayOn(addDays(from, i));
    if (h) return h;
  }
  return null;
}
/* الموسم اللي بيحكم جدول السداد: بتاريخ الوصول.
   الدخول في مايو–سبتمبر = صيف (٥٠/٥٠) حتى لو الحجز فيه إجازة رسمية أو طال حتى أكتوبر.
   الدخول قبل مايو أو بعد سبتمبر = ١٠٠٪ عند الحجز، ولو فيه ليلة في إجازة أيضًا ١٠٠٪. */
function summerStay(from) {
  const c = CONFIG.PAYMENT || {};
  const m = Number(String(from || '').slice(5, 7));
  return (c.SUMMER_MONTHS || [5, 6, 7, 8, 9]).indexOf(m) > -1;
}
function seasonOf(iso) {
  const c = CONFIG.PAYMENT || {};
  const h = holidayOn(iso);
  if (h) return { high: true, label: 'إجازة رسمية — ' + h.name };
  const m = Number(String(iso).slice(5, 7));
  if ((c.SUMMER_MONTHS || []).indexOf(m) > -1) return { high: true, label: 'الصيف' };
  const r = P().EID_RANGES || [];
  for (let i = 0; i < r.length; i++) { if (iso >= r[i].from && iso <= r[i].to) return { high: true, label: r[i].label }; }
  return { high: false, label: 'عادي' };
}


/* ميعاد آخر يوم للإلغاء المجاني، وكام يوم فاضل على الدخول */
function freeCancelInfo(b) {
  const s = seasonOf(b.checkIn);
  const days = s.high ? P().FREE_CANCEL_DAYS_HIGH : P().FREE_CANCEL_DAYS_NORMAL;
  return {
    high: s.high, season: s.label, days,
    lastDay: addDays(b.checkIn, -days),
    left: nightsBetween(todayCairo(), b.checkIn)
  };
}

/* المدفوع من المستأجر فعلًا (جدية + مصاريف [+ أي دفعات باقي]) */
function tenantPaid(b) {
  return (b.pays || []).filter((x) => ['deposit', 'fee', 'balance', 'm1', 'm2', 'full'].indexOf(x.kind) > -1)
    .reduce((s, x) => s + (x.amount || 0), 0);
}

/* نتيجة الإلغاء: كم يرجع للمستأجر، كم يتخصم للمالك، كم يبقى للتطبيق.
   المجموع دايمًا = المدفوع. */
function cancelOutcome(b, opts) {
  const o = opts || {};
  const paid = tenantPaid(b);
  const fee = (b.schedule && b.schedule.length) ? feePortion(paid) : (b.fee || 0);
  const night = b.nightly || b.deposit || 0;    // الليلة الأولى (سعر المالك)
  const fi = freeCancelInfo(b);
  const base = { paid, fee, night, fi };

  if (o.ownerCancel || b.state === 'cancelled_owner') {
    return Object.assign(base, { key: 'owner', clause: 6, title: 'إلغاء من المالك',
      refund: Math.max(0, paid - fee), toOwner: 0, appKeeps: fee,
      compensation: 0, free: false, lockUnit: false });
  }
  if (o.forceMajeure) {
    return Object.assign(base, { key: 'force', clause: 5, title: 'ظروف قاهرة',
      refund: paid, toOwner: 0, appKeeps: 0, compensation: 0, free: false, pending: true });
  }
  if (fi.left >= fi.days) {
    return Object.assign(base, { key: 'free', clause: 1, title: 'إلغاء مجاني',
      refund: Math.max(0, paid - fee), toOwner: 0, appKeeps: fee, compensation: 0, free: true });
  }
  const toOwner = Math.min(night, Math.max(0, paid - fee));
  return Object.assign(base, { key: 'late', clause: 2, title: 'إلغاء متأخر',
    refund: Math.max(0, paid - fee - toOwner), toOwner, appKeeps: fee, compensation: 0, free: false });
}

/* تسوية الإلغاء في سطور المحفظة: نصيب المالك، مصاريف التطبيق، والباقي للمستأجر.
   المجموع دايمًا = المدفوع. */
function settleCancellation(b, o, at) {
  const when = at || new Date().toISOString();
  const ref = 'cancel-' + b.id;
  const out = (b.pays || []).filter((x) => ['deposit', 'fee', 'balance', 'm1', 'm2', 'full'].indexOf(x.kind) > -1)
    .map((x) => Object.assign({}, x));
  if (o.toOwner > 0) out.push({ kind: 'deposit', amount: o.toOwner, base: o.toOwner, fee: 0, status: 'forfeited', ref: ref, at: when });
  if (o.appKeeps > 0) out.push({ kind: 'fee', amount: o.appKeeps, status: 'kept', ref: ref, at: when });
  if (o.refund > 0) out.push({ kind: 'refund', amount: o.refund, status: 'refunded', ref: ref, at: when });
  b.pays = out;
}

const dayWord = (n) => (n >= 3 && n <= 10 ? 'أيام' : 'يوم');
/* صيغة عدد الليالي: ليلة واحدة / ليلتين / ٣ ليالي / ١١ ليلة */
const nightsWord = (n) => (n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : (n >= 3 && n <= 10 ? toAr(n) + ' ليالي' : toAr(n) + ' ليلة'));

/* حالة الحجز المعروضة: «مؤكد نهائي» بس عند ١٠٠٪ */
function stateOfBooking(b) {
  if (b.state === 'confirmed') {
    if (typeof fullyPaid === 'function' && !fullyPaid(b)) {
      return { label: 'مؤكد — باقي سداد ' + money(Math.max(0, (b.total || 0) - paidAmount(b))), tone: 'warn' };
    }
    return { label: 'مؤكد نهائي — بانتظار التسليم', tone: 'ok' };
  }
  return stateOf(b);
}

/* شرح البند اللي بيتطبق على الحجز ده، بالتواريخ */
function cancelClauseText(b) {
  const o = cancelOutcome(b);
  const fi = o.fi;
  if (o.key === 'free') {
    return 'لا يزال متبقيًا ' + toAr(fi.left) + ' يوم على الدخول (' + fmtDate(b.checkIn) + ')، وميعاد آخر يوم للإلغاء المجاني ' + fmtDate(fi.lastDay) + '. المواسم: ' + fi.season + ' — الميعاد ' + toAr(fi.days) + ' ' + dayWord(fi.days) + ' قبل الدخول.';
  }
  return 'فاضل ' + toAr(Math.max(0, fi.left)) + ' يوم بس على الدخول (' + fmtDate(b.checkIn) + ')، وميعاد آخر يوم للإلغاء المجاني كان ' + fmtDate(fi.lastDay) + '. المواسم: ' + fi.season + ' — الميعاد ' + toAr(fi.days) + ' ' + dayWord(fi.days) + ' قبل الدخول.';
}
/* ---------- جدول السداد ---------- */
const PCFG = () => (CONFIG.PAYMENT || {});
const payRate = (nightly) => r2(nightly * (1 + (CONFIG.POLICY.ADMIN_FEE_PERCENT || 10) / 100));
/* المصاريف الإدارية: ١٠٪ من إجمالي قيمة الإقامة (كل الليالي × السعر المطبّق) — حساب واحد في التطبيق كله */
const adminFee = (nightly, nights) => r2((nightly * nights) * (CONFIG.POLICY.ADMIN_FEE_PERCENT || 10) / 100);
const feePortion = (amount) => Math.round(amount - amount / (1 + (CONFIG.POLICY.ADMIN_FEE_PERCENT || 10) / 100));

function paySchedule(from, nights, nightly) {
  const c = PCFG();
  const p1 = c.MILESTONE_1_PCT || 50, p2 = c.MILESTONE_2_PCT || 100;
  const d1 = c.MILESTONE_1_DAYS_BEFORE || 30, d2 = c.MILESTONE_2_DAYS_BEFORE || 7;
  const rate = payRate(nightly);                       // جدية = ليلة واحدة شاملة نصيبها من الـ١٠٪
  const base = r2(nightly * nights);                   // إيجار الليالي بدون مصاريف
  const fee = adminFee(nightly, nights);               // ١٠٪ من إجمالي الإقامة
  const total = r2(base + fee);                        // إجمالي الحجز
  const hol = bookingHoliday(from, nights);
  /* جدول واحد طول السنة: جدية ليلة عند الحجز، ٥٠٪ قبل شهر، ١٠٠٪ قبل ٧ أيام */
  const summer = false;
  const today = todayCairo();
  const steps = [];
  const add = (key, label, amount, due) => {
    const a = r2(amount);
    if (a > 0) steps.push({ key, label, amount: a, due: due < today ? today : due });
  };
  add('dep', 'جدية الحجز — ليلة واحدة', rate, today);
  /* جدول واحد: الجدية وقت الحجز، والباقي كله قبل الوصول بـ٧ أيام. مفيش أي مرحلة ٥٠٪. */
  const rest = r2(total - rate);
  if (rest > 0) add('m2', 'الباقي قبل الوصول بـ' + toAr(d2) + ' أيام', rest, addDays(from, -d2));
  return { rate, base, fee, total, summer, steps, holiday: hol ? hol.name : null };
}

const PAY_KINDS = ['deposit', 'fee', 'm1', 'm2', 'full'];
const paidAmount = (b) => (b.pays || []).filter((x) => PAY_KINDS.indexOf(x.kind) > -1)
  .reduce((s, x) => s + (x.amount || 0), 0);
const fullyPaid = (b) => paidAmount(b) >= (b.total || 0) - 1;

function stepStatus(b, st) {
  const paid = (b.pays || []).some((x) => x.stepKey === st.key && ['paid', 'held', 'released'].indexOf(x.status) > -1);
  if (paid) return 'paid';
  /* احتياط: لو المدفوع فعليًا بيغطي المرحلة (بترتيب الجدول) تبقى مدفوعة،
     عشان الرقم الكلي «المدفوع» والجدول ما يتناقضوش */
  const sched = b.schedule || [];
  let cum = 0;
  for (let i = 0; i < sched.length; i++) {
    cum += sched[i].amount || 0;
    if (sched[i].key === st.key) {
      if (paidAmount(b) >= cum - 1) return 'paid';
      break;
    }
  }
  const t = todayCairo();
  if (st.due < t) return 'late';
  if (st.due === t) return 'due';
  return 'wait';
}

/* تنبيهات المواعيد + الإلغاء التلقائي لو مرحلة عدّى ميعادها */
function sweepPaymentDues() {
  const t = todayCairo();
  let changed = 0;
  (DB.bookings || []).forEach((b) => {
    if (['confirmed', 'awaiting_owner'].indexOf(b.state) === -1) return;
    if (!b.schedule || !b.schedule.length) return;
    b.reminders = b.reminders || {};
    b.log = b.log || [];
    const pending = b.schedule.filter((st) => stepStatus(b, st) !== 'paid');
    pending.forEach((st) => {
      const left = nightsBetween(t, st.due);
      const k = st.key;
      if (left === 7 && !b.reminders[k + '-7']) {
        b.reminders[k + '-7'] = 1;
        pushNotif(b.tenantId, `فاضل ٧ أيام على ميعاد «${st.label}» في حجزك ${b.code}: ${money(st.amount)} (${fmtDate(st.due)} · ${P().TZ_LABEL}).`);
        changed++;
      }
      if (left === 0 && !b.reminders[k + '-0']) {
        b.reminders[k + '-0'] = 1;
        pushNotif(b.tenantId, `اليوم موعد «${st.label}» في حجزك ${b.code}: ${money(st.amount)} · ${P().TZ_LABEL}.`);
        changed++;
      }
      if (left === -1 && !b.reminders[k + '-1']) {
        b.reminders[k + '-1'] = 1;
        pushNotif(b.tenantId, `ميعاد «${st.label}» في حجزك ${b.code} انقضى أمس (${money(st.amount)}). إذا لم تسدد اليوم، فسيُلغى الحجز تلقائيًا بحكم الإلغاء المتأخر.`);
        changed++;
      }
    });
    const worst = pending.map((st) => nightsBetween(t, st.due)).sort((a, b2) => a - b2)[0];
    if (worst !== undefined && worst <= -2) {
      const p = prop(b.propertyId);
      const paid = paidAmount(b);
      const fee = feePortion(paid);
      const toOwner = Math.min(b.nightly || 0, Math.max(0, paid - fee));
      const refund = Math.max(0, paid - fee - toOwner);
      (b.pays || []).forEach((x) => {
        if (x.kind === 'deposit') x.status = 'forfeited';
        else if (['m1', 'm2', 'full'].indexOf(x.kind) > -1) x.status = 'refunded';
        else if (x.kind === 'guarantee') x.status = 'returned';
      });
      b.state = 'cancelled_late_payment';
      if (typeof pushBooking === 'function') pushBooking(b);
      b.cancelledAt = new Date().toISOString();
      b.log.push({ at: b.cancelledAt, text: 'مرحلة سداد عدّى ميعادها بدون دفع: إلغاء تلقائي بحكم الإلغاء المتأخر — يُرد للمستأجر ' + money(refund) + '، وللمالك ' + money(toOwner) + '، وللتطبيق ' + money(fee) + '.' });
      pushNotif(b.tenantId, `أُلغي حجزك ${b.code} على «${p ? p.title : ''}» لأن مرحلة سداد لم تُدفَع في موعدها. سيُسترد لك ${money(refund)}.`);
      pushNotif(b.ownerId, `حجز ${b.code} على «${p ? p.title : ''}» أُلغي لتأخر السداد. تحولت الليلة الأولى ${money(toOwner)} إليك، ورجعت الوحدة للعرض.`);
      changed++;
    }
  });
  if (changed) saveDB();
  return changed;
}
/* ---------- التنبيه ---------- */
let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  try {
    if (typeof isEN === 'function' && isEN() && typeof translateDOM === 'function') {
      translateDOM(t); latinizeNumbers(t); translateDOM(t);
    }
  } catch (e) {}
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- الأيقونات ---------- */
const I = {
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
  cal: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  user: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 21c1.5-4 4.2-6 7.5-6s6 2 7.5 6"/></svg>',
  bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15z"/><path d="M10 21h4"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg>',
  pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  area: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M8 3.5v3M3.5 8h3M16 20.5v-3M20.5 16h-3"/></svg>',
  wave: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2 8q2.5-2.5 5 0t5 0 5 0 5 0"/><path d="M2 13q2.5-2.5 5 0t5 0 5 0 5 0"/><path d="M2 18q2.5-2.5 5 0t5 0 5 0 5 0"/></svg>',
  heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.6-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.6C19 15.4 12 20 12 20z"/></svg>',
  share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.7 15.7 6.4M8.3 13.3l7.4 4.3"/></svg>',
  star: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="m12 3.5 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.9l6.1-.8z"/></svg>',
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
  lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg>',
  shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m8.5 12 2.5 2.5 3.5-4"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  filter: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  wallet: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.4" fill="currentColor" stroke="none"/></svg>',
  logo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="17" cy="7" r="3" fill="#ffd77a" stroke="none"/><path d="M2 15q2.5-2.5 5 0t5 0 5 0 5 0"/><path d="M2 20q2.5-2.5 5 0t5 0 5 0 5 0"/></svg>'
};

/* ---------- القلب (المفضلة) ---------- */
function heartSvg(on, size) {
  const s = size || 14;
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="' + (on ? 'currentColor' : 'none')
    + '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20s-7-4.6-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.6C19 15.4 12 20 12 20z"/></svg>';
}
/* عدد المفضلة — بيتجاهل أي وحدة اتشالت من البيانات */
function favCount() {
  const u = me();
  if (!u) return 0;
  const live = {};
  (DB.properties || []).forEach((p) => { live[p.id] = 1; });
  return (DB.favorites || []).filter((f) => f.userId === u.id && live[f.propertyId]).length;
}

/* ---------- الغلاف ---------- */

/* ---------- شريط النسخة التجريبية (ثابت حتى الإطلاق الحقيقي) ---------- */
const DEMO_BANNER_TEXT = 'نسخة تجريبية — البيانات وهمية ولا يوجد أي مدفوعات حقيقية. لا تستخدم بياناتك أو صورك الحقيقية.';
function demoStrip(extra) {
  return `<div class="demo-strip">${I.lock}<span>${DEMO_BANNER_TEXT}${extra ? ' ' + extra : ''}</span></div>`;
}

function shell(inner, opts) {
  const o = opts || {};
  const u = me();
  const unread = unreadCount();
  return `
  <header class="topbar">
    <div class="topbar-in">
      ${o.back
        ? `<button class="icon-btn" data-act="back" aria-label="رجوع">${I.back}</button>
           <div class="brand" style="font-size:15px">${esc(o.title || 'Luxury Vacations')}</div>`
        : `<a class="brand" href="#/home"><span class="logo">${I.logo}</span><span class="goldshine" style="white-space:nowrap;font-size:15px;letter-spacing:0">Luxury Vacations</span></a>`}
      <div class="top-actions">
        ${typeof langBtn === 'function' ? langBtn() : ''}
        ${u && u.role === 'tenant' && typeof cartSvg === 'function' ? `<button class="icon-btn" data-act="cart" aria-label="سلة السداد">${cartSvg()}${cartCount() ? `<span class="cnt">${fmt(cartCount())}</span>` : ''}</button>` : ''}
        ${u ? `<button class="icon-btn" data-act="favorites" aria-label="المفضلة">${heartSvg(favCount() > 0, 20)}${favCount() ? `<span class="cnt">${fmt(favCount())}</span>` : ''}</button>` : ''}
        ${u ? `<button class="icon-btn" data-act="notifs" aria-label="التنبيهات"${(typeof notifOn === 'function' && !notifOn()) ? ' style="opacity:.55"' : ''}>${I.bell}${(unread && (typeof notifOn !== 'function' || notifOn())) ? `<span class="cnt">${fmt(unread)}</span>` : ''}</button>` : ''}
        ${u ? `<button class="icon-btn" data-act="account" aria-label="حسابي">${I.user}</button>`
            : `<button class="icon-btn" data-act="login" aria-label="دخول" style="width:auto;padding:0 12px;font-size:13px;font-weight:800">دخول</button>`}
      </div>
    </div>
  </header>
  ${demoStrip()}
  <main class="page ${o.active ? 'with-nav' : ''}">${inner}</main>
  ${o.active ? navBar(o.active) : ''}`;
}

function navBar(active) {
  const u = me();
  const isOwner = !!(u && u.role === 'owner');
  /* المالك مش محتاج «حجوزاتي» — دي شاشة المستأجر. تاب المالك هو «وحداتي»:
     وحداته هو والحجوزات اللي عليها بمبالغه، من غير أي عمولة. */
  const items = isOwner
    ? [
        ['home', 'الرئيسية', I.home],
        ['owner', 'وحداتي', I.cal],
        ['wallet', 'المحفظة', I.wallet],
        ['account', 'حسابي', I.user]
      ]
    : [
        ['home', 'الرئيسية', I.home],
        ['search', 'البحث', I.search],
        ['bookings', 'حجوزاتي', I.cal],
        ['account', 'حسابي', I.user]
      ];
  return `<nav class="nav"><div class="nav-in">${items.map(([k, label, ic]) =>
    `<a href="#/${k}" class="${active === k ? 'on' : ''}">${ic}<span style="white-space:nowrap;letter-spacing:0">${label}</span></a>`).join('')}</div></nav>`;
}

/* ---------- النوافذ السفلية ---------- */
let sheetEl = null;
function openSheet(html, opts) {
  const o = opts || {};
  closeSheet(true);
  const back = document.createElement('div');
  back.className = 'backdrop';
  back.dataset.act = 'close-sheet';
  const sh = document.createElement('div');
  sh.className = 'sheet';
  sh.innerHTML = `<div class="grab"></div><div class="sheet-in">${html}</div>`;
  try {
    if (typeof isEN === 'function' && isEN() && typeof translateDOM === 'function') {
      translateDOM(sh); latinizeNumbers(sh); translateDOM(sh);
    }
  } catch (e) {}
  document.body.appendChild(back);
  document.body.appendChild(sh);
  sheetEl = sh;
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => { back.classList.add('show'); sh.classList.add('show'); });
  if (o.onMount) setTimeout(() => o.onMount(sh), 30);
  return sh;
}
function closeSheet(quiet) {
  const b = $('.backdrop'), s = $('.sheet');
  if (b) b.remove();
  if (s) s.remove();
  sheetEl = null;
  document.body.style.overflow = '';
  if (!quiet) { /* noop */ }
}
function sheetHead(title, sub) {
  return `<div class="sheet-head"><h3>${esc(title)}</h3><button class="x" data-act="close-sheet">✕</button></div>
  ${sub ? `<p class="small muted" style="margin:-4px 0 10px">${esc(sub)}</p>` : ''}`;
}

/* ---------- التوجيه ---------- */
const VIEWS = {};
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
/* ---------- توحيد الأرقام: أي رقم محسوب يظهر عربي في الواجهة العربية ----------
   الاستثناءات: كود الحجز BK-، رقم المعاملة pi_/SIG-، أرقام الموبايل (١١ رقم+)،
   وأي عنصر متعلّم بـ dir="ltr" أو data-latin (زي أرقام الكارت). */
const AR_DIGITS_STR = '٠١٢٣٤٥٦٧٨٩';
const LATIN_KEEP_RE = /(BK-\d+|SIG-[A-Z0-9]+|pi_[A-Za-z0-9]+|\b0\d{9,10}\b|\b\d{11,}\b)/g;
function arDigitsSmart(str) {
  const keep = [];
  /* العلامة بحروف مش أرقام، عشان خطوة تحويل الأرقام ماتلمسهاش */
  let t = String(str).replace(LATIN_KEEP_RE, (m) => {
    keep.push(m);
    return '\u0001' + String.fromCharCode(65 + keep.length - 1) + '\u0001';
  });
  t = t.replace(/[0-9]/g, (d) => AR_DIGITS_STR.charAt(Number(d)));
  t = t.replace(/\u0001([A-Z])\u0001/g, (_, c) => keep[c.charCodeAt(0) - 65] || '');
  return t;
}
const NO_SWEEP_TAGS = { SCRIPT: 1, STYLE: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, OPTION: 1 };
function sweepNumbers(root) {
  if (typeof isEN === 'function' && isEN()) return;
  const el = root || document.body;
  if (!el || !document.createTreeWalker) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => {
    const p = n.parentElement;
    if (!p || NO_SWEEP_TAGS[p.tagName]) return;
    if (p.closest('[dir="ltr"], [data-latin], code, pre')) return;
    const v = n.nodeValue;
    if (!v || !/[0-9]/.test(v)) return;
    const nv = arDigitsSmart(v);
    if (nv !== v) n.nodeValue = nv;
  });
}

/* الراوت الحالي: مصدر واحد للحقيقة — بيستخدمه الراوتر والفيلم الافتتاحي */
function currentRoute() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  return raw.split('/').filter(Boolean)[0] || 'home';
}
try { window.currentRoute = currentRoute; } catch (e) {}

/* ارتفاع الهيدر الثابت بيتقاس ويتحط في --topbar-h، فالصفحة بتاخد مساحته بالظبط */
function syncTopbarHeight() {
  try {
    const tb = document.querySelector('.topbar');
    if (!tb) return;
    const h = Math.round(tb.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--topbar-h', h + 'px');
  } catch (e) { /* ignore */ }
}
try { window.addEventListener('resize', syncTopbarHeight); } catch (e) {}
/* من غير استرجاع سكرول قديم: الصفحة تفتح من فوق، والهيدر يبان على طول */
try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}

function render() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  const name = parts[0] || 'home';
  const fn = VIEWS[name] || VIEWS.home;
  const v = fn ? fn(parts.slice(1)) : { html: '<p>غير موجود</p>' };
  APP.innerHTML = v.html;
  APP.setAttribute('data-route', name);
  /* الفيلم للرئيسية بس: أي راوت غير الرئيسية — سواء جاي من رابط أو من إعادة رندر
     (تحديث لحظي، مزامنة، رجوع) — بيتأكد إن الفيلم غير موجود على الشاشة */
  if (name !== 'home') {
    try { if (typeof Intro !== 'undefined' && Intro && typeof Intro.close === 'function') Intro.close('route'); } catch (e) {}
  }
  const _title = (v.title ? v.title + ' — ' : '') + 'Luxury Vacations';
  document.title = (typeof isEN === 'function' && isEN() && typeof tEn === 'function') ? tEn(_title) : _title;
  if (v.mount) v.mount();
  syncTopbarHeight();
  if (!v.keepScroll) window.scrollTo(0, 0);
  try { sweepNumbers(document.body); } catch (e) {}
  try { if (typeof translateDOM === 'function') { translateDOM(document.body); latinizeNumbers(document.body); translateDOM(document.body); } } catch (e) {}
  /* الراوتر بيعلن الراوت اللي رندر عليه فعلًا — الفيلم الافتتاحي بيقرر على الأساس ده */
  try { window.dispatchEvent(new CustomEvent('lv-route', { detail: { name: name } })); } catch (e) {}
}

/* أي تحديث جزئي بعد الرندر (صندوق الحساب، الشيتات، العدادات) يمر على نفس القاعدة */
(function () {
  let queued = false;
  const run = () => { queued = false; try { sweepNumbers(document.body); } catch (e) {} try { if (typeof translateDOM === 'function') { translateDOM(document.body); latinizeNumbers(document.body); translateDOM(document.body); } } catch (e) {} };
  const obs = new MutationObserver(() => { if (queued) return; queued = true; setTimeout(run, 40); });
  const start = () => { try { obs.observe(document.body, { childList: true, subtree: true, characterData: true }); run(); } catch (e) {} };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* ---------- الأحداث ---------- */
const ACTIONS = {};

/* ---------- مشاركة الإعلان ---------- */
function shareLink(id, isEn) {
  return location.origin + '/s/' + encodeURIComponent(id) + (isEn ? '?l=en' : '');
}
function shareLead(p, isEn) {
  const mine = me() && me().id === p.ownerId;
  if (isEn) return mine ? 'My chalet on Luxury Vacations: ' : 'Have a look at this chalet on Luxury Vacations: ';
  return mine ? 'شاليهي على Luxury Vacations: ' : 'شاهد هذا الشاليه على Luxury Vacations: ';
}
ACTIONS.share = async function (t, d) {
  const p = prop(d.id);
  if (!p) return;
  const isEn = (typeof EN_ON === 'function' && EN_ON());
  const url = shareLink(p.id, isEn);
  const lead = shareLead(p, isEn);
  const line = lead + p.title;
  if (navigator.share) {
    try {
      await navigator.share({ title: p.title, text: line, url: url });
      return;
    } catch (e) {
      /* المستخدم قفل شيت المشاركة بنفسه: لا يوجد داعي نعرض بديل */
      if (e && e.name === 'AbortError') return;
      /* أي سبب تاني (متصفح مش مدعوم، أو الشيت مرفوض): نكمّل بالشيت بتاعنا */
    }
  }
  const wa = 'https://wa.me/?text=' + encodeURIComponent(line + '\n' + url);
  const tg = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(line);
  const fb = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
  openSheet(`${sheetHead(isEn ? 'Share the listing' : 'شير الإعلان', p.title)}
    <div class="stack" style="gap:8px">
      <a class="btn block" href="${wa}" target="_blank" rel="noopener">${isEn ? 'WhatsApp' : 'واتساب'}</a>
      <a class="btn ghost block" href="${fb}" target="_blank" rel="noopener">${isEn ? 'Facebook' : 'فيسبوك'}</a>
      <a class="btn ghost block" href="${tg}" target="_blank" rel="noopener">${isEn ? 'Telegram' : 'تليجرام'}</a>
      <button class="btn ghost block" id="shareCopy">${isEn ? 'Copy the link' : 'انسخ الرابط'}</button>
      <p class="tiny muted" style="margin:2px 0 0">${isEn ? 'The link opens the unit page with its name and its photo.' : 'الرابط يفتح صفحة الوحدة باسمها وصورتها.'}</p>
    </div>`, {
    onMount: (sh) => {
      const b = sh.querySelector('#shareCopy');
      if (!b) return;
      b.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          toast(isEn ? 'Link copied' : 'تم نسخ الرابط');
        } catch (e) {
          toast(isEn ? 'Copy is not available, select the link from the address bar' : 'النسخ غير متاح، اختر الرابط من شريط العنوان');
        }
      });
    }
  });
};


document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const fn = ACTIONS[act];
  if (!fn) return;
  e.preventDefault();
  fn(t, t.dataset);
});

ACTIONS.favorites = function () { go('#/favorites'); };

window.addEventListener('hashchange', () => { closeSheet(true); render(); });

/* ---------- بدء التشغيل ---------- */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  const b = document.getElementById('install-banner');
  if (b) b.style.display = 'flex';
});

function boot() {
  DB = loadDB();
  sweepOwnerTimeouts();
  sweepPaymentDues();
  if (!DB.session && !localStorage.getItem('sahely_seen')) {
    localStorage.setItem('sahely_seen', '1');
  }
  /* رابط المشاركة /s/<id> بيفتح صفحة الوحدة نفسها */
  try {
    const sm = location.pathname.match(/^\/s\/([^\/?#]+)\/?$/);
    if (sm && !location.hash) {
      const sid = decodeURIComponent(sm[1]);
      history.replaceState(null, '', '/#/property/' + encodeURIComponent(sid));
      location.hash = '#/property/' + encodeURIComponent(sid);
    }
  } catch (e) {}
  render();
  if (typeof apiBoot === 'function') apiBoot();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=6').then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
    let swapped = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swapped) return;
      swapped = true;
      /* لو الإعلان الافتتاحي شغّال، منعملش الريلود الآن — عشان مايتقطعش.
         الريلود ده مجرد تحديث نسخة، وبيحصل في الزيارة اللي بعدها. */
      if (document.getElementById('intro')) return;
      if (!sessionStorage.getItem('sw_reload_v6')) {
        sessionStorage.setItem('sw_reload_v6', '1');
        location.reload();
      }
    });
  }
}
document.addEventListener('DOMContentLoaded', boot);
