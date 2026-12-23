/* ===========================================================
   Luxury Vacations — طبقة الاتصال بالسيرفر
   الحجوزات والحسابات بقت على السيرفر (قاعدة بيانات) بدل المتصفح.
   الملف ده بيوصل الواجهة الحالية بالسيرفر من غير ما يتغير شكلها.
   =========================================================== */

let BUSY = [];            /* أوقات محجوزة لكل وحدة (تواريخ بس، من غير أسماء) */
let API_DEMO = true;      /* وضع النسخة التجريبية (أزرار الدخول السريع) */
let API_READY = false;

async function apiReq(method, path, body) {
  const opts = { method: method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    opts.headers['content-type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const r = await fetch(path, opts);
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok) {
    const err = new Error((j && j.error) || 'خطأ في الاتصال بالسيرفر');
    err.status = r.status;
    throw err;
  }
  return j || {};
}

/* تطبيق حالة السيرفر على الذاكرة المحلية (نسخة مقصوصة لكل حساب) */
function applyServerState(s) {
  if (!s || !s.ok) return false;
  DB.users = s.users || [];
  DB.properties = s.properties || [];
  DB.bookings = s.bookings || [];
  const serverNotifs = s.notifs || [];
  const known = new Set(serverNotifs.map((n) => n.id));
  const localOnly = (DB.notifs || []).filter((n) => n && n.id && !known.has(n.id));
  DB.notifs = serverNotifs.concat(localOnly).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300);
  BUSY = s.busy || [];
  if (s.me) {
    const i = DB.users.findIndex((x) => x.id === s.me.id);
    if (i > -1) DB.users[i] = Object.assign({}, DB.users[i], s.me);
    else DB.users.push(s.me);
    DB.session = { userId: s.me.id };
  } else {
    DB.session = null;
  }
  API_READY = true;
  saveDB();
  return true;
}

/* مزامنة كاملة مع السيرفر — بترجع true لو الحالة اتغيرت */
async function apiSync() {
  try {
    const s = await apiReq('GET', '/api/state');
    return applyServerState(s);
  } catch (e) {
    if (e.status === 401) {
      DB.session = null;
      API_READY = true;
      return false;
    }
    return false;
  }
}

async function apiBoot() {
  try {
    const c = await apiReq('GET', '/api/config');
    API_DEMO = !!(c && c.demo);
  } catch (e) { /* ignore */ }
  const before = DB.session ? DB.session.userId : null;
  await apiSync();
  const after = DB.session ? DB.session.userId : null;
  if (before !== after) render();
  else render();
}

async function apiLogin(username, password) {
  const r = await apiReq('POST', '/api/login', { username: username, password: password });
  await apiSync();
  return r;
}

async function apiLogout() {
  try { await apiReq('POST', '/api/logout'); } catch (e) { /* ignore */ }
  DB.session = null;
  saveDB();
  await apiSync();
}

/* ---------- مزامنة تغييرات الحجز مع السيرفر ----------
   بنسجّل الحجز وبعد ما دورة الأحداث الحالية تخلص بنبعت نسخته النهائية
   (الحالة + المدفوعات + السجل) للسيرفر. */
const _pushQueue = new Set();
let _pushTimer = null;

function pushBooking(b) {
  if (!b || !b.id) return;
  _pushQueue.add(b);
  if (_pushTimer) return;
  _pushTimer = setTimeout(flushBookingPushes, 60);
}

async function flushBookingPushes() {
  _pushTimer = null;
  const items = Array.from(_pushQueue);
  _pushQueue.clear();
  for (const b of items) {
    try {
      await apiReq('POST', '/api/bookings/' + encodeURIComponent(b.id) + '/state', {
        state: b.state,
        pays: b.pays || [],
        log: b.log || [],
        cancelPolicy: b.cancelPolicy || null,
        cancelRequest: b.cancelRequest || null,
        cancelledAt: b.cancelledAt || null,
        reminders: b.reminders || null
      });
    } catch (e) {
      /* الحفظ المحلي شغال؛ لو فشل السيرفر منعرضش إزعاج */
      if (typeof console !== 'undefined') console.warn('booking sync failed', b.id, e.message);
    }
  }
}

/* توفر الوحدة: نجمع بين حجوزاتي المحلية وكل الأوقات المحجوزة على السيرفر */
function busyFor(propertyId) {
  return (BUSY || []).filter((x) => x.propertyId === propertyId);
}
function isBusyRange(propertyId, from, to) {
  return busyFor(propertyId).some((x) => !(to <= x.checkIn || from >= x.checkOut));
}

/* ---------- تحديث تلقائي ----------
   كل ٩٠ ثانية، لو فيه حساب مسجّل ومفيش شاشة مفتوحة، بنجيب أحدث حالة
   من السيرفر (حجز جديد من جهاز تاني يبان من غير ما المستخدم يعمل تحديث). */
function stateSig() {
  return (DB.bookings || []).map((b) => b.id + ':' + b.state).join(',') + '|' + (DB.properties || []).length;
}
setInterval(async function () {
  try {
    if (!DB || !DB.session) return;
    if (document.querySelector('.sheet') || document.querySelector('.backdrop')) return;
    const before = stateSig();
    await apiSync();
    if (stateSig() !== before) render();
  } catch (e) { /* ignore */ }
}, 90000);
