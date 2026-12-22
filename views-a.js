/* ===========================================================
   ساحلي — الشاشات: الرئيسية، البحث، صفحة العقار
   =========================================================== */

const BLOCKING = ['awaiting_owner', 'awaiting_guarantee', 'confirmed', 'handed_over', 'completed'];

const inspFor = (pid) => DB.inspections.filter((r) => r.propertyId === pid).sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1))[0] || null;

function isAvailable(p, from, to) {
  if (!from || !to) return true;
  return !DB.bookings.some((b) =>
    b.propertyId === p.id && BLOCKING.indexOf(b.state) > -1 &&
    !(to <= b.checkIn || from >= b.checkOut));
}

/* ---------- كارت العقار ---------- */
function propCard(p) {
  const owner = user(p.ownerId);
  const rule = p.mode === 'weeks'
    ? `أسبوع كامل من ${WEEKDAYS[p.weekStart]}`
    : 'حجز بأي عدد أيام';
  return `
  <a class="prop" href="#/property/${p.id}">
    <div class="shot">
      ${sceneSVG(p.scenes[0])}
      <span class="city-badge">${I.pin}${esc(locName(p.location))}</span>
      <span class="fav">${I.star}</span>
    </div>
    <div class="body">
      <h3>${esc(p.title)}</h3>
      <div style="margin-top:4px">${p.verification === 'inspected'
        ? `<span class="badge ok" style="font-size:10.5px;padding:2px 7px">✓ ${esc(CONFIG.VERIFICATION.BADGE_TEXT)}</span>`
        : `<span class="unverified">${esc(CONFIG.VERIFICATION.UNVERIFIED_TEXT)}</span>`}</div>
      <div class="meta">
        <span>${I.area}${fmt(p.area)} م²</span>
        <span>${I.wave}${fmt(p.distance)} م من البحر</span>
        <span>${I.star}${p.rating}</span>
      </div>
      <div class="foot">
        <div class="price">${money(p.nightly)} <small>/ الليلة</small></div>
        <span class="rule-tag">${rule}</span>
      </div>
    </div>
  </a>`;
}

