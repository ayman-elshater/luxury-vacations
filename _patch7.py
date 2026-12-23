import sys
ROOT = '/workspace/lvapp/'

def patch(path, pairs):
    s = open(ROOT + path, encoding='utf-8').read()
    for old, new in pairs:
        if s.count(old) != 1:
            print('!! %s: %d matches for %r' % (path, s.count(old), old[:70]))
            sys.exit(1)
        s = s.replace(old, new)
    open(ROOT + path, 'w', encoding='utf-8').write(s)
    print('ok', path)

patch('server.js', [
 # ---- tables ----
 ("CREATE TABLE IF NOT EXISTS carts (",
  """CREATE TABLE IF NOT EXISTS ical_sources (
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
CREATE TABLE IF NOT EXISTS carts ("""),

 # ---- helpers: pricing + ical, inserted before the cart helpers ----
 ("/* ---------------- سلة السداد ---------------- */",
  """/* ---------------- الأسعار اليومية ---------------- */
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
  try { u = new URL(String(raw)); } catch (e) { return { error: 'اللينك مش صحيح' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: 'اللينك لازم يبدأ بـ http أو https' };
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return { error: 'اللينك مش مسموح' };
  if (/^(127\\.|10\\.|192\\.168\\.|169\\.254\\.|0\\.)/.test(host)) return { error: 'اللينك مش مسموح' };
  if (/^172\\.(1[6-9]|2\\d|3[01])\\./.test(host)) return { error: 'اللينك مش مسموح' };
  if (host === '::1' || host.startsWith('[')) return { error: 'اللينك مش مسموح' };
  return { url: u.toString() };
}

function icalDate(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\\d{4})(\\d{2})(\\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return null;
}

/* فك طي السطور (folding) واستخراج الأحداث */
function parseICS(text) {
  const unfolded = String(text || '').replace(/\\r\\n/g, '\\n').replace(/\\n[ \\t]/g, '');
  const out = [];
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  blocks.forEach((b) => {
    const body = b.split('END:VEVENT')[0] || '';
    const get = (name) => {
      const re = new RegExp('^' + name + '[^:\\n]*:(.*)$', 'm');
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

/* ---------------- سلة السداد ---------------- */"""),

 # ---- busy list includes ical ----
 ("      const busy = db.prepare(\"SELECT property_id, check_in, check_out, data FROM bookings WHERE state IN ('awaiting_owner','awaiting_guarantee','confirmed','handed_over','completed')\").all()\n        .map((r) => ({ propertyId: r.property_id, checkIn: r.check_in, checkOut: r.check_out }));",
  "      const busy = db.prepare(\"SELECT property_id, check_in, check_out, data FROM bookings WHERE state IN ('awaiting_owner','awaiting_guarantee','confirmed','handed_over','completed')\").all()\n        .map((r) => ({ propertyId: r.property_id, checkIn: r.check_in, checkOut: r.check_out, source: 'booking' }))\n        .concat(db.prepare('SELECT property_id, start_date, end_date FROM ical_blocks').all()\n          .map((r) => ({ propertyId: r.property_id, checkIn: r.start_date, checkOut: r.end_date, source: 'ical' })));"),

 # ---- overlap must consider ical blocks too ----
 ("function overlaps(propertyId, from, to, ignoreId) {",
  """function overlaps(propertyId, from, to, ignoreId) {
  const ext = icalBlocks(propertyId).some((b) => !(to <= b.checkIn || from >= b.checkOut));
  if (ext) return true;"""),

])

# الأسعار اليومية في الحجز والسلة
s = open(ROOT + 'server.js', encoding='utf-8').read()
old = "  const nightly = effectiveNightly(p);\n  const base = Math.round(nightly * nights * 100) / 100;"
new = "  const base = stayBase(p, from, nights);\n  const nightly = Math.round((base / nights) * 100) / 100;"
n = s.count(old)
if n != 2:
    print('pricing occurrences', n)
    sys.exit(1)
s = s.replace(old, new)
open(ROOT + 'server.js', 'w', encoding='utf-8').write(s)
print('ok pricing x2')
