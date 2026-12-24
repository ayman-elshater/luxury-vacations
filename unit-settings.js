/* ===========================================================
   Luxury Vacations — إعدادات الوحدة للمالك: الأسعار اليومية + تقويم iCal
   =========================================================== */

const UNIT_SETTINGS = { pricing: null, sources: [], exportUrl: '', propId: null };

function usRangeRow(kind, r, i) {
  return `<div class="row" style="gap:6px;margin-bottom:6px" data-range-row="${kind}-${i}">
    <input type="date" value="${esc(r.from || '')}" data-rf="${kind}" data-i="${i}" data-k="from" style="flex:1;min-width:0">
    <input type="date" value="${esc(r.to || '')}" data-rf="${kind}" data-i="${i}" data-k="to" style="flex:1;min-width:0">
    <input type="number" inputmode="numeric" placeholder="سعر" value="${r.price || ''}" data-rf="${kind}" data-i="${i}" data-k="price" style="width:86px">
    <button type="button" class="icon-btn" data-act="us-del-range" data-kind="${kind}" data-i="${i}" aria-label="حذف" style="color:var(--danger);background:var(--danger-soft);width:32px;height:32px">✕</button>
  </div>`;
}

function usSettingsHtml(p) {
  const pr = UNIT_SETTINGS.pricing || {};
  const seasons = pr.seasons || [];
  const holidays = pr.holidays || [];
  return `${sheetHead('التقويم والأسعار', p.title)}
    <div class="card pad flat">
      <div class="small" style="font-weight:800;margin-bottom:8px">السعر الأساسي والويك إند</div>
      <div class="row" style="gap:8px">
        <label class="field" style="flex:1;margin:0"><span>سعر الليلة الأساسي</span><input id="usBase" type="number" inputmode="numeric" value="${Number(p.nightly) || 0}"></label>
        <label class="field" style="flex:1;margin:0"><span>سعر الويك إند (جمعة/سبت)</span><input id="usWeekend" type="number" inputmode="numeric" value="${pr.weekend || 0}" placeholder="0 = الأساسي"></label>
      </div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="row between" style="align-items:baseline;margin-bottom:6px">
        <span class="small" style="font-weight:800">أسعار المواسم</span>
        <button type="button" class="btn ghost sm" data-act="us-add-range" data-kind="seasons">+ موسم</button>
      </div>
      <div id="usSeasons">${seasons.map((r, i) => usRangeRow('seasons', r, i)).join('') || '<p class="tiny muted">لا يوجد مواسم. السعر الأساسي هو المستخدم.</p>'}</div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="row between" style="align-items:baseline;margin-bottom:6px">
        <span class="small" style="font-weight:800">أسعار الأعياد والمناسبات</span>
        <button type="button" class="btn ghost sm" data-act="us-add-range" data-kind="holidays">+ عيد</button>
      </div>
      <div id="usHolidays">${holidays.map((r, i) => usRangeRow('holidays', r, i)).join('') || '<p class="tiny muted">لا يوجد أعياد مسجلة.</p>'}</div>
      <p class="tiny muted" style="margin-top:6px">الترتيب: العيد يغلب المواسم، والمواسم تغلب سعر الويك إند، والويك إند يغلب الأساسي.</p>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:6px">تقويم Airbnb / Booking.com</div>
      <p class="tiny muted" style="margin:0 0 8px">الصق رابط الـ iCal بتاع الوحدة من كل منصة (في Airbnb: التقويم ← تصدير، وفي Booking: Rates &amp; Availability ← Sync calendars). الأيام المحجوزة هناك تتقفل هنا أوتوماتيك.</p>
      <div id="usSources">${(UNIT_SETTINGS.sources || []).map((s, i) => `<div class="row" style="gap:6px;margin-bottom:6px">
        <input value="${esc(s.url)}" data-src="${i}" style="flex:1;min-width:0;font-size:12px" dir="ltr">
        <button type="button" class="icon-btn" data-act="us-del-source" data-i="${i}" aria-label="حذف" style="color:var(--danger);background:var(--danger-soft);width:32px;height:32px">✕</button>
      </div>
      <div class="tiny ${/error/.test((s.last_status || '')) ? '' : 'muted'}" style="margin:-2px 0 8px">${/error/.test(s.last_status || '') ? '<span style="color:var(--danger)">تعذر القراءة: ' + esc(String(s.last_status).replace('error: ', '')) + '</span>' : 'آخر قراءة: ' + (s.last_status === 'pending' ? 'لسه' : esc(String(s.last_status || '').replace('ok:', 'أيام محجوزة: ')))}</div>`).join('')}
      </div>
      <button type="button" class="btn ghost sm block" data-act="us-add-source">+ ضيف رابط تقويم</button>
      <button type="button" class="btn block" style="margin-top:8px" id="usSaveIcal">حفظ الروابط وقراءتها الآن</button>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:4px">تقويمنا للتصدير</div>
      <p class="tiny muted" style="margin:0 0 6px">الصق الرابط ده في Airbnb أو Booking عند «استيراد تقويم»، فأي حجز هنا يقفل الأيام هناك.</p>
      <div class="row" style="gap:6px">
        <input id="usExport" value="${esc(UNIT_SETTINGS.exportUrl || '')}" readonly dir="ltr" style="flex:1;min-width:0;font-size:11.5px">
        <button type="button" class="btn ghost sm" data-act="us-copy">نسخ</button>
      </div>
      <p class="tiny muted" style="margin-top:6px">${(UNIT_SETTINGS.blocks || []).length ? 'أيام مقفولة من التقويمات المستوردة: ' + toAr((UNIT_SETTINGS.blocks || []).length) : 'لا يوجد أيام مستوردة حتى الآن.'}</p>
    </div>

    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">إغلاق</button>
      <button class="btn" style="flex:1.4" id="usSavePricing">حفظ الأسعار</button>
    </div>`;
}

