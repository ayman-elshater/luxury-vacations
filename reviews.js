/* ===========================================================
   تقييمات الوحدة + قسم الموقع (بيتفتح بعد سداد ١٠٠٪)
   البيانات التجريبية هنا، والتقييمات اللي المستأجر بيكتبها
   بتتحفظ على جهازه في sahely_reviews.
   =========================================================== */

const RV_KEY = 'sahely_reviews';
let PROP_TAB = 'info';
let PROP_TAB_ID = '';

const RV_ASPECTS = [
  { k: 'cl', ar: 'النظافة', en: 'Cleanliness' },
  { k: 'lo', ar: 'الموقع', en: 'Location' },
  { k: 'co', ar: 'الراحة', en: 'Comfort' },
  { k: 'fa', ar: 'المرافق', en: 'Facilities' },
  { k: 'se', ar: 'التعامل والخدمة', en: 'Service and staff' },
  { k: 'va', ar: 'القيمة مقابل السعر', en: 'Value for money' }
];

/* ٦ تقييمات تجريبية للوحدة الموجودة */
const RV_SEED = {
  'p-906ffeb4c7': [
    { id: 'rv-1', name: 'منى عبد الرحمن', score: 9.4, stay: '2026-08-12', wrote: '2026-08-16',
      text: 'الشاليه نضيف جدًا والفرش جديد، والبحر قريب مشي دقيقتين. المالك رد على كل استفساراتنا بسرعة. هنرجع تاني بإذن الله.',
      a: { cl: 9.5, lo: 9.6, co: 9.2, fa: 9.0, se: 9.8, va: 9.3 } },
    { id: 'rv-2', name: 'أحمد شعبان', score: 8.8, stay: '2026-07-30', wrote: '2026-08-02',
      text: 'المكان هادي ومريح للعيلة، المسبح نضيف والأطفال عجبهم جدًا. بس التكييف في غرفة النوم التانية كان محتاج صيانة.',
      a: { cl: 8.9, lo: 9.2, co: 8.4, fa: 8.6, se: 9.0, va: 8.7 } },
    { id: 'rv-3', name: 'سارة الجندي', score: 9.1, stay: '2026-08-20', wrote: '2026-08-24',
      text: 'إطلالة جميلة والشاطئ رملي ونضيف. التعامل محترم والتسليم في الميعاد بالظبط. أنصح بيه لأي عيلة صغيرة.',
      a: { cl: 9.3, lo: 9.0, co: 9.2, fa: 8.9, se: 9.4, va: 8.8 } },
    { id: 'rv-4', name: 'خالد مصطفى', score: 8.5, stay: '2026-07-10', wrote: '2026-07-14',
      text: 'قيمة ممتازة مقابل السعر مقارنة بقرى ماراسي. المطبخ مجهز كويس، بس محتاج سلك نشافة في الحمام.',
      a: { cl: 8.7, lo: 8.9, co: 8.3, fa: 8.2, se: 8.6, va: 9.1 } },
    { id: 'rv-5', name: 'هبة فؤاد', score: 9.0, stay: '2026-06-26', wrote: '2026-06-30',
      text: 'قرية آمنة وهادية، والوحدة بالظبط زي الصور. الشاطئ قريب والأمن متعاون. تجربة مريحة جدًا.',
      a: { cl: 9.1, lo: 9.3, co: 8.8, fa: 8.7, se: 9.2, va: 8.9 } },
    { id: 'rv-6', name: 'يوسف الشريف', score: 8.2, stay: '2026-06-12', wrote: '2026-06-15',
      text: 'المكان جميل والموقع ممتاز، لكن المسبح زحمة في الويك إند. عمومًا تجربة كويسة وهنكررها في غير الويك إند.',
      a: { cl: 8.4, lo: 9.0, co: 8.0, fa: 7.8, se: 8.5, va: 8.3 } },
    { id: 'rv-7', name: 'كريم عبد الله', score: 6.4, stay: '2026-05-28', wrote: '2026-06-02',
      text: 'الموقع ممتاز والبحر قريب، لكن المسبح كان مش نضيف والتكييف صوته عالي بالليل. الأمن تعامله كويس، بس التجربة عمومًا أقل من المتوقع بالنسبة للسعر.',
      a: { cl: 6.0, lo: 8.5, co: 6.0, fa: 4.0, se: 7.0, va: 5.5 } }
  ]
};