/* ---------- الرئيسية ---------- */
VIEWS.home = function () {
  const u = me();
  const featured = DB.properties.filter((p) => p.active && !unitLocked(p)).slice(0, 3);
  const ownerCard = u && u.role === 'owner' ? (() => {
    const props = ownerProps(u.id);
    const incoming = DB.bookings.filter((b) => b.ownerId === u.id && ['awaiting_owner', 'awaiting_guarantee', 'handed_over'].indexOf(b.state) > -1);
    return `<a class="card pad" href="#/owner" style="display:block;color:inherit;background:linear-gradient(150deg,#0d5560,#0a4450);color:#fff">
      <div class="row between">
        <div>
          <div style="font-weight:800;font-size:16px">لوحة المالك</div>
          <div class="small" style="opacity:.85">${props.length} عقار · ${incoming.length} حجز يحتاج إجراء منك</div>
        </div>
        <span class="btn sand sm">افتح</span>
      </div>
    </a>`;
  })() : '';

  const html = shell(`
    <div class="hero">
      <div class="art">${sceneSVG('beach')}</div>
      <div class="overlay">
        <h1>شاليهات وفيلات السواحل</h1>
        <p>احجز بثقة: عربونك محتجز، وضمان المالك يحميك.</p>
        <p class="tiny" style="margin-top:6px;line-height:1.9">ولو صاحب الشاليه تراجع عن الحجز: ترجع لك <b>جدية الليلة الأولى كاملة</b>، وتستحق <b>تعويضًا بقيمة ليلة واحدة</b> يُخصم من ضمانه. الـ١٠٪ مصاريف إدارية للتطبيق لا تُسترد في أي حال من الأحوال.</p>
        <div class="cta">
          <a class="btn sand" href="#/search">${I.search} ابحث الآن</a>
          <a class="btn aqua" href="#/owner/new">${I.plus} سجّل عقارك</a>
        </div>
      </div>
    </div>

    <div class="stats" style="margin-top:12px">
      <div class="stat"><b>${I.lock}</b><span>عربون محتجز</span></div>
      <div class="stat"><b>${I.check}</b><span>تأكيد استلام</span></div>
      <div class="stat"><b>${I.shield}</b><span>توثيق بالفحص</span></div>
    </div>

    <div class="section-title"><h2>مدن ساحلية</h2><a class="link" href="#/search">كل العروض</a></div>
    <div class="chips">
      ${LOCATIONS.slice(0, 6).map((l) => `<button class="chip" data-act="loc" data-loc="${l.id}">${esc(l.ar)}</button>`).join('')}
    </div>

    <div class="section-title"><h2>عروض مميزة</h2></div>
    <div class="stack">${featured.map(propCard).join('')}</div>

    ${ownerCard}

    <div class="note info" style="margin-top:14px">
      <b>نسخة تجريبية:</b> الأموال لا تتحرك فعليًا. خطوات الدفع كلها محاكاة، وبوابة دفع مرخصة (Paymob / فوري) لازم تتوصل قبل أي تحصيل حقيقي.
      <a href="#/about" style="font-weight:800">التفاصيل</a>
    </div>

    <div id="install-banner" class="banner-install" style="display:none">
      <div style="flex:1">ثبّت «ساحلي» على شاشتك الرئيسية للوصول السريع.</div>
      <button data-act="install">تثبيت</button>
    </div>

    <p class="footnote">صور العقارات في هذه النسخة رسومات توضيحية من إنشاء التطبيق، ويمكن استبدالها بصور حقيقية لاحقًا.</p>
  `, { active: 'home' });
  return { html, title: 'الرئيسية', mount: () => { const b = document.getElementById('install-banner'); if (b && installPrompt) b.style.display = 'flex'; } };
};

/* ---------- حالة البحث ---------- */
const FILTERS = { location: '', maxPrice: 10000, minArea: 0, maxDistance: 3000, from: '', to: '', sort: 'top' };

function filteredProps() {
  let list = DB.properties.filter((p) => p.active && !unitLocked(p));
  if (FILTERS.location) list = list.filter((p) => p.location === FILTERS.location);
  list = list.filter((p) => p.nightly <= FILTERS.maxPrice && p.area >= FILTERS.minArea && p.distance <= FILTERS.maxDistance);
  if (FILTERS.from && FILTERS.to) list = list.filter((p) => isAvailable(p, FILTERS.from, FILTERS.to));
  if (FILTERS.sort === 'cheap') list.sort((a, b) => a.nightly - b.nightly);
  else if (FILTERS.sort === 'near') list.sort((a, b) => a.distance - b.distance);
  else if (FILTERS.sort === 'area') list.sort((a, b) => b.area - a.area);
  else list.sort((a, b) => b.rating - a.rating);
  return list;
}

function activeFilterCount() {
  let n = 0;
  if (FILTERS.location) n++;
  if (FILTERS.maxPrice < 10000) n++;
  if (FILTERS.minArea > 0) n++;
  if (FILTERS.maxDistance < 3000) n++;
  if (FILTERS.from && FILTERS.to) n++;
  return n;
}

