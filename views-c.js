/* build v115 */
/* ===========================================================
   ساحلي — لوحة الإدارة: العقارات، الهويات، البوابة
   =========================================================== */


/* ===========================================================
   إيراد التطبيق — لوحة الإدارة
   كل رقم من الحجوزات نفسها وبنفس دوال الداشبورد (anLive/anRevenue/anChart)
   عشان لا يوجد عد مزدوج بين شاشة المالك وشاشة الإدارة.
   =========================================================== */
const ADM_CANCELLED = ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'];
const ADM_LEVELS = [{ id: 'day', label: 'يومي' }, { id: 'week', label: 'أسبوعي' }, { id: 'month', label: 'شهري' }, { id: 'year', label: 'سنوي' }];
let ADM_FILTER = null;

function admRange() {
  if (ADM_FILTER) return ADM_FILTER;
  const to = today();
  const d = new Date(to + 'T12:00:00');
  d.setMonth(d.getMonth() - 11); d.setDate(1);
  const from = d.toISOString().slice(0, 10);
  ADM_FILTER = { level: 'month', from: from, to: to };
  return ADM_FILTER;
}
/* البداية لازم تكون قبل النهاية دايمًا — لو اتعكسوا بنبدّلهم */
function admSetRange(level, from, to) {
  let a = from || today();
  let b = to || today();
  if (a > b) { const t = a; a = b; b = t; }
  ADM_FILTER = { level: level, from: a, to: b };
}

function admBuckets(level, from, to) {
  const out = [];
  if (level === 'year') {
    const y1 = Number(from.slice(0, 4)), y2 = Number(to.slice(0, 4));
    for (let y = y1; y <= y2 && out.length < 12; y++) out.push({ key: String(y), label: isEN() ? String(y) : toAr(String(y)), from: y + '-01-01', to: y + '-12-31' });
    return out;
  }
  if (level === 'month') {
    let d = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1);
    while (out.length < 24) {
      const y = d.getFullYear(), m = d.getMonth() + 1;
      const last = new Date(y, m, 0).getDate();
      const k = y + '-' + String(m).padStart(2, '0');
      const f = k + '-01', t = k + '-' + String(last).padStart(2, '0');
      if (f > to) break;
      out.push({ key: k, label: isEN() ? monthNames()[m - 1].slice(0, 3) : monthNames()[m - 1], from: f, to: t });
      d = new Date(y, m, 1);
    }
    return out;
  }
  const step = level === 'week' ? 7 : 1;
  let cur = from;
  while (cur <= to && out.length < 31) {
    const t = addDays(cur, step - 1) > to ? to : addDays(cur, step - 1);
    out.push({ key: cur + '..' + t, label: fmtDateShort(cur), from: cur, to: t });
    cur = addDays(t, 1);
  }
  return out;
}

const admState = (st) => AN_CONFIRMED.indexOf(st) > -1 ? ['مؤكد', 'var(--m-in)']
  : st === 'awaiting_owner' ? ['بانتظار المالك', 'var(--m-hold)'] : ['ملغي', 'var(--m-out)'];