async function openUnitSettings(propId) {
  const p = prop(propId);
  if (!p) return;
  let data = null;
  try {
    data = await apiReq('GET', '/api/properties/' + encodeURIComponent(propId) + '/settings');
  } catch (e) {
    toast(e.message || 'تعذر تحميل الإعدادات');
    return;
  }
  UNIT_SETTINGS.pricing = data.pricing || {};
  UNIT_SETTINGS.sources = data.sources || [];
  UNIT_SETTINGS.exportUrl = data.exportUrl || '';
  UNIT_SETTINGS.blocks = data.blocks || [];
  UNIT_SETTINGS.propId = propId;

  const draw = () => openSheet(usSettingsHtml(p), { onMount: mountUnitSettings });
  draw();
}

function readRanges(kind) {
  const list = [];
  document.querySelectorAll('[data-rf="' + kind + '"]').forEach((el) => {
    const i = Number(el.dataset.i);
    list[i] = list[i] || {};
    list[i][el.dataset.k] = el.value;
  });
  return list.filter((r) => r && r.from && r.to && Number(r.price) > 0);
}

function readSources() {
  const out = [];
  document.querySelectorAll('[data-src]').forEach((el) => { const v = (el.value || '').trim(); if (v) out.push(v); });
  return out;
}

function mountUnitSettings() {
  const savePricing = document.getElementById('usSavePricing');
  if (savePricing) savePricing.addEventListener('click', async () => {
    const base = Number((document.getElementById('usBase') || {}).value) || 0;
    const weekend = Number((document.getElementById('usWeekend') || {}).value) || 0;
    if (base < 200) { toast('السعر الأساسي لازم ٢٠٠ ج.م على الأقل'); return; }
    savePricing.disabled = true;
    try {
      const res = await apiReq('POST', '/api/properties/' + encodeURIComponent(UNIT_SETTINGS.propId) + '/pricing', {
        base, weekend, seasons: readRanges('seasons'), holidays: readRanges('holidays')
      });
      const pp = prop(UNIT_SETTINGS.propId);
      if (pp) { pp.nightly = res.nightly; pp.pricing = res.pricing; saveDB(); }
      toast('تم حفظ الأسعار');
      await apiSync();
      render();
      openUnitSettings(UNIT_SETTINGS.propId);
    } catch (e) {
      toast(e.message || 'تعذر الحفظ');
    } finally { savePricing.disabled = false; }
  });

  const saveIcal = document.getElementById('usSaveIcal');
  if (saveIcal) saveIcal.addEventListener('click', async () => {
    const urls = readSources();
    saveIcal.disabled = true;
    try {
      const res = await apiReq('POST', '/api/properties/' + encodeURIComponent(UNIT_SETTINGS.propId) + '/ical', { urls });
      UNIT_SETTINGS.sources = res.sources || [];
      UNIT_SETTINGS.blocks = res.blocks || [];
      const okCount = (res.results || []).filter((r) => r.ok).reduce((a, r) => a + (r.count || 0), 0);
      const bad = (res.results || []).filter((r) => !r.ok);
      toast(bad.length ? ('تمت القراءة ' + toAr(okCount) + ' حجز، ويوجد رابط به مشكلة') : ('تم ربط التقويم — ' + toAr(okCount) + ' حجز مقفول'));
      await apiSync();
      render();
      openUnitSettings(UNIT_SETTINGS.propId);
    } catch (e) {
      toast(e.message || 'تعذر حفظ الروابط');
    } finally { saveIcal.disabled = false; }
  });
}

document.addEventListener('DOMContentLoaded', function () {
  ACTIONS['unit-settings'] = function (t, d) { openUnitSettings(d.id); };

  ACTIONS['us-add-range'] = function (t, d) {
    const kind = d.kind;
    const box = document.getElementById(kind === 'holidays' ? 'usHolidays' : 'usSeasons');
    if (!box) return;
    const i = box.querySelectorAll('[data-range-row]').length;
    if (box.querySelector('.tiny.muted')) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', usRangeRow(kind, {}, i));
  };

  ACTIONS['us-del-range'] = function (t, d) {
    const row = document.querySelector('[data-range-row="' + d.kind + '-' + d.i + '"]');
    if (row) row.remove();
  };

  ACTIONS['us-add-source'] = function () {
    const box = document.getElementById('usSources');
    if (!box) return;
    const i = box.querySelectorAll('[data-src]').length;
    box.insertAdjacentHTML('beforeend', '<div class="row" style="gap:6px;margin-bottom:6px"><input placeholder="https://...ics" data-src="' + i + '" style="flex:1;min-width:0;font-size:12px" dir="ltr"></div>');
  };

  ACTIONS['us-del-source'] = function (t, d) {
    const el = document.querySelector('[data-src="' + d.i + '"]');
    if (el && el.parentElement) el.parentElement.remove();
  };

  ACTIONS['us-copy'] = async function () {
    const inp = document.getElementById('usExport');
    if (!inp) return;
    try { await navigator.clipboard.writeText(inp.value); toast('تم نسخ الرابط'); }
    catch (e) { inp.select(); toast('اختر الرابط وانسخه'); }
  };
});