function rvStored() { try { return JSON.parse(localStorage.getItem(RV_KEY) || '{}') || {}; } catch (e) { return {}; } }
function rvSaveStore(o) { try { localStorage.setItem(RV_KEY, JSON.stringify(o)); } catch (e) {} }
function rvAll(pid) {
  const mine = (rvStored()[pid] || []);
  return (RV_SEED[pid] || []).concat(mine);
}
function rvCount(pid) { return rvAll(pid).length; }
function rvAvg(list) {
  if (!list.length) return 0;
  return Math.round((list.reduce((s, r) => s + Number(r.score || 0), 0) / list.length) * 10) / 10;
}
function rvAspectAvg(list, k) {
  if (!list.length) return 0;
  return Math.round((list.reduce((s, r) => s + Number((r.a || {})[k] || 0), 0) / list.length) * 10) / 10;
}
function rvWord(score) {
  if (score >= 9) return lg('ممتاز', 'Excellent');
  if (score >= 8) return lg('جيد جدًا', 'Very good');
  if (score >= 7) return lg('جيد', 'Good');
  if (score >= 6) return lg('مقبول', 'Fair');
  return lg('سيئ', 'Poor');
}
function rvBands(list) {
  const b = [{ k: 'ex', ar: 'ممتاز', en: 'Excellent', min: 9 }, { k: 'vg', ar: 'جيد جدًا', en: 'Very good', min: 8 },
             { k: 'gd', ar: 'جيد', en: 'Good', min: 7 }, { k: 'fr', ar: 'مقبول', en: 'Fair', min: 6 },
             { k: 'pr', ar: 'سيئ', en: 'Poor', min: 0 }];
  const n = list.length || 1;
  return b.map((x, i) => {
    const lo = x.min;
    const hi = i === 0 ? 11 : b[i - 1].min;
    const c = list.filter((r) => r.score >= lo && r.score < hi).length;
    return { label: lg(x.ar, x.en), pct: Math.round((c / n) * 100), count: c };
  });
}
function rvDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return EN_ON() ? `${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}` : `${toAr(d.getDate())} ${AR_MONTHS[d.getMonth()]} ${toAr(d.getFullYear())}`;
}
function rvThumb(score) {
  if (score >= 8) return `<span style="color:var(--ok);font-size:14px" aria-label="${lg('إعجاب', 'like')}">👍</span>`;
  return `<span style="color:var(--danger);font-size:14px" aria-label="${lg('عدم إعجاب', 'dislike')}">👎</span>`;
}

/* ---------- تابات صفحة الوحدة ---------- */
function propTabs(p, cur) {
  const tabs = [{ k: 'info', ar: 'معلومات', en: 'Info' }, { k: 'reviews', ar: 'التقييمات', en: 'Reviews' },
                { k: 'photos', ar: 'الصور', en: 'Photos' }, { k: 'prices', ar: 'الأسعار', en: 'Prices' },
                { k: 'location', ar: 'الموقع', en: 'Location' }];
  return `<div class="ptabs">${tabs.map((t) => `<button class="${cur === t.k ? 'on' : ''}" data-act="prop-tab" data-t="${t.k}">${esc(lg(t.ar, t.en))}${t.k === 'reviews' ? ` <span class="tiny">(${toAr(rvCount(p.id))})</span>` : ''}</button>`).join('')}</div>`;
}
ACTIONS['prop-tab'] = function (el) {
  PROP_TAB = el.getAttribute('data-t') || 'info';
  render();
};

/* ---------- بلوك الصور ---------- */
function rvPhotos(p) {
  const gal = (typeof unitGallery === 'function') ? unitGallery(p) : (p.photo ? [p.photo] : []);
  return `<div class="card pad" style="margin-top:12px">
    <h3 style="font-size:16px;margin-bottom:10px">${esc(lg('صور الوحدة', 'Unit photos'))}</h3>
    <div style="display:grid;grid-template-columns:${gal.length > 1 ? '1fr 1fr' : '1fr'};gap:8px">
      ${gal.map((g) => `<img src="img/${g}.jpg" alt="" style="width:100%;height:${gal.length > 1 ? '110px' : '200px'};object-fit:cover;border-radius:12px;display:block" onerror="this.style.visibility='hidden'">`).join('')}
    </div>
    <p class="footnote" style="margin-top:10px">${esc(lg('الصور المعروضة توضيحية من إنشاء التطبيق، ويتم استبدالها بصور المالك الحقيقية عند التسجيل.', 'Photos are illustrative placeholders, replaced by the owner\'s real photos on registration.'))}</p>
  </div>`;
}