function adminRevenueTab() {
  const f = admRange();
  const all = (DB.bookings || []).filter((b) => anIn(b, f.from, f.to));
  const live = all.filter((b) => ADM_CANCELLED.indexOf(b.state) === -1);
  const canc = all.filter((b) => ADM_CANCELLED.indexOf(b.state) > -1);

  const gmv = live.reduce((s, b) => s + (b.total || 0), 0);
  const fee = live.reduce((s, b) => s + (b.fee || 0), 0);
  const stay = live.reduce((s, b) => s + (b.base != null ? b.base : (b.total || 0) - (b.fee || 0)), 0);
  const nights = live.reduce((s, b) => s + (b.nights || 0), 0);
  const unitsUsed = {};
  live.forEach((b) => { unitsUsed[b.propertyId] = 1; });
  const ownersUsed = {};
  live.forEach((b) => { ownersUsed[b.ownerId] = 1; });
  const avgStay = live.length ? gmv / live.length : 0;
  const cancRate = all.length ? (canc.length / all.length) * 100 : 0;

  const buckets = admBuckets(f.level, f.from, f.to);
  const feeIn = (b) => live.filter((x) => anIn(x, b.from, b.to)).reduce((s, x) => s + (x.fee || 0), 0);
  const chart = anChart(buckets, feeIn, (v) => fmtNum(v), 'إيراد التطبيق على الفترة', 'الذروة');

  const byLoc = {};
  live.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = p.location || 'other';
    byLoc[k] = byLoc[k] || { v: 0, n: 0 };
    byLoc[k].v += (b.fee || 0);
    byLoc[k].n += 1;
  });
  const locRows = Object.keys(byLoc).map((k) => ({ name: locName(k) || k, v: byLoc[k].v, n: byLoc[k].n })).sort((a, b) => b.v - a.v);
  const locSum = locRows.reduce((s, r) => s + r.v, 0) || 1;
  locRows.forEach((r) => { r.share = (r.v / locSum) * 100; });

  const byOwner = {};
  live.forEach((b) => {
    const k = b.ownerId;
    byOwner[k] = byOwner[k] || { v: 0, n: 0, name: (user(k) || {}).name || k };
    byOwner[k].v += (b.fee || 0);
    byOwner[k].n += 1;
  });
  const ownerRev = Object.keys(byOwner).map((k) => ({ name: byOwner[k].name, v: byOwner[k].v, n: byOwner[k].n })).sort((a, b) => b.v - a.v);
  const ownerBk = ownerRev.slice().sort((a, b) => b.n - a.n);
  const oSum = ownerRev.reduce((s, r) => s + r.v, 0) || 1;
  ownerRev.forEach((r) => { r.share = (r.v / oSum) * 100; });
  const oNSum = ownerBk.reduce((s, r) => s + r.n, 0) || 1;
  ownerBk.forEach((r) => { r.share = (r.n / oNSum) * 100; });

  const byUnit = {};
  live.forEach((b) => {
    const p = prop(b.propertyId) || {};
    const k = b.propertyId;
    byUnit[k] = byUnit[k] || { v: 0, n: 0, name: p.title || k, loc: locName(p.location) };
    byUnit[k].v += (b.fee || 0);
    byUnit[k].n += 1;
  });
  const unitRows = Object.keys(byUnit).map((k) => ({ name: byUnit[k].name, v: byUnit[k].v, n: byUnit[k].n, loc: byUnit[k].loc })).sort((a, b) => b.v - a.v);
  const bestSeller = unitRows.slice().sort((a, b) => b.n - a.n)[0];
  const topEarner = unitRows[0];
  const uSum = unitRows.reduce((s, r) => s + r.v, 0) || 1;
  unitRows.forEach((r) => { r.share = (r.v / uSum) * 100; });

  const tile = (label, num, sub, wide) => `<div class="wtile${wide ? ' wtile-wide' : ''}">
      <div class="wtile-l">${label}</div>
      <div class="wtile-n">${num}</div>
      ${sub ? `<div class="wtile-s">${sub}</div>` : ''}
    </div>`;

  const levelBtns = ADM_LEVELS.map((x) => `<button class="an-p${x.id === f.level ? ' on' : ''}" data-act="adm-level" data-p="${x.id}">${x.label}</button>`).join('');
  const preset = (id, label) => `<button class="an-p" data-act="adm-preset" data-p="${id}">${label}</button>`;

  const ledgerRows = all.slice().sort((a, b) => (a.checkIn < b.checkIn ? 1 : -1));
  const shown = ledgerRows.slice(0, 40);
  const ledger = shown.map((b) => {
    const p = prop(b.propertyId) || {};
    const st = admState(b.state);
    const base = b.base != null ? b.base : (b.total || 0) - (b.fee || 0);
    return `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:10px 2px;border-bottom:1px solid var(--line)">
      <div style="min-width:0;flex:1">
        <div style="font-size:12.5px;font-weight:700;line-height:1.55">${esc(p.title || '')}</div>
        <div class="tiny muted" style="line-height:1.7">${fmtDateShort(b.checkIn)} · ${esc(locName(p.location))} · ${esc(b.code)}</div>
        <div class="tiny" style="color:${st[1]};font-weight:700;margin-top:2px">${st[0]}</div>
      </div>
      <div style="text-align:end;white-space:nowrap">
        <b style="font-size:13px;color:var(--m-in)">${money(b.fee || 0)}</b>
        <div class="tiny muted" style="line-height:1.6">إقامة ${money(base)}</div>
      </div>
    </div>`;
  }).join('');

  return `
    <div class="card pad" style="background:var(--card)">
      <div class="row between" style="align-items:center">
        <b style="font-size:13.5px">إيراد التطبيق</b>
        <span class="badge info">إدارة</span>
      </div>
      <div class="kv" style="margin-top:8px"><span>الفترة</span><b style="font-size:12.5px;text-align:end">من ${anDay(f.from)} إلى ${anDay(f.to)}</b></div>
      <button class="btn ghost block sm" style="margin-top:6px" data-act="adm-dates">تغيير الفترة</button>
      <div class="row" style="gap:6px;margin-top:8px">
        ${preset('12m', 'آخر ١٢ شهر')}${preset('year', 'السنة الحالية')}${preset('summer', 'الصيف')}${preset('all', 'كل الفترة')}
      </div>
      <div class="an-periods">${levelBtns}</div>
      <div class="tiny muted" style="margin-top:6px">${fmt(all.length)} حجز في الفترة</div>
    </div>

    <div class="wallet-tiles" style="margin-top:10px">
      ${tile('إجمالي قيمة الحجوزات', fmtNum(gmv), 'إقامة ' + fmtNum(stay) + ' + مصاريف ' + fmtNum(fee))}
      ${tile('إيراد التطبيق ١٠٪', '+' + fmtNum(fee), 'من ' + fmt(live.length) + ' حجز')}
      ${tile('عدد الحجوزات', fmt(live.length), fmt(nights) + ' ليلة · متوسط ' + fmtNum(Math.round(avgStay)))}
      ${tile('نسبة الإلغاء', fmt(Math.round(cancRate)) + '٪', fmt(canc.length) + ' ملغي من ' + fmt(all.length))}
      ${tile('وحدات مؤجّرة', fmt(Object.keys(unitsUsed).length), 'من ' + fmt(DB.properties.length) + ' وحدة')}
      ${tile('ملاك', fmt(Object.keys(ownersUsed).length), 'بيأجّروا في الفترة')}
    </div>

    <div class="stack" style="margin-top:12px">${chart}</div>

    <div class="section-title"><h2>الإيراد حسب المنطقة</h2></div>
    <div class="card pad">${anRank(locRows, 'لا توجد حجوزات في هذه الفترة.')}</div>

    <div class="section-title"><h2>أفضل الملاك</h2></div>
    <div class="card pad">
      <div class="tiny muted" style="margin-bottom:6px">بالإيراد</div>
      ${anRank(ownerRev, 'مفيش.')}
      <div class="hr"></div>
      <div class="tiny muted" style="margin:6px 0">بعدد الحجوزات</div>
      ${anRank(ownerBk.map((r) => ({ name: r.name, v: r.n, share: r.share })), 'مفيش.')}
    </div>

    <div class="section-title"><h2>الوحدات</h2></div>
    <div class="card pad">
      ${bestSeller ? `<div class="an-top"><b>الأكثر حجزًا: ${esc(bestSeller.name)}</b><div class="tiny">${fmt(bestSeller.n)} حجز · ${esc(bestSeller.loc)} · إيراد ${money(bestSeller.v)}</div></div>` : ''}
      ${topEarner ? `<div class="an-top" style="margin-top:8px"><b>الأعلى إيرادًا: ${esc(topEarner.name)}</b><div class="tiny">${money(topEarner.v)} · ${fmt(topEarner.n)} حجز · ${esc(topEarner.loc)}</div></div>` : ''}
      <div class="hr"></div>
      ${anRank(unitRows.slice(0, 8), 'مفيش.')}
    </div>

    <div class="section-title"><h2>سجل الـ١٠٪ لكل حجز</h2></div>
    <div class="card pad">
      <p class="tiny muted" style="margin-bottom:8px">آخر ${fmt(shown.length)} حجز من ${fmt(all.length)} في الفترة. المصاريف = ١٠٪ من قيمة الإقامة، محسوبة بدالة واحدة على كل حجز.</p>
      ${shown.length ? ledger : '<p class="small muted">لا توجد حجوزات في هذه الفترة.</p>'}
    </div>

    <p class="footnote">كل هذه الأرقام من الحجوزات المسجلة بنفس دوال لوحة المالك: قيمة الحجز = الإقامة + ١٠٪، والإيراد = المصاريف الإدارية المتخزنة على كل حجز. الحجوزات بتتوزّع على الفترة حسب تاريخ الدخول، ولا يوجد عد مزدوج بين الشاشتين.</p>`;
}

