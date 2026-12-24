/* ===========================================================
   Luxury Vacations — طبقة الاتصال بالسيرفر
   الحجوزات والحسابات بقت على السيرفر (قاعدة بيانات) بدل المتصفح.
   الملف ده بيوصل الواجهة الحالية بالسيرفر من غير ما يتغير شكلها.
   =========================================================== */

let BUSY = [];            /* أوقات محجوزة لكل وحدة (تواريخ بس، من غير أسماء) */
let CART = null;          /* الحجز المنتظر السداد في السلة (محفوظ على السيرفر) */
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
  /* أي تنبيه السيرفر قال إنه اتشال بيتشال من الجهاز في أول مزامنة.
     اللي اتعمل على الجهاز (وكان ليه أثر محلي) بيفضل، عشان مايضيعش تنبيه حقيقي. */
  const gone = new Set(s.deletedNotifs || []);
  /* تنبيه مربوط بحجز غير موجود على السيرفر = بقايا حجز اتشال (زي حجز الاختبار BK-1047)،
     بيتشال من الجهاز. أي تنبيه تاني اتعمل على الجهاز بيفضل. */
  const bookingIds = new Set((DB.bookings || []).map((b) => b.id));
  const localOnly = (DB.notifs || []).filter((n) => n && n.id && !known.has(n.id) && !gone.has(n.id)
    && !(n.bookingId && !bookingIds.has(n.bookingId)));
  DB.notifs = serverNotifs.concat(localOnly).sort((a, b) => nfTs(b.at) - nfTs(a.at)).slice(0, 300);
  BUSY = s.busy || [];
  CART = s.cart || null;
  if (Array.isArray(s.messages)) {
    const knownMsg = new Set((s.messages || []).map((m) => m.id));
    const localMsgs = (DB.messages || []).filter((m) => m && m.id && !knownMsg.has(m.id));
    DB.messages = s.messages.concat(localMsgs).sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-500);
  }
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
  if (typeof liveStart === 'function') liveStart();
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

/* بعت فوري لحجز واحد (بنستخدمه في الإلغاء عشان نستنى تنبيهات السيرفر) */
async function pushBookingNow(b) {
  if (!b || !b.id) return;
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
    if (typeof console !== 'undefined') console.warn('booking sync failed', b.id, e.message);
  }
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
   كل ٩٠ ثانية، لو فيه حساب مسجّل ولا يوجد شاشة مفتوحة، بنجيب أحدث حالة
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


/* ---------- سلة السداد ----------
   الحجز اللي المستخدم وقف عنده قبل الدفع بيتحفظ على السيرفر لمدة ٢٤ ساعة،
   فلو خرج من التطبيق أو فتح من جهاز تاني يلاقيه مستنيه. */
function cartCount() { return CART ? 1 : 0; }

function cartSvg() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>'
    + '<path d="M2 3h2.2l2.3 11.2a2 2 0 0 0 2 1.6h8.3a2 2 0 0 0 2-1.6L21 7H6"/></svg>';
}

async function saveCart(p, from, to, q) {
  if (!DB.session || !p) return;
  try {
    const res = await apiReq('POST', '/api/cart', {
      propertyId: p.id, checkIn: from, checkOut: to, dueNow: q.total
    });
    CART = (res && res.cart) || null;
  } catch (e) { /* السلة رفاهية، مش هتوقف الحجز */ }
}

async function clearCart() {
  if (!DB.session) return;
  CART = null;
  try { await apiReq('DELETE', '/api/cart'); } catch (e) {}
  try { if (typeof render === 'function') render(); } catch (e) {}
}

function cartWhen() {
  if (!CART || !CART.expiresAt) return '';
  const left = Math.max(0, Math.round((new Date(CART.expiresAt).getTime() - Date.now()) / 3600000));
  if (left >= 1) return 'فاضل ' + (EN_ON() ? left + ' h' : toAr(left) + ' ساعة');
  return EN_ON() ? 'less than an hour left' : 'فاضل أقل من ساعة';
}

