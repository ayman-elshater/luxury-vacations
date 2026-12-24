/* ---------- البند ١٠: إيراد التطبيق (١٠٪) — داشبورد المالك ---------- */
/* كل الأرقام من الحجوزات نفسها، والعمولة من adminFee() — حساب واحد في التطبيق كله. */

const AN_PERIODS = [
  { id: 'day', label: 'يومي', days: 1, n: 7 },
  { id: 'week', label: 'أسبوعي', days: 7, n: 8 },
  { id: 'month', label: 'شهري', days: 0, n: 6 },
  { id: 'year', label: 'سنوي', days: 0, n: 5 }
];
let AN_PERIOD = 'month';
let AN_FROM = null, AN_TO = null;

const AN_AREA = { 'north-coast': 'الساحل الشمالي', 'alamein': 'العلمين', 'gouna': 'الجونة' };
const AN_CONFIRMED = ['confirmed', 'handed_over', 'completed'];

/* الحجوزات اللي بتحمل مصاريف إدارية ولسه قايمة (مش ملغية ولا مرفوضة) */
const anLive = () => (DB.bookings || []).filter((b) => ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'].indexOf(b.state) === -1);

/* الإيراد: المصاريف الإدارية المتخزنة على الحجز نفسه (محسوبة بـ adminFee وقت الحجز) */
function anRevenue(list) {
  let conf = 0, confN = 0, pend = 0, pendN = 0, total = 0, totalN = 0, accom = 0, nights = 0;
  list.forEach((b) => {
    const f = b.fee || 0;
    accom += (b.base != null ? b.base : (b.rent || 0) - f);
    nights += (b.nights || 0);
    total += f; totalN += 1;
    if (AN_CONFIRMED.indexOf(b.state) > -1) { conf += f; confN += 1; }
    else if (b.state === 'awaiting_owner') { pend += f; pendN += 1; }
  });
  return { conf, confN, pend, pendN, total, totalN, accom, nights };
}

/* دلاء الفترة */
function anBuckets(period) {
  const p = AN_PERIODS.filter((x) => x.id === period)[0] || AN_PERIODS[2];
  const out = [];
  const now = new Date();
  if (period === 'year') {
    const cur = now.getFullYear();
    const ys = (DB.bookings || []).map((b) => Number(String(b.checkIn || '').slice(0, 4))).filter((y) => y > 2000);
    const first = ys.length ? Math.min.apply(null, ys.concat([cur])) : cur;
    for (let y = Math.max(first, cur - 5); y <= cur; y++) {
      out.push({ key: String(y), label: EN_ON() ? String(y) : toAr(String(y)), from: y + '-01-01', to: y + '-12-31' });
    }
    return out;
  }
  if (period === 'month') {
    for (let i = p.n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear(), m = d.getMonth() + 1;
      const last = new Date(y, m, 0).getDate();
      const mn = monthNames()[m - 1];
      out.push({
        key: y + '-' + String(m).padStart(2, '0'),
        label: isEN() ? mn.slice(0, 3) : mn,
        from: y + '-' + String(m).padStart(2, '0') + '-01',
        to: y + '-' + String(m).padStart(2, '0') + '-' + String(last).padStart(2, '0')
      });
    }
    return out;
  }
  // يومي / أسبوعي: دلاء متساوية تنتهي النهاردة
  const step = p.days;
  const end = today();
  for (let i = p.n - 1; i >= 0; i--) {
    const to = addDays(end, -i * step);
    const from = addDays(to, -(step - 1));
    const d = new Date(to + 'T12:00:00');
    out.push({
      key: from + '..' + to,
      label: String(d.getDate()) + '/' + String(d.getMonth() + 1),
      from, to
    });
  }
  return out;
}

const anIn = (b, from, to) => (b.checkIn || '') >= from && (b.checkIn || '') <= to;

/* نهاية الفترة الافتراضية: النهاردة أو آخر حجز جاي، أيهم أبعد.
   الحجز بيتعمل قبل الإقامة، فلو الفترة وقفت عند النهاردة كل حجز لسه ما بدأش
   كان بيتشال من كل الأرقام — والداشبورد كان بيقرا أصفار وده مش صح. */
function anDefaultTo(mine) {
  const t = today();
  const last = (mine || []).map((b) => b.checkIn || '').filter(Boolean).sort().slice(-1)[0] || '';
  return last > t ? last : t;
}
/* تاريخ بالسنة على الطرفين دايمًا — من غير فاصل آلاف في السنة */
const anDay = (iso) => {
  const q = String(iso || '').split('-').map(Number);
  if (!q[0]) return '';
  return fmt(q[2]) + ' ' + monthNames()[q[1] - 1] + ' ' + (EN_ON() ? String(q[0]) : toAr(String(q[0])));
};

function anMonthOpts(sel) {
  return monthNames().map((m, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${m}</option>`).join('');
}
function anYearOpts(sel, y0, y1) {
  let out = '';
  for (let y = y0; y <= y1; y++) out += `<option value="${y}"${y === sel ? ' selected' : ''}>${EN_ON() ? String(y) : toAr(String(y))}</option>`;
  return out;
}

const AN_M_SHORT_AR = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'دس'];
const AN_M_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const anMonthShort = () => (EN_ON() ? AN_M_SHORT_EN : AN_M_SHORT_AR);

const isoOf = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function anBucketsIn(period, from, to) {
  const out = [];
  const d0 = new Date(from + 'T12:00:00'), d1 = new Date(to + 'T12:00:00');
  if (period === 'year') {
    for (let y = d0.getFullYear(); y <= d1.getFullYear(); y++) {
      out.push({ key: 'y' + y, label: EN_ON() ? String(y) : toAr(String(y)), from: y + '-01-01', to: y + '-12-31' });
    }
    return out;
  }
  if (period === 'month') {
    let y = d0.getFullYear(), m = d0.getMonth();
    while (y < d1.getFullYear() || (y === d1.getFullYear() && m <= d1.getMonth())) {
      const last = new Date(y, m + 1, 0).getDate();
      const mm = String(m + 1).padStart(2, '0');
      out.push({ key: y + '-' + mm, label: anMonthShort()[m], from: y + '-' + mm + '-01', to: y + '-' + mm + '-' + String(last).padStart(2, '0') });
      m += 1;
      if (m > 11) { m = 0; y += 1; }
    }
    return out;
  }
  const step = period === 'week' ? 7 : 1;
  let cur = new Date(d0);
  while (cur <= d1) {
    const end = new Date(cur);
    end.setDate(end.getDate() + step - 1);
    const f = isoOf(cur);
    const t2 = isoOf(end > d1 ? d1 : end);
    const dd = new Date(f + 'T12:00:00');
    out.push({ key: f + '..' + t2, label: fmt(dd.getDate()) + '/' + fmt(dd.getMonth() + 1), from: f, to: t2 });
    cur = new Date(end);
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

function anUnitWord(period) {
  return ({ day: 'يوم', week: 'أسبوع', month: 'شهر', year: 'سنة' })[period] || 'شهر';
}

function anShort(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1000000) return fmt(Math.round(v / 100000) / 10) + ' مليون';
  if (Math.abs(v) >= 1000) return fmt(Math.round(v / 1000)) + ' ألف';
  return fmt(Math.round(v));
}

function anChart(buckets, valueOf, fmtVal, title, subLabel, totalLabel, valOf) {
  const vals = buckets.map((x) => valueOf(x));
  const max = Math.max.apply(null, vals.concat([1]));
  const sum = vals.reduce((s2, v) => s2 + v, 0);
  const n = buckets.length;
  const dense = n > 13;
  const every = Math.ceil(n / 12);
  const val = valOf || ((v) => anShort(v));
  const bars = buckets.map((b, i) => {
    const vt = vals[i] ? String(val(vals[i])) : '·';
    const vert = vt.length > 4;
    return `<div class="an-col">
      <div class="an-val${vert ? ' vert' : ''}" style="font-size:${vert ? 9 : 9.5}px">${esc(vt)}</div>
      <div class="an-bar" style="height:${Math.max(vals[i] ? 5 : 2, Math.round((vals[i] / max) * 72))}px;${vals[i] ? '' : 'opacity:.22'}"></div>
      <div class="an-lab" style="font-size:${dense ? 7 : 8.5}px">${i % every === 0 ? esc(b.label) : ''}</div>
    </div>`; }).join('');
  return `<div class="card pad">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">${title}</b>
        <span class="tiny muted">${subLabel}</span></div>
      <div class="an-chart">${bars}</div>
      <div class="tiny muted" style="margin-top:6px">مجموع الأعمدة: <b>${fmtVal(sum)}</b>${totalLabel ? ' — ' + totalLabel : ''}</div>
      ${n > 8 ? `<div class="an-grid">${buckets.map((b, i) => `<div class="an-gi"><span>${esc(b.label)}</span><b>${fmt(vals[i] || 0)}</b></div>`).join('')}</div>` : ''}
    </div>`;
}

function anRank(rows, emptyText) {
  if (!rows.length) return `<p class="small muted">${emptyText}</p>`;
  const max = Math.max.apply(null, rows.map((r) => r.v).concat([1]));
  return rows.map((r) => `<div class="an-rank">
      <div class="an-rank-h"><b>${esc(r.name)}</b></div>
      <div class="an-rank-v">${fmtNum(r.v)} · ${toArSafe(Math.round(r.share))}٪</div>
      <div class="an-track"><span style="width:${Math.max(3, Math.round((r.v / max) * 100))}%"></div>
    </div>`).join('');
}

const toArSafe = (n) => fmt(n);

/* ---------- تحليلات المالك: فلوسه هو بس — إيجار وحداته ولياليها ----------
   لا يوجد هنا أي شيء عن مصاريف التطبيق ولا عمولته: دي فلوس المنصة، والمستأجر اللي بيدفعها. */
function anOwnerInner(u) {
  const props = DB.properties.filter((p) => p.ownerId === u.id);
  const pids = props.map((p) => p.id);
  const mine = anLive().filter((b) => pids.indexOf(b.propertyId) > -1);
  const rentOf = (b) => (b.base != null ? b.base : (b.rent || 0) - (b.fee || 0));

  const nowD = new Date(today() + 'T12:00:00');
  const defFrom = isoOf(new Date(nowD.getFullYear(), nowD.getMonth() - 11, 1));
  const from = AN_FROM || defFrom;
  const to = AN_TO || anDefaultTo(mine);
  const buckets = anBucketsIn(AN_PERIOD, from, to);
  const years = mine.map((b) => Number(String(b.checkIn || '').slice(0, 4))).filter((y) => y > 2000);
  const y1 = Math.max.apply(null, years.concat([Number(String(to).slice(0, 4))]));
  const y0 = Math.min.apply(null, years.concat([Number(String(from).slice(0, 4))]));

  const inWin = mine.filter((b) => anIn(b, from, to));
  const winRent = inWin.reduce((s, b) => s + rentOf(b), 0);
  const winNights = inWin.reduce((s, b) => s + (b.nights || 0), 0);
  const avgNight = winNights ? Math.round(winRent / winNights) : 0;
  /* منتظر تأكيدك = المالك لسه ما أكدش (حتى لو الضمان اتدفع).
     مؤكد = المالك أكد (حتى لو ضمانه لسه ما اتدفعش: awaiting_guarantee = التأكيد تم والضمان ناقص). */
  const waiting = inWin.filter((b) => b.state === 'awaiting_owner').length;
  const confirmed = inWin.filter((b) => ['confirmed', 'handed_over', 'completed', 'awaiting_guarantee'].indexOf(b.state) > -1).length;

  const rentChart = anChart(buckets,
    (b) => inWin.filter((x) => anIn(x, b.from, b.to)).reduce((s, x) => s + rentOf(x), 0),
    (v) => money(v), 'إيجار وحداتك لكل ' + anUnitWord(AN_PERIOD), 'ج.م', 'إجمالي الفترة: ' + money(winRent),
    (v) => (EN_ON() ? String(Math.round(v)) : toAr(String(Math.round(v)))));
  const nightChart = anChart(buckets,
    (b) => inWin.filter((x) => anIn(x, b.from, b.to)).reduce((s, x) => s + (x.nights || 0), 0),
    (v) => fmt(v) + ' ليلة', 'الليالي المبيعة لكل ' + anUnitWord(AN_PERIOD), 'بالليالي', 'إجمالي الفترة: ' + fmt(winNights) + ' ليلة', (v) => fmt(v));

  const byArea = {};
  inWin.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = p.city || p.region || 'north-coast';
    byArea[k] = byArea[k] || { v: 0, n: 0 };
    byArea[k].v += rentOf(b);
    byArea[k].n += (b.nights || 0);
  });
  const areaRows = Object.keys(byArea).map((k) => ({ name: AN_AREA[k] || k, v: byArea[k].v, n: byArea[k].n })).sort((a, b) => b.v - a.v);
  const areaSum = areaRows.reduce((s, r) => s + r.v, 0) || 1;
  areaRows.forEach((r) => { r.share = (r.v / areaSum) * 100; });

  const byUnit = {};
  inWin.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = p.id || b.propertyId;
    byUnit[k] = byUnit[k] || { v: 0, n: 0, cnt: 0, name: p.title || k };
    byUnit[k].v += rentOf(b);
    byUnit[k].n += (b.nights || 0);
    byUnit[k].cnt += 1;
  });
  const unitRows = Object.keys(byUnit).map((k) => ({ name: byUnit[k].name, v: byUnit[k].v, n: byUnit[k].n, cnt: byUnit[k].cnt })).sort((a, b) => b.v - a.v);
  const unitSum = unitRows.reduce((s, r) => s + r.v, 0) || 1;
  unitRows.forEach((r) => { r.share = (r.v / unitSum) * 100; });

  const topArea = areaRows[0], topUnit = unitRows[0];
  const bestSold = unitRows.slice().sort((a, b) => b.cnt - a.cnt)[0];
  const periodBtns = AN_PERIODS.map((p) => `<button class="an-p${p.id === AN_PERIOD ? ' on' : ''}" data-act="an-period" data-p="${p.id}">${p.label}</button>`).join('');

  return `
    <div class="card pad" style="background:var(--card)">
      <div class="row between" style="align-items:center;margin-bottom:2px">
        <b style="font-size:13.5px">إيرادك من الحجوزات</b>
        <span class="badge info">مالك</span>
      </div>
      <div class="kv total"><span>إجمالي إيجار وحداتك<div class="tiny muted"><span>${fmt(inWin.length)} حجز</span> · <span>${fmt(winNights)} ليلة</span></div></span><b>${money(winRent)}</b></div>
      <div class="kv"><span>متوسط سعر الليلة</span><b>${money(avgNight)}</b></div>
      <div class="kv"><span>حجوزات مؤكدة<div class="tiny muted"><span>من ${fmt(inWin.length)} حجز</span></div></span><b style="color:var(--m-in)">${fmt(confirmed)}</b></div>
      <div class="kv"><span>منتظر تأكيدك<div class="tiny muted">خلال ٢٤ ساعة</div></span><b style="color:var(--m-hold)">${fmt(waiting)}</b></div>
    </div>

    <div class="card pad" style="margin-bottom:10px">
      <div class="row between" style="align-items:baseline;margin-bottom:6px"><b style="font-size:13.5px">فلتر التاريخ</b><span class="tiny muted">بيحرّك كل الأرقام تحت</span></div>
      <div class="grid2">
        <label class="field"><span>من</span>
          <div class="row" style="gap:6px">
            <select id="anFromM">${anMonthOpts(+from.slice(5, 7))}</select>
            <select id="anFromY">${anYearOpts(+from.slice(0, 4), y0, y1)}</select>
          </div>
        </label>
        <label class="field"><span>لـ</span>
          <div class="row" style="gap:6px">
            <select id="anToM">${anMonthOpts(+to.slice(5, 7))}</select>
            <select id="anToY">${anYearOpts(+to.slice(0, 4), y0, y1)}</select>
          </div>
        </label>
      </div>
      <div class="small" style="margin-top:6px">الفترة المختارة: <b>${anDay(from)} — ${anDay(to)}</b> · ${fmt(winNights)} ليلة</div>
      <div class="row" style="gap:8px;margin-top:8px">
        <button class="btn sand sm" data-act="an-apply">طبّق الفلتر</button>
        <button class="btn ghost sm" data-act="an-reset">الفترة الافتراضية</button>
      </div>
    </div>

    <div class="card pad" style="margin-bottom:10px">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">تقرير للضرائب</b><span class="tiny muted">الحجوزات اللي مبلغها وصل لحسابك</span></div>
      <p class="small muted" style="margin-top:5px">اطبع الحجوزات اللي مبلغها اتحوّل لك في الفترة المختارة، أو حمّلها ملف PDF أو إكسيل (.xlsx) تقدمه للمحاسب.</p>
      <div class="tax-btns">
        <button class="btn sand sm" data-act="tax-print">طباعة</button>
        <button class="btn ghost sm" data-act="tax-pdf">تحميل PDF</button>
        <button class="btn ghost sm" data-act="tax-xlsx">تحميل إكسيل</button>
      </div>
    </div>

    <div class="an-periods">${periodBtns}</div>

    <div class="stack">
      ${rentChart}
      ${nightChart}
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">أكثر شاليه مبيعًا</b><span class="tiny muted">بعدد الحجوزات</span></div>
      ${bestSold ? `<div style="margin-top:6px"><b style="font-size:15px">${esc(bestSold.name)}</b>
        <div class="tiny muted" style="margin-top:2px">${fmt(bestSold.cnt)} حجز · ${fmt(bestSold.n)} ليلة · ${money(bestSold.v)} إيجار</div></div>`
        : `<p class="small muted" style="margin-top:6px">لا توجد حجوزات في هذه الفترة.</p>`}
    </div>
    <div class="card pad" style="margin-top:8px">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">أعلى شاليه إيرادًا</b><span class="tiny muted">بإيجار الليالي</span></div>
      ${topUnit ? `<div style="margin-top:6px"><b style="font-size:15px">${esc(topUnit.name)}</b>
        <div class="tiny muted" style="margin-top:2px">${money(topUnit.v)} · ${fmt(topUnit.cnt)} حجز · ${fmt(topUnit.n)} ليلة · ${toArSafe(Math.round(topUnit.share))}٪ من إيجار الفترة</div></div>`
        : `<p class="small muted" style="margin-top:6px">لا توجد حجوزات في هذه الفترة.</p>`}
    </div>

    <div class="section-title"><h2>التقسيم بالمنطقة</h2></div>
    <div class="card pad">${anRank(areaRows, 'لا توجد حجوزات في هذه الفترة.')}
      ${topArea ? `<div class="an-top"><b>أعلى منطقة: ${esc(topArea.name)}</b><div class="tiny">${money(topArea.v)} · ${toArSafe(Math.round(topArea.share))}٪ من إيجار الفترة · ${fmt(topArea.n)} ليلة</div></div>` : ''}
    </div>

    <div class="section-title"><h2>التقسيم بالوحدة</h2></div>
    <div class="card pad">${anRank(unitRows, 'لا توجد حجوزات في هذه الفترة.')}
      ${topUnit ? `<div class="an-top"><b>أعلى وحدة: ${esc(topUnit.name)}</b><div class="tiny">${money(topUnit.v)} · ${toArSafe(Math.round(topUnit.share))}٪ من إيجار الفترة · ${fmt(topUnit.n)} ليلة</div></div>` : ''}
    </div>

    <p class="footnote">كل الأرقام من حجوزات وحداتك، بإيجار الليالي فقط. الحجوزات بتتوزّع على الفترة حسب تاريخ الدخول. الفترة الافتراضية من ١٢ شهر فات لآخر حجز جاي، عشان الحجوزات اللي لسه جاية تتحسب.</p>
  `;
}

function anInner(u, isOwner) {
  if (isOwner) return anOwnerInner(u);
  const props = isOwner ? DB.properties.filter((p) => p.ownerId === u.id) : DB.properties;
  const pids = props.map((p) => p.id);
  const mine = anLive().filter((b) => pids.indexOf(b.propertyId) > -1);

  const rev = anRevenue(mine);
  const nowD = new Date(today() + 'T12:00:00');
  const defFrom = isoOf(new Date(nowD.getFullYear(), nowD.getMonth() - 11, 1));
  const from = AN_FROM || defFrom;
  const to = AN_TO || anDefaultTo(mine);
  const buckets = anBucketsIn(AN_PERIOD, from, to);
  const years = mine.map((b) => Number(String(b.checkIn || '').slice(0, 4))).filter((y) => y > 2000);
  const y1 = Math.max.apply(null, years.concat([Number(String(to).slice(0, 4))]));
  const y0 = Math.min.apply(null, years.concat([Number(String(from).slice(0, 4))]));

  const inWin = mine.filter((b) => anIn(b, from, to));
  const winDates = mine.map((b) => b.checkIn).filter(Boolean).sort();
  const winFrom = winDates.filter((x) => x >= from)[0] || from;
  const winTo = winDates.filter((x) => x <= to).slice(-1)[0] || to;
  const winRev = anRevenue(inWin);
  const winNights = inWin.reduce((s, b) => s + (b.nights || 0), 0);

  const feeChart = anChart(buckets,
    (b) => inWin.filter((x) => anIn(x, b.from, b.to)).reduce((s, x) => s + (x.fee || 0), 0),
    (v) => money(v), 'إيراد التطبيق ١٠٪ لكل ' + anUnitWord(AN_PERIOD), 'ج.م', 'مطابق لسطر «إيراد التطبيق ١٠٪» في البطاقة', (v) => (EN_ON() ? String(Math.round(v)) : toAr(String(Math.round(v)))));
  const nightChart = anChart(buckets,
    (b) => inWin.filter((x) => anIn(x, b.from, b.to)).reduce((s, x) => s + (x.nights || 0), 0),
    (v) => fmt(v) + ' ليلة', 'الليالي المبيعة لكل ' + anUnitWord(AN_PERIOD), 'بالليالي', 'مطابق لعدد الليالي في البطاقة', (v) => fmt(v));

  // تقسيم بالمنطقة
  const byArea = {};
  inWin.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = p.city || p.region || 'north-coast';
    byArea[k] = byArea[k] || { v: 0, n: 0 };
    byArea[k].v += (b.fee || 0);
    byArea[k].n += (b.nights || 0);
  });
  const areaRows = Object.keys(byArea).map((k) => ({ name: AN_AREA[k] || k, v: byArea[k].v, n: byArea[k].n }))
    .sort((a, b) => b.v - a.v);
  const areaSum = areaRows.reduce((s, r) => s + r.v, 0) || 1;
  areaRows.forEach((r) => { r.share = (r.v / areaSum) * 100; });

  // تقسيم بالوحدة
  const byUnit = {};
  inWin.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = p.id || b.propertyId;
    byUnit[k] = byUnit[k] || { v: 0, n: 0, cnt: 0, name: p.title || k };
    byUnit[k].v += (b.fee || 0);
    byUnit[k].n += (b.nights || 0);
    byUnit[k].cnt += 1;
  });
  const unitRows = Object.keys(byUnit).map((k) => ({ name: byUnit[k].name, v: byUnit[k].v, n: byUnit[k].n, cnt: byUnit[k].cnt }))
    .sort((a, b) => b.v - a.v);
  const unitSum = unitRows.reduce((s, r) => s + r.v, 0) || 1;
  unitRows.forEach((r) => { r.share = (r.v / unitSum) * 100; });

  const topArea = areaRows[0], topUnit = unitRows[0];
  const bestSold = unitRows.slice().sort((a, b) => b.cnt - a.cnt)[0];

  const periodBtns = AN_PERIODS.map((p) => `<button class="an-p${p.id === AN_PERIOD ? ' on' : ''}" data-act="an-period" data-p="${p.id}">${p.label}</button>`).join('');

  const inner = `
    <div class="card pad" style="background:var(--card)">
      <div class="row between" style="align-items:center;margin-bottom:2px">
        <b style="font-size:13.5px">إيراد التطبيق</b>
        <span class="badge info">${isOwner ? 'مالك' : 'إدارة'}</span>
      </div>
      <div class="kv"><span>قيمة الإقامة المبيعة<div class="tiny muted"><span>${fmt(winRev.totalN)} حجز</span> · <span>${fmt(winRev.nights)} ليلة</span></div></span><b>${money(winRev.accom)}</b></div>
      <div class="kv total"><span>إيراد التطبيق ١٠٪<div class="tiny muted"><span>${fmt(winRev.totalN)} حجز</span></div></span><b>${money(winRev.total)}</b></div>
      <div class="kv"><span>الإيراد المؤكد<div class="tiny muted"><span>${fmt(winRev.confN)} حجز</span></div></span><b style="color:var(--m-in)">${money(winRev.conf)}</b></div>
      <div class="kv"><span>منتظر تأكيد المالك<div class="tiny muted"><span>${fmt(winRev.pendN)} حجز · خلال ٢٤ ساعة</span></div></span><b style="color:var(--m-hold)">${money(winRev.pend)}</b></div>
    </div>

    <div class="card pad" style="margin-bottom:10px">
      <div class="row between" style="align-items:baseline;margin-bottom:6px"><b style="font-size:13.5px">فلتر التاريخ</b><span class="tiny muted">بيحرّك كل الأرقام تحت</span></div>
      <div class="grid2">
        <label class="field"><span>من</span>
          <div class="row" style="gap:6px">
            <select id="anFromM">${anMonthOpts(+from.slice(5, 7))}</select>
            <select id="anFromY">${anYearOpts(+from.slice(0, 4), y0, y1)}</select>
          </div>
        </label>
        <label class="field"><span>لـ</span>
          <div class="row" style="gap:6px">
            <select id="anToM">${anMonthOpts(+to.slice(5, 7))}</select>
            <select id="anToY">${anYearOpts(+to.slice(0, 4), y0, y1)}</select>
          </div>
        </label>
      </div>
      <div class="small" style="margin-top:6px">الفترة المختارة: <b>${anDay(from)} — ${anDay(to)}</b> · ${fmt(winNights)} ليلة</div>
      <div class="row" style="gap:8px;margin-top:8px">
        <button class="btn sand sm" data-act="an-apply">طبّق الفلتر</button>
        <button class="btn ghost sm" data-act="an-reset">الفترة الافتراضية</button>
      </div>
    </div>

    <div class="an-periods">${periodBtns}</div>

    <div class="stack">
      ${feeChart}
      ${nightChart}
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">أكثر شاليه مبيعًا</b><span class="tiny muted">بعدد الحجوزات</span></div>
      ${bestSold ? `<div style="margin-top:6px"><b style="font-size:15px">${esc(bestSold.name)}</b>
        <div class="tiny muted" style="margin-top:2px">${fmt(bestSold.cnt)} حجز · ${fmt(bestSold.n)} ليلة · ${money(bestSold.v)} إيراد تطبيق</div></div>`
        : `<p class="small muted" style="margin-top:6px">لا توجد حجوزات في هذه الفترة.</p>`}
    </div>
    <div class="card pad" style="margin-top:8px">
      <div class="row between" style="align-items:baseline"><b style="font-size:13.5px">أعلى شاليه إيرادًا</b><span class="tiny muted">بإيراد التطبيق</span></div>
      ${topUnit ? `<div style="margin-top:6px"><b style="font-size:15px">${esc(topUnit.name)}</b>
        <div class="tiny muted" style="margin-top:2px">${money(topUnit.v)} · ${fmt(topUnit.cnt)} حجز · ${fmt(topUnit.n)} ليلة · ${toArSafe(Math.round(topUnit.share))}٪ من إيراد الفترة</div></div>`
        : `<p class="small muted" style="margin-top:6px">لا توجد حجوزات في هذه الفترة.</p>`}
    </div>

    <div class="section-title"><h2>التقسيم بالمنطقة</h2></div>
    <div class="card pad">${anRank(areaRows, 'لا توجد حجوزات في هذه الفترة.')}
      ${topArea ? `<div class="an-top"><b>أعلى منطقة: ${esc(topArea.name)}</b><div class="tiny">${money(topArea.v)} · ${toArSafe(Math.round(topArea.share))}٪ من إيراد الفترة · ${fmt(topArea.n)} ليلة</div></div>` : ''}
    </div>

    <div class="section-title"><h2>التقسيم بالوحدة</h2></div>
    <div class="card pad">${anRank(unitRows, 'لا توجد حجوزات في هذه الفترة.')}
      ${topUnit ? `<div class="an-top"><b>أعلى وحدة: ${esc(topUnit.name)}</b><div class="tiny">${money(topUnit.v)} · ${toArSafe(Math.round(topUnit.share))}٪ من إيراد الفترة · ${fmt(topUnit.n)} ليلة</div></div>` : ''}
    </div>

    <p class="footnote">كل الأرقام من الحجوزات المسجلة، والعمولة ١٠٪ من إجمالي قيمة الإقامة (عدد الليالي × سعر الليلة المطبّق). الحجوزات بتتوزّع على الفترة حسب تاريخ الدخول.</p>
  `;
  return inner;
}

VIEWS.analytics = function () {
  const u = me();
  if (!u) return VIEWS.login();
  const isOwner = u.role === 'owner';
  /* المالك: تحليلات فلوسه هو. الإدارة: إيراد التطبيق. */
  const ttl = isOwner ? 'التحليلات' : 'إيراد التطبيق';
  if (!isOwner && u.role !== 'admin') {
    return { html: shell(`<div class="card pad"><p class="small">الصفحة دي للمالكين. سجّل دخول كمالك من صفحة الحساب.</p>
      <button class="btn sand sm" data-act="switch-demo" data-role="owner" style="margin-top:10px">دخول تجريبي كمالك</button></div>`, { active: 'account', back: true, title: 'التحليلات' }), title: 'التحليلات' };
  }
  return { html: shell(anInner(u, isOwner), { active: 'account', back: true, title: ttl }), title: ttl };
};

ACTIONS['an-apply'] = function () {
  const g = (id) => { const el = document.getElementById(id); return el ? Number(el.value) : 0; };
  const fm = g('anFromM'), fy = g('anFromY'), tm = g('anToM'), ty = g('anToY');
  if (!fm || !fy || !tm || !ty) return;
  const pad = (n) => String(n).padStart(2, '0');
  const fromISO = fy + '-' + pad(fm) + '-01';
  const lastDay = new Date(ty, tm, 0).getDate();
  const toISO = ty + '-' + pad(tm) + '-' + pad(lastDay);
  if (fromISO > toISO) { toast('الشهر الأول بعد الشهر الأخير'); return; }
  AN_FROM = fromISO; AN_TO = toISO;
  render();
};
ACTIONS['an-reset'] = function () { AN_FROM = null; AN_TO = null; render(); };

ACTIONS['an-period'] = function (el) {
  const p = el.dataset.p;
  if (!p) return;
  AN_PERIOD = p;
  render();
};