VIEWS.search = function () {
  const list = filteredProps();
  const html = shell(`
    <div class="row between" style="margin-bottom:8px">
      <h2 style="font-size:19px">ابحث عن شاليه أو فيلا</h2>
      <button class="btn-outline" data-act="filters">${I.filter} فلتر${activeFilterCount() ? ' (' + activeFilterCount() + ')' : ''}</button>
    </div>

    <div class="field" style="margin-bottom:10px">
      <span>الموقع على الساحل</span>
      <select id="locSel">
        <option value="">كل الأماكن (${LOCATIONS.length})</option>
        ${LOCATIONS.map((l) => `<option value="${l.id}" ${FILTERS.location === l.id ? 'selected' : ''}>${esc(l.ar)} — ${esc(l.en)}</option>`).join('')}
      </select>
    </div>

    ${FILTERS.from && FILTERS.to ? `<div class="note info small" style="margin-bottom:10px">عرض المتاح من ${fmtDate(FILTERS.from)} إلى ${fmtDate(FILTERS.to)} فقط.</div>` : ''}

    <div class="row between" style="margin:10px 2px 10px">
      <span class="small muted">${list.length} نتيجة</span>
      <select id="sortSel" style="border:1.5px solid var(--line);border-radius:10px;padding:6px 8px;font-size:13px;font-weight:700;background:#fff">
        <option value="top" ${FILTERS.sort === 'top' ? 'selected' : ''}>الأعلى تقييمًا</option>
        <option value="cheap" ${FILTERS.sort === 'cheap' ? 'selected' : ''}>الأرخص لليلة</option>
        <option value="near" ${FILTERS.sort === 'near' ? 'selected' : ''}>الأقرب للبحر</option>
        <option value="area" ${FILTERS.sort === 'area' ? 'selected' : ''}>الأكبر مساحة</option>
      </select>
    </div>

    ${list.length ? `<div class="stack">${list.map(propCard).join('')}</div>`
      : `<div class="empty">${I.search}<p>مفيش عروض مطابقة للفلاتر دي.</p><button class="btn sm" data-act="reset-filters" style="margin-top:10px">إلغاء الفلاتر</button></div>`}
  `, { active: 'search' });

  return {
    html, title: 'البحث',
    mount: () => {
      const s = document.getElementById('sortSel');
      if (s) s.addEventListener('change', () => { FILTERS.sort = s.value; render(); });
      const ls = document.getElementById('locSel');
      if (ls) ls.addEventListener('change', () => { FILTERS.location = ls.value; render(); });
    }
  };
};

function filtersSheet() {
  const html = `${sheetHead('فلتر البحث', 'اختار المدينة، السعر، المساحة، والمسافة من البحر')}
    <div class="field"><span>المدينة</span>
      <select id="fCity">
        <option value="">كل الأماكن</option>
        ${LOCATIONS.map((l) => `<option value="${l.id}" ${FILTERS.location === l.id ? 'selected' : ''}>${esc(l.ar)} — ${esc(l.en)}</option>`).join('')}
      </select>
    </div>

    <div class="field"><span>أقصى سعر لليلة: <b id="lblPrice">${money(FILTERS.maxPrice)}</b></span>
      <input type="range" id="fPrice" min="1000" max="10000" step="100" value="${FILTERS.maxPrice}">
    </div>

    <div class="field"><span>أقل مساحة: <b id="lblArea">${fmt(FILTERS.minArea)} م²</b></span>
      <input type="range" id="fArea" min="0" max="300" step="10" value="${FILTERS.minArea}">
    </div>

    <div class="field"><span>أقصى مسافة من البحر: <b id="lblDist">${fmt(FILTERS.maxDistance)} م</b></span>
      <input type="range" id="fDist" min="0" max="3000" step="50" value="${FILTERS.maxDistance}">
    </div>

    <div class="grid2">
      <label class="field"><span>من تاريخ</span><input type="date" id="fFrom" value="${FILTERS.from}" min="${today()}"></label>
      <label class="field"><span>إلى تاريخ</span><input type="date" id="fTo" value="${FILTERS.to}" min="${today()}"></label>
    </div>

    <div class="row" style="gap:8px;margin-top:6px">
      <button class="btn ghost" style="flex:1" data-act="reset-filters">إلغاء الفلاتر</button>
      <button class="btn" style="flex:1.4" data-act="apply-filters">اعرض النتائج</button>
    </div>`;

  openSheet(html, {
    onMount: (root) => {
      const bind = (id, key, lbl, fmtFn) => {
        const el = root.querySelector('#' + id);
        el.addEventListener('input', () => {
          FILTERS[key] = Number(el.value);
          const l = root.querySelector('#' + lbl);
          if (l) l.textContent = fmtFn(Number(el.value));
          el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
        });
        el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
      };
      bind('fPrice', 'maxPrice', 'lblPrice', money);
      bind('fArea', 'minArea', 'lblArea', (v) => fmt(v) + ' م²');
      bind('fDist', 'maxDistance', 'lblDist', (v) => fmt(v) + ' م');
    }
  });
}