function registerCartActions() {
ACTIONS.cart = function () {
  const u = me();
  if (!u) { go('#/login'); return; }
  if (!CART) {
    openSheet(sheetHead('سلة السداد') + '<div class="empty" style="padding:22px">' + cartSvg() + '<p class="small">لا يوجد حجز مستني السداد.</p></div>');
    return;
  }
  const c = CART;
  openSheet(sheetHead('سلة السداد', 'الحجز الذي توقفت عنده بانتظارك')
    + '<div class="card pad flat">'
    + '<div class="row" style="gap:10px">'
    + '<div style="width:64px;height:50px;border-radius:10px;overflow:hidden;flex:0 0 auto">' + (typeof propPhoto === 'function' && prop(c.propertyId) ? propPhoto(prop(c.propertyId)) : '') + '</div>'
    + '<div><div style="font-weight:800">' + esc(c.title || '') + '</div><div class="small muted">' + esc(typeof locName === 'function' ? locName(c.location) : (c.location || '')) + '</div></div>'
    + '</div>'
    + '<div class="hr"></div>'
    + '<div class="kv"><span>الوصول</span><b>' + fmtDate(c.checkIn) + '</b></div>'
    + '<div class="kv"><span>الخروج</span><b>' + fmtDate(c.checkOut) + '</b></div>'
    + '<div class="kv"><span>المدة</span><b>' + (EN_ON() ? c.nights + ' nights' : nightsWord(c.nights)) + '</b></div>'
    + '<div class="kv"><span>المطلوب الآن</span><b style="color:var(--m-hold)">' + money(c.dueNow || c.rent || 0) + '</b></div>'
    + '</div>'
    + '<div class="note info small" style="margin-top:10px">السلة محفوظة على حسابك، وتفضل مستنياك ' + cartWhen() + '، وبعدها تُزال تلقائيًا.</div>'
    + '<div class="row" style="gap:8px;margin-top:12px">'
    + '<button class="btn ghost" style="flex:1" data-act="cart-drop">شيلها</button>'
    + '<button class="btn" style="flex:1.4" data-act="cart-resume">أكمل السداد</button>'
    + '</div>');
};

ACTIONS['cart-drop'] = async function () {
  await clearCart();
  closeSheet();
  toast('أُزيلت من السلة');
  render();
};

ACTIONS['cart-resume'] = function () {
  const c = CART;
  if (!c) return;
  const p = prop(c.propertyId);
  if (!p) { toast('الوحدة لم تعد موجودة'); return; }
  closeSheet();
  go('#/property/' + p.id);
  const setD = (id, iso) => {
    const box = document.querySelector('[data-dfield="' + id + '"]');
    if (!box) return false;
    const parts = iso.split('-');
    box.querySelector('[data-part="d"]').value = String(Number(parts[2]));
    box.querySelector('[data-part="m"]').value = String(Number(parts[1]));
    box.querySelector('[data-part="y"]').value = parts[0];
    box.querySelector('[data-part="d"]').dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  setTimeout(() => {
    setD('qFrom', c.checkIn);
    setD('qTo', c.checkOut);
    setTimeout(() => {
      const btn = document.querySelector('[data-act="start-booking"]');
      if (btn) btn.click();
      else toast('هذه التواريخ لم تعد متاحة — اختر تواريخ أخرى');
    }, 500);
  }, 350);
};
}

/* ACTIONS بيتعرّف في core.js اللي بيتحمّل بعدنا، فنسجّل الأزرار بعد تحميل الصفحة */
document.addEventListener('DOMContentLoaded', function () { try { registerCartActions(); } catch (e) {} });

/* تعليم تنبيهات محادثة معيّنة كمقروءة (محليًا وعلى السيرفر) */
async function markChatRead(bookingId) {
  if (!bookingId) return;
  let touched = false;
  (DB.notifs || []).forEach((n) => { if (n && n.bookingId === bookingId && !n.read) { n.read = true; touched = true; } });
  if (touched) saveDB();
  try { await apiReq('POST', '/api/notifs/read', { bookingId: bookingId }); } catch (e) {}
}


/* ===========================================================
   التحديث اللحظي — من غير ما الصفحة تتعمل لها refresh
   السيرفر بيبعت إشارة على طول مع كل تغيير (SSE). لو الاتصال اتقطع
   أو الخدمة نامت (الخطة المجانية)، بنستعلم كل شوية بفاصل بيزيد
   بالتدريج حتى دقيقة، وبنحاول نرجّع الاتصال كل دقيقة. التبويب المخفي
   مش بيستعلم خالص، وأول ما يرجع ياخد أحدث حالة على طول.
   اللي المستخدم بيعمله مش بيتلخبط: لو فيه شيت مفتوح أو فورم شغال،
   مش بنرندر الصفحة من تحت إيده، والـscroll والتركيز بيرجعوا زي ما كانوا.
   =========================================================== */
let LIVE_ES = null;
let LIVE_DEBOUNCE = null;
let LIVE_POLL = null;
let LIVE_BACKOFF = 8000;
let LIVE_BUSY = false;
let LIVE_PENDING = false;
let LIVE_WIRED = false;

function liveSig() {
  try {
    const paid = (b) => (b.pays || []).reduce((s2, x) => s2 + (Number(x.amount) || 0), 0);
    return JSON.stringify([
      (DB.bookings || []).map((b) => [b.id, b.state, (b.pays || []).length, paid(b)]),
      (DB.notifs || []).map((n) => [n.id, !!n.read]),
      (DB.properties || []).length,
      DB.session ? DB.session.userId : null,
      (typeof CART !== 'undefined' && CART) ? String(CART.expiresAt || '') : null
    ]);
  } catch (e) { return ''; }
}

async function liveTick(force) {
  if (!force && typeof document !== 'undefined' && document.hidden) return;
  if (LIVE_BUSY) { LIVE_PENDING = true; return; }
  LIVE_BUSY = true;
  const sheetOpen = !!document.querySelector('.sheet');
  const ae0 = document.activeElement;
  /* لو المستخدم بيكتب في فورم في الصفحة نفسها، مش بنرندر من تحت إيده */
  const typing = !!(ae0 && /^(INPUT|TEXTAREA|SELECT)$/.test(ae0.tagName) && !(ae0.closest && ae0.closest('.sheet')));
  const y = window.scrollY;
  const ae = document.activeElement;
  const aid = (ae && ae.id) ? ae.id : null;
  const asel = (ae && typeof ae.selectionStart === 'number') ? ae.selectionStart : null;
  const sig = liveSig();
  try { await apiSync(); } catch (e) { /* ignore */ }
  const changed = liveSig() !== sig;
  LIVE_BUSY = false;
  if (changed && !sheetOpen && !typing) {
    render();
    try { window.scrollTo(0, y); } catch (e) {}
    if (aid) {
      const el = document.getElementById(aid);
      if (el && el.focus) {
        try {
          el.focus({ preventScroll: true });
          if (asel !== null && el.setSelectionRange) el.setSelectionRange(asel, asel);
        } catch (e) {}
      }
    }
  }
  if (LIVE_PENDING) { LIVE_PENDING = false; setTimeout(() => liveTick(), 400); }
}

function liveKick() {
  if (LIVE_DEBOUNCE) clearTimeout(LIVE_DEBOUNCE);
  LIVE_DEBOUNCE = setTimeout(() => { LIVE_DEBOUNCE = null; liveTick(); }, 250);
}

function livePollStart() {
  if (LIVE_POLL) return;
  const run = async () => {
    LIVE_POLL = null;
    if (!document.hidden) {
      const t0 = Date.now();
      await liveTick();
      LIVE_BACKOFF = (Date.now() - t0) < 2500 ? 8000 : Math.min(60000, LIVE_BACKOFF * 2);
    }
    LIVE_POLL = setTimeout(run, LIVE_BACKOFF);
  };
  LIVE_POLL = setTimeout(run, LIVE_BACKOFF);
}

function livePollStop() { if (LIVE_POLL) { clearTimeout(LIVE_POLL); LIVE_POLL = null; } }

function liveConnect() {
  if (typeof EventSource === 'undefined') { livePollStart(); return; }
  if (LIVE_ES) return;
  try {
    LIVE_ES = new EventSource('/api/events');
  } catch (e) { LIVE_ES = null; livePollStart(); return; }
  LIVE_ES.onopen = () => { LIVE_BACKOFF = 8000; livePollStop(); };
  LIVE_ES.onmessage = () => liveKick();
  LIVE_ES.onerror = () => {
    if (LIVE_ES) { try { LIVE_ES.close(); } catch (e) {} LIVE_ES = null; }
    livePollStart();
  };
}

function liveStart() {
  if (!LIVE_WIRED) {
    LIVE_WIRED = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { LIVE_BACKOFF = 8000; liveTick(true); liveConnect(); }
    });
    window.addEventListener('online', () => { LIVE_BACKOFF = 8000; liveTick(true); liveConnect(); });
    /* كل دقيقة: لو الاتصال اللحظي واقف، بنحاول نرجّعه (الاستعلام الاحتياطي شغال أيضًا) */
    setInterval(() => { if (!LIVE_ES && !document.hidden) liveConnect(); }, 60000);
    /* لو المستخدم قفل الشيت اللي كان مفتوح، بنطبّق أي تحديث كان مستني */
    if (typeof closeSheet === 'function') {
      const origClose = closeSheet;
      closeSheet = function () {
        const r = origClose.apply(this, arguments);
        setTimeout(() => { if (LIVE_PENDING) { LIVE_PENDING = false; liveTick(); } }, 200);
        return r;
      };
    }
  }
  liveConnect();
}