VIEWS.admin = function (parts) {
  const u = me();
  if (!u || u.role !== 'admin') {
    return {
      html: shell(`<div class="empty">${I.lock}
        <h2 style="font-size:18px;color:var(--ink);margin:6px 0 4px">الصفحة دي للإدارة بس</h2>
        <p class="small">حسابك مش حساب إدارة، فلا توجد بيانات إيرادات أو تحليلات تظهر هنا.</p>
        <button class="btn block" style="margin-top:14px" data-act="go-account">رجوع لحسابي</button>
      </div>`, { active: '', back: true, title: 'الإدارة' }), title: 'الإدارة'
    };
  }
  const tab = ['ids', 'gateway', 'props', 'revenue'].indexOf(parts[0]) > -1 ? parts[0] : 'revenue';
  const props = DB.properties;

  const tabs = `<div class="seg" style="margin-bottom:12px">
    <button class="${tab === 'revenue' ? 'on' : ''}" data-act="admin-tab" data-tab="revenue">الإيرادات</button>
    <button class="${tab === 'props' ? 'on' : ''}" data-act="admin-tab" data-tab="props">العقارات</button>
    <button class="${tab === 'ids' ? 'on' : ''}" data-act="admin-tab" data-tab="ids">الهويات</button>
    <button class="${tab === 'gateway' ? 'on' : ''}" data-act="admin-tab" data-tab="gateway">البوابة</button>
  </div>`;

  let body = '';

  if (tab === 'revenue') { body = adminRevenueTab(); }


  if (tab === 'props') {
    body = props.map((p) => {
      return `<div class="card pad" style="margin-bottom:9px">
        <div class="row between">
          <div style="font-weight:800">${esc(p.title)}</div>
          ${unitLocked(p) ? '<span class="badge danger" style="font-size:10px;padding:2px 7px">مقفولة</span>' : '<span class="badge ok" style="font-size:10px;padding:2px 7px">متاحة</span>'}
        </div>
        <div class="small muted">${esc(locName(p.location))} · ${esc(user(p.ownerId) ? user(p.ownerId).name : '')}</div>
        ${unitLocked(p) ? `<div class="tiny" style="color:var(--m-out);margin-top:4px">مقفولة بسبب إلغاء المالك حجزًا مؤكدًا${p.lockedAt ? ' · ' + fmtTime(p.lockedAt) : ''}</div>
        <button class="btn sm" style="margin-top:8px" data-act="admin-unlock" data-id="${p.id}">افتح الوحدة للعرض</button>` : ''}
      </div>`;
    }).join('');
  }

  if (tab === 'ids') {
    const users = DB.users.filter((x) => x.role !== 'admin');
    body = users.map((x) => {
      const doc = x.idDoc;
      const st = doc ? (ID_STATUS[doc.status] || { label: doc.status, tone: 'muted' }) : { label: 'لم يرفع', tone: 'muted' };
      return `<div class="card pad" style="margin-bottom:9px">
        <div class="row between">
          <div style="font-weight:800">${esc(x.name)}</div>
          <span class="badge ${st.tone}">${esc(st.label)}</span>
        </div>
        <div class="small muted">${x.role === 'owner' ? 'مالك' : 'مستأجر'}</div>
        <div class="tiny muted" style="margin-top:4px"><span>الوش:</span> <b>${doc && doc.front ? 'مرفوع ✓' : 'ناقص'}</b> · <span>الضهر:</span> <b>${doc && doc.back ? 'مرفوع ✓' : 'ناقص'}</b></div>
        <div class="row" style="gap:8px;margin-top:8px">
          ${doc ? `<button class="btn ghost sm" data-act="admin-view-id" data-id="${x.id}">عرض الوش والضهر</button>` : ''}
          ${doc && doc.status !== 'verified' && doc.front && doc.back ? `<button class="btn sm" data-act="admin-verify-id" data-id="${x.id}">توثيق الهوية</button>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  if (tab === 'gateway') {
    body = `<div class="card pad">
        <div class="row between"><div style="font-weight:800">بوابة الدفع</div>
          <span class="badge ${GATEWAY.configured ? 'ok' : 'warn'}">${GATEWAY.configured ? 'مفعّلة' : 'غير مفعّلة — محاكاة'}</span></div>
        <p class="small muted" style="margin-top:6px">المزود الحالي: ${esc(GATEWAY.label)}. المفاتيح تتحفظ على الخادم فقط، ومش بتوصل للتطبيق ولا للمتصفح.</p>
        <div class="hr"></div>
        ${GATEWAY.requiredKeys.map(([k, n, d]) => `<div class="kv"><span>${esc(n)}<div class="tiny muted">${esc(d)}</div></span><b class="tiny" dir="ltr">${esc(k)}</b></div>`).join('')}
        <div class="kv"><span>Webhook<div class="tiny muted">يستقبل تغييرات الحالة من البوابة</div></span><b class="tiny" dir="ltr">${esc(GATEWAY.webhookUrl)}</b></div>
        <div class="kv"><span>Return URL</span><b class="tiny" dir="ltr">${esc(GATEWAY.returnUrl)}</b></div>
      </div>
      <div class="note warn small" style="margin-top:10px">
        حتى المفاتيح تتوفر، كل العمليات محاكاة محلية ولا يوجد أي فلوس بتتحرك. الـ webhook هو المصدر الوحيد لتغيير حالة الدفع،
        والتحقق من التوقيع (HMAC) بيحصل على الخادم.
      </div>
      <div class="section-title"><h2>سجل العمليات</h2></div>
      ${paymentsLogHTML(10)}
`;
  }

  const html = shell(`
    <div class="row between" style="margin-bottom:10px">
      <h2 style="font-size:19px">لوحة الإدارة</h2>
      <span class="badge info">${esc(u.name)}</span>
    </div>
    ${tabs}
    ${body}
  `, { active: '', back: true, title: 'الإدارة' });
  return { html, title: 'الإدارة' };
};

ACTIONS['admin-unlock'] = function (el) {
  const p = prop(el.dataset.id);
  if (!p) return;
  setUnitLock(p.id, false, '').then((ok) => {
    if (ok) { toast('الوحدة اتفتحت وظهرت في البحث تاني'); render(); }
  });
};

ACTIONS['admin-tab'] = function (t, d) { go('#/admin/' + d.tab); };
ACTIONS['go-account'] = function () { go('#/account'); };
ACTIONS['adm-level'] = function (el) { const f = admRange(); admSetRange(el.dataset.p, f.from, f.to); render(); };
ACTIONS['adm-preset'] = function (el) {
  const f = admRange(); const to = today(); const p = el.dataset.p;
  if (p === '12m') admSetRange(f.level, addDays(to, -364), to);
  if (p === 'year') admSetRange(f.level, to.slice(0, 4) + '-01-01', to.slice(0, 4) + '-12-31');
  if (p === 'summer') admSetRange(f.level, to.slice(0, 4) + '-06-01', to.slice(0, 4) + '-09-30');
  if (p === 'all') {
    const ds = (DB.bookings || []).map((b) => b.checkIn).filter(Boolean).sort();
    admSetRange(f.level, ds[0] || addDays(to, -364), ds[ds.length - 1] || to);
  }
  render();
};
ACTIONS['adm-dates'] = function () {
  const f = admRange();
  openSheet(`${sheetHead('الفترة', 'اختار أول يوم وآخر يوم')}
    <label class="field"><span>من (يوم / شهر / سنة)</span>${dateField('admFrom', f.from, '')}</label>
    <label class="field"><span>إلى (يوم / شهر / سنة)</span>${dateField('admTo', f.to, '')}</label>
    <button class="btn block" style="margin-top:10px" id="admGo">طبّق الفلتر</button>`, {
    onMount: (root) => {
      root.querySelector('#admGo').addEventListener('click', () => {
        const a = root.querySelector('#admFrom').value, b = root.querySelector('#admTo').value;
        if (a && b && a > b) toast('تاريخ البداية لازم يكون قبل النهاية — بدّلتهم');
        admSetRange(f.level, a || f.from, b || f.to);
        closeSheet();
        render();
      });
    }
  });
};
ACTIONS['admin-verify-id'] = function (t, d) {
  const u = user(d.id);
  u.idDoc.status = 'verified';
  u.verified = true;
  saveDB();
  pushNotif(u.id, 'تم توثيق هويتك من إدارة Luxury Vacations');
  toast('تم توثيق الهوية');
  render();
};
ACTIONS['admin-view-id'] = async function (t, d) {
  const front = await docGet(idKey(d.id, 'front'));
  const back = await docGet(idKey(d.id, 'back'));
  const u = user(d.id);
  const box = (label, doc) => `
    <div class="id-slot">
      <div class="id-slot-head">${label}</div>
      <div class="id-slot-box">${doc && doc.dataUrl ? `<img src="${doc.dataUrl}" alt="">` : '<span class="tiny muted">غير مرفوعة</span>'}</div>
    </div>`;
  openSheet(`${sheetHead('بطاقة الرقم القومي — ' + u.name, 'وصول مقصور على الإدارة ومالك الحساب')}
    <div class="id-slots">
      ${box('الوش', front)}
      ${box('الضهر', back)}
    </div>
    ${(!front && !back) ? '<p class="small muted" style="margin-top:8px">الصور غير موجودة على هذا الجهاز.</p>' : ''}
    <div class="note info small" style="margin-top:10px">الصور محفوظة على جهاز صاحب الحساب في النسخة التجريبية.</div>`);
};


