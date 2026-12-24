/* ===========================================================
   Luxury Vacations — تقويم التوفر والأسعار اليومية
   - كل ليلة لها سعرها: العيد > الموسم > الويك إند > الأساسي
   - الأيام المحجوزة (حجوزات التطبيق + تقويم Airbnb/Booking) مقفولة
   =========================================================== */

/* نفس حساب السيرفر بالحرف — أي تغيير هنا لازم يتغير هناك */
function priceForNight(p, iso) {
  const pr = (p && p.pricing) || {};
  const base = Number((p && p.nightly) || 0);
  const o = p && p.offer;
  if (o && o.price && o.from && o.to && iso >= o.from && iso <= o.to && Number(o.price) < base) return Number(o.price);
  const pick = (list) => (list || []).find((r) => r && r.price && iso >= r.from && iso <= r.to);
  const hol = pick(pr.holidays);
  if (hol) return Number(hol.price);
  const sea = pick(pr.seasons);
  if (sea) return Number(sea.price);
  const wd = new Date(iso + 'T12:00:00').getDay();
  if (pr.weekend && (wd === 5 || wd === 6)) return Number(pr.weekend);
  return base;
}

function stayBase(p, from, nights) {
  let sum = 0;
  for (let i = 0; i < nights; i++) sum += priceForNight(p, addDays(from, i));
  return Math.round(sum * 100) / 100;
}

/* هل الليلة دي محجوزة؟ (حجز في التطبيق أو تقويم مستورد) */
function nightBlocked(p, iso) {
  const next = addDays(iso, 1);
  if (typeof isBusyRange === 'function' && isBusyRange(p.id, iso, next)) return true;
  return (DB.bookings || []).some((b) =>
    b.propertyId === p.id && BLOCKING.indexOf(b.state) > -1 && !(next <= b.checkIn || iso >= b.checkOut));
}

/* سعر مختصر يناسب خانة اليوم: من غير فواصل ولا كسور */
function calPrice(n) {
  const v = String(Math.round(Number(n) || 0));
  return (typeof EN_ON === 'function' && EN_ON()) ? v : toAr(v);
}

const CAL_MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const CAL_MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

let CAL = { offset: 0, from: null, to: null, propId: null };

function calMonthStart(offset) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return isoDate(d);
}

function calendarHTML(p) {
  const months = [CAL.offset, CAL.offset + 1];
  const en = (typeof isEN === 'function' && isEN());
  const names = en ? CAL_MONTHS_EN : CAL_MONTHS_AR;
  const wd = en ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  const todayISO = today();

  const monthBlock = (offset) => {
    const start = calMonthStart(offset);
    const d0 = new Date(start + 'T12:00:00');
    const year = d0.getFullYear();
    const month = d0.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = new Date(year, month, 1).getDay();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="cal-cell cal-empty"></span>');
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = isoDate(new Date(year, month, day, 12));
      const blocked = nightBlocked(p, iso);
      const past = iso < todayISO;
      const price = priceForNight(p, iso);
      const isFrom = CAL.from === iso;
      const inRange = CAL.from && CAL.to && iso >= CAL.from && iso < CAL.to;
      const cls = ['cal-cell'];
      if (blocked) cls.push('cal-blocked');
      else if (past) cls.push('cal-past');
      if (isFrom || CAL.to === iso) cls.push('cal-edge');
      else if (inRange) cls.push('cal-in');
      cells.push('<button type="button" class="' + cls.join(' ') + '" ' + (blocked || past ? 'disabled' : 'data-cal-day="' + iso + '"') + '>'
        + '<span class="cal-d">' + (en ? day : toAr(day)) + '</span>'
        + '<span class="cal-p">' + (blocked ? (en ? 'booked' : 'محجوز') : (past ? '—' : calPrice(price))) + '</span>'
        + '</button>');
    }
    return `<div class="cal-month">
      <div class="cal-mhead">${names[month]} ${en ? year : toAr(year)}</div>
      <div class="cal-grid cal-wd">${wd.map((x) => '<span>' + x + '</span>').join('')}</div>
      <div class="cal-grid">${cells.join('')}</div>
    </div>`;
  };

  return `<div class="cal-wrap">
    <div class="cal-top">
      <button type="button" class="icon-btn cal-nav" data-act="cal-next" aria-label="الشهر التالي" style="color:var(--sea-700);background:var(--surface-2)">‹</button>
      <span class="tiny muted">${en ? 'Tap a free night, then the checkout night' : 'اضغط ليلة الوصول، وبعدها ليلة الخروج'}</span>
      <button type="button" class="icon-btn cal-nav" data-act="cal-prev" aria-label="الشهر الماضي" style="color:var(--sea-700);background:var(--surface-2)">›</button>
    </div>
    ${monthBlock(CAL.offset)}${monthBlock(CAL.offset + 1)}
    <div class="cal-legend">
      <span><i class="lg lg-free"></i>${en ? 'free' : 'متاح'}</span>
      <span><i class="lg lg-blocked"></i>${en ? 'booked' : 'محجوز'}</span>
      <span><i class="lg lg-sel"></i>${en ? 'your stay' : 'اختيارك'}</span>
      <span class="tiny muted">${en ? 'Number = price per night' : 'الرقم = سعر الليلة'}</span>
    </div>
  </div>`;
}

function paintCalendar(p) {
  const box = document.getElementById('calBox');
  if (!box) return;
  box.innerHTML = calendarHTML(p);
}

/* الخانات المكتوبة والتقويم مصدر واحد: أي تغيير في الخانات يحدّث الاختيار على التقويم */
function calSyncFromFields(p) {
  const f = document.getElementById('qFrom');
  const t = document.getElementById('qTo');
  if (!f || !p) return;
  const from = f.value || null;
  let to = t ? (t.value || null) : null;
  if (from && to && to <= from) to = null;
  if (from !== CAL.from || to !== CAL.to) {
    CAL.from = from;
    CAL.to = to;
    paintCalendar(p);
  }
}

function mountCalendar(p) {
  const box = document.getElementById('calBox');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-act="cal-next"],[data-act="cal-prev"]');
    if (nav) {
      CAL.offset += nav.dataset.act === 'cal-next' ? 1 : -1;
      if (CAL.offset < 0) CAL.offset = 0;
      if (CAL.offset > 24) CAL.offset = 24;
      paintCalendar(p);
      return;
    }
    const cell = e.target.closest('[data-cal-day]');
    if (!cell) return;
    const iso = cell.dataset.calDay;
    if (!CAL.from || (CAL.from && CAL.to) || iso <= CAL.from) { CAL.from = iso; CAL.to = null; }
    else { CAL.to = iso; }
    if (typeof dfieldSet === 'function') {
      dfieldSet('qFrom', CAL.from || '');
      dfieldSet('qTo', CAL.to || '');
    }
    const fromEl = document.getElementById('qFrom');
    const toEl = document.getElementById('qTo');
    if (fromEl && toEl) {
      fromEl.value = CAL.from || '';
      toEl.value = CAL.to || '';
      fromEl.dispatchEvent(new Event('change', { bubbles: true }));
      toEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    paintCalendar(p);
  });
  paintCalendar(p);
}
