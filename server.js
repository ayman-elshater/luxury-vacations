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
const BLOCKING = ['awaiting_owner', 'awaiting_guarantee', 'confirmed', 'handed_over', 'completed'];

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
    verified: !!d.verified, idDoc: d.idDoc || null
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
function allProperties() {
  return db.prepare('SELECT data FROM properties ORDER BY created_at').all().map((r) => JSON.parse(r.data));
}
function propertyById(id) {
  const r = db.prepare('SELECT data FROM properties WHERE id=?').get(id);
  return r ? JSON.parse(r.data) : null;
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
function pushNotif(userId, text) {
  if (!userId) return;
  const n = { id: rid('n'), to: userId, text, at: nowISO(), read: false };
  db.prepare('INSERT INTO notifs(id,user_id,data,created_at) VALUES(?,?,?,?)').run(n.id, userId, JSON.stringify(n), n.at);
}

/* ---------------- التوفر ---------------- */
function overlaps(propertyId, from, to, ignoreId) {
  const rows = db.prepare('SELECT id, data FROM bookings WHERE property_id=? AND check_in < ? AND check_out > ?').all(propertyId, to, from);
  return rows.some((r) => {
    if (ignoreId && r.id === ignoreId) return false;
    const b = JSON.parse(r.data);
    return BLOCKING.indexOf(b.state) > -1;
  });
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
  if (from < todayCairo()) return { status: 400, error: 'تاريخ الوصول لازم يكون النهاردة أو بعد كده' };
  if (p.mode === 'weeks') {
    if (weekdayOf(from) !== Number(p.weekStart)) return { status: 400, error: 'الحجز هنا بأسابيع كاملة تبدأ من يوم محدد' };
    if (nights % 7 !== 0) return { status: 400, error: 'عدد الليالي لازم يكون أسابيع كاملة' };
    if (p.maxWeeks && nights / 7 > p.maxWeeks) return { status: 400, error: 'أقصى مدة ' + p.maxWeeks + ' أسبوع' };
  } else {
    if (p.minNights && nights < p.minNights) return { status: 400, error: 'أقل مدة ' + p.minNights + ' ليلة' };
    if (p.maxNights && nights > p.maxNights) return { status: 400, error: 'أقصى مدة ' + p.maxNights + ' ليلة' };
  }
  if (p.lockReason) return { status: 409, error: 'الوحدة مقفولة مؤقتًا' };

  const nightly = effectiveNightly(p);
  const base = Math.round(nightly * nights * 100) / 100;
  const fee = Math.round(base * ADMIN_FEE_PERCENT) / 100;
  const rent = Math.round((base + fee) * 100) / 100;
  const deposit = Math.round(nightly * (1 + ADMIN_FEE_PERCENT / 100) * 100) / 100;
  const guarantee = nightly;

  /* تحقق من الأرقام اللي جاية من الواجهة (منع التلاعب) */
  const num = (v) => Number(v || 0);
  if (Math.abs(num(body.base) - base) > 2 || Math.abs(num(body.fee) - fee) > 2) {
    return { status: 400, error: 'السعر اتغير، حدّث الصفحة وجرب تاني' };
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
  const code = 'BK-' + (1044 + db.prepare('SELECT count(*) AS c FROM bookings').get().c);
  const b = {
    id, code, propertyId: p.id, tenantId: acc.id, ownerId: p.ownerId,
    checkIn: from, checkOut: to, nights, nightly, rent, base, fee, rate: deposit, deposit,
    guarantee, total: rent, dueNow: Math.round(dueNow * 100) / 100,
    state: 'awaiting_owner', summer: !!body.summer,
    confirmDeadline: new Date(Date.now() + OWNER_CONFIRM_MS).toISOString(),
    createdAt: nowISO(), sig, schedule,
    pays: [{ kind: 'deposit', stepKey: 'dep', amount: Math.round(dueNow * 100) / 100, status: 'held', ref: rid('pi'), intentId: rid('pi'), at: nowISO() }],
    log: [{ at: nowISO(), text: 'تم حجز العقار ودفع جدية الحجز (محاكاة). بانتظار تأكيد المالك.' }]
  };

  /* منع الحجز المزدوج: الفحص والكتابة في نفس المعاملة */
  db.exec('BEGIN IMMEDIATE');
  try {
    if (overlaps(p.id, from, to)) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'التواريخ دي محجوزة بالفعل، جرّب تواريخ تانية' };
    }
    db.prepare('INSERT INTO bookings(id,code,property_id,owner_id,tenant_id,check_in,check_out,state,data,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(b.id, b.code, b.propertyId, b.ownerId, b.tenantId, b.checkIn, b.checkOut, b.state, JSON.stringify(b), b.createdAt);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (e2) {}
    return { status: 500, error: 'تعذر حفظ الحجز' };
  }
  pushNotif(p.ownerId, 'حجز جديد ' + b.code + ' على «' + p.title + '» من ' + from + ' إلى ' + to + '.');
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
  if (acc.role !== 'admin' && !isParty) return { status: 403, error: 'الحجز مش بتاعك' };
  const state = String(body.state || '');
  const allow = ALLOWED[acc.role] || [];
  if (allow.indexOf(state) === -1) return { status: 403, error: 'الإجراء ده مش مسموح لحسابك' };
  if (acc.role === 'tenant' && b.tenantId !== acc.id) return { status: 403, error: 'الحجز مش بتاعك' };
  if (acc.role === 'owner' && b.ownerId !== acc.id) return { status: 403, error: 'الحجز مش على وحداتك' };

  /* دمج الحقول اللي الواجهة بتحسبها محليًا (المدفوعات والسجل) */
  const next = Object.assign({}, b, { state });
  ['pays', 'log', 'cancelPolicy', 'cancelRequest', 'cancelledAt', 'reminders', 'confirmDeadline'].forEach((k) => {
    if (body[k] !== undefined) next[k] = body[k];
  });
  if (body.patch && typeof body.patch === 'object') Object.assign(next, body.patch);
  next.state = state;

  db.prepare('UPDATE bookings SET state=?, data=? WHERE id=?').run(state, JSON.stringify(next), id);
  return { status: 200, booking: next };
}

/* ---------------- HTTP ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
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
    const noCache = ['.html', '.js', '.css'].indexOf(ext) > -1;
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': noCache ? 'no-cache' : 'public, max-age=86400',
      'content-length': st.size
    });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;

  if (p === '/health') return sendJSON(res, 200, { ok: true, demo: DEMO_MODE, bookings: db.prepare('SELECT count(*) AS c FROM bookings').get().c });

  if (!p.startsWith('/api/')) return serveStatic(req, res, p);

  try {
    /* --- عام --- */
    if (p === '/api/config') return sendJSON(res, 200, { ok: true, demo: DEMO_MODE });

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
      const role = body.role === 'owner' ? 'owner' : 'tenant';
      const password = String(body.password || '');
      if (name.length < 3) return sendJSON(res, 400, { error: 'اكتب الاسم بالكامل' });
      if (!/^01\d{9}$/.test(phone)) return sendJSON(res, 400, { error: 'رقم الموبايل لازم ١١ رقم يبدأ بـ 01' });
      if (password.length < 6) return sendJSON(res, 400, { error: 'كلمة المرور ٦ حروف على الأقل' });
      if (accountByUsername(phone)) return sendJSON(res, 409, { error: 'الرقم مسجل بالفعل' });
      const id = rid('u');
      const data = { name, phone, nationalId: String(body.nationalId || ''), instaPay: '', since: todayCairo(), verified: !!body.nationalId, idDoc: null };
      db.prepare('INSERT INTO accounts(id,role,username,pass,data,created_at) VALUES(?,?,?,?,?,?)')
        .run(id, role, phone, hashPassword(password), JSON.stringify(data), nowISO());
      const token = createSession(id);
      return sendJSON(res, 201, { ok: true, user: selfUser(accountById(id)) }, {
        'set-cookie': 'lv_sid=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (SESSION_DAYS * 86400) + (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '')
      });
    }

    const acc = currentAccount(req);

    /* الحالة العامة: الزائر بياخد الوحدات والتواريخ المحجوزة، والمسجّل بياخد بياناته كمان */
    if (p === '/api/state') {
      const props = allProperties();
      const users = [];
      db.prepare('SELECT id, role, data FROM accounts').all().forEach((r) => {
        const d = JSON.parse(r.data);
        users.push({ id: r.id, name: d.name || '', role: r.role, verified: !!d.verified, since: d.since || null });
      });
      const busy = db.prepare("SELECT property_id, check_in, check_out, data FROM bookings WHERE state IN ('awaiting_owner','awaiting_guarantee','confirmed','handed_over','completed')").all()
        .map((r) => ({ propertyId: r.property_id, checkIn: r.check_in, checkOut: r.check_out }));
      if (!acc) return sendJSON(res, 200, { ok: true, me: null, users, properties: props, bookings: [], notifs: [], busy });
      return sendJSON(res, 200, { ok: true, me: selfUser(acc), users, properties: props, bookings: bookingsFor(acc), notifs: notifsFor(acc.id), busy });
    }

    if (!acc) return sendJSON(res, 401, { error: 'محتاج تسجيل دخول' });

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

    if (p === '/api/notifs/read' && req.method === 'POST') {
      const rows = db.prepare('SELECT id,data FROM notifs WHERE user_id=?').all(acc.id);
      rows.forEach((r) => {
        const n = JSON.parse(r.data);
        if (!n.read) { n.read = true; db.prepare('UPDATE notifs SET data=? WHERE id=?').run(JSON.stringify(n), r.id); }
      });
      return sendJSON(res, 200, { ok: true });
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

    if (p === '/api/properties' && req.method === 'POST') {
      const body = await readBody(req);
      if (acc.role !== 'owner' && acc.role !== 'admin') return sendJSON(res, 403, { error: 'إضافة الوحدات للمالكين بس' });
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
        maxNights: Number(prop.maxNights) || 30, weekStart: Number(prop.weekStart) || 5, maxWeeks: Number(prop.maxWeeks) || 0,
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

seedIfEmpty();
server.listen(PORT, () => console.log('Luxury Vacations server on :' + PORT + ' (demo=' + DEMO_MODE + ', data=' + DATA_DIR + ')'));