/* ---------- حساب السعر ---------- */
function quote(p, from, to) {
  if (!from || !to) return { error: 'اختار تاريخ الوصول والخروج' };
  const nights = nightsBetween(from, to);
  if (nights <= 0) return { error: 'تاريخ الخروج لازم يكون بعد الوصول' };
  if (p.mode === 'weeks') {
    if (weekdayOf(from) !== p.weekStart) return { error: `الحجز هنا بأسابيع كاملة تبدأ ${WEEKDAYS[p.weekStart]} فقط` };
    if (nights % 7 !== 0) return { error: 'عدد الليالي لازم يكون أسابيع كاملة (٧، ١٤، ٢١…)' };
    if (nights / 7 > p.maxWeeks) return { error: `أقصى مدة ${p.maxWeeks} أسبوع` };
  } else {
    if (nights < p.minNights) return { error: `أقل مدة ${p.minNights} ليلة` };
    if (nights > p.maxNights) return { error: `أقصى مدة ${p.maxNights} ليلة` };
  }
  const rent = nights * p.nightly;
  const deposit = p.nightly;                   // جدية حجز الليلة الأولى
  const fee = Math.round(p.nightly * 0.1);     // مصاريف إدارية ١٠٪ — للتطبيق، لا تُسترد
  const total = deposit + fee;                 // المطلوب دفعه الآن
  const guarantee = p.nightly;                 // ضمان المالك: قيمة يوم
  if (!isAvailable(p, from, to)) return { error: 'التواريخ دي محجوزة بالفعل، جرّب تواريخ تانية' };
  return { nights, rent, deposit, fee, total, guarantee };
}