/* ---------- بلوك التقييمات ---------- */
function rvBlock(p) {
  const list = rvAll(p.id);
  const avg = rvAvg(list);
  const bands = rvBands(list);
  const canWrite = rvMyCompletedBooking(p);
  const myReviews = (rvStored()[p.id] || []);

  const aspects = RV_ASPECTS.map((a) => {
    const v = rvAspectAvg(list, a.k);
    return `<span class="rv-chip">${esc(lg(a.ar, a.en))} · <b>${toAr(v)}</b> ${rvThumb(v)}</span>`;
  }).join('');

  const rows = list.slice().sort((x, y) => (y.wrote || '').localeCompare(x.wrote || '')).map((r) => `
    <div class="card pad" style="margin-top:10px">
      <div class="row between"><b style="font-size:13.5px">${esc(r.name)}</b><span class="badge ok">${toAr(r.score)}</span></div>
      <p class="small" style="margin:8px 0;line-height:1.9">${esc(r.text)}</p>
      <div class="tiny muted">${esc(lg('الإقامة', 'Stay'))}: ${esc(rvDate(r.stay))} · ${esc(lg('اتكتب', 'Written'))}: ${esc(rvDate(r.wrote))}</div>
    </div>`).join('');

  const writer = canWrite ? `
    <div class="card pad" style="margin-top:12px;border:1px solid var(--sea-500)">
      <b style="font-size:14px">${esc(lg('قيّم إقامتك', 'Rate your stay'))}</b>
      <p class="tiny muted" style="margin:4px 0 8px">${esc(lg('إقامتك مكتملة — يمكنك كتابة تقييم واحد لكل حجز.', 'Your stay is complete — you can write one review per booking.'))}</p>
      <div class="rv-score" id="rvScore">${[1,2,3,4,5,6,7,8,9,10].map((n) => `<button type="button" data-act="rv-score" data-n="${n}" class="${n === 9 ? 'on' : ''}">${toAr(n)}</button>`).join('')}</div>
      <textarea id="rvText" class="field" rows="3" placeholder="${esc(lg('اكتب تجربتك…', 'Write your experience…'))}" style="width:100%;margin-top:10px;padding:10px;border-radius:12px;border:1px solid var(--line);font-family:inherit"></textarea>
      <button class="btn block" style="margin-top:10px" data-act="rv-submit" data-id="${p.id}" data-booking="${canWrite.id}">${esc(lg('أضف التقييم', 'Post review'))}</button>
    </div>` : (myReviews.length ? '' : `
    <div class="note info small" style="margin-top:12px">${esc(lg('الكتابة متاحة بعد إقامة مكتملة — تقييم واحد لكل حجز.', 'Writing opens after a completed stay — one review per booking.'))}</div>`);

  return `
    <div class="card pad" style="margin-top:12px">
      <div class="row between" style="align-items:flex-start">
        <div>
          <div style="font-size:30px;font-weight:900;line-height:1">${toAr(avg)}<span style="font-size:14px;color:var(--muted)"> ${esc(lg('من ١٠', '/10'))}</span></div>
          <div class="small" style="font-weight:800;margin-top:4px">${esc(rvWord(avg))}</div>
          <div class="tiny muted">${esc(lg('من', 'from'))} ${toAr(list.length)} ${esc(lg('تقييم', 'reviews'))}</div>
        </div>
      </div>
      <div class="hr"></div>
      <div class="rv-chips">${aspects}</div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <b style="font-size:14px">${esc(lg('توزيع التقييمات', 'Rating breakdown'))}</b>
      <div style="margin-top:10px">${bands.map((b) => `
        <div class="rv-bar"><span class="rv-bar-l">${esc(b.label)}</span>
          <span class="rv-bar-t"><i style="width:${b.pct}%"></i></span>
          <span class="rv-bar-p">${toAr(b.pct)}٪</span></div>`).join('')}</div>
    </div>

    ${writer}

    <div style="margin-top:6px">
      <b style="font-size:14px">${esc(lg('تقييمات المستأجرين', 'Guest reviews'))}</b>
      ${rows || `<div class="empty"><p>${esc(lg('لا توجد تقييمات بعد.', 'No reviews yet.'))}</p></div>`}
    </div>`;
}

ACTIONS['rv-score'] = function (el) {
  RV_SCORE = Number(el.getAttribute('data-n')) || 9;
  $$('#rvScore button').forEach((b) => b.classList.toggle('on', Number(b.getAttribute('data-n')) === RV_SCORE));
};
let RV_SCORE = 9;

function rvMyCompletedBooking(p) {
  const u = me();
  if (!u) return null;
  const mine = (DB.bookings || []).filter((b) => b.propertyId === p.id && b.tenantId === u.id && b.state === 'completed');
  if (!mine.length) return null;
  const used = (rvStored()[p.id] || []).map((r) => r.bookingId);
  return mine.find((b) => used.indexOf(b.id) === -1) || null;
}

