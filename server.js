'use strict';
/* ===========================================================
   Luxury Vacations — سيرفر الحجوزات (Node، بدون أي مكتبات خارجية)
   - حسابات حقيقية (يوزر/باسورد) وجلسات على السيرفر
   - الحجوزات تتخزن في قاعدة بيانات SQLite على السيرفر
   - منع الحجز المزدوج على نفس الوحدة (تحقق داخل معاملة)
   - كل مالك بيشوف حجوزات وحداته بس
   =========================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 3000);
const DEMO_MODE = process.env.DEMO_MODE !== '0';
const SESSION_DAYS = 30;
const OWNER_CONFIRM_MS = 24 * 60 * 60 * 1000;
const ADMIN_FEE_PERCENT = 10;
const CART_HOURS = 24;   /* مدة بقاء الحجز في سلة السداد قبل ما ينتهي */
const ICAL_ALLOW_PRIVATE = process.env.ICAL_ALLOW_PRIVATE === '1';  /* للاختبار المحلي بس */
const BLOCKING = ['awaiting_owner', 'confirmed', 'handed_over', 'completed'];

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'lv.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  pass TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  code TEXT,
  property_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  state TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_prop ON bookings(property_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_bookings_owner ON bookings(owner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_tenant ON bookings(tenant_id);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
/* تنبيهات اتشالت من السيرفر: بتتبعت للجهاز عشان يمسح نسخته المحلية في أول مزامنة */
CREATE TABLE IF NOT EXISTS notif_deletes (id TEXT PRIMARY KEY, deleted_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS ical_sources (
  property_id TEXT NOT NULL,
  url TEXT NOT NULL,
  last_status TEXT,
  last_fetch TEXT,
  PRIMARY KEY (property_id, url)
);
CREATE TABLE IF NOT EXISTS ical_blocks (
  property_id TEXT NOT NULL,
  source TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ical_blocks ON ical_blocks(property_id, start_date, end_date);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  from_id TEXT NOT NULL,
  to_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_booking ON messages(booking_id, created_at);
CREATE TABLE IF NOT EXISTS carts (
  account_id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
`);

/* ---------------- أدوات ---------------- */
const nowISO = () => new Date().toISOString();
const rid = (p) => (p || 'x') + '-' + crypto.randomBytes(5).toString('hex');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return 'scrypt$' + salt + '$' + h;
}
function checkPassword(pw, stored) {
  try {
    const parts = String(stored).split('$');
    if (parts.length !== 3) return false;
    const h = crypto.scryptSync(String(pw), parts[1], 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(parts[2], 'hex'));
  } catch (e) { return false; }
}

const metaGet = (k) => { const r = db.prepare('SELECT v FROM meta WHERE k=?').get(k); return r ? r.v : null; };
const metaSet = (k, v) => db.prepare('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));

/* رقم الحجز بيكبر ومش بيرجع لورا: مسح حجز قديم مش بيخلي رقمه يتكرر على حجز جديد */
function nextBookingCode() {
  let n = parseInt(metaGet('booking_seq') || '0', 10) || 0;
  if (!n) n = 1044 + db.prepare('SELECT count(*) AS c FROM bookings').get().c;
  n += 1;
  metaSet('booking_seq', n);
  return 'BK-' + n;
}

/* ---------------- الحسابات ---------------- */
function accountById(id) {
  const r = db.prepare('SELECT * FROM accounts WHERE id=?').get(id);
  return r ? { id: r.id, role: r.role, username: r.username, data: JSON.parse(r.data) } : null;
}
function accountByUsername(u) {
  const r = db.prepare('SELECT * FROM accounts WHERE lower(username)=lower(?)').get(String(u || ''));
  return r ? { id: r.id, role: r.role, username: r.username, pass: r.pass, data: JSON.parse(r.data) } : null;
}
function publicUser(acc) {
  const d = acc.data || {};
  return { id: acc.id, name: d.name || '', role: acc.role, verified: !!d.verified, since: d.since || null };
}
function selfUser(acc) {
  const d = acc.data || {};
  return {
    id: acc.id, role: acc.role, name: d.name || '', phone: d.phone || '', username: acc.username,
    nationalId: d.nationalId || '', instaPay: d.instaPay || '', since: d.since || null,
    verified: !!d.verified, idDoc: d.idDoc || null, company: d.company || null
  };
}

/* ---------------- الجلسات ---------------- */
function createSession(accountId) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare('INSERT INTO sessions(token,account_id,created_at,expires_at) VALUES(?,?,?,?)').run(token, accountId, nowISO(), exp);
  return token;
}
function readCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function currentAccount(req) {
  const token = readCookies(req).lv_sid;
  if (!token) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token=?').get(token);
  if (!s) return null;
  if (s.expires_at < nowISO()) { db.prepare('DELETE FROM sessions WHERE token=?').run(token); return null; }
  return accountById(s.account_id);
}

/* ---------------- البيانات ---------------- */
function hiddenCompanyOwners() {
  const out = new Set();
  db.prepare("SELECT id, data FROM accounts WHERE role='company'").all().forEach((r) => {
    let d = {};
    try { d = JSON.parse(r.data) || {}; } catch (e) {}
    const c = d.company || {};
    if (c.status !== 'approved') out.add(r.id);
  });
  return out;
}
function allProperties(acc) {
  const hidden = hiddenCompanyOwners();
  const mine = acc ? acc.id : null;
  return db.prepare('SELECT owner_id, data FROM properties ORDER BY created_at').all()
    .filter((r) => !hidden.has(r.owner_id) || r.owner_id === mine)
    .map((r) => JSON.parse(r.data));
}
function propertyById(id) {
  const r = db.prepare('SELECT data FROM properties WHERE id=?').get(id);
  return r ? JSON.parse(r.data) : null;
}
/* المدفوع من المستأجر فعلًا في حجز (جدية + مصاريف + أي دفعات) */
function forcePaid(b) {
  return (b.pays || []).filter((x) => ['deposit', 'fee', 'balance', 'm1', 'm2', 'full'].indexOf(x.kind) > -1)
    .reduce((s, x) => s + (x.amount || 0), 0);
}
/* تسوية الظروف القاهرة: استرداد ١٠٠٪ شامل المصاريف الإدارية، ولا شيء للمالك */
function forceSettle(b, at) {
  const paid = forcePaid(b);
  const out = (b.pays || []).filter((x) => ['deposit', 'fee', 'balance', 'm1', 'm2', 'full'].indexOf(x.kind) > -1).map((x) => Object.assign({}, x));
  if (paid > 0) out.push({ kind: 'refund', amount: paid, status: 'refunded', ref: 'cancel-' + b.id, at: at });
  b.pays = out;
  return paid;
}

function bookingsFor(acc) {
  let rows;
  if (acc.role === 'admin') rows = db.prepare('SELECT data FROM bookings ORDER BY created_at DESC').all();
  else if (acc.role === 'owner') rows = db.prepare('SELECT data FROM bookings WHERE owner_id=? ORDER BY created_at DESC').all(acc.id);
  else rows = db.prepare('SELECT data FROM bookings WHERE tenant_id=? ORDER BY created_at DESC').all(acc.id);
  return rows.map((r) => JSON.parse(r.data));
}
function notifsFor(userId) {
  return db.prepare('SELECT data FROM notifs WHERE user_id=? ORDER BY created_at DESC LIMIT 200').all(userId).map((r) => JSON.parse(r.data));
}
function pushNotif(userId, text, extra) {
  if (!userId) return;
  const n = Object.assign({ id: rid('n'), to: userId, text, at: nowISO(), read: false }, extra || {});
  db.prepare('INSERT INTO notifs(id,user_id,data,created_at) VALUES(?,?,?,?)').run(n.id, userId, JSON.stringify(n), n.at);
}
/* تنبيه واحد بس لكل حدث: لو نفس المفتاح اتبعت قبل ذلك لنفس المستخدم، مش بنكرره */
function pushNotifOnce(userId, key, text, extra) {
  if (!userId) return;
  const rows = db.prepare('SELECT data FROM notifs WHERE user_id=?').all(userId);
  for (let i = 0; i < rows.length; i++) {
    try { if (JSON.parse(rows[i].data).key === key) return; } catch (e) {}
  }
  pushNotif(userId, text, Object.assign({ key: key }, extra || {}));
}

/* إلغاء حجز: تنبيه واحد للمالك وتنبيه واحد للمستأجر، بالمبالغ اللي اتسوّت في الحجز */
function notifyCancellation(b) {
  const prow = db.prepare('SELECT data FROM properties WHERE id=?').get(b.propertyId);
  const p = prow ? JSON.parse(prow.data) : {};
  const name = p.title || 'الوحدة';
  const sum = (kind, st) => (b.pays || [])
    .filter((x) => x.kind === kind && (!st || st.indexOf(x.status) > -1))
    .reduce((s2, x) => s2 + (x.amount || 0), 0);
  const toOwner = sum('deposit', ['forfeited']);
  const appKeeps = sum('fee', ['kept']);
  const refund = sum('refund', ['refunded']);
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const byTenant = b.state === 'cancelled_tenant';
  const link = '#/booking/' + b.id;

  if (b.ownerId) {
    const ownerText = byTenant
      ? (toOwner > 0
        ? 'المستأجر لغى حجز ' + b.code + ' على «' + name + '». تحولت جدية الحجز إليك تعويضًا: ' + fmt(toOwner) + ' ج.م.'
        : 'المستأجر لغى حجز ' + b.code + ' على «' + name + '» في ميعاد الإلغاء المجاني. جدية الحجز رجعت له، ولا يوجد تعويض لك.')
      : 'أُلغي حجز ' + b.code + ' على «' + name + '» من المالك.';
    pushNotifOnce(b.ownerId, 'cancel:' + b.id + ':owner', ownerText, { kind: 'cancel', link: link });
  }
  if (b.tenantId) {
    const tenantText = byTenant
      ? 'أُلغي حجزك ' + b.code + ' على «' + name + '». '
        + (refund > 0 ? 'سيُسترد لك ' + fmt(refund) + ' ج.م' : 'لا يوجد مبلغ سيُسترد لك')
        + (toOwner > 0 ? '، و' + fmt(toOwner) + ' ج.م اتحوّلوا للمالك تعويض' : '')
        + (appKeeps > 0 ? '، و' + fmt(appKeeps) + ' ج.م مصاريف إدارية غير مستردة' : '') + '.'
      : 'أُلغي حجزك ' + b.code + ' على «' + name + '» من المالك.';
    pushNotifOnce(b.tenantId, 'cancel:' + b.id + ':tenant', tenantText, { kind: 'cancel', link: link });
  }
}

/* ---------------- التوفر ---------------- */
function overlaps(propertyId, from, to, ignoreId) {
  const ext = icalBlocks(propertyId).some((b) => !(to <= b.checkIn || from >= b.checkOut));
  if (ext) return true;
  const rows = db.prepare('SELECT id, data FROM bookings WHERE property_id=? AND check_in < ? AND check_out > ?').all(propertyId, to, from);
  return rows.some((r) => {
    if (ignoreId && r.id === ignoreId) return false;
    const b = JSON.parse(r.data);
    return BLOCKING.indexOf(b.state) > -1;
  });
}

/* ---------------- الأسعار اليومية ---------------- */
function dayNum(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }  /* 0=الأحد .. 5=الجمعة 6=السبت */

/* سعر الليلة لتاريخ معيّن: العيد > الموسم > الويك إند > السعر الأساسي.
   والعرض المؤقت (offer) بيغلب الكل جوه مدته. */
function priceForNight(p, iso) {
  const pr = p.pricing || {};
  const base = Number(p.nightly || 0);
  const o = p.offer;
  if (o && o.price && o.from && o.to && iso >= o.from && iso <= o.to && o.price < base) return Number(o.price);
  const pick = (list) => (list || []).find((r) => r && r.price && iso >= r.from && iso <= r.to);
  const hol = pick(pr.holidays);
  if (hol) return Number(hol.price);
  const sea = pick(pr.seasons);
  if (sea) return Number(sea.price);
  const wd = dayNum(iso);
  if (pr.weekend && (wd === 5 || wd === 6)) return Number(pr.weekend);
  return base;
}

function stayBase(p, from, nights) {
  let sum = 0;
  for (let i = 0; i < nights; i++) sum += priceForNight(p, addDaysISO(from, i));
  return Math.round(sum * 100) / 100;
}
function addDaysISO(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ---------------- تقويم Airbnb / Booking (iCal) ---------------- */
const ICAL_MAX_BYTES = 1024 * 1024;

function assertPublicUrl(raw) {
  let u;
  try { u = new URL(String(raw)); } catch (e) { return { error: 'الرابط غير صحيح' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: 'الرابط لازم يبدأ بـ http أو https' };
  const host = u.hostname.toLowerCase();
  if (ICAL_ALLOW_PRIVATE) return { url: u.toString() };
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return { error: 'الرابط غير مسموح' };
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return { error: 'الرابط غير مسموح' };
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return { error: 'الرابط غير مسموح' };
  if (host === '::1' || host.startsWith('[')) return { error: 'الرابط غير مسموح' };
  return { url: u.toString() };
}

function icalDate(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return null;
}

/* فك طي السطور (folding) واستخراج الأحداث */
function parseICS(text) {
  const unfolded = String(text || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const out = [];
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  blocks.forEach((b) => {
    const body = b.split('END:VEVENT')[0] || '';
    const get = (name) => {
      const re = new RegExp('^' + name + '[^:\n]*:(.*)$', 'm');
      const m = body.match(re);
      return m ? m[1] : null;
    };
    const start = icalDate(get('DTSTART'));
    const end = icalDate(get('DTEND')) || (start ? addDaysISO(start, 1) : null);
    if (start && end && end > start) out.push({ start, end, summary: String(get('SUMMARY') || '').slice(0, 80) });
  });
  return out;
}

async function refreshIcalSource(propertyId, url) {
  const safe = assertPublicUrl(url);
  if (safe.error) {
    db.prepare('UPDATE ical_sources SET last_status=?, last_fetch=? WHERE property_id=? AND url=?').run('error: ' + safe.error, nowISO(), propertyId, url);
    return { url, ok: false, error: safe.error, count: 0 };
  }
  try {
    const res = await fetch(safe.url, { headers: { 'user-agent': 'LuxuryVacations/1.0 (+ical sync)' }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = (await res.text()).slice(0, ICAL_MAX_BYTES);
    const events = parseICS(text);
    db.prepare('DELETE FROM ical_blocks WHERE property_id=? AND source=?').run(propertyId, url);
    const ins = db.prepare('INSERT INTO ical_blocks(property_id,source,start_date,end_date,fetched_at) VALUES(?,?,?,?,?)');
    events.forEach((e) => ins.run(propertyId, url, e.start, e.end, nowISO()));
    db.prepare('UPDATE ical_sources SET last_status=?, last_fetch=? WHERE property_id=? AND url=?').run('ok:' + events.length, nowISO(), propertyId, url);
    return { url, ok: true, count: events.length };
  } catch (e) {
    db.prepare('UPDATE ical_sources SET last_status=?, last_fetch=? WHERE property_id=? AND url=?').run('error: ' + (e && e.message), nowISO(), propertyId, url);
    return { url, ok: false, error: (e && e.message) || 'تعذر القراءة', count: 0 };
  }
}

async function refreshIcalFor(propertyId) {
  const urls = db.prepare('SELECT url FROM ical_sources WHERE property_id=?').all(propertyId).map((r) => r.url);
  const out = [];
  for (const u of urls) out.push(await refreshIcalSource(propertyId, u));
  return out;
}

function icalBlocks(propertyId) {
  return db.prepare('SELECT start_date, end_date FROM ical_blocks WHERE property_id=?').all(propertyId)
    .map((r) => ({ checkIn: r.start_date, checkOut: r.end_date, source: 'ical' }));
}

/* ---------------- رسائل الشات ---------------- */
const PAY_KINDS = ['deposit', 'fee', 'm1', 'm2', 'full'];
function paidAmountOf(b) {
  return (b.pays || []).filter((x) => PAY_KINDS.indexOf(x.kind) > -1 && ['paid', 'held', 'released'].indexOf(x.status) > -1)
    .reduce((s, x) => s + Number(x.amount || 0), 0);
}
const CHAT_CONFIRMED_STATES = ['confirmed', 'handed_over', 'completed'];
/* الشات يفتح باتنين مع بعض: سداد ١٠٠٪ + تأكيد المالك (مفيش ضمان على الوحدة) */
function chatOpen(b) {
  const closed = ['cancelled', 'cancelled_owner', 'cancelled_tenant', 'cancelled_auto', 'declined', 'rejected', 'expired', 'cancelled_timeout', 'cancelled_late_payment'];
  if (closed.indexOf(b.state) > -1) return false;
  if (paidAmountOf(b) < (Number(b.total || 0) - 1)) return false;
  if (CHAT_CONFIRMED_STATES.indexOf(b.state) === -1) return false;
  return true;
}
function messagesFor(bookingId) {
  return db.prepare('SELECT id, booking_id, from_id, to_id, text, created_at FROM messages WHERE booking_id=? ORDER BY created_at').all(bookingId)
    .map((r) => ({ id: r.id, bookingId: r.booking_id, from: r.from_id, to: r.to_id, text: r.text, at: r.created_at }));
}
function messagesForAccount(acc) {
  if (acc.role === 'admin') {
    const all = db.prepare('SELECT DISTINCT booking_id AS id FROM messages').all().map((r) => r.id);
    return all.reduce((out, id) => out.concat(messagesFor(id)), []);
  }
  const ids = db.prepare('SELECT DISTINCT booking_id AS id FROM messages WHERE from_id=? OR to_id=?').all(acc.id, acc.id).map((r) => r.id);
  /* الشات مقفول حتى سداد كامل قيمة الحجز — الرسائل ما بتنزلش للجهاز غير على حجز مفتوح */
  return ids.filter((id) => {
    const row = db.prepare('SELECT data FROM bookings WHERE id=?').get(id);
    if (!row) return false;
    try { return chatOpen(JSON.parse(row.data)); } catch (e) { return false; }
  }).reduce((out, id) => out.concat(messagesFor(id)), []);
}

/* ---------------- سلة السداد ---------------- */
function cartFor(accountId) {
  const r = db.prepare('SELECT * FROM carts WHERE account_id=?').get(accountId);
  if (!r) return null;
  if (r.expires_at < nowISO()) { db.prepare('DELETE FROM carts WHERE account_id=?').run(accountId); return null; }
  const d = JSON.parse(r.data);
  return Object.assign({}, d, { expiresAt: r.expires_at, createdAt: r.created_at });
}

function cartSave(acc, body) {
  const p = propertyById(String(body.propertyId || ''));
  if (!p) return { status: 404, error: 'الوحدة غير موجودة' };
  const from = String(body.checkIn || '');
  const to = String(body.checkOut || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { status: 400, error: 'تواريخ غير صحيحة' };
  const nights = nightsBetween(from, to);
  if (nights <= 0) return { status: 400, error: 'تاريخ الخروج لازم يكون بعد الوصول' };
  const base = stayBase(p, from, nights);
  const nightly = Math.round((base / nights) * 100) / 100;
  const fee = Math.round(base * ADMIN_FEE_PERCENT) / 100;
  const item = {
    propertyId: p.id, title: p.title, location: p.location, nightly,
    checkIn: from, checkOut: to, nights,
    base, fee, rent: Math.round((base + fee) * 100) / 100,
    deposit: Math.round(nightly * (1 + ADMIN_FEE_PERCENT / 100) * 100) / 100,
    dueNow: Math.round(Number(body.dueNow || base + fee) * 100) / 100,
    savedAt: nowISO()
  };
  const expires = new Date(Date.now() + CART_HOURS * 3600000).toISOString();
  db.prepare('INSERT INTO carts(account_id,property_id,check_in,check_out,data,created_at,expires_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET property_id=excluded.property_id, check_in=excluded.check_in, check_out=excluded.check_out, data=excluded.data, created_at=excluded.created_at, expires_at=excluded.expires_at')
    .run(acc.id, item.propertyId, item.checkIn, item.checkOut, JSON.stringify(item), nowISO(), expires);
  return { status: 200, cart: Object.assign({}, item, { expiresAt: expires }) };
}

/* ---------------- التهيئة التجريبية ---------------- */
function seedIfEmpty() {
  const n = db.prepare('SELECT count(*) AS c FROM accounts').get().c;
  if (n > 0) return;
  const seedPath = path.join(ROOT, 'seed.json');
  if (!fs.existsSync(seedPath)) { console.log('no seed.json — starting empty'); return; }
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  db.exec('BEGIN IMMEDIATE');
  try {
    seed.users.forEach((u) => {
      const data = Object.assign({}, u);
      delete data.pin;
      const username = u.username || u.phone || u.id;
      db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
        .run(u.id, u.role, username, hashPassword('1234'), JSON.stringify(data), nowISO());
    });
    (seed.properties || []).forEach((p) => {
      db.prepare('INSERT INTO properties(id,owner_id,active,data,created_at) VALUES(?,?,?,?,?)')
        .run(p.id, p.ownerId, p.active === false ? 0 : 1, JSON.stringify(p), nowISO());
    });
    (seed.bookings || []).forEach((b) => {
      db.prepare('INSERT INTO bookings(id,code,property_id,owner_id,tenant_id,check_in,check_out,state,data,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(b.id, b.code || '', b.propertyId, b.ownerId, b.tenantId, b.checkIn, b.checkOut, b.state, JSON.stringify(b), b.createdAt || nowISO());
    });
    (seed.notifs || []).forEach((n) => {
      const owner = n.to || n.userId;
      if (!owner) return;
      db.prepare('INSERT INTO notifs(id,user_id,data,created_at) VALUES(?,?,?,?)').run(n.id, owner, JSON.stringify(n), n.at || nowISO());
    });
    db.exec('COMMIT');
    console.log('seeded:', seed.users.length, 'accounts,', seed.properties.length, 'properties,', seed.bookings.length, 'bookings');
  } catch (e) {
    db.exec('ROLLBACK');
    console.error('seed failed', e);
  }
}

/* ---------------- المنطق ---------------- */
function todayCairo() {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(new Date());
}
/* تاريخ عربي مختصر للتنبيهات: ٢٦ ديسمبر — ونضيف السنة لو الحجز بيعدي لسنة تانية */
const AR_MONTHS_S = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_DIGITS_S = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function arNumS(v) { return String(v).replace(/[0-9]/g, (d) => AR_DIGITS_S[+d]); }
function arDateS(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  return arNumS(Number(m[3])) + ' ' + AR_MONTHS_S[Number(m[2]) - 1];
}
function arDateSpanS(from, to) {
  const f = String(from || ''), t = String(to || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(f) && /^\d{4}-\d{2}-\d{2}$/.test(t) && f.slice(0, 4) !== t.slice(0, 4)) {
    return arDateS(f) + ' ' + arNumS(f.slice(0, 4)) + ' إلى ' + arDateS(t) + ' ' + arNumS(t.slice(0, 4));
  }
  return arDateS(f) + ' إلى ' + arDateS(t);
}

function nightsBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000);
}
function weekdayOf(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
function effectiveNightly(p) {
  const o = p && p.offer;
  if (!o || !o.price || !o.from || !o.to) return p.nightly;
  const t = todayCairo();
  if (t < o.from || t > o.to) return p.nightly;
  if (o.price >= p.nightly) return p.nightly;
  return o.price;
}

function createBooking(acc, body) {
  const p = propertyById(String(body.propertyId || ''));
  if (!p) return { status: 404, error: 'الوحدة غير موجودة' };
  const from = String(body.checkIn || '');
  const to = String(body.checkOut || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { status: 400, error: 'تواريخ غير صحيحة' };
  const nights = nightsBetween(from, to);
  if (nights <= 0) return { status: 400, error: 'تاريخ الخروج لازم يكون بعد الوصول' };
  if (from < todayCairo()) return { status: 400, error: 'تاريخ الوصول يجب أن يكون اليوم أو بعده' };
  if (p.mode === 'weeks') {
    if (weekdayOf(from) !== Number(p.weekStart)) return { status: 400, error: 'الحجز هنا بأسابيع كاملة تبدأ من يوم محدد' };
    if (nights % 7 !== 0) return { status: 400, error: 'يجب أن يكون عدد الليالي أسابيع كاملة' };
    if (p.maxWeeks && nights / 7 > p.maxWeeks) return { status: 400, error: 'أقصى مدة ' + p.maxWeeks + ' أسبوع' };
  } else {
    if (p.minNights && nights < p.minNights) return { status: 400, error: 'أقل مدة ' + p.minNights + ' ليلة' };
  }
  if (p.lockReason) return { status: 409, error: 'الوحدة مقفولة مؤقتًا' };

  const base = stayBase(p, from, nights);
  const nightly = Math.round((base / nights) * 100) / 100;
  const fee = Math.round(base * ADMIN_FEE_PERCENT) / 100;
  const rent = Math.round((base + fee) * 100) / 100;
  const deposit = Math.round(nightly * (1 + ADMIN_FEE_PERCENT / 100) * 100) / 100;

  /* تحقق من الأرقام اللي جاية من الواجهة (منع التلاعب) */
  const num = (v) => Number(v || 0);
  if (Math.abs(num(body.base) - base) > 2 || Math.abs(num(body.fee) - fee) > 2) {
    return { status: 400, error: 'تغيّر السعر، حدّث الصفحة وحاول مرة أخرى' };
  }
  const schedule = Array.isArray(body.schedule) ? body.schedule.slice(0, 6).map((s) => ({
    key: String(s.key || '').slice(0, 12),
    label: String(s.label || '').slice(0, 120),
    amount: Math.round(num(s.amount) * 100) / 100,
    due: /^\d{4}-\d{2}-\d{2}$/.test(String(s.due)) ? s.due : todayCairo()
  })) : [];
  const dueNow = schedule.filter((s) => s.due <= todayCairo()).reduce((a, s) => a + s.amount, 0);
  const sig = body.sig && typeof body.sig === 'object'
    ? { name: String(body.sig.name || '').slice(0, 80), at: nowISO(), ref: String(body.sig.ref || '').slice(0, 40) }
    : { name: acc.data.name || '', at: nowISO(), ref: 'SIG-' + crypto.randomBytes(3).toString('hex').toUpperCase() };

  const id = rid('b');
  const code = nextBookingCode();
  const b = {
    id, code, propertyId: p.id, tenantId: acc.id, ownerId: p.ownerId,
    checkIn: from, checkOut: to, nights, nightly, rent, base, fee, rate: deposit, deposit,
    total: rent, dueNow: Math.round(dueNow * 100) / 100,
    state: 'awaiting_owner', summer: !!body.summer,
    confirmDeadline: new Date(Date.now() + OWNER_CONFIRM_MS).toISOString(),
    createdAt: nowISO(), sig, schedule,
    pays: [{ kind: 'deposit', stepKey: 'dep', amount: Math.round(dueNow * 100) / 100, base: Math.round(nightly * 100) / 100, fee: Math.max(0, Math.round((dueNow - nightly) * 100) / 100), status: 'held', ref: rid('pi'), intentId: rid('pi'), at: nowISO() }],
    log: [{ at: nowISO(), text: 'تم حجز العقار ودفع جدية الحجز (محاكاة). بانتظار تأكيد المالك.' }]
  };

  /* منع الحجز المزدوج: الفحص والكتابة في نفس المعاملة */
  db.exec('BEGIN IMMEDIATE');
  try {
    if (overlaps(p.id, from, to)) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'هذه التواريخ محجوزة بالفعل، جرّب تواريخ أخرى' };
    }
    db.prepare('INSERT INTO bookings(id,code,property_id,owner_id,tenant_id,check_in,check_out,state,data,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(b.id, b.code, b.propertyId, b.ownerId, b.tenantId, b.checkIn, b.checkOut, b.state, JSON.stringify(b), b.createdAt);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (e2) {}
    return { status: 500, error: 'تعذر حفظ الحجز' };
  }
  pushNotif(p.ownerId, 'حجز جديد ' + b.code + ' على «' + p.title + '» من ' + arDateSpanS(from, to) + '.');
  pushNotif(acc.id, 'تم إرسال طلب حجزك ' + b.code + ' على «' + p.title + '». بانتظار تأكيد المالك.');
  return { status: 201, booking: b };
}

const ALLOWED = {
  tenant: ['cancelled_tenant', 'cancelled_late_payment'],
  owner: ['confirmed', 'declined', 'cancelled_owner', 'handed_over', 'completed', 'cancelled_timeout'],
  admin: BLOCKING.concat(['declined', 'cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'cancelled_late_payment'])
};

function updateBookingState(acc, id, body) {
  const row = db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
  if (!row) return { status: 404, error: 'الحجز غير موجود' };
  const b = JSON.parse(row.data);
  const isParty = b.tenantId === acc.id || b.ownerId === acc.id;
  if (acc.role !== 'admin' && !isParty) return { status: 403, error: 'الحجز ليس لك' };
  const state = String(body.state || '');
  const allow = ALLOWED[acc.role] || [];
  if (allow.indexOf(state) === -1) return { status: 403, error: 'هذا الإجراء غير مسموح لحسابك' };
  if (acc.role === 'tenant' && b.tenantId !== acc.id) return { status: 403, error: 'الحجز ليس لك' };
  if (acc.role === 'owner' && b.ownerId !== acc.id) return { status: 403, error: 'الحجز مش على وحداتك' };

  /* دمج الحقول اللي الواجهة بتحسبها محليًا (المدفوعات والسجل) */
  const next = Object.assign({}, b, { state });
  ['pays', 'log', 'cancelPolicy', 'cancelRequest', 'cancelledAt', 'reminders', 'confirmDeadline'].forEach((k) => {
    if (body[k] !== undefined) next[k] = body[k];
  });
  if (body.patch && typeof body.patch === 'object') Object.assign(next, body.patch);
  next.state = state;

  db.prepare('UPDATE bookings SET state=?, data=? WHERE id=?').run(state, JSON.stringify(next), id);
  /* الإلغاء بيوصل للطرف التاني كتنبيه على السيرفر — مرة واحدة لكل طرف */
  const CANCEL_STATES = ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'cancelled_late_payment'];
  if (CANCEL_STATES.indexOf(state) > -1 && CANCEL_STATES.indexOf(b.state) === -1) {
    try { notifyCancellation(next); } catch (e) {}
  }
  return { status: 200, booking: next };
}

/* ---------------- HTTP ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.m4v': 'video/mp4', '.mp3': 'audio/mpeg'
};

function sendJSON(res, status, obj, extraHeaders) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body)
  }, extraHeaders || {}));
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 512 * 1024) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT) || file.indexOf(path.sep + 'data' + path.sep) === 0) {
    res.writeHead(403); res.end('forbidden'); return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('not found'); return; }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const noCache = ['.html', '.js', '.css'].indexOf(ext) > -1;
    /* الفيديو محتاج Range عشان المتصفح يقدر يقدّم/يرجّع في الإعلان */
    const range = req.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range.trim())) {
      const parts = range.trim().replace('bytes=', '').split('-');
      let start = parts[0] ? parseInt(parts[0], 10) : 0;
      let end = parts[1] ? parseInt(parts[1], 10) : st.size - 1;
      if (isNaN(start) || isNaN(end) || start > end || start >= st.size) {
        res.writeHead(416, { 'content-range': 'bytes */' + st.size }); res.end(); return;
      }
      if (end >= st.size) end = st.size - 1;
      res.writeHead(206, {
        'content-type': type,
        'cache-control': 'public, max-age=86400',
        'accept-ranges': 'bytes',
        'content-range': 'bytes ' + start + '-' + end + '/' + st.size,
        'content-length': end - start + 1
      });
      fs.createReadStream(file, { start: start, end: end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      'content-type': type,
      'cache-control': noCache ? 'no-cache' : 'public, max-age=86400',
      'accept-ranges': 'bytes',
      'content-length': st.size
    });
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------------- التحديث اللحظي ----------------
   كل تغيير ناجح (POST) بيزوّد رقم النسخة، وكل المتصفحات المتوصلة بتوصلها
   إشارة على طول. لو الخدمة نامت (الخطة المجانية) أو النت قطع، المتصفح
   بيرجع يستعلم كل شوية حتى الاتصال يرجع، وبياخد أحدث حالة بنفسه. */
let REV = 1;
const SSE_CLIENTS = new Set();

function bump() {
  REV++;
  const msg = 'data: {"rev":' + REV + '}\n\n';
  SSE_CLIENTS.forEach((r) => { try { r.write(msg); } catch (e) { /* ignore */ } });
}

function openSSE(req, res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    'connection': 'keep-alive',
    'x-accel-buffering': 'no'
  });
  try { res.write('retry: 4000\n\n'); } catch (e) {}
  try { res.write('data: {"rev":' + REV + '}\n\n'); } catch (e) {}
  SSE_CLIENTS.add(res);
  const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) {} }, 25000);
  const done = () => { clearInterval(hb); SSE_CLIENTS.delete(res); };
  req.on('close', done);
  req.on('error', done);
  res.on('error', done);
}

/* ---------------- مشاركة الإعلان ----------------
   رابط المشاركة: /s/<id> — نفس التطبيق، بس الصفحة بتطلع برأس معاينة (og / twitter)
   عشان واتساب وفيسبوك يوروا اسم الوحدة وصورتها بدل ما يوروا رابط جاف. */
let SHARE_IMG = { photo: {}, gallery: {}, images: {} };
try {
  const src = fs.readFileSync(path.join(ROOT, 'unit-images.js'), 'utf8');
  const win = {};
  new Function('window', src)(win);
  SHARE_IMG = { photo: win.UNIT_PHOTO || {}, gallery: win.UNIT_GALLERY || {}, images: win.UNIT_IMAGES || {} };
} catch (e) { /* الخريطة اختيارية */ }

function htmlEsc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* صورة المعاينة: صورة الوحدة لو موجودة، وبعدها صورة القرية/المنطقة، وبعدها شعار التطبيق */
const AREA_IMG = {
  marassi: 'marassi-beach', 'hacienda-bay': 'city-north-coast', 'hacienda-white': 'city-north-coast',
  'hacienda-blue': 'city-north-coast', 'silver-sands': 'city-north-coast', lavista: 'city-north-coast',
  azha: 'city-north-coast', zoya: 'city-north-coast', gaya: 'city-north-coast', dbay: 'city-north-coast',
  'swan-lake': 'city-north-coast', 'mountain-view': 'city-north-coast', 'fouka-bay': 'city-north-coast',
  'crystal-bay': 'city-north-coast', amwaj: 'city-north-coast', 'ghazala-bay': 'city-north-coast',
  alamein: 'alamein-beach', 'sidi-abdelrahman': 'city-matrouh', 'ras-elhekma': 'city-matrouh-corniche',
  'alex-stanley': 'city-alex', 'sokhna-porto': 'city-sokhna', 'gouna-lagoon': 'city-gouna',
  'ismailia-canal': 'city-ismailia', 'suez-corniche': 'city-suez'
};
function areaImageName(p) {
  const key = String((p && (p.city || p.location)) || '').toLowerCase();
  return AREA_IMG[key] || 'city-north-coast';
}
function shareImageName(p) {
  if (!p) return '';
  const own = p.photo ? String(p.photo) : '';
  /* صورة مرفوعة كـ data: مش هتشتغل عند واتساب/فيسبوك، فنستعمل صورة القرية */
  if (own && own.indexOf('data:') !== 0 && own.indexOf('blob:') !== 0) return own;
  const id = p.id;
  const mapped = SHARE_IMG.photo[id] || SHARE_IMG.images[id] || ((SHARE_IMG.gallery[id] || [])[0]) || '';
  return String(mapped || areaImageName(p));
}

/* الإعلان المسموح مشاركته: لازم يكون موجود ومنشور (active = 1).
   لو اتشال أو مش منشور، الرابط ميعرضش إعلان تاني خالص. */
function shareProperty(id) {
  if (!id) return null;
  let r;
  try { r = db.prepare('SELECT active, data FROM properties WHERE id=?').get(id); } catch (e) { return null; }
  if (!r || !r.active) return null;
  try { return JSON.parse(r.data); } catch (e) { return null; }
}

const DEMO_TAG_AR = 'نسخة تجريبية، بيانات وهمية';
const DEMO_TAG_EN = 'demo version, sample data';

/* صفحة «الإعلان غير متاح» — صفحة مستقلة، لا يوجد تحويل ولا إعلان تاني */
function serveUnavailable(req, res, en, base) {
  const t = en ? {
    title: 'Listing unavailable — Luxury Vacations',
    head: 'This listing is not available',
    body: 'The link points to a listing that was removed or is no longer published. No other listing is shown here.',
    demo: 'Demo version — sample data, no real payments.',
    cta: 'Open the app'
  } : {
    title: 'الإعلان غير متاح — Luxury Vacations',
    head: 'هذا الإعلان غير متاح',
    body: 'هذا الرابط لإعلان أُزيل أو غير منشور الآن. لا يوجد إعلان آخر يُعرَض هنا.',
    demo: 'نسخة تجريبية — البيانات وهمية ولا يوجد أي مدفوعات حقيقية.',
    cta: 'افتح التطبيق'
  };
  const desc = t.body + ' · ' + t.demo;
  const img = base + '/icon-512.png';
  const meta = [
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Luxury Vacations">',
    '<meta property="og:title" content="' + htmlEsc(t.title) + '">',
    '<meta property="og:description" content="' + htmlEsc(desc) + '">',
    '<meta property="og:url" content="' + htmlEsc(base + '/s/') + '">',
    '<meta property="og:image" content="' + htmlEsc(img) + '">',
    '<meta property="og:locale" content="' + (en ? 'en_US' : 'ar_EG') + '">',
    '<meta name="twitter:card" content="summary">',
    '<meta name="twitter:title" content="' + htmlEsc(t.title) + '">',
    '<meta name="twitter:description" content="' + htmlEsc(desc) + '">',
    '<meta name="twitter:image" content="' + htmlEsc(img) + '">',
    '<meta name="robots" content="noindex">'
  ].join('\n');
  const html = '<!doctype html>\n<html lang="' + (en ? 'en' : 'ar') + '" dir="' + (en ? 'ltr' : 'rtl') + '">\n<head>\n' +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<title>' + htmlEsc(t.title) + '</title>\n' + meta + '\n' +
    '<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#f4f1ea;color:#08333c;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}' +
    '.card{max-width:420px;background:#fff;border:1px solid #e3ddcf;border-radius:18px;padding:26px 22px;text-align:center;box-shadow:0 10px 30px rgba(8,51,60,.08)}' +
    '.ic{width:56px;height:56px;border-radius:50%;background:#f4f1ea;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:26px}' +
    'h1{font-size:20px;margin:0 0 10px}p{font-size:15px;line-height:1.7;margin:0 0 14px;color:#3d5b60}' +
    '.demo{font-size:13px;background:#fff7e6;border:1px solid #f0d9a8;color:#7a5a13;border-radius:10px;padding:10px 12px;margin:0 0 18px;line-height:1.6}' +
    'a.btn{display:inline-block;background:#08333c;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px;font-size:15px}' +
    '.brand{font-size:12px;color:#7d8f92;margin-top:16px}</style>\n</head>\n<body>\n<div class="card">\n' +
    '<div class="ic">🔒</div>\n<h1>' + htmlEsc(t.head) + '</h1>\n<p>' + htmlEsc(t.body) + '</p>\n' +
    '<div class="demo">' + htmlEsc(t.demo) + '</div>\n<a class="btn" href="/">' + htmlEsc(t.cta) + '</a>\n' +
    '<div class="brand">Luxury Vacations</div>\n</div>\n</body>\n</html>\n';
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(req.method === 'HEAD' ? '' : html);
}

function serveShare(req, res, id, lang) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = (String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https');
  const base = host ? proto + '://' + host : '';
  const en = String(lang || '').toLowerCase() === 'en';
  const prop = shareProperty(id);
  /* إعلان مطلوب بس غير موجود أو مش منشور: صفحة «غير متاح» — مش إعلان تاني */
  if (id && !prop) return serveUnavailable(req, res, en, base);
  const title = prop ? String(prop.title || 'Luxury Vacations') : 'Luxury Vacations';
  const nightly = prop && prop.nightly ? Number(prop.nightly) : 0;
  const guests = prop && prop.guests ? Number(prop.guests) : 0;
  const place = prop ? String(prop.location || '') : '';
  const bits = [];
  if (prop) {
    if (en) {
      if (place) bits.push(place);
      if (guests) bits.push(guests + (guests === 1 ? ' guest' : ' guests'));
      if (nightly) bits.push(nightly.toLocaleString('en-US') + ' EGP a night');
      bits.push('booking deposit held');
      bits.push(DEMO_TAG_EN);
    } else {
      if (place) bits.push(place);
      if (guests) bits.push(guests + ' أفراد');
      if (nightly) bits.push(nightly.toLocaleString('en-US') + ' ج.م / ليلة');
      bits.push('جدية الحجز محتجزة');
      bits.push(DEMO_TAG_AR);
    }
  } else {
    bits.push(en
      ? 'Book a chalet or villa on the coast: the deposit is held, and the money moves only after handover is confirmed.'
      : 'احجز شاليه أو فيلا على الساحل: جدية الحجز محتجزة، وتأكيد استلام قبل تحويل المبلغ.');
    bits.push(en ? DEMO_TAG_EN : DEMO_TAG_AR);
  }
  const desc = bits.join(' · ');
  const imgName = shareImageName(prop);
  const image = /^https?:\/\//i.test(imgName)
    ? imgName
    : (imgName ? base + '/img/' + imgName.split('/').map(encodeURIComponent).join('/') + '.jpg' : base + '/icon-512.png');
  const url = base + '/s/' + encodeURIComponent(id || '') + (en ? '?l=en' : '');
  const meta = [
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Luxury Vacations">',
    '<meta property="og:title" content="' + htmlEsc(title) + '">',
    '<meta property="og:description" content="' + htmlEsc(desc) + '">',
    '<meta property="og:url" content="' + htmlEsc(url) + '">',
    '<meta property="og:image" content="' + htmlEsc(image) + '">',
    '<meta property="og:image:alt" content="' + htmlEsc(title) + '">',
    '<meta property="og:locale" content="' + (en ? 'en_US' : 'ar_EG') + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + htmlEsc(title) + '">',
    '<meta name="twitter:description" content="' + htmlEsc(desc) + '">',
    '<meta name="twitter:image" content="' + htmlEsc(image) + '">',
    '<link rel="canonical" href="' + htmlEsc(url) + '">'
  ].join('\n');
  fs.readFile(path.join(ROOT, 'index.html'), 'utf8', (err, html) => {
    if (err) { res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); res.end('error'); return; }
    let out = html
      .replace(/<title>[\s\S]*?<\/title>/i, '<title>' + htmlEsc(title) + ' — Luxury Vacations</title>')
      .replace('</head>', meta + '\n</head>');
    if (prop) {
      out = out.replace('<head>', '<head>\n<script>try{if(!location.hash){history.replaceState(null,"","/#/property/' +
        encodeURIComponent(prop.id) + '");}}catch(e){}</script>');
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(req.method === 'HEAD' ? '' : out);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;

  if (p === '/health') return sendJSON(res, 200, { ok: true, demo: DEMO_MODE, bookings: db.prepare('SELECT count(*) AS c FROM bookings').get().c });

  /* التقويم المنشور للاستيراد في Airbnb / Booking */
  if (p.startsWith('/ical/') && p.endsWith('.ics')) {
    const id = p.slice('/ical/'.length, -'.ics'.length);
    const prop = propertyById(id);
    if (!prop) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    const rows = db.prepare("SELECT code, check_in, check_out FROM bookings WHERE property_id=? AND state IN ('awaiting_owner','confirmed','handed_over','completed')").all(id);
    const fmt = (iso) => String(iso).replace(/-/g, '');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Luxury Vacations//Availability//AR',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + String(prop.title || 'Luxury Vacations').replace(/[\r\n]/g, ' ')
    ];
    rows.forEach((r) => {
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + (r.code || r.check_in) + '-luxuryvacations@' + id);
      lines.push('DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z');
      lines.push('DTSTART;VALUE=DATE:' + fmt(r.check_in));
      lines.push('DTEND;VALUE=DATE:' + fmt(r.check_out));
      lines.push('SUMMARY:محجوز — Luxury Vacations');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const body = lines.join('\r\n') + '\r\n';
    res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="' + id + '.ics"', 'cache-control': 'no-store' });
    res.end(body);
    return;
  }

  /* رابط مشاركة الوحدة: صفحة التطبيق برأس معاينة لواتساب وفيسبوك */
  if (p.indexOf('/s/') === 0 && (req.method === 'GET' || req.method === 'HEAD')) {
    return serveShare(req, res, decodeURIComponent(p.slice(3)).replace(/\/+$/, ''), u.searchParams.get('l'));
  }

  if (!p.startsWith('/api/')) return serveStatic(req, res, p);

  try {
    /* كل تغيير ناجح بيبلّغ المتصفحات المتوصلة */
    if (req.method === 'POST') res.on('finish', () => { if (res.statusCode < 400) bump(); });

    /* --- عام --- */
    if (p === '/api/config') return sendJSON(res, 200, { ok: true, demo: DEMO_MODE });
    if (p === '/api/rev') return sendJSON(res, 200, { ok: true, rev: REV });
    if (p === '/api/events') return openSSE(req, res);

    if (p === '/api/login' && req.method === 'POST') {
      const body = await readBody(req);
      const acc = accountByUsername(body.username);
      if (!acc || !checkPassword(body.password, acc.pass)) return sendJSON(res, 401, { error: 'اسم المستخدم أو كلمة المرور غلط' });
      const token = createSession(acc.id);
      return sendJSON(res, 200, { ok: true, user: selfUser(acc) }, {
        'set-cookie': 'lv_sid=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (SESSION_DAYS * 86400) + (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '')
      });
    }

    if (p === '/api/register' && req.method === 'POST') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').trim();
      const role = body.role === 'owner' ? 'owner' : (body.role === 'company' ? 'company' : 'tenant');
      const password = String(body.password || '');
      if (name.length < 3) return sendJSON(res, 400, { error: 'اكتب الاسم بالكامل' });
      if (!/^01\d{9}$/.test(phone)) return sendJSON(res, 400, { error: 'رقم الموبايل لازم ١١ رقم يبدأ بـ 01' });
      if (password.length < 6) return sendJSON(res, 400, { error: 'كلمة المرور ٦ حروف على الأقل' });
      if (accountByUsername(phone)) return sendJSON(res, 409, { error: 'الرقم مسجل بالفعل' });
      const id = rid('u');
      const data = { name, phone, nationalId: String(body.nationalId || ''), instaPay: '', since: todayCairo(), verified: !!body.nationalId, idDoc: null };
      if (role === 'company') {
        data.verified = false;
        data.company = { legal: String(body.legal || '').trim().slice(0, 120), cr: '', tax: '', lic: '', status: 'none', note: '', submittedAt: null, reviewedAt: null, docs: [null, null, null] };
      }
      db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
        .run(id, role, phone, hashPassword(password), JSON.stringify(data), nowISO());
      const token = createSession(id);
      return sendJSON(res, 201, { ok: true, user: selfUser(accountById(id)) }, {
        'set-cookie': 'lv_sid=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (SESSION_DAYS * 86400) + (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '')
      });
    }

    const acc = currentAccount(req);

    /* الحالة العامة: الزائر بياخد الوحدات والتواريخ المحجوزة، والمسجّل بياخد بياناته أيضًا */
    if (p === '/api/state') {
      const props = allProperties(acc);
      const users = [];
      /* قايمة الحسابات بتظهر في وضع الديمو بس — ممنوع تتحمل حسابات حقيقية أو بيانات شخصية */
      if (DEMO_MODE) db.prepare('SELECT id, role, data FROM accounts').all().forEach((r) => {
        const d = JSON.parse(r.data);
        users.push({ id: r.id, name: d.name || '', role: r.role, verified: !!d.verified, since: d.since || null });
      });
      const busy = db.prepare("SELECT property_id, check_in, check_out, data FROM bookings WHERE state IN ('awaiting_owner','confirmed','handed_over','completed')").all()
        .map((r) => ({ propertyId: r.property_id, checkIn: r.check_in, checkOut: r.check_out, source: 'booking' }))
        .concat(db.prepare('SELECT property_id, start_date, end_date FROM ical_blocks').all()
          .map((r) => ({ propertyId: r.property_id, checkIn: r.start_date, checkOut: r.end_date, source: 'ical' })));
      if (!acc) return sendJSON(res, 200, { ok: true, me: null, users, properties: props, bookings: [], notifs: [], deletedNotifs: [], busy, cart: null });
      const deletedNotifs = db.prepare('SELECT id FROM notif_deletes ORDER BY deleted_at DESC LIMIT 500').all().map((r) => r.id);
      return sendJSON(res, 200, { ok: true, me: selfUser(acc), users, properties: props, bookings: bookingsFor(acc), notifs: notifsFor(acc.id), deletedNotifs: deletedNotifs, busy, cart: cartFor(acc.id), messages: messagesForAccount(acc) });
    }

    /* تشخيص للقراءة فقط (إدارة فقط): مسار قاعدة البيانات وحجمها وأعداد الصفوف + محتوى مجلد البيانات */
    if (p === '/api/_diag') {
      if (!acc || acc.role !== 'admin') return sendJSON(res, 403, { error: 'forbidden' });
      const statOf = (f) => { try { const st = fs.statSync(f); return { path: f, size: st.size, mtime: st.mtime.toISOString() }; } catch (e) { return { path: f, error: String(e.code || e.message) }; } };
      const listDir = (d) => { try { return fs.readdirSync(d).map((n) => { const fp = path.join(d, n); const st = fs.statSync(fp); return { name: n, size: st.size, mtime: st.mtime.toISOString(), dir: st.isDirectory() }; }); } catch (e) { return String(e.code || e.message); } };
      const countIn = (f, t) => { try { const d2 = new DatabaseSync(f); const c = d2.prepare('SELECT count(*) AS c FROM ' + t).get().c; d2.close(); return c; } catch (e) { return String(e.code || e.message); } };
      const root = '/app/data';
      const alt = path.join(root, 'chalet', 'lv.db');
      const live = (t) => { try { return db.prepare('SELECT count(*) AS c FROM ' + t).get().c; } catch (e) { return String(e.code || e.message); } };
      return sendJSON(res, 200, {
        ok: true, dataDir: DATA_DIR,
        db: statOf(path.join(DATA_DIR, 'lv.db')),
        counts: { accounts: live('accounts'), properties: live('properties'), bookings: live('bookings'), payments: live('payments') },
        dataRootListing: listDir(root),
        chaletDb: statOf(alt),
        chaletDbCounts: { accounts: countIn(alt, 'accounts'), properties: countIn(alt, 'properties'), bookings: countIn(alt, 'bookings') }
      });
    }

    if (!acc) return sendJSON(res, 401, { error: 'يتطلب تسجيل الدخول' });

    if (p === '/api/logout' && req.method === 'POST') {
      const token = readCookies(req).lv_sid;
      if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
      return sendJSON(res, 200, { ok: true }, { 'set-cookie': 'lv_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
    }

    if (p === '/api/me') return sendJSON(res, 200, { ok: true, user: selfUser(acc) });

    if (p === '/api/password' && req.method === 'POST') {
      const body = await readBody(req);
      const row = db.prepare('SELECT pass FROM accounts WHERE id=?').get(acc.id);
      if (!row || !checkPassword(String(body.current || ''), row.pass)) {
        return sendJSON(res, 403, { error: 'كلمة المرور الحالية غلط' });
      }
      const next = String(body.next || '');
      if (next.length < 6) return sendJSON(res, 400, { error: 'كلمة المرور الجديدة ٦ حروف على الأقل' });
      if (next === String(body.current || '')) return sendJSON(res, 400, { error: 'اختار كلمة مرور مختلفة عن الحالية' });
      db.prepare('UPDATE accounts SET pass=? WHERE id=?').run(hashPassword(next), acc.id);
      /* كل الجلسات التانية تتقفل، والجلسة الحالية تفضل شغالة */
      const keep = readCookies(req).lv_sid;
      db.prepare('DELETE FROM sessions WHERE account_id=? AND token<>?').run(acc.id, keep || '');
      return sendJSON(res, 200, { ok: true });
    }

    /* ---- حسابات الشركات ---- */
    if (p === '/api/company/mine' && req.method === 'GET') {
      if (acc.role !== 'company') return sendJSON(res, 403, { error: 'هذا الحساب ليس حساب شركة' });
      const d = acc.data || {};
      const units = db.prepare('SELECT data FROM properties WHERE owner_id=?').all(acc.id).map((r) => JSON.parse(r.data));
      const bk = db.prepare('SELECT count(*) AS c FROM bookings WHERE owner_id=?').get(acc.id).c;
      const docs = ((d.company || {}).docs || []).map((x) => (x ? { name: x.name || '', at: x.at || null } : null));
      return sendJSON(res, 200, { ok: true, company: Object.assign({}, d.company || {}, { docs }), units, bookingsCount: bk });
    }

    if (p === '/api/company/doc' && req.method === 'POST') {
      if (acc.role !== 'company') return sendJSON(res, 403, { error: 'هذا الحساب ليس حساب شركة' });
      const body = await readBody(req);
      const i = Number(body.index);
      if (!(i >= 0 && i <= 2)) return sendJSON(res, 400, { error: 'مستند غير معروف' });
      const dataUrl = String(body.dataUrl || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) return sendJSON(res, 400, { error: 'الملف لازم يكون صورة' });
      if (dataUrl.length > 430 * 1024) return sendJSON(res, 413, { error: 'الصورة كبيرة — جرب صورة أوضح وأصغر' });
      const d = acc.data || {};
      d.company = d.company || {};
      d.company.docs = Array.isArray(d.company.docs) ? d.company.docs : [null, null, null];
      d.company.docs[i] = { name: String(body.name || '').slice(0, 80), at: nowISO(), dataUrl };
      if (d.company.status === 'rejected') { d.company.status = 'none'; d.company.note = ''; }
      db.prepare('UPDATE accounts SET data=? WHERE id=?').run(JSON.stringify(d), acc.id);
      return sendJSON(res, 200, { ok: true, docs: d.company.docs.map((x) => (x ? { name: x.name, at: x.at } : null)) });
    }

    if (p === '/api/company/submit' && req.method === 'POST') {
      if (acc.role !== 'company') return sendJSON(res, 403, { error: 'هذا الحساب ليس حساب شركة' });
      const body = await readBody(req);
      const d = acc.data || {};
      d.company = d.company || {};
      const c = d.company;
      c.legal = String(body.legal || c.legal || '').trim().slice(0, 120);
      c.cr = String(body.cr || c.cr || '').trim().slice(0, 40);
      c.tax = String(body.tax || c.tax || '').trim().slice(0, 40);
      c.lic = String(body.lic || c.lic || '').trim().slice(0, 40);
      if (!c.legal || !c.cr || !c.tax) return sendJSON(res, 400, { error: 'اكمل اسم الكيان والسجل التجاري والرقم الضريبي' });
      const have = (Array.isArray(c.docs) ? c.docs : []).filter(Boolean).length;
      if (have < 2) return sendJSON(res, 400, { error: 'ارفع صورة البطاقة الضريبية والسجل التجاري الأول' });
      c.status = 'pending'; c.submittedAt = nowISO(); c.note = '';
      db.prepare('UPDATE accounts SET data=? WHERE id=?').run(JSON.stringify(d), acc.id);
      db.prepare("SELECT id FROM accounts WHERE role='admin'").all().forEach((a) => {
        pushNotif(a.id, 'طلب توثيق شركة جديد: ' + (d.name || 'شركة'), { link: '#/admin' });
      });
      return sendJSON(res, 200, { ok: true, company: Object.assign({}, c, { docs: c.docs.map((x) => (x ? { name: x.name, at: x.at } : null)) }) });
    }

    if (p === '/api/admin/companies' && req.method === 'GET') {
      if (acc.role !== 'admin') return sendJSON(res, 403, { error: 'للإدارة بس' });
      const rows = db.prepare("SELECT id, data FROM accounts WHERE role='company' ORDER BY created_at").all().map((r) => {
        let d = {};
        try { d = JSON.parse(r.data) || {}; } catch (e) {}
        const c = d.company || {};
        const units = db.prepare('SELECT count(*) AS n FROM properties WHERE owner_id=?').get(r.id).n;
        return { id: r.id, name: d.name || '', phone: d.phone || '', company: Object.assign({}, c, { docs: (c.docs || []).map((x) => (x ? { name: x.name || '', at: x.at || null, dataUrl: x.dataUrl || null } : null)) }), units };
      });
      return sendJSON(res, 200, { ok: true, companies: rows });
    }

    if (p === '/api/admin/companies/review' && req.method === 'POST') {
      if (acc.role !== 'admin') return sendJSON(res, 403, { error: 'للإدارة بس' });
      const body = await readBody(req);
      const target = accountById(String(body.id || ''));
      if (!target || target.role !== 'company') return sendJSON(res, 404, { error: 'الشركة غير موجودة' });
      const decision = body.decision === 'approved' ? 'approved' : 'rejected';
      const d = target.data || {};
      d.company = d.company || {};
      d.company.status = decision;
      d.company.reviewedAt = nowISO();
      d.company.note = String(body.note || '').slice(0, 200);
      d.verified = decision === 'approved';
      db.prepare('UPDATE accounts SET data=? WHERE id=?').run(JSON.stringify(d), target.id);
      pushNotif(target.id, decision === 'approved'
        ? 'تم توثيق شركتك — يمكنك نشر وحداتك الآن.'
        : 'تم رفض طلب توثيق شركتك — راجع البيانات والمستندات وأرسل الطلب مرة أخرى.', { link: '#/company' });
      return sendJSON(res, 200, { ok: true, status: decision });
    }

    if (p === '/api/notifs/read' && req.method === 'POST') {
      const body = await readBody(req).catch(() => ({}));
      const only = body && body.bookingId ? String(body.bookingId) : null;
      const rows = db.prepare('SELECT id,data FROM notifs WHERE user_id=?').all(acc.id);
      rows.forEach((r) => {
        const n = JSON.parse(r.data);
        if (n.read) return;
        if (only && n.bookingId !== only) return;
        n.read = true;
        db.prepare('UPDATE notifs SET data=? WHERE id=?').run(JSON.stringify(n), r.id);
      });
      return sendJSON(res, 200, { ok: true });
    }

    if (p === '/api/cart' && req.method === 'GET') {
      return sendJSON(res, 200, { ok: true, cart: cartFor(acc.id) });
    }

    if (p === '/api/cart' && req.method === 'POST') {
      const body = await readBody(req);
      const out = cartSave(acc, body);
      if (out.error) return sendJSON(res, out.status, { error: out.error });
      return sendJSON(res, 200, { ok: true, cart: out.cart });
    }

    if (p === '/api/cart' && req.method === 'DELETE') {
      db.prepare('DELETE FROM carts WHERE account_id=?').run(acc.id);
      return sendJSON(res, 200, { ok: true, cart: null });
    }

    /* ---------- أسعار الوحدة + تقويم iCal ---------- */
    if (p.startsWith('/api/properties/') && p.endsWith('/settings') && req.method === 'GET') {
      const id = p.slice('/api/properties/'.length, -'/settings'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      if (acc.role !== 'owner' && acc.role !== 'admin') return sendJSON(res, 403, { error: 'للمالك بس' });
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة ليست ملكك' });
      const sources = db.prepare('SELECT url, last_status, last_fetch FROM ical_sources WHERE property_id=?').all(id);
      const stale = sources.filter((s2) => !s2.last_fetch || (Date.now() - new Date(s2.last_fetch).getTime()) > 15 * 60000);
      if (stale.length) await refreshIcalFor(id);
      const fresh = db.prepare('SELECT url, last_status, last_fetch FROM ical_sources WHERE property_id=?').all(id);
      const proto = req.headers['x-forwarded-proto'] || 'https';
      return sendJSON(res, 200, {
        ok: true,
        pricing: prop.pricing || {},
        nightly: prop.nightly,
        sources: fresh,
        exportUrl: proto + '://' + (req.headers['x-forwarded-host'] || req.headers.host) + '/ical/' + id + '.ics',
        blocks: icalBlocks(id)
      });
    }

    if (p.startsWith('/api/properties/') && p.endsWith('/pricing') && req.method === 'POST') {
      const id = p.slice('/api/properties/'.length, -'/pricing'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة ليست ملكك' });
      const body = await readBody(req);
      const num = (v) => Math.max(0, Math.round(Number(v) || 0));
      const cleanRanges = (list) => (Array.isArray(list) ? list : []).slice(0, 20).map((r) => ({
        from: /^\d{4}-\d{2}-\d{2}$/.test(String(r.from)) ? r.from : null,
        to: /^\d{4}-\d{2}-\d{2}$/.test(String(r.to)) ? r.to : null,
        price: num(r.price),
        label: String(r.label || '').slice(0, 40)
      })).filter((r) => r.from && r.to && r.to >= r.from && r.price > 0);
      const base = num(body.base);
      if (base < 200) return sendJSON(res, 400, { error: 'السعر الأساسي لازم يكون ٢٠٠ ج.م على الأقل' });
      const pricing = { weekend: num(body.weekend) || 0, seasons: cleanRanges(body.seasons), holidays: cleanRanges(body.holidays) };
      prop.nightly = base;
      prop.pricing = pricing;
      db.prepare('UPDATE properties SET data=? WHERE id=?').run(JSON.stringify(prop), id);
      return sendJSON(res, 200, { ok: true, pricing, nightly: base });
    }

    /* قفل/فتح وحدة: المالك يقفلها (بعد إلغائه حجزًا مؤكدًا)، والإدارة بس هي اللي تفتحها */
    if (p.startsWith('/api/properties/') && p.endsWith('/lock') && req.method === 'POST') {
      const id = p.slice('/api/properties/'.length, -'/lock'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      const body = await readBody(req);
      const locked = !!body.locked;
      if (locked) {
        if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة ليست ملكك' });
        prop.lockReason = String(body.reason || 'owner_cancelled').slice(0, 40);
        prop.lockedAt = nowISO();
      } else {
        if (acc.role !== 'admin') return sendJSON(res, 403, { error: 'فتح الوحدة للإدارة فقط' });
        delete prop.lockReason;
        delete prop.lockedAt;
        prop.unlockedAt = nowISO();
        prop.unlockedBy = acc.id;
      }
      db.prepare('UPDATE properties SET data=? WHERE id=?').run(JSON.stringify(prop), id);
      return sendJSON(res, 200, { ok: true, property: prop });
    }

    if (p.startsWith('/api/properties/') && p.endsWith('/ical') && req.method === 'POST') {
      const id = p.slice('/api/properties/'.length, -'/ical'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة ليست ملكك' });
      const body = await readBody(req);
      const urls = (Array.isArray(body.urls) ? body.urls : []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, 4);
      for (const u of urls) {
        const safe = assertPublicUrl(u);
        if (safe.error) return sendJSON(res, 400, { error: safe.error + ' — ' + u.slice(0, 60) });
      }
      db.prepare('DELETE FROM ical_sources WHERE property_id=?').run(id);
      const ins = db.prepare('INSERT INTO ical_sources(property_id,url,last_status,last_fetch) VALUES(?,?,?,?)');
      urls.forEach((u) => ins.run(id, u, 'pending', null));
      db.prepare('DELETE FROM ical_blocks WHERE property_id=?').run(id);
      const results = await refreshIcalFor(id);
      const sources = db.prepare('SELECT url, last_status, last_fetch FROM ical_sources WHERE property_id=?').all(id);
      return sendJSON(res, 200, { ok: true, results, sources, blocks: icalBlocks(id) });
    }

    /* سداد أي مرحلة في أي وقت — الميعاد آخر يوم للسداد مش اليوم الوحيد */
    if (/^\/api\/bookings\/[^/]+\/pay$/.test(p) && req.method === 'POST') {
      const bid = p.split('/')[3];
      const row = db.prepare('SELECT data FROM bookings WHERE id=?').get(bid);
      if (!row) return sendJSON(res, 404, { error: 'الحجز غير موجود' });
      const b = JSON.parse(row.data);
      if (acc.role !== 'admin' && b.tenantId !== acc.id) return sendJSON(res, 403, { error: 'السداد للمستأجر صاحب الحجز' });
      const dead = ['cancelled', 'cancelled_owner', 'cancelled_tenant', 'cancelled_auto', 'declined', 'rejected', 'expired', 'cancelled_timeout', 'cancelled_late_payment'];
      if (dead.indexOf(b.state) > -1) return sendJSON(res, 409, { error: 'الحجز ملغي — لا يوجد سداد' });
      const total = Number(b.total || 0);
      const paid = paidAmountOf(b);
      const left = Math.round((total - paid) * 100) / 100;
      if (left < 1) return sendJSON(res, 400, { error: 'الحجز مسدد بالكامل' });
      const paidStep = (st) => (b.pays || []).some((x) => x.stepKey === st.key && ['paid', 'held', 'released'].indexOf(x.status) > -1);
      const open = (b.schedule || []).filter((st) => !paidStep(st));
      const body = await readBody(req);
      let targets;
      if (body.all) {
        targets = open;
      } else {
        const key = String(body.key || '');
        const st = open.filter((x) => x.key === key)[0];
        if (!st) return sendJSON(res, 400, { error: 'المرحلة غير موجودة أو مدفوعة بالفعل' });
        targets = [st];
      }
      if (!targets.length) return sendJSON(res, 400, { error: 'لا يوجد مراحل متبقية' });
      const sum = Math.round(targets.reduce((a, st) => a + Number(st.amount || 0), 0) * 100) / 100;
      if (sum > left + 1) return sendJSON(res, 400, { error: 'المبلغ أكبر من الباقي على الحجز' });
      const at = nowISO();
      const ref = rid('pi');
      b.pays = b.pays || [];
      targets.forEach((st) => {
        b.pays.push({ kind: st.key === 'dep' ? 'deposit' : st.key, stepKey: st.key, amount: st.amount, status: 'paid', ref, intentId: ref, at });
      });
      b.log = b.log || [];
      b.log.push({ at, text: body.all ? ('سداد الباقي بالكامل — ' + sum + '.' ) : ('سداد مرحلة «' + targets[0].label + '» بمبلغ ' + sum + '.') });
      db.prepare('UPDATE bookings SET data=? WHERE id=?').run(JSON.stringify(b), bid);
      pushNotif(b.ownerId, 'سداد في حجز ' + b.code + ': ' + (body.all ? 'الباقي بالكامل' : targets[0].label) + ' — ' + sum + '.');
      return sendJSON(res, 200, { ok: true, booking: b, paidNow: sum, paidTotal: Math.round((paid + sum) * 100) / 100, remaining: Math.round((left - sum) * 100) / 100 });
    }

    if (/^\/api\/bookings\/[^/]+\/messages$/.test(p)) {
      const bid = p.split('/')[3];
      const row = db.prepare('SELECT data FROM bookings WHERE id=?').get(bid);
      if (!row) return sendJSON(res, 404, { error: 'الحجز غير موجود' });
      const b = JSON.parse(row.data);
      if (acc.role !== 'admin' && b.tenantId !== acc.id && b.ownerId !== acc.id) return sendJSON(res, 403, { error: 'المحادثة مش بتاعتك' });
      if (req.method === 'GET') {
        /* القراءة أيضًا ممنوعة قبل سداد ١٠٠٪ — السيرفر مش بس الواجهة */
        if (acc.role !== 'admin' && !chatOpen(b)) return sendJSON(res, 403, { error: 'المحادثة مقفولة حتى الحجز يتسدد بالكامل ويتأكد', open: false });
        return sendJSON(res, 200, { ok: true, messages: messagesFor(bid), open: chatOpen(b) });
      }
      if (req.method === 'POST') {
        const body = await readBody(req);
        if (!chatOpen(b)) return sendJSON(res, 403, { error: 'المحادثة مقفولة حتى الحجز يتسدد بالكامل ويتأكد', open: false });
        const text = String(body.text || '').trim().slice(0, 600);
        if (!text) return sendJSON(res, 400, { error: 'الرسالة فاضية' });
        if (/[0-9\u0660-\u0669]/.test(text)) return sendJSON(res, 400, { error: 'الأرقام ممنوعة في المحادثة' });
        if (/https?:\/\/|www\.|@[a-z0-9_.]{2,}/i.test(text)) return sendJSON(res, 400, { error: 'الروابط ممنوعة في المحادثة' });
        const toId = b.tenantId === acc.id ? b.ownerId : b.tenantId;
        const msg = { id: rid('m'), bookingId: b.id, from: acc.id, to: toId, text, at: nowISO() };
        db.prepare('INSERT INTO messages(id,booking_id,from_id,to_id,text,created_at) VALUES(?,?,?,?,?,?)')
          .run(msg.id, msg.bookingId, msg.from, msg.to, msg.text, msg.at);
        const prop = propertyById(b.propertyId) || {};
        pushNotif(toId, (acc.data.name || 'الطرف الآخر') + ': رسالة جديدة على «' + (prop.title || b.code) + '»', {
          bookingId: b.id, kind: 'chat', link: '#/chat/' + b.id
        });
        return sendJSON(res, 201, { ok: true, message: msg });
      }
    }

    if (p === '/api/bookings' && req.method === 'POST') {
      const body = await readBody(req);
      const out = createBooking(acc, body);
      if (out.error) return sendJSON(res, out.status, { error: out.error });
      return sendJSON(res, 201, { ok: true, booking: out.booking });
    }

    if (p.startsWith('/api/bookings/') && p.endsWith('/state') && req.method === 'POST') {
      const id = p.slice('/api/bookings/'.length, -'/state'.length);
      const body = await readBody(req);
      const out = updateBookingState(acc, id, body);
      if (out.error) return sendJSON(res, out.status, { error: out.error });
      return sendJSON(res, 200, { ok: true, booking: out.booking });
    }

    /* طلب إلغاء بالظروف القاهرة: المستأجر يبعته، والقرار للإدارة، ومحفوظ على السيرفر
       عشان الأدمن يشوفه من أي جهاز. */
    if (p.startsWith('/api/bookings/') && p.endsWith('/cancel-request') && req.method === 'POST') {
      const id = p.slice('/api/bookings/'.length, -'/cancel-request'.length);
      const row = db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
      if (!row) return sendJSON(res, 404, { error: 'الحجز غير موجود' });
      const b = JSON.parse(row.data);
      if (b.tenantId !== acc.id) return sendJSON(res, 403, { error: 'الحجز ليس لك' });
      if (b.cancelRequest && b.cancelRequest.status === 'pending') return sendJSON(res, 409, { error: 'الطلب مُرسَل بالفعل وبانتظار قرار الإدارة' });
      const at = nowISO();
      b.cancelRequest = { kind: 'force_majeure', at: at, by: acc.id, status: 'pending' };
      b.log = b.log || [];
      b.log.push({ at: at, text: 'طلب المستأجر إلغاء بظروف قاهرة — بانتظار قرار الإدارة (استرداد كامل ١٠٠٪ في حال الموافقة).' });
      db.prepare('UPDATE bookings SET data=? WHERE id=?').run(JSON.stringify(b), id);
      const paid = forcePaid(b);
      db.prepare("SELECT id FROM accounts WHERE role='admin'").all().forEach((a) => {
        pushNotif(a.id, 'طلب إلغاء بظروف قاهرة على حجز ' + b.code + ' — المبلغ المدفوع ' + paid + ' ج.م. راجعه من لوحة الإدارة.', { kind: 'force', link: '#/admin' });
      });
      return sendJSON(res, 200, { ok: true, booking: b });
    }

    /* قرار الإدارة في طلب الظروف القاهرة */
    if (p.startsWith('/api/bookings/') && p.endsWith('/cancel-decision') && req.method === 'POST') {
      if (acc.role !== 'admin') return sendJSON(res, 403, { error: 'القرار للإدارة فقط' });
      const id = p.slice('/api/bookings/'.length, -'/cancel-decision'.length);
      const row = db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
      if (!row) return sendJSON(res, 404, { error: 'الحجز غير موجود' });
      const b = JSON.parse(row.data);
      const body = await readBody(req);
      const at = nowISO();
      b.log = b.log || [];
      if (body.decision === 'approve') {
        const paid = forceSettle(b, at);
        b.state = 'cancelled_tenant';
        b.cancelPolicy = 'force';
        b.cancelledAt = at;
        b.cancelRequest = null;
        b.log.push({ at: at, text: 'وافقت الإدارة على الإلغاء بالظروف القاهرة: يُسترد للمستأجر ' + paid + ' ج.م كاملة (شاملة المصاريف الإدارية)، ولا تعويض للمالك.' });
        if (b.tenantId) pushNotif(b.tenantId, 'وافقت الإدارة على طلب إلغاء حجزك ' + b.code + ' بظروف قاهرة. سيُسترد لك المبلغ كامل ' + paid + ' ج.م (جدية الحجز + المصاريف الإدارية).', { kind: 'cancel', link: '#/booking/' + b.id });
        if (b.ownerId) pushNotif(b.ownerId, 'وافقت الإدارة على إلغاء حجز ' + b.code + ' بظروف قاهرة. المبلغ يُسترد للمستأجر كاملًا، ولا تعويض لك.', { kind: 'cancel', link: '#/booking/' + b.id });
      } else {
        b.cancelRequest = null;
        b.log.push({ at: at, text: 'رفضت الإدارة طلب الإلغاء بالظروف القاهرة — الحجز كما هو.' });
        if (b.tenantId) pushNotif(b.tenantId, 'رفضت الإدارة طلب الإلغاء بالظروف القاهرة على حجز ' + b.code + '. الحجز كما هو.', { kind: 'cancel', link: '#/booking/' + b.id });
      }
      db.prepare('UPDATE bookings SET state=?, data=? WHERE id=?').run(b.state, JSON.stringify(b), id);
      return sendJSON(res, 200, { ok: true, booking: b });
    }

    if (p === '/api/properties' && req.method === 'POST') {
      const body = await readBody(req);
      if (acc.role !== 'owner' && acc.role !== 'admin' && acc.role !== 'company') return sendJSON(res, 403, { error: 'إضافة الوحدات للمالكين والشركات الموثقة بس' });
      if (acc.role === 'company') {
        const cc = (acc.data && acc.data.company) || {};
        if (cc.status !== 'approved') return sendJSON(res, 403, { error: 'النشر متاح بعد ما الإدارة توثق الشركة. ارفع السجل التجاري والبطاقة الضريبية من صفحة الشركة واستنى الموافقة.' });
      }
      const prop = body.property && typeof body.property === 'object' ? body.property : null;
      if (!prop || !prop.title) return sendJSON(res, 400, { error: 'بيانات الوحدة ناقصة' });
      const id = rid('p');
      const clean = {
        id, ownerId: acc.id, title: String(prop.title).slice(0, 120),
        location: String(prop.location || ''), area: Number(prop.area) || 0, distance: Number(prop.distance) || 0,
        nightly: Number(prop.nightly) || 0, bedrooms: Number(prop.bedrooms) || 1, bathrooms: Number(prop.bathrooms) || 1,
        guests: Number(prop.guests) || 2, scenes: Array.isArray(prop.scenes) ? prop.scenes.slice(0, 3) : [],
        amenities: Array.isArray(prop.amenities) ? prop.amenities.slice(0, 20) : [],
        mode: prop.mode === 'weeks' ? 'weeks' : 'days', minNights: Number(prop.minNights) || 1,
        maxNights: 0, weekStart: Number(prop.weekStart) || 5, maxWeeks: Number(prop.maxWeeks) || 0,
        desc: String(prop.desc || '').slice(0, 600), rating: 4.5, reviews: 0, active: true
      };
      if (clean.nightly < 200) return sendJSON(res, 400, { error: 'اكتب سعر ليلة صحيح' });
      db.prepare('INSERT INTO properties(id,owner_id,active,data,created_at) VALUES(?,?,?,?,?)')
        .run(id, acc.id, 1, JSON.stringify(clean), nowISO());
      return sendJSON(res, 201, { ok: true, property: clean });
    }

    if (p === '/api/availability') {
      const pid = u.searchParams.get('propertyId') || '';
      const from = u.searchParams.get('from') || '';
      const to = u.searchParams.get('to') || '';
      if (!pid || !from || !to) return sendJSON(res, 400, { error: 'ناقص بيانات' });
      return sendJSON(res, 200, { ok: true, available: !overlaps(pid, from, to) });
    }

    return sendJSON(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('api error', p, e && e.message);
    return sendJSON(res, 500, { error: 'خطأ في السيرفر' });
  }
});

/* حساب شركة تجريبي جاهز للتجربة (بيتعمل مرة واحدة لو غير موجود) */
function ensureDemoCompany() {
  const phone = '01000000020';
  const exists = db.prepare('SELECT id FROM accounts WHERE username=?').get(phone);
  if (exists) return;
  const data = {
    name: 'شركة ساحل للاستثمار العقاري (SAMPLE)', phone, nationalId: '', instaPay: '', since: todayCairo(),
    verified: false, idDoc: null,
    company: { legal: 'شركة ساحل للاستثمار العقاري (SAMPLE)', cr: '', tax: '', lic: '', status: 'none', note: '', submittedAt: null, reviewedAt: null, docs: [null, null, null] }
  };
  db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
    .run('u-company-demo', 'company', phone, hashPassword('123456'), JSON.stringify(data), nowISO());
  console.log('demo company account created: ' + phone);
}

/* حساب الإدارة التجريبي: لازم يكون موجود وداخل بـ 1234 عشان مراجعة طلبات توثيق الشركات */
function ensureDemoAdmin() {
  const phone = '01000000009';
  const byPhone = db.prepare("SELECT * FROM accounts WHERE lower(username)=lower(?)").get(phone);
  if (byPhone && byPhone.role === 'admin' && checkPassword('1234', byPhone.pass)) return;
  if (byPhone && byPhone.role === 'admin') {
    db.prepare('UPDATE accounts SET pass=? WHERE id=?').run(hashPassword('1234'), byPhone.id);
    console.log('demo admin password reset: ' + phone);
    return;
  }
  const anyAdmin = db.prepare("SELECT * FROM accounts WHERE role='admin'").get();
  if (anyAdmin) {
    db.prepare('UPDATE accounts SET username=?, pass=? WHERE id=?').run(phone, hashPassword('1234'), anyAdmin.id);
    console.log('demo admin fixed: ' + phone);
    return;
  }
  const data = { name: 'إدارة Luxury Vacations', phone, nationalId: '', instaPay: '', since: todayCairo(), verified: true, idDoc: null };
  db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
    .run('u-admin', 'admin', phone, hashPassword('1234'), JSON.stringify(data), nowISO());
  console.log('demo admin account created: ' + phone);
}

/* حسابات الدخول التجريبي السريع: لازم تدخل بضغطة واحدة من غير كلمة مرور */
function ensureDemoAccounts() {
  if (!DEMO_MODE) return;
  const demo = [
    { id: 'u-owner-demo', role: 'owner', phone: '01000000013', name: 'عادل منصور', pass: '123456' },
    { id: 'u-tenant-demo', role: 'tenant', phone: '01000000014', name: 'سلمى فتحي', pass: '123456' }
  ];
  demo.forEach((d) => {
    const row = db.prepare('SELECT * FROM accounts WHERE lower(username)=lower(?)').get(d.phone);
    if (row) {
      if (!checkPassword(d.pass, row.pass)) db.prepare('UPDATE accounts SET pass=? WHERE id=?').run(hashPassword(d.pass), row.id);
      return;
    }
    const data = { name: d.name, phone: d.phone, nationalId: '', instaPay: '', since: todayCairo(), verified: true, idDoc: null };
    db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
      .run(d.id, d.role, d.phone, hashPassword(d.pass), JSON.stringify(data), nowISO());
    console.log('demo account created: ' + d.phone + ' (' + d.role + ')');
  });
}

/* قاعدة «أسابيع كاملة تبدأ الجمعة» كانت في بيانات الديمو ومش من قواعد صاحب المشروع —
   بنحوّل أي وحدة لاقطة القيد ده لنظام الليالي العادي. */
function normalizeDemoProperties() {
  if (!DEMO_MODE) return;
  const rows = db.prepare('SELECT id, data FROM properties').all();
  let fixed = 0;
  rows.forEach((r) => {
    let d;
    try { d = JSON.parse(r.data); } catch (e) { return; }
    let changed = false;
    if (d.mode === 'weeks') { d.mode = 'days'; d.maxWeeks = 0; changed = true; }
    if (Number(d.minNights) !== 1) { d.minNights = 1; changed = true; }
    if (!changed) return;
    if (typeof d.desc === 'string') {
      d.desc = d.desc.replace(/[،,]?\s*الحجز (بأسابيع كاملة|أسبوع كامل)[^.]*\./g, '.').replace(/\.\./g, '.').trim();
    }
    db.prepare('UPDATE properties SET data=? WHERE id=?').run(JSON.stringify(d), r.id);
    fixed += 1;
  });
  if (fixed) console.log('normalized demo properties: ' + fixed);
}

seedIfEmpty();
try { ensureDemoCompany(); } catch (e) { console.error('company seed', e && e.message); }
try { ensureDemoAdmin(); } catch (e) { console.error('admin seed', e && e.message); }
try { ensureDemoAccounts(); } catch (e) { console.error('demo accounts', e && e.message); }
try { normalizeDemoProperties(); } catch (e) { console.error('normalize props', e && e.message); }
server.listen(PORT, () => console.log('Luxury Vacations server on :' + PORT + ' (demo=' + DEMO_MODE + ', data=' + DATA_DIR + ')'));