/* ---------- صفحة العقار ---------- */
VIEWS.property = function (parts) {
  const p = prop(parts[0]);
  if (!p) return { html: shell('<div class="empty">العقار غير موجود</div>', { active: 'search' }), title: 'عقار' };
  const owner = user(p.ownerId);
  const idx = Number(sessionStorage.getItem('gal_' + p.id) || 0) % p.scenes.length;

  const ruleText = p.mode === 'weeks'
    ? `الحجز بأسابيع كاملة من <b>${WEEKDAYS[p.weekStart]}</b> إلى ${WEEKDAYS[p.weekStart]}، من أسبوع وحتى ${p.maxWeeks} أسبوع.`
    : `الحجز بأي عدد أيام من ${p.minNights} ليلة وحتى ${p.maxNights} ليلة.`;

  const html = shell(`
    <div class="gal">
      ${sceneSVG(p.scenes[idx])}
      <span class="tag">صورة توضيحية</span>
    </div>
    <div class="thumbs">
      ${p.scenes.map((s, i) => `<button class="${i === idx ? 'on' : ''}" data-act="gal" data-id="${p.id}" data-i="${i}">${sceneSVG(s)}</button>`).join('')}
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row between">
        <span class="badge info">${I.pin}${esc(locName(p.location))}</span>
        <span class="badge ok">${I.star} ${p.rating} · ${p.reviews} تقييم</span>
      </div>
      ${p.verification === 'inspected'
        ? `<div class="note ok small" style="margin-top:9px"><b>${esc(CONFIG.VERIFICATION.BADGE_TEXT)}:</b> ${esc(CONFIG.VERIFICATION.MEANING)}${p.inspectedAt ? ' — ' + fmtDateShort(isoDate(p.inspectedAt)) : ''}</div>`
        : `<div class="note small" style="margin-top:9px;background:#f1efe8;color:#5e7378;border:1px solid var(--line)">${esc(CONFIG.VERIFICATION.UNVERIFIED_TEXT)}</div>`}
      <h2 style="font-size:20px;margin:9px 0 4px">${esc(p.title)}</h2>
      <p class="small muted">${esc(p.desc)}</p>

      <div class="grid3" style="margin-top:12px">
        <div class="stat"><b>${fmt(p.area)}</b><span>متر مربع</span></div>
        <div class="stat"><b>${fmt(p.distance)}</b><span>متر من البحر</span></div>
        <div class="stat"><b>${p.guests}</b><span>أفراد</span></div>
      </div>
      <div class="row" style="gap:14px;margin-top:10px;color:var(--muted);font-size:13px">
        <span>${p.bedrooms} غرفة نوم</span><span>${p.bathrooms} حمام</span>
      </div>

      <div id="reportBox"></div>

      <div class="hr"></div>
      <div class="pill-row">${p.amenities.map((a) => `<span class="amen">${esc(a)}</span>`).join('')}</div>

      <div class="hr"></div>
      <div class="note info small">${ruleText}</div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row" style="gap:10px">
        <div style="width:44px;height:44px;border-radius:50%;background:var(--aqua-soft);display:grid;place-items:center;color:var(--sea-500)">${I.user}</div>
        <div style="flex:1">
          <div style="font-weight:800">${esc(owner.name)} ${owner.verified ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">موثّق</span>' : ''}</div>
          <div class="small muted">مالك العقار · عضو منذ ${fmtDateShort(owner.since)}</div>
        </div>
      </div>
    </div>

    ${(me() && me().id === p.ownerId) ? ownerInspectionBlock(p) : ''}

    ${unitLocked(p) ? `<div class="card pad" style="margin-top:12px;border:1px solid var(--danger);background:var(--danger-soft)">
      <b style="color:var(--danger)">الوحدة مقفولة من العرض</b>
      <p class="small" style="margin-top:4px">ضمانها ناقص ${money(unitGuarantee(p.id).shortfall)}. مش متاحة للحجز لحد ما الضمان يرجع كامل.</p>
    </div>` : `<div class="card pad" style="margin-top:12px">
      <h3 style="font-size:16px;margin-bottom:10px">احجز إقامتك</h3>
      <div class="grid2">
        <label class="field"><span>تاريخ الوصول</span>
          <input type="date" id="qFrom" min="${today()}" value="" data-quote>
        </label>
        <label class="field"><span>تاريخ الخروج</span>
          <input type="date" id="qTo" min="${today()}" value="" data-quote>
        </label>
      </div>
      <div id="quoteBox"></div>
    </div>`}

    <div class="note warn small" style="margin-top:12px">
      <b>الجدية:</b> قيمة الليلة الأولى + ١٠٪ مصاريف إدارية للتطبيق. المصاريف الإدارية لا تُسترد في أي حال من الأحوال.
      جدية الليلة الأولى محتجزة لصالحك ومش بتتحوّل للمالك غير بعد ما تأكد استلام العقار، ولو ألغيت الحجز بتتحوّل له كتعويض.
    </div>

    <p class="footnote">الصور المعروضة توضيحية من إنشاء التطبيق، ويتم استبدالها بصور المالك الحقيقية عند التسجيل.</p>
  `, { active: 'search', back: true, title: p.title });

  return {
    html, title: p.title,
    mount: () => {
      const box = document.getElementById('quoteBox');
      const fromEl = document.getElementById('qFrom');
      if (!box || !fromEl) return;
      const paint = () => {
        const from = document.getElementById('qFrom').value;
        const to = document.getElementById('qTo').value;
        const q = quote(p, from, to);
        if (q.error) {
          box.innerHTML = `<div class="note warn small">${esc(q.error)}</div>`;
          return;
        }
        box.innerHTML = `
          <div class="kv"><span>${q.nights} ليلة × ${money(p.nightly)}</span><b>${money(q.rent)}</b></div>
          <div class="kv"><span>جدية حجز الليلة الأولى — تُحتجز</span><b style="color:#a8722a">${money(q.deposit)}</b></div>
          <div class="kv"><span>مصاريف إدارية ١٠٪ — لا تُسترد</span><b style="color:#b3261e">−${money(q.fee)}</b></div>
          <div class="kv total"><span>المطلوب دفعه الآن</span><b style="color:#a8722a">−${money(q.total)}</b></div>
          <button class="btn block" style="margin-top:10px" data-act="start-booking" data-id="${p.id}">احجز وادفع الجدية</button>
          <p class="tiny muted" style="text-align:center;margin-top:6px">الدفع في هذه النسخة محاكاة ولا يتم تحصيل أي مبلغ.</p>`;
      };
      $$('[data-quote]').forEach((el) => el.addEventListener('change', paint));
      paint();
      const rbox = document.getElementById('reportBox');
      const rep = DB.inspections.filter((r) => r.propertyId === p.id && r.report && r.status === 'completed')
        .sort((a, b) => (a.visitAt < b.visitAt ? 1 : -1))[0];
      if (rbox && rep) rbox.innerHTML = reportHTML(p, rep);
    }
  };
};