ACTIONS['rv-submit'] = function (el) {
  const pid = el.getAttribute('data-id');
  const bid = el.getAttribute('data-booking');
  const ta = document.getElementById('rvText');
  const text = (ta && ta.value || '').trim();
  if (text.length < 10) { toast(lg('اكتب تقييم أطول شوية', 'Please write a bit more')); return; }
  const u = me();
  const store = rvStored();
  const list = store[pid] || [];
  if (list.some((r) => r.bookingId === bid)) { toast(lg('لقد قيّمت هذا الحجز بالفعل', 'You already reviewed this booking')); return; }
  const s = RV_SCORE || 9;
  list.push({
    id: 'rv-u' + Date.now(), bookingId: bid, name: u ? u.name : lg('مستأجر', 'Renter'), score: s, text: text,
    stay: (DB.bookings.find((b) => b.id === bid) || {}).to || '', wrote: new Date().toISOString().slice(0, 10),
    a: { cl: s, lo: s, co: s, fa: s, se: s, va: s }
  });
  store[pid] = list; rvSaveStore(store);
  toast(lg('تمت إضافة التقييم، شكرًا!', 'Review added, thank you!'));
  render();
};

/* ---------- بلوك الموقع (بعد سداد ١٠٠٪) ---------- */
const RV_GEO = {
  'p-906ffeb4c7': {
    lat: 30.9912, lon: 28.6721,
    address: { ar: 'ماراسي — سيدي عبد الرحمن، الكيلو ١٢٨ طريق الإسكندرية مطروح، الساحل الشمالي', en: 'Marassi — Sidi Abdel Rahman, km 128 Alexandria–Marsa Matrouh road, North Coast' },
    marks: [
      { ar: 'الشاطئ', en: 'The beach', d: '٢٠٠ م' },
      { ar: 'المارينا والمطاعم', en: 'Marina and restaurants', d: '١٫٢ كم' },
      { ar: 'سوق ماراسي', en: 'Marassi market', d: '٩٠٠ م' },
      { ar: 'مستشفى العلمين', en: 'Alamein hospital', d: '٣٥ كم' }
    ]
  }
};

function locUnlocked(p) {
  const u = me();
  if (!u) return false;
  if (u.id === p.ownerId || u.role === 'admin') return true;
  return (DB.bookings || []).some((b) => b.propertyId === p.id && b.tenantId === u.id && typeof fullyPaid === 'function' && fullyPaid(b));
}

function locBlock(p) {
  const g = RV_GEO[p.id];
  if (!locUnlocked(p) || !g) {
    return `<div class="card pad" style="margin-top:12px">
      <div class="row" style="gap:10px;align-items:flex-start">
        <span style="width:38px;height:38px;border-radius:12px;background:var(--aqua-soft);color:var(--sea-500);display:grid;place-items:center;flex:0 0 auto">${I.pin}</span>
        <div><b style="font-size:14px">${esc(lg('العنوان التفصيلي والخريطة', 'Full address and map'))}</b>
        <p class="small muted" style="margin:4px 0 0;line-height:1.8">${esc(lg('بيظهروا بعد سداد كامل قيمة الحجز. قبل ذلك بتشوف المنطقة بس: ', 'They appear after the full booking value is paid. Until then you only see the area: '))}<b>${esc(locName(p.location))}</b></p></div>
      </div>
    </div>`;
  }
  const bbox = [g.lon - 0.012, g.lat - 0.008, g.lon + 0.012, g.lat + 0.008].join(',');
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${g.lat},${g.lon}`;
  return `
    <div class="card pad" style="margin-top:12px">
      <b style="font-size:14px">${esc(lg('العنوان', 'Address'))}</b>
      <p class="small" style="margin:6px 0 0;line-height:1.9">${esc(EN_ON() ? g.address.en : g.address.ar)}</p>
    </div>
    <div class="card pad" style="margin-top:12px">
      <b style="font-size:14px">${esc(lg('المسافات من المعالم', 'Distances from landmarks'))}</b>
      <div style="margin-top:8px">${g.marks.map((m) => `<div class="kv"><span>${esc(EN_ON() ? m.en : m.ar)}</span><b>${esc(EN_ON() ? m.d.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) : m.d)}</b></div>`).join('')}</div>
    </div>
    <div class="card pad" style="margin-top:12px">
      <b style="font-size:14px">${esc(lg('الخريطة', 'Map'))}</b>
      <div style="margin-top:8px;border-radius:12px;overflow:hidden;border:1px solid var(--line)">
        <iframe src="${src}" style="width:100%;height:240px;border:0;display:block" loading="lazy" title="map"></iframe>
      </div>
      <p class="tiny muted" style="margin-top:6px">${esc(lg('خريطة تقريبية للمنطقة (OpenStreetMap). الموقع الدقيق يُؤكَّد مع المالك قبل الوصول.', 'Approximate area map (OpenStreetMap). The exact location is confirmed with the owner before arrival.'))}</p>
    </div>`;
}
