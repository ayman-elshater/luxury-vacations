/* build v115 */
/* ===========================================================
   ساحلي — الشاشات: الرئيسية، البحث، صفحة العقار
   =========================================================== */

const BLOCKING = ['awaiting_owner', 'awaiting_guarantee', 'confirmed', 'handed_over', 'completed'];


function isAvailable(p, from, to) {
  if (!from || !to) return true;
  if (typeof isBusyRange === 'function' && isBusyRange(p.id, from, to)) return false;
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
      ${propPhoto(p)}
      <button type="button" class="city-badge" data-act="place" data-id="${p.location}" aria-label="كل وحدات ${esc(locName(p.location))}">${I.pin}${esc(locName(p.location))}</button>
      <button type="button" class="fav ${isFav(p.id) ? 'on' : ''}" data-act="toggle-fav" data-id="${p.id}" aria-pressed="${isFav(p.id) ? 'true' : 'false'}" aria-label="${isFav(p.id) ? 'شيل من المفضلة' : 'أضف للمفضلة'}">${heartSvg(isFav(p.id), 17)}</button>
    </div>
    <div class="body">
      <h3>${esc(p.title)}</h3>
      ${unitLocked(p) ? '<div class="small" style="margin-top:2px;color:var(--m-out);font-weight:700">مقفولة مؤقتًا — الضمان لم يسدد بعد</div>' : ''}
      <div class="illus">صورة توضيحية</div>
      <div class="meta">
        <span>${I.area}${fmt(p.area)} م²</span>
        <span>${I.wave}${fmt(p.distance)} م من البحر</span>
        <span>${I.star}${toAr(p.rating)}</span>
      </div>
      <div class="foot" style="flex-wrap:wrap;row-gap:6px">
        ${activeOffer(p) ? `<div class="price">${money(activeOffer(p).price)} <small>/ الليلة</small>
            <span class="old-price">${money(p.nightly)}</span>
            <span class="badge danger" style="font-size:10px;padding:2px 6px">‎−${toAr(Math.round((1 - activeOffer(p).price / p.nightly) * 100))}٪</span></div>`
          : `<div class="price">${money(p.nightly)} <small>/ الليلة</small></div>`}
        <span class="rule-tag">${rule}</span>
      </div>
    </div>
  </a>`;
}


/* ---------- العروض والخصومات ---------- */
function activeOffer(p) {
  const o = p && p.offer;
  if (!o || !o.price || !o.from || !o.to) return null;
  const t = today();
  if (t < o.from || t > o.to) return null;          // بيقف لوحده بعد آخر تاريخ
  if (o.price >= p.nightly) return null;
  return o;
}
const effectiveNightly = (p) => { const o = activeOffer(p); return o ? o.price : p.nightly; };

ACTIONS['offer-open'] = function (t, d) {
  const p2 = prop(d.id);
  if (!p2) return;
  const o = p2.offer || { price: Math.round(p2.nightly * 0.8), from: today(), to: addDays(today(), 14), minNights: 1 };
  openSheet(`${sheetHead('عرض خاص على الوحدة', p2.title)}
    <label class="field"><span>السعر المخفّض لليلة (ج.م) — السعر الحالي ${money(p2.nightly)}</span>
      <input type="number" id="ofPrice" inputmode="numeric" value="${o.price}"></label>
    <div class="grid2">
      <label class="field"><span>من تاريخ</span>${dateField('ofFrom', o.from)}</label>
      <label class="field"><span>إلى تاريخ</span>${dateField('ofTo', o.to)}</label>
    </div>
    <label class="field"><span>أقل مدة إقامة (ليالي)</span><input type="number" id="ofMin" inputmode="numeric" value="${o.minNights || 1}"></label>
    <div class="note info small">العرض بيقف لوحده بعد آخر تاريخ. الكارت بيوري السعر القديم مشطوب والجديد وبادج نسبة الخصم.</div>
    <div class="row" style="gap:8px;margin-top:10px">
      ${p2.offer ? '<button class="btn ghost" style="flex:1" data-act="offer-clear" data-id="' + p2.id + '">امسح العرض</button>' : ''}
      <button class="btn" style="flex:1.4" data-act="offer-save" data-id="${p2.id}">حفظ العرض</button>
    </div>`);
};

ACTIONS['offer-save'] = function (t, d) {
  const p2 = prop(d.id);
  const price = Number(document.getElementById('ofPrice').value);
  const from = document.getElementById('ofFrom').value;
  const to = document.getElementById('ofTo').value;
  const minNights = Number(document.getElementById('ofMin').value || 1);
  if (!price || price <= 0) { toast('اكتب سعر صحيح'); return; }
  if (price >= p2.nightly) { toast('يجب أن يكون السعر المخفّض أقل من سعر الليلة'); return; }
  if (!from || !to || to < from) { toast('اختار تواريخ صحيحة'); return; }
  p2.offer = { price: price, from: from, to: to, minNights: Math.max(1, minNights), at: new Date().toISOString() };
  saveDB();
  closeSheet();
  toast('تم حفظ العرض');
  render();
};

ACTIONS['offer-clear'] = function (t, d) {
  const p2 = prop(d.id);
  p2.offer = null;
  saveDB();
  closeSheet();
  toast('تم مسح العرض');
  render();
};

/* ---------- المفضلة ---------- */
function favs() { return (DB.favorites || []).filter((f) => f.userId === (me() ? me().id : '')); }
function isFav(pid) { return favs().some((f) => f.propertyId === pid); }

ACTIONS['toggle-fav'] = function (t, d) {
  const u = me();
  if (!u) { toast('سجّل دخول الأول'); go('#/login'); return; }
  const pid = d.id;
  DB.favorites = DB.favorites || [];
  const i = DB.favorites.findIndex((f) => f.userId === u.id && f.propertyId === pid);
  const pr = prop(pid);
  if (i > -1) {
    DB.favorites.splice(i, 1);
    if (pr) pr.likes = Math.max(0, (pr.likes || 0) - 1);
  } else {
    DB.favorites.push({ userId: u.id, propertyId: pid, at: new Date().toISOString() });
    if (pr) pr.likes = (pr.likes || 0) + 1;
  }
  saveDB();
  render();
};

VIEWS.favorites = function () {
  const u = me();
  if (!u) return { html: shell(loginPrompt('المفضلة'), { active: 'account' }), title: 'المفضلة' };
  const ids = favs().map((f) => f.propertyId);
  const list = ids.map((id) => prop(id)).filter(Boolean);
  const html = shell(`
    <div class="row between" style="margin-bottom:10px">
      <h2 style="font-size:19px">المفضلة</h2>
      <span class="badge info">${list.length} وحدة</span>
    </div>
    ${list.length ? `<div class="stack">${list.map(propCard).join('')}</div>`
      : `<div class="empty">${I.heart}<h2 style="font-size:17px;color:var(--ink);margin:6px 0 4px">لسه مضفتش وحدات للمفضلة</h2>
         <p class="small">دوس القلب اللي على أي وحدة تعجبك وهتلاقيها هنا، وتقدر تشيلها من القلب في أي وقت.</p>
         <a class="btn sm" href="#/search" style="margin-top:10px">اتفرج على العروض</a></div>`}
  `, { active: 'account', back: true, title: 'المفضلة' });
  return { html: html, title: 'المفضلة' };
};

/* ---------- الرئيسية ---------- */
/* ---------- الصفحة الرئيسية (نسخة B): صورة كبيرة + كارت بحث شيت ---------- */
const HS_KEY = 'lv_home_search';
const HS_DESTS = [{ id: 'north-coast', ar: 'الساحل الشمالي' }, { id: 'red-sea', ar: 'الجونة' }];
function hsLoad() {
  const d = { dest: 'north-coast', village: '', type: '', from: '', to: '', rooms: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(HS_KEY) || '{}') || {};
    if (s.dest) d.dest = s.dest;
    d.village = s.village || ''; d.type = s.type || '';
    d.from = s.from || ''; d.to = s.to || ''; d.rooms = Number(s.rooms) || 0;
  } catch (e) {}
  return d;
}
function hsSave(v) { try { localStorage.setItem(HS_KEY, JSON.stringify(v)); } catch (e) {} }
let HS_OPEN = '';   /* أي قائمة منسدلة مفتوحة الآن: dest | vill | type */
function hsDestName(id) { const d = HS_DESTS.find((x) => x.id === id); return d ? d.ar : (HS_DESTS[0] || {}).ar; }
function hsVillageName(dest, id) { if (!id) return 'الكل'; return locName(id); }
function hsTypeName(id) { const t = UNIT_TYPES.find((x) => x.id === id); return t ? t.ar : 'الكل — شاليه وفيلا'; }
/* قرى كل وجهة — بمعرّفات locations.js، مش من حقول الوحدة،
   عشان تشتغل حتى لو الوحدة مسجّلة من غير region/city. */
const HS_DEST_LOCS = {
  /* القرى الراقية المعروفة بس، مرتبة بالشهرة، والمناطق العامة في الآخر */
  'north-coast': ['marassi', 'hacienda-bay', 'hacienda-white', 'telal', 'almaza-bay', 'mazarine', 'porto-golf', 'amwaj', 'ghazala-bay', 'lavista', 'fouka-bay', 'alamein', 'sidi-abdelrahman', 'ras-elhekma'],
  'red-sea': ['gouna-lagoon']
};
function hsDestLocations(dest, onlyWithUnits) {
  const ids = HS_DEST_LOCS[dest] || [];
  const live = DB.properties.filter((p) => p.active && !unitLocked(p));
  return ids.filter((id) => (!onlyWithUnits ? true : live.some((p) => p.location === id)));
}
function hsVillages(dest) {
  /* كل قرى الوجهة من القائمة (مش بس اللي فيها وحدات)، عشان القايمة تبقى كاملة */
  return hsDestLocations(dest, false).map((id) => ({ id: id, ar: locName(id) }));
}
function hsVillageOptions(dest, cur) {
  return '<option value="">الكل</option>' + hsVillages(dest).map((v) =>
    `<option value="${v.id}" ${cur === v.id ? 'selected' : ''}>${esc(v.ar)}</option>`).join('');
}
function hsRoomsLabel(n) { return n ? toAr(n) + (n === 4 ? '+' : '') + ' غرف' : 'أي عدد'; }

VIEWS.home = function () {
  const u = me();
  const hs = hsLoad();
  const live = DB.properties.filter((p) => p.active && !unitLocked(p));
  const grid = live.slice().sort((a, b) => b.rating - a.rating).slice(0, 4);
  const top = grid[0];
  const ownerCard = u && u.role === 'owner' ? (() => {
    const props = ownerProps(u.id);
    const incoming = DB.bookings.filter((b) => b.ownerId === u.id && ['awaiting_owner', 'awaiting_guarantee', 'handed_over'].indexOf(b.state) > -1);
    return `<a class="card pad" href="#/owner" style="display:block;color:#fff;background:linear-gradient(150deg,#0d5560,#0a4450);margin-top:14px">
      <div class="row between">
        <div>
          <div style="font-weight:800;font-size:16px">لوحة المالك</div>
          <div class="small" style="opacity:.85">${toAr(props.length)} عقار · ${toAr(incoming.length)} حجز يحتاج إجراء منك</div>
        </div>
        <span class="btn sand sm">افتح</span>
      </div>
    </a>`;
  })() : '';

  const html = shell(`
    <div class="hs-top">
      <img src="img/city-gouna.jpg" alt="">
      <div class="hs-ov"></div>
      <div class="hs-head">
        <span class="hs-k">نسخة تجريبية</span>
        <h1>ابحث مرة واحدة<br>واختار وحدتك على البحر</h1>
        <p>الساحل الشمالي والجونة · أسعار الليلة بالجنيه</p>
      </div>
    </div>

    <div class="hs-sheet">
      <div class="hs-grab"></div>
      <div class="hs-two">
        <div class="hs-sel hs-dd ${HS_OPEN === 'dest' ? 'open' : ''}" data-act="hs-dd" data-dd="dest">
          <span>الوجهة</span><b>${esc(hsDestName(hs.dest))}</b><i>▾</i>
          ${HS_OPEN === 'dest' ? `<div class="hs-menu">${HS_DESTS.map((d) => `<button type="button" class="${hs.dest === d.id ? 'on' : ''}" data-act="hs-pick" data-dd="dest" data-v="${d.id}">${esc(d.ar)}</button>`).join('')}</div>` : ''}
        </div>
        <div class="hs-sel hs-dd ${HS_OPEN === 'vill' ? 'open' : ''}" data-act="hs-dd" data-dd="vill">
          <span>القرية</span><b>${esc(hsVillageName(hs.dest, hs.village))}</b><i>▾</i>
          ${HS_OPEN === 'vill' ? `<div class="hs-menu">
            <button type="button" class="${!hs.village ? 'on' : ''}" data-act="hs-pick" data-dd="vill" data-v="">الكل</button>
            ${hsVillages(hs.dest).map((v) => `<button type="button" class="${hs.village === v.id ? 'on' : ''}" data-act="hs-pick" data-dd="vill" data-v="${v.id}">${esc(v.ar)}</button>`).join('')}
          </div>` : ''}
        </div>
      </div>
      <div class="hs-sel hs-dd hs-wide ${HS_OPEN === 'type' ? 'open' : ''}" data-act="hs-dd" data-dd="type">
        <span>نوع الوحدة</span><b>${esc(hsTypeName(hs.type))}</b><i>▾</i>
        ${HS_OPEN === 'type' ? `<div class="hs-menu">
          <button type="button" class="${!hs.type ? 'on' : ''}" data-act="hs-pick" data-dd="type" data-v="">الكل — شاليه وفيلا</button>
          ${UNIT_TYPES.map((t) => `<button type="button" class="${hs.type === t.id ? 'on' : ''}" data-act="hs-pick" data-dd="type" data-v="${t.id}">${esc(t.ar)}</button>`).join('')}
        </div>` : ''}
      </div>
      <div class="hs-range" style="display:grid;gap:8px">
        <label class="hs-half" style="display:block;padding:0;border:0;background:none"><span>الوصول (يوم / شهر / سنة)</span>${dateField('hsFrom', hs.from, 'data-hs')}</label>
        <label class="hs-half" style="display:block;padding:0;border:0;background:none"><span>المغادرة (يوم / شهر / سنة)</span>${dateField('hsTo', hs.to, 'data-hs')}</label>
      </div>
      <div class="hs-rooms">
        <div><span>عدد الغرف</span><b id="hsRoomsLbl">${hsRoomsLabel(hs.rooms)}</b></div>
        <div class="hs-seg">
          ${[1, 2, 3, 4].map((n) => `<button type="button" class="${hs.rooms === n ? 'on' : ''}" data-act="hs-rooms" data-n="${n}">${n === 4 ? '+٤' : toAr(n)}</button>`).join('')}
        </div>
      </div>
      <button class="hs-cta" data-act="hs-search">ابحث عن وحدات</button>
    </div>

    <div class="hs-quick">
      ${HS_DESTS.map((d) => `<button class="hs-q" data-act="hs-dest" data-dest="${d.id}"><img src="img/${d.id === 'red-sea' ? 'city-gouna.jpg' : 'city-north-coast.jpg'}" alt="">${d.ar}</button>`).join('')}
      <button class="hs-q" data-act="hs-dest" data-dest="north-coast" data-vill="marassi">مراسي</button>
    </div>

    ${top ? `<a class="hs-banner" href="#/property/${top.id}">
      ${propPhoto(top)}
      <div class="hs-bov"></div>
      <div class="hs-btx"><b>${esc(top.title)} — ${esc(locName(top.location))}</b>
        <span class="hs-p">${money(top.nightly)} / الليلة</span>
        <span class="hs-s">${esc(unitType(top) === 'villa' ? 'فيلا' : 'شاليه')} · ${toAr(top.rating)} ★ من ${toAr(top.reviews || 0)} تقييم</span></div>
    </a>` : ''}

    <div class="section-title" style="margin-top:16px"><h2>وحدات مقترحة</h2><a class="link" href="#/search">شاهد الكل</a></div>
    <div class="hs-grid">
      ${grid.map((p) => `<a class="hs-g" href="#/property/${p.id}">
        <div class="hs-ph">${propPhoto(p)}
          <span class="hs-badge">${esc(locName(p.location))}</span>
          <span class="hs-rt">${toAr(p.rating)} ★</span>
        </div>
        <div class="hs-bd">
          <div class="hs-t">${esc(p.title)}</div>
          <div class="hs-v">${esc(unitType(p) === 'villa' ? 'فيلا' : 'شاليه')} · ${toAr(p.guests || 0)} نزلاء</div>
          <div class="hs-pr"><b>${money(p.nightly)}</b><small>/ الليلة</small></div>
        </div>
      </a>`).join('')}
    </div>

    ${ownerCard}

    <div class="note info" style="margin-top:14px">
      <b>نسخة تجريبية:</b> الأموال لا تتحرك فعليًا. خطوات الدفع كلها محاكاة، وبوابة دفع مرخصة (Paymob / فوري) لازم تتوصل قبل أي تحصيل حقيقي.
      <a href="#/about" style="font-weight:800">التفاصيل</a>
    </div>

    <div id="install-banner" class="banner-install" style="display:none">
      <div style="flex:1">ثبّت «Luxury Vacations» على شاشتك الرئيسية للوصول السريع.</div>
      <button data-act="install">تثبيت</button>
    </div>

    <p class="footnote">صور العقارات في هذه النسخة رسومات توضيحية من إنشاء التطبيق، ويمكن استبدالها بصور حقيقية لاحقًا.</p>
  `, { active: 'home' });

  return {
    html, title: 'الرئيسية',
    mount: () => {
      const b = document.getElementById('install-banner');
      if (b && installPrompt) b.style.display = 'flex';
      const st = hsLoad();
      const from = document.getElementById('hsFrom');
      const to = document.getElementById('hsTo');
      if (from) from.addEventListener('change', () => { st.from = from.value; hsSave(st); });
      if (to) to.addEventListener('change', () => { st.to = to.value; hsSave(st); });
    }
  };
};

ACTIONS['hs-dd'] = function (el) {
  const k = el.getAttribute('data-dd') || '';
  HS_OPEN = (HS_OPEN === k) ? '' : k;
  render();
};

ACTIONS['hs-pick'] = function (el) {
  const k = el.getAttribute('data-dd');
  const v = el.getAttribute('data-v') || '';
  const st = hsLoad();
  if (k === 'dest') { st.dest = v; st.village = ''; }
  else if (k === 'vill') st.village = v;
  else if (k === 'type') st.type = v;
  hsSave(st);
  HS_OPEN = '';
  render();
};

ACTIONS['hs-rooms'] = function (el) {
  const n = Number(el.getAttribute('data-n')) || 0;
  const st = hsLoad();
  st.rooms = (st.rooms === n) ? 0 : n;
  hsSave(st);
  render();
};

ACTIONS['hs-dest'] = function (el) {
  const st = hsLoad();
  st.dest = el.getAttribute('data-dest') || 'north-coast';
  st.village = el.getAttribute('data-vill') || '';
  hsSave(st);
  render();
  const sheet = document.querySelector('.hs-sheet');
  if (sheet && sheet.scrollIntoView) sheet.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

ACTIONS['hs-search'] = function () {
  const st = hsLoad();
  const f = document.getElementById('hsFrom');
  const tt = document.getElementById('hsTo');
  st.from = f ? f.value : st.from;
  st.to = tt ? tt.value : st.to;
  HS_OPEN = '';
  if (st.from && st.to && st.to <= st.from) { toast('تاريخ المغادرة لازم يكون بعد تاريخ الوصول'); return; }
  hsSave(st);
  FILTERS.region = '';
  FILTERS.city = '';
  FILTERS.locations = st.village ? [st.village] : hsDestLocations(st.dest, false);
  FILTERS.type = st.type || '';
  FILTERS.from = st.from || '';
  FILTERS.to = st.to || '';
  FILTERS.bedrooms = Number(st.rooms) || 0;
  FILTERS.maxPrice = 100000;
  go('#/search');
};

/* ---------- كروت المدن الساحلية: ١٧ مدينة في ٣ مجموعات ---------- */
const CITY_GROUPS = [
  { id: 'north', ar: 'الساحل الشمالي · العلمين · الجونة', cities: [
    { id: 'north-coast', ar: 'الساحل الشمالي', img: 'marassi-beach.jpg' },
    { id: 'alamein',     ar: 'العلمين',        img: 'alamein-beach.jpg' },
    { id: 'gouna',       ar: 'الجونة',         img: 'city-gouna.jpg' }
  ] }
];
const cityById = (id) => {
  for (let i = 0; i < CITY_GROUPS.length; i++) {
    const c = CITY_GROUPS[i].cities.find((x) => x.id === id);
    if (c) return c;
  }
  return null;
};
const cityCount = (id) => DB.properties.filter((p) => p.active && p.city === id).length;
/* صيغة العدد بالعربي: وحدة واحدة / وحدتين / ٣ وحدات */
function countLabel(n) {
  if (n === 1) return 'وحدة واحدة';
  if (n === 2) return 'وحدتين';
  return toAr(n) + ' وحدات';
}
ACTIONS['city'] = function (t, d) {
  FILTERS.city = d.city || '';
  FILTERS.region = '';
  go('#/search');
};

/* ---------- حالة البحث ---------- */
const REGIONS = [
  { id: 'north-coast', ar: 'الساحل الشمالي', en: 'North Coast' },
  { id: 'matrouh',     ar: 'مرسى مطروح',     en: 'Marsa Matrouh' },
  { id: 'red-sea',     ar: 'البحر الأحمر',   en: 'Red Sea' }
];
const UNIT_TYPES = [
  { id: 'chalet', ar: 'شاليه', en: 'Chalet' },
  { id: 'villa',  ar: 'فيلا',  en: 'Villa' }
];

const FILTERS = {
  region: '', city: '', locations: [], type: '', amenities: [], bedrooms: 0,
  minPrice: 0, maxPrice: 10000, minArea: 0, maxDistance: 3000,
  from: '', to: '', sort: 'default'
};

/* نوع الوحدة: الحقل المخزّن لو موجود، وإلا من اسم الوحدة نفسه
   (وحدات كتير اتسجلت من غير نوع، والاسم بيقول شاليه ولا فيلا). */
function unitType(p) {
  if (p.type) return p.type;
  const t = String(p.title || '');
  if (/^\s*فيلا/.test(t)) return 'villa';
  if (/^\s*شاليه/.test(t)) return 'chalet';
  return '';
}
function filteredProps() {
  let list = DB.properties.filter((p) => p.active);
  if (FILTERS.region) list = list.filter((p) => p.region === FILTERS.region);
  if (FILTERS.city) list = list.filter((p) => p.city === FILTERS.city);
  if (FILTERS.locations.length) list = list.filter((p) => FILTERS.locations.indexOf(p.location) > -1);
  if (FILTERS.type) list = list.filter((p) => unitType(p) === FILTERS.type);
  if (FILTERS.amenities.length) list = list.filter((p) => FILTERS.amenities.every((a) => (p.amenities || []).indexOf(a) > -1));
  if (FILTERS.bedrooms) list = list.filter((p) => p.bedrooms >= FILTERS.bedrooms);
  list = list.filter((p) => p.nightly >= FILTERS.minPrice && p.nightly <= FILTERS.maxPrice
    && p.area >= FILTERS.minArea && p.distance <= FILTERS.maxDistance);
  if (FILTERS.from && FILTERS.to) list = list.filter((p) => isAvailable(p, FILTERS.from, FILTERS.to));
  if (FILTERS.sort === 'cheap') list.sort((a, b) => a.nightly - b.nightly);
  else if (FILTERS.sort === 'expensive') list.sort((a, b) => b.nightly - a.nightly);
  else list.sort((a, b) => b.rating - a.rating);
  return list;
}

function activeFilterCount() {
  let n = 0;
  if (FILTERS.region) n++;
  if (FILTERS.city) n++;
  if (FILTERS.locations.length) n++;
  if (FILTERS.type) n++;
  if (FILTERS.amenities.length) n++;
  if (FILTERS.bedrooms) n++;
  if (FILTERS.minPrice > 0 || FILTERS.maxPrice < 10000) n++;
  if (FILTERS.minArea > 0) n++;
  if (FILTERS.maxDistance < 3000) n++;
  if (FILTERS.from && FILTERS.to) n++;
  return n;
}

/* نص شيب فلتر السعر بالكلام (من ١٥ ألف لـ٢٥ ألف) عشان يبان واضح في الحجم الصغير —
   الأرقام لوحدها بتتلخبط (ال٥ العربية دايرة زي ال٠). الأرقام في باقي التطبيق كما هي. */
function priceBandLabel(min, max) {
  const word = (n) => (n >= 10000 && n % 1000 === 0) ? fmt(n / 1000) + ' ألف' : money(n);
  if (min > 0 && max > 0) return 'من ' + word(min) + ' لـ' + word(max);
  if (min > 0) return 'من ' + word(min);
  return 'حتى ' + word(max);
}

function activeFilterChips() {
  const chips = [];
  if (FILTERS.city) { const c = cityById(FILTERS.city); chips.push(['city', 'المدينة: ' + (c ? c.ar : FILTERS.city)]); }
  if (FILTERS.region) chips.push(['region', 'المنطقة: ' + (REGIONS.find((r) => r.id === FILTERS.region) || {}).ar]);
  FILTERS.locations.forEach((id) => chips.push(['loc:' + id, locName(id)]));
  if (FILTERS.type) chips.push(['type', 'النوع: ' + (UNIT_TYPES.find((t) => t.id === FILTERS.type) || {}).ar]);
  FILTERS.amenities.forEach((a) => chips.push(['am:' + a, a]));
  if (FILTERS.bedrooms) chips.push(['beds', FILTERS.bedrooms + '+ غرف']);
  if (FILTERS.minPrice > 0 || FILTERS.maxPrice < 10000) chips.push(['price', priceBandLabel(FILTERS.minPrice, FILTERS.maxPrice)]);
  if (FILTERS.minArea > 0) chips.push(['area', 'من ' + fmt(FILTERS.minArea) + ' م²']);
  if (FILTERS.maxDistance < 3000) chips.push(['dist', 'حتى ' + fmt(FILTERS.maxDistance) + ' م من البحر']);
  if (FILTERS.from && FILTERS.to) chips.push(['dates', fmtDateShort(FILTERS.from) + ' ' + dateArrow() + ' ' + fmtDateShort(FILTERS.to)]);
  return chips;
}

VIEWS.search = function () {
  const list = filteredProps();
  const html = shell(`
    <div class="row between" style="margin-bottom:8px">
      <h2 style="font-size:19px">ابحث عن شاليه أو فيلا</h2>
      <button class="btn-outline" data-act="filters">${I.filter} فلتر${activeFilterCount() ? ' (' + activeFilterCount() + ')' : ''}</button>
    </div>

    ${activeFilterChips().length ? `<div class="pill-row" style="margin-bottom:10px">
      ${activeFilterChips().map(([k, label]) => `<button class="amen" style="border-color:var(--sea-500);color:var(--sea-500)" data-act="drop-filter" data-k="${esc(k)}">${esc(label)} ✕</button>`).join('')}
    </div>` : ''}

    ${FILTERS.from && FILTERS.to ? `<div class="note info small" style="margin-bottom:10px">عرض المتاح من ${fmtDate(FILTERS.from)} إلى ${fmtDate(FILTERS.to)} فقط.</div>` : ''}

    <div class="row between" style="margin:10px 2px 10px">
      <span class="small muted">${toAr(list.length)} نتيجة</span>
      <select id="sortSel" style="border:1.5px solid var(--line);border-radius:10px;padding:6px 8px;font-size:13px;font-weight:700;background:var(--card)">
        <option value="default" ${FILTERS.sort === 'default' ? 'selected' : ''}>افتراضي (الأعلى تقييمًا)</option>
        <option value="cheap" ${FILTERS.sort === 'cheap' ? 'selected' : ''}>الأرخص الأول</option>
        <option value="expensive" ${FILTERS.sort === 'expensive' ? 'selected' : ''}>الأغلى الأول</option>
      </select>
    </div>

    ${list.length ? `<div class="stack">${list.map(propCard).join('')}</div>`
      : `<div class="empty">${I.search}<p>لا توجد عروض مطابقة لهذه الفلاتر.</p><button class="btn sm" data-act="reset-filters" style="margin-top:10px">إلغاء الفلاتر</button></div>`}
  `, { active: 'search' });

  return {
    html, title: 'البحث',
    mount: () => {
      const s = document.getElementById('sortSel');
      if (s) s.addEventListener('change', () => { FILTERS.sort = s.value; render(); });

    }
  };
};

function filtersSheet() {
  const chip = (on, label, act, k) => `<button class="amen" data-act="${act}" data-k="${esc(k)}" style="${on ? 'background:var(--sea-500);color:#fff;border-color:var(--sea-500)' : ''}">${esc(label)}</button>`;

  const html = `${sheetHead('فلتر البحث', 'المنطقة، القرية، النوع، المرافق، الغرف، والسعر')}

    <div class="field"><span>المنطقة</span>
      <select id="fRegion">
        <option value="">كل المناطق</option>
        ${REGIONS.map((r) => `<option value="${r.id}" ${FILTERS.region === r.id ? 'selected' : ''}>${esc(r.ar)}</option>`).join('')}
      </select>
    </div>

    <div class="field"><span>القرية / المجمع (تقدر تختار أكتر من واحد)</span>
      <input id="fLocSearch" placeholder="اكتب اسم القرية…" value="">
    </div>
    <div id="fLocList" class="pill-row" style="margin-bottom:10px">
      ${LOCATIONS.map((l) => chip(FILTERS.locations.indexOf(l.id) > -1, l.ar, 'toggle-loc', l.id)).join('')}
    </div>

    <div class="field"><span>نوع الوحدة</span>
      <div class="pill-row">
        ${chip(!FILTERS.type, 'الكل', 'set-type', '')}
        ${UNIT_TYPES.map((t) => chip(FILTERS.type === t.id, t.ar, 'set-type', t.id)).join('')}
      </div>
    </div>

    <div class="field"><span>المرافق</span>
      <div class="pill-row">
        ${AMENITIES.map((a) => chip(FILTERS.amenities.indexOf(a) > -1, a, 'toggle-amenity', a)).join('')}
      </div>
    </div>

    <div class="field"><span>عدد غرف النوم (احتى الأدنى)</span>
      <div class="pill-row">
        ${[0, 1, 2, 3, 4].map((n) => chip(FILTERS.bedrooms === n, n === 0 ? 'أي عدد' : n + '+', 'set-beds', String(n))).join('')}
      </div>
    </div>

    <div class="grid2">
      <label class="field"><span>السعر من (لليلة)</span><input type="number" id="fMinPrice" inputmode="numeric" value="${FILTERS.minPrice}"></label>
      <label class="field"><span>السعر إلى (لليلة)</span><input type="number" id="fMaxPrice" inputmode="numeric" value="${FILTERS.maxPrice}"></label>
    </div>

    <div class="field"><span>أقل مساحة: <b id="lblArea">${fmt(FILTERS.minArea)} م²</b></span>
      <input type="range" id="fArea" min="0" max="300" step="10" value="${FILTERS.minArea}">
    </div>

    <div class="field"><span>أقصى مسافة من البحر: <b id="lblDist">${fmt(FILTERS.maxDistance)} م</b></span>
      <input type="range" id="fDist" min="0" max="3000" step="50" value="${FILTERS.maxDistance}">
    </div>

    <div class="grid2">
      <label class="field"><span>من تاريخ</span>${dateField('fFrom', FILTERS.from)}</label>
      <label class="field"><span>إلى تاريخ</span>${dateField('fTo', FILTERS.to)}</label>
    </div>

    <div class="row" style="gap:8px;margin-top:6px">
      <button class="btn ghost" style="flex:1" data-act="reset-filters">إلغاء الفلاتر</button>
      <button class="btn" style="flex:1.4" data-act="apply-filters">اعرض النتائج</button>
    </div>`;

  openSheet(html, {
    onMount: (root) => {
      const bind = (id, key, lbl, fmtFn) => {
        const el = root.querySelector('#' + id);
        if (!el) return;
        el.addEventListener('input', () => {
          FILTERS[key] = Number(el.value);
          const l = root.querySelector('#' + lbl);
          if (l) l.textContent = fmtFn(Number(el.value));
          el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
        });
        el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
      };
      bind('fArea', 'minArea', 'lblArea', (v) => fmt(v) + ' م²');
      bind('fDist', 'maxDistance', 'lblDist', (v) => fmt(v) + ' م');

      const srch = root.querySelector('#fLocSearch');
      if (srch) srch.addEventListener('input', () => {
        const q = srch.value.trim();
        root.querySelectorAll('#fLocList .amen').forEach((b) => {
          const t = b.textContent;
          b.style.display = (!q || t.indexOf(q) > -1) ? '' : 'none';
        });
      });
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
    if (nights % 7 !== 0) return { error: 'يجب أن يكون عدد الليالي أسابيع كاملة (٧، ١٤، ٢١…)' };
    if (nights / 7 > p.maxWeeks) return { error: `أقصى مدة ${p.maxWeeks} أسبوع` };
  } else {
    if (nights < p.minNights) return { error: `أقل مدة ${p.minNights} ليلة` };
  }
  const baseStay = (typeof stayBase === 'function') ? stayBase(p, from, nights) : effectiveNightly(p) * nights;
  const nightly = Math.round((baseStay / nights) * 100) / 100;   // متوسط سعر الليلة بعد أسعار الأيام
  const sched = paySchedule(from, nights, nightly);
  const fee = sched.fee;                           // مصاريف إدارية ١٠٪ من إجمالي الإقامة — من نفس الحساب
  const stay = sched.base;                          // إجمالي الليالي بأسعارها اليومية
  const guarantee = nightly;                       // ضمان المالك: قيمة يوم
  const dueNow = sched.steps.filter((s2) => s2.due <= todayCairo()).reduce((a, s2) => a + s2.amount, 0);
  if (!isAvailable(p, from, to)) return { error: 'هذه التواريخ محجوزة بالفعل، جرّب تواريخ أخرى' };
  return { nights, rent: sched.total, base: sched.base, nightly, rate: sched.rate, deposit: sched.rate, fee,
    total: dueNow, guarantee, schedule: sched.steps, summer: sched.summer };
}


/* ---------- صفحة وجهة (قرية / مجمع) ---------- */
VIEWS.place = function (parts) {
  const l = locByKey(parts[0]);
  if (!l) return { html: shell('<div class="empty">الوجهة غير موجودة</div>', { active: 'search' }), title: 'وجهة' };
  const all = DB.properties.filter((p) => p.location === l.id && p.active);
  const prices = all.map((p) => effectiveNightly(p));
  const from = prices.length ? Math.min.apply(null, prices) : 0;
  const html = shell(`
    <div class="gal" style="height:150px">${propPhoto(all.length ? all[0] : null)}
      <span class="tag">صورة توضيحية</span></div>
    <div class="card pad" style="margin-top:12px">
      <div class="row between">
        <h2 style="font-size:20px">${esc(l.ar)}</h2>
        <span class="badge info">${I.pin}${all.length} وحدة</span>
      </div>
      <div class="tiny muted" style="margin-top:-4px">${esc(l.en)}</div>
      <p class="small" style="margin-top:8px">${esc(l.desc || '')}</p>
      <div class="pill-row" style="margin-top:8px">${(l.tags || []).map((t) => `<span class="amen">${esc(t)}</span>`).join('')}</div>
      ${all.length ? `<div class="hr"></div>
        <div class="row between"><span class="small muted">الأسعار من</span><b style="color:var(--m-in)">${money(from)} / الليلة</b></div>` : ''}
    </div>

    ${all.length ? `<div class="stack" style="margin-top:12px">${all.map(propCard).join('')}</div>`
      : `<div class="empty">${I.pin}<p>لا توجد وحدات متاحة في هذا المكان الآن.</p><a class="btn sm" href="#/search" style="margin-top:10px">اعرض أماكن أخرى</a></div>`}

    <div class="note info small" style="margin-top:12px">
      كل الوحدات في ${esc(l.ar)} بتظهر هنا. اضغط على أي وحدة تشوف تفاصيلها وتحجز.
    </div>
  `, { active: 'search', back: true, title: l.ar });
  return { html: html, title: l.ar };
};

/* ---------- صفحة العقار ---------- */
function priceHead(p) {
  const o = activeOffer(p);
  return `<div class="card pad" style="margin-top:12px">
    <div class="row between" style="align-items:flex-start">
      <div>
        <div style="font-size:24px;font-weight:900">${money(o ? o.price : p.nightly)} <span style="font-size:13px;color:var(--muted);font-weight:700">/ الليلة</span></div>
        ${o ? `<div class="tiny muted" style="margin-top:3px">بدل ${money(p.nightly)} — عرض حتى ${esc(o.to)}</div>` : ''}
      </div>
      <span class="badge info">${toAr(p.minNights)} ليلة أقل مدة</span>
    </div>
    <p class="tiny muted" style="margin-top:8px">السعر النهائي بيتحسب في الكالندر تحت حسب الليالي والمواسم، والمصاريف الإدارية ١٠٪ بتتضاف على الإجمالي.</p>
  </div>`;
}

function pricesNotes() {
  return `<div class="note warn small" style="margin-top:12px">
      <div>جدية الحجز: قيمة الليلة الأولى شاملة نصيبها من المصاريف الإدارية. المصاريف الإدارية ١٠٪ من إجمالي قيمة الإقامة، ولا تُسترد في أي حال من الأحوال.</div>
      <div>جدية الليلة الأولى محتجزة لصالحك ومش بتتحوّل للمالك غير بعد ما تأكد استلام العقار، ولو ألغيت الحجز بتتحوّل له كتعويض.</div>
    </div>`;
}

function propBookingCard(p) {
  return unitLocked(p) ? `<div class="card pad" style="margin-top:12px;border:1px solid var(--danger);background:var(--danger-soft)">
      <b style="color:var(--danger)">الوحدة مقفولة من العرض</b>
      <p class="small" style="margin-top:4px">ضمانها ناقص ${money(unitGuarantee(p.id).shortfall)}. مش متاحة للحجز حتى الضمان يرجع كامل.</p>
    </div>` : `<div class="card pad" style="margin-top:12px">
      <h3 style="font-size:16px;margin-bottom:10px">احجز إقامتك</h3>
      <div id="calBox" class="cal-card"></div>
      <div style="display:grid;gap:10px">
        <label class="field"><span>تاريخ الوصول (يوم / شهر / سنة)</span>
          ${dateField('qFrom', '', 'data-quote')}
        </label>
        <label class="field"><span>تاريخ الخروج (يوم / شهر / سنة)</span>
          ${dateField('qTo', '', 'data-quote')}
        </label>
        <p class="tiny muted" style="margin:-2px 0 0">اختر من التقويم فوق — دوسة على ليلة الوصول وبعدها دوسة على ليلة الخروج — أو اكتب التاريخ في الخانات، والاتنين متزامنين.</p>
      </div>
      <div id="quoteBox"></div>
    </div>`;
}

VIEWS.property = function (parts) {
  const p = prop(parts[0]);
  if (!p) return { html: shell('<div class="empty">العقار غير موجود</div>', { active: 'search' }), title: 'عقار' };
  const owner = user(p.ownerId);
  const gal = (typeof unitGallery === 'function') ? unitGallery(p) : (p.photo ? [p.photo] : []);
  const idx = gal.length ? Number(sessionStorage.getItem('gal_' + p.id) || 0) % gal.length : 0;

  const ruleText = p.mode === 'weeks'
    ? `الحجز بأسابيع كاملة من ${WEEKDAYS[p.weekStart]} إلى ${WEEKDAYS[p.weekStart]}، من أسبوع وحتى ${toAr(p.maxWeeks)} أسبوع.`
    : `الحجز بأي عدد أيام من ${toAr(p.minNights)} ليلة، بدون حد أقصى.`;

  if (PROP_TAB_ID !== p.id) { PROP_TAB = 'info'; PROP_TAB_ID = p.id; }
  const body = `
    <div class="gal">
      ${gal.length ? `<img class="ph-img" src="img/${gal[idx]}.jpg" alt="" onerror="this.remove()">` : `<div class="ph-none" style="background:var(--surface-2);min-height:200px"></div>`}
      <span class="tag">صورة توضيحية</span>
      <button type="button" class="fav fav-lg ${isFav(p.id) ? 'on' : ''}" data-act="toggle-fav" data-id="${p.id}" aria-pressed="${isFav(p.id) ? 'true' : 'false'}" aria-label="${isFav(p.id) ? 'شيل من المفضلة' : 'أضف للمفضلة'}">${heartSvg(isFav(p.id), 20)}</button>
      <button type="button" class="fav fav-lg share-lg" data-act="share" data-id="${p.id}" aria-label="شير الإعلان" title="شير الإعلان">${I.share}</button>
    </div>
    ${gal.length > 1 ? `<div class="thumbs">
      ${gal.map((g, i) => `<button class="${i === idx ? 'on' : ''}" data-act="gal" data-id="${p.id}" data-i="${i}"><img src="img/${g}.jpg" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:10px;display:block" onerror="this.remove()"></button>`).join('')}
    </div>` : ''}

    <div class="card pad" style="margin-top:12px">
      <div class="row between">
        <span class="badge info">${I.pin}${esc(locName(p.location))}</span>
        <span class="badge ok">${I.star} ${toAr(p.rating)} · ${toAr(p.reviews)} تقييم</span>
      </div>
      <h2 style="font-size:20px;margin:9px 0 4px">${esc(p.title)}</h2>
      <p class="small muted">${esc(p.desc)}</p>

      <div class="grid3" style="margin-top:12px">
        <div class="stat"><b>${fmt(p.area)}</b><span>متر مربع</span></div>
        <div class="stat"><b>${fmt(p.distance)}</b><span>متر من البحر</span></div>
        <div class="stat"><b>${toAr(p.guests)}</b><span>أفراد</span></div>
      </div>
      <div class="row" style="gap:14px;margin-top:10px;color:var(--muted);font-size:13px">
        <span>${toAr(p.bedrooms)} غرفة نوم</span><span>${toAr(p.bathrooms)} حمام</span>
      </div>

      <div class="hr"></div>
      <div class="pill-row">${p.amenities.map((a) => `<span class="amen">${esc(a)}</span>`).join('')}</div>
      <div class="row" style="gap:8px;margin-top:10px">
        <button class="btn ghost" style="flex:1" data-act="share" data-id="${p.id}">${I.share} شير الإعلان</button>
      </div>

      <div class="hr"></div>
      <div class="note info small">${ruleText}</div>
      <a class="btn ghost block" style="margin-top:10px" href="#/place/${p.location}">شوف كل وحدات ${esc(locName(p.location))}</a>
    </div>

    <a class="card pad" href="#/host/${owner.id}" style="margin-top:12px;display:block;color:inherit;text-decoration:none">
      <div class="row" style="gap:10px">
        <div style="width:44px;height:44px;border-radius:50%;background:var(--aqua-soft);display:grid;place-items:center;color:var(--sea-500)">${I.user}</div>
        <div style="flex:1">
          <div style="font-weight:800">${esc(owner.name)} ${owner.verified ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">موثّق</span>' : ''}</div>
          <div class="small muted">مالك العقار · عضو منذ ${fmtMonthYear(owner.since)}</div>
        </div>
        <div class="small" style="color:var(--sea-500);font-weight:800;align-self:center">البروفايل ‹</div>
      </div>
    </a>

    ${(me() && me().id === p.ownerId) ? `<button class="card pad row between" data-act="unit-settings" data-id="${p.id}" style="width:100%;text-align:start;margin-top:10px;align-items:flex-start">
      <span><span style="font-weight:800;display:block">التقويم والأسعار</span><span class="tiny muted" style="display:block;margin-top:2px">أسعار الويك إند والمواسم والأعياد، وربط تقويم Airbnb و Booking</span></span>
      <span class="muted">›</span></button>` : ''}

    ${propBookingCard(p)}

    <div class="note warn small" style="margin-top:12px">
      <div>جدية الحجز: قيمة الليلة الأولى شاملة نصيبها من المصاريف الإدارية. المصاريف الإدارية ١٠٪ من إجمالي قيمة الإقامة، ولا تُسترد في أي حال من الأحوال.</div>
      <div>جدية الليلة الأولى محتجزة لصالحك ومش بتتحوّل للمالك غير بعد ما تأكد استلام العقار، ولو ألغيت الحجز بتتحوّل له كتعويض.</div>
    </div>

    <p class="footnote">الصور المعروضة توضيحية من إنشاء التطبيق، ويتم استبدالها بصور المالك الحقيقية عند التسجيل.</p>
  `;
  const html = shell(propTabs(p, PROP_TAB) + (PROP_TAB === 'reviews' ? rvBlock(p) : PROP_TAB === 'location' ? locBlock(p) : PROP_TAB === 'photos' ? rvPhotos(p) : PROP_TAB === 'prices' ? priceHead(p) + propBookingCard(p) + pricesNotes() : body), { active: 'search', back: true, title: p.title });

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
          <div class="kv"><span>${nightsWord(q.nights)} (بأسعار أيامها)</span><b>${money(q.base)}</b></div>
          <div class="kv"><span>مصاريف إدارية ١٠٪ — لا تُسترد</span><b style="color:var(--m-out)">${money(q.fee)}</b></div>
          <div class="kv"><span>الإجمالي</span><b>${money(q.rent)}</b></div>
          <div class="kv"><span>منه جدية الليلة الأولى — تُحتجز لصالحك</span><b style="color:var(--m-hold)">${money(q.deposit)}</b></div>
          <div class="kv total"><span>المطلوب دفعه الآن</span><b style="color:var(--m-hold)">${money(q.total)}</b></div>
          ${q.rent - q.total > 0 ? `<div class="kv"><span>الباقي حسب جدول السداد</span><b>${money(q.rent - q.total)}</b></div>` : ''}
          <button class="btn block" style="margin-top:10px" data-act="start-booking" data-id="${p.id}">احجز وادفع جدية الحجز</button>
          <p class="tiny muted" style="text-align:center;margin-top:6px">الدفع في هذه النسخة محاكاة ولا يتم تحصيل أي مبلغ.</p>`;
      };
      $$('[data-quote]').forEach((el) => el.addEventListener('change', () => {
        paint();
        if (typeof calSyncFromFields === 'function') calSyncFromFields(p);
      }));
      paint();
      if (typeof mountCalendar === 'function') { CAL.propId = p.id; CAL.from = null; CAL.to = null; CAL.offset = 0; mountCalendar(p); }
    }
  };
};

ACTIONS.noop = function () {};
ACTIONS.place = function (t, d) { go('#/place/' + d.id); };
ACTIONS.gal = function (t, d) {
  sessionStorage.setItem('gal_' + d.id, d.i);
  render();
};
ACTIONS.loc = function (t, d) {
  FILTERS.locations = d.loc ? [d.loc] : [];
  go('#/search');
};
ACTIONS.city = function (t, d) {
  FILTERS.region = d.region || '';
  FILTERS.locations = []; FILTERS.type = ''; FILTERS.amenities = []; FILTERS.bedrooms = 0;
  FILTERS.minPrice = 0; FILTERS.maxPrice = 10000; FILTERS.minArea = 0; FILTERS.maxDistance = 3000;
  FILTERS.from = ''; FILTERS.to = '';
  go('#/search');
};
ACTIONS.filters = function () { filtersSheet(); };
ACTIONS['apply-filters'] = function () {
  FILTERS.region = document.getElementById('fRegion').value;
  FILTERS.from = document.getElementById('fFrom').value;
  FILTERS.to = document.getElementById('fTo').value;
  const mn = Number(document.getElementById('fMinPrice').value || 0);
  const mx = Number(document.getElementById('fMaxPrice').value || 10000);
  if (mx < mn) { toast('أقصى سعر لازم يكون أكبر من أدنى سعر'); return; }
  FILTERS.minPrice = Math.max(0, mn);
  FILTERS.maxPrice = mx;
  if ((FILTERS.from && !FILTERS.to) || (!FILTERS.from && FILTERS.to)) {
    toast('اختار التاريخين مع بعض أو امسحهم');
    return;
  }
  closeSheet();
  render();
};

ACTIONS['toggle-loc'] = function (t, d) {
  const id = d.k;
  const i = FILTERS.locations.indexOf(id);
  if (i > -1) FILTERS.locations.splice(i, 1); else FILTERS.locations.push(id);
  const on = FILTERS.locations.indexOf(id) > -1;
  t.style.background = on ? 'var(--sea-500)' : '';
  t.style.color = on ? '#fff' : '';
  t.style.borderColor = on ? 'var(--sea-500)' : '';
};
ACTIONS['set-type'] = function (t, d) {
  FILTERS.type = d.k || '';
  t.parentNode.querySelectorAll('.amen').forEach((b) => { b.style.background = ''; b.style.color = ''; b.style.borderColor = ''; });
  t.style.background = 'var(--sea-500)'; t.style.color = '#fff'; t.style.borderColor = 'var(--sea-500)';
};
ACTIONS['toggle-amenity'] = function (t, d) {
  const a = d.k;
  const i = FILTERS.amenities.indexOf(a);
  if (i > -1) FILTERS.amenities.splice(i, 1); else FILTERS.amenities.push(a);
  const on = FILTERS.amenities.indexOf(a) > -1;
  t.style.background = on ? 'var(--sea-500)' : '';
  t.style.color = on ? '#fff' : '';
  t.style.borderColor = on ? 'var(--sea-500)' : '';
};
ACTIONS['set-beds'] = function (t, d) {
  FILTERS.bedrooms = Number(d.k);
  t.parentNode.querySelectorAll('.amen').forEach((b) => { b.style.background = ''; b.style.color = ''; b.style.borderColor = ''; });
  t.style.background = 'var(--sea-500)'; t.style.color = '#fff'; t.style.borderColor = 'var(--sea-500)';
};
ACTIONS['drop-filter'] = function (t, d) {
  const k = d.k;
  if (k === 'region') FILTERS.region = '';
  else if (k === 'type') FILTERS.type = '';
  else if (k === 'beds') FILTERS.bedrooms = 0;
  else if (k === 'price') { FILTERS.minPrice = 0; FILTERS.maxPrice = 10000; }
  else if (k === 'area') FILTERS.minArea = 0;
  else if (k === 'dist') FILTERS.maxDistance = 3000;
  else if (k === 'dates') { FILTERS.from = ''; FILTERS.to = ''; }
  else if (k.indexOf('loc:') === 0) FILTERS.locations = FILTERS.locations.filter((x) => x !== k.slice(4));
  else if (k.indexOf('am:') === 0) FILTERS.amenities = FILTERS.amenities.filter((x) => x !== k.slice(3));
  render();
};
ACTIONS['reset-filters'] = function () {
  FILTERS.region = ''; FILTERS.locations = []; FILTERS.type = ''; FILTERS.amenities = []; FILTERS.bedrooms = 0;
  FILTERS.minPrice = 0; FILTERS.maxPrice = 10000; FILTERS.minArea = 0; FILTERS.maxDistance = 3000; FILTERS.from = ''; FILTERS.to = '';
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