ACTIONS.gal = function (t, d) {
  sessionStorage.setItem('gal_' + d.id, d.i);
  render();
};
ACTIONS.loc = function (t, d) {
  FILTERS.location = d.loc || '';
  go('#/search');
};
ACTIONS.filters = function () { filtersSheet(); };
ACTIONS['apply-filters'] = function () {
  FILTERS.location = document.getElementById('fCity').value;
  FILTERS.from = document.getElementById('fFrom').value;
  FILTERS.to = document.getElementById('fTo').value;
  if ((FILTERS.from && !FILTERS.to) || (!FILTERS.from && FILTERS.to)) {
    toast('اختار التاريخين مع بعض أو امسحهم');
    return;
  }
  closeSheet();
  render();
};
ACTIONS['reset-filters'] = function () {
  FILTERS.location = ''; FILTERS.maxPrice = 10000; FILTERS.minArea = 0; FILTERS.maxDistance = 3000; FILTERS.from = ''; FILTERS.to = '';
  closeSheet();
  render();
};
ACTIONS.back = function () { history.back(); };
ACTIONS['close-sheet'] = function () { closeSheet(); };
ACTIONS.account = function () { go('#/account'); };
ACTIONS.login = function () { go('#/login'); };
ACTIONS.install = function () {
  if (installPrompt) { installPrompt.prompt(); installPrompt = null; }
  else toast('من متصفح الجوال: القائمة ← إضافة إلى الشاشة الرئيسية');
};


