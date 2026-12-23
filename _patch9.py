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

patch('views-a.js', [
 # quote uses per-night prices
 ("  const nightly = effectiveNightly(p);          // سعر العرض لو فيه عرض ساري",
  "  const baseStay = (typeof stayBase === 'function') ? stayBase(p, from, nights) : effectiveNightly(p) * nights;\n  const nightly = Math.round((baseStay / nights) * 100) / 100;   // متوسط سعر الليلة بعد أسعار الأيام"),
 ("  const fee = sched.fee;                           // مصاريف إدارية ١٠٪ من إجمالي الإقامة — من نفس الحساب",
  "  const fee = sched.fee;                           // مصاريف إدارية ١٠٪ من إجمالي الإقامة — من نفس الحساب\n  const stay = sched.base;                          // إجمالي الليالي بأسعارها اليومية"),

 # booking card: calendar above the date fields
 ("""      <h3 style="font-size:16px;margin-bottom:10px">احجز إقامتك</h3>
      <div style="display:grid;gap:10px">""",
  """      <h3 style="font-size:16px;margin-bottom:10px">احجز إقامتك</h3>
      <div id="calBox" class="cal-card"></div>
      <div style="display:grid;gap:10px">"""),

 # owner settings entry
 ("""    ${(me() && me().id === p.ownerId) ? ownerInspectionBlock(p) : ''}""",
  """    ${(me() && me().id === p.ownerId) ? ownerInspectionBlock(p) : ''}
    ${(me() && me().id === p.ownerId) ? `<button class="card pad row between" data-act="unit-settings" data-id="${p.id}" style="width:100%;text-align:start;margin-top:10px;align-items:flex-start">
      <span><span style="font-weight:800;display:block">التقويم والأسعار</span><span class="tiny muted" style="display:block;margin-top:2px">أسعار الويك إند والمواسم والأعياد، وربط تقويم Airbnb و Booking</span></span>
      <span class="muted">›</span></button>` : ''}"""),

 # quote box line: show stay total instead of nights × single price
 ("""          <div class="kv"><span>${nightsWord(q.nights)} × ${money(p.nightly)}</span><b>${money(q.base)}</b></div>""",
  """          <div class="kv"><span>${nightsWord(q.nights)} (بأسعار أيامها)</span><b>${money(q.base)}</b></div>"""),

 # mount calendar
 ("""      $$('[data-quote]').forEach((el) => el.addEventListener('change', paint));
      paint();""",
  """      $$('[data-quote]').forEach((el) => el.addEventListener('change', paint));
      paint();
      if (typeof mountCalendar === 'function') { CAL.propId = p.id; CAL.from = null; CAL.to = null; CAL.offset = 0; mountCalendar(p); }"""),
])
