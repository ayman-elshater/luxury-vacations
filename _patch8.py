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

ENDPOINTS = """    /* ---------- أسعار الوحدة + تقويم iCal ---------- */
    if (p.startsWith('/api/properties/') && p.endsWith('/settings') && req.method === 'GET') {
      const id = p.slice('/api/properties/'.length, -'/settings'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      if (acc.role !== 'owner' && acc.role !== 'admin') return sendJSON(res, 403, { error: 'للمالك بس' });
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة مش بتاعتك' });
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
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة مش بتاعتك' });
      const body = await readBody(req);
      const num = (v) => Math.max(0, Math.round(Number(v) || 0));
      const cleanRanges = (list) => (Array.isArray(list) ? list : []).slice(0, 20).map((r) => ({
        from: /^\\d{4}-\\d{2}-\\d{2}$/.test(String(r.from)) ? r.from : null,
        to: /^\\d{4}-\\d{2}-\\d{2}$/.test(String(r.to)) ? r.to : null,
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

    if (p.startsWith('/api/properties/') && p.endsWith('/ical') && req.method === 'POST') {
      const id = p.slice('/api/properties/'.length, -'/ical'.length);
      const prop = propertyById(id);
      if (!prop) return sendJSON(res, 404, { error: 'الوحدة غير موجودة' });
      if (prop.ownerId !== acc.id && acc.role !== 'admin') return sendJSON(res, 403, { error: 'الوحدة مش بتاعتك' });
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

    if (p === '/api/bookings' && req.method === 'POST') {"""

patch('server.js', [
 ("    if (p === '/api/bookings' && req.method === 'POST') {", ENDPOINTS),
])

# published feed (public, no auth) - insert before the static handler
patch('server.js', [
 ("  if (!p.startsWith('/api/')) return serveStatic(req, res, p);",
  """  /* التقويم المنشور للاستيراد في Airbnb / Booking */
  if (p.startsWith('/ical/') && p.endsWith('.ics')) {
    const id = p.slice('/ical/'.length, -'.ics'.length);
    const prop = propertyById(id);
    if (!prop) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    const rows = db.prepare("SELECT code, check_in, check_out FROM bookings WHERE property_id=? AND state IN ('awaiting_owner','awaiting_guarantee','confirmed','handed_over','completed')").all(id);
    const fmt = (iso) => String(iso).replace(/-/g, '');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Luxury Vacations//Availability//AR',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + String(prop.title || 'Luxury Vacations').replace(/[\\r\\n]/g, ' ')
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
    const body = lines.join('\\r\\n') + '\\r\\n';
    res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="' + id + '.ics"', 'cache-control': 'no-store' });
    res.end(body);
    return;
  }

  if (!p.startsWith('/api/')) return serveStatic(req, res, p);"""),
])