/* ---------- كارت الفحص للمالك ---------- */
function ownerInspectionBlock(p) {
  const r = inspFor(p.id);
  let inner = '';
  if (p.verification === 'inspected') {
    inner = `<div class="note ok small"><b>عقارك موثّق.</b> الشارة ظاهرة على الإعلان في البحث.</div>`;
  } else if (r && r.status === 'unpaid') {
    inner = `<div class="note warn small">طلب الفحص مسجّل وغير مدفوع. رسوم الفحص ${money(r.fee)} — التوثيق بيبدأ بعد الدفع.</div>
      <button class="btn block" style="margin-top:9px" data-act="request-inspection" data-id="${p.id}">ادفع رسوم الفحص ${money(r.fee)}</button>`;
  } else if (r && r.status === 'paid') {
    inner = `<div class="note info small">الرسوم مدفوعة، ومفتش ساحلي (${esc(r.inspector || 'قيد التعيين')}) هيزور العقار. الشارة تتفعّل بعد تسجيل الزيارة.</div>`;
  } else if (r && r.status === 'failed') {
    inner = `<div class="note danger small">زيارة الفحص سجلت عدم مطابقة. راجع الملاحظات أو اطلب فحص جديد.</div>
      <button class="btn block" style="margin-top:9px" data-act="request-inspection" data-id="${p.id}">اطلب فحص جديد ${money(CONFIG.INSPECTION_FEE_EGP)}</button>`;
  } else {
    inner = `<div class="note small" style="background:#f1efe8;border:1px solid var(--line)">
        <b>الفحص اختياري.</b> عقارك بيظهر ويتحجز عادي من غير فحص، وبس بيظهر عليه: «${esc(CONFIG.VERIFICATION.UNVERIFIED_TEXT)}».
        لو عايز تزوّد ثقة المستأجرين، اطلب زيارة مفتش — ${money(CONFIG.INSPECTION_FEE_EGP)} <span class="tiny">(${esc(CONFIG.INSPECTION_FEE_NOTE)})</span> — وبعد الزيارة تتفعّل شارة «${esc(CONFIG.VERIFICATION.BADGE_TEXT)}».</div>
      <button class="btn block" style="margin-top:9px" data-act="request-inspection" data-id="${p.id}">اطلب فحص اختياري — ${money(CONFIG.INSPECTION_FEE_EGP)}</button>`;
  }
  return `<div class="card pad" style="margin-top:12px">
    <h3 style="font-size:15px;margin-bottom:8px">توثيق العقار (للمالك)</h3>
    ${inner}
  </div>`;
}


/* ---------- تقرير زيارة الفحص (يظهر للمستأجر) ---------- */
function reportHTML(p, r) {
  const rep = r.report || {};
  const photos = rep.photos || [];
  const video = rep.video || null;
  return `<div class="card pad flat" style="margin-top:12px">
    <div class="row between">
      <h3 style="font-size:15px">تقرير زيارة الفحص</h3>
      <span class="badge ok">${esc(CONFIG.VERIFICATION.BADGE_TEXT)}</span>
    </div>
    <div class="tiny muted" style="margin-top:3px">المفتش: ${esc(r.inspector || '—')} · ${fmtDateShort(isoDate(r.visitAt || r.requestedAt))}</div>
    ${rep.summary ? `<p class="small" style="margin-top:8px">${esc(rep.summary)}</p>` : ''}
    ${photos.length ? `<div class="rep-grid">${photos.map((ph) => ph.dataUrl
      ? `<img src="${ph.dataUrl}" alt="صورة من الزيارة">`
      : `<div class="rep-ph">${sceneSVG(ph.scene || 'beach')}</div>`).join('')}</div>` : ''}
    ${video ? `<video class="rep-video" controls playsinline src="${video.dataUrl}"></video>` : ''}
    ${video ? `<button class="btn block" style="margin-top:10px" data-act="send-visit-video" data-id="${p.id}">أرسل فيديو الزيارة على واتساب</button>
      <p class="tiny muted" style="margin-top:6px;text-align:center">بيفتح واتساب برسالة جاهزة، وتبعت الفيديو بنفسك — مفيش إرسال تلقائي.</p>`
      : `<p class="tiny muted" style="margin-top:8px">مفيش فيديو مرفق بزيارة العقار دي.</p>`}
  </div>`;
}

ACTIONS['send-visit-video'] = function (t, d) {
  const p = prop(d.id);
  const u = me();
  if (!p) return;
  const rawPhone = (u && u.phone ? u.phone : '').replace(/\D/g, '');
  const intl = rawPhone.startsWith('0') ? '20' + rawPhone.slice(1) : rawPhone;
  const text = 'تقرير زيارة الفحص — ' + p.title + ' (' + locName(p.location) + ')';
  if (!intl) { toast('مفيش رقم موبايل على حسابك'); return; }
  window.open('https://wa.me/' + intl + '?text=' + encodeURIComponent(text), '_blank');
  toast('اتفتح واتساب — ابعت الفيديو بنفسك');
};
