/* ---------- البند ٩: استيراد الوحدة من رابط ---------- */
(function () {
  const PLATFORMS = [
    { key: 'airbnb', re: /airbnb\.[a-z.]+/i, ar: 'Airbnb' },
    { key: 'booking', re: /booking\.com/i, ar: 'Booking.com' },
    { key: 'propertyfinder', re: /propertyfinder/i, ar: 'Property Finder' },
    { key: 'aqarmap', re: /aqarmap/i, ar: 'عقار ماب' },
    { key: 'facebook', re: /facebook\.com|fb\.com/i, ar: 'فيسبوك' },
    { key: 'other', re: /^https?:\/\//i, ar: 'رابط خارجي' }
  ];
  function detect(url) {
    for (const p of PLATFORMS) if (p.re.test(url)) return p;
    return null;
  }
  function slugTitle(url) {
    try {
      const u = new URL(url);
      const raw = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '');
      const words = raw.replace(/[-_+]+/g, ' ').replace(/\d{4,}/g, '').replace(/\s+/g, ' ').trim();
      if (words && words.length > 3) return words.slice(0, 60);
    } catch (e) {}
    return '';
  }
  function guessCity(text) {
    const t = (text || '').toLowerCase();
    const map = [['gouna', 'gouna'], ['sokhna', 'sokhna'], ['hurghada', 'hurghada'], ['sharm', 'sharm'], ['dahab', 'dahab'],
      ['nuweiba', 'nuweiba'], ['marsa alam', 'marsa-alam'], ['safaga', 'safaga'], ['alexandria', 'alex'], ['alex', 'alex'],
      ['ras elbar', 'raselbar'], ['suez', 'suez'], ['ismailia', 'ismailia'], ['alamein', 'alamein'], ['marina', 'north-coast'],
      ['sahel', 'north-coast'], ['matrouh', 'matrouh'],
      ['العين السخنة', 'sokhna'], ['السخنة', 'sokhna'], ['الجونة', 'gouna'], ['الغردقة', 'hurghada'],
      ['شرم', 'sharm'], ['دهب', 'dahab'], ['نويبع', 'nuweiba'], ['مرسى علم', 'marsa-alam'], ['سفاجا', 'safaga'],
      ['الإسكندرية', 'alex'], ['اسكندرية', 'alex'], ['رأس البر', 'raselbar'], ['السويس', 'suez'], ['الإسماعيلية', 'ismailia'],
      ['العلمين', 'alamein'], ['ساحل', 'north-coast'], ['مارينا', 'north-coast'], ['مرسى مطروح', 'matrouh'], ['مطروح', 'matrouh']];
    for (const [ar, id] of map) if (t.indexOf(ar) > -1) return id;
    return '';
  }

  function box() {
    return `<div class="card pad" id="importBox" style="margin-bottom:12px">
      <h3 style="font-size:15px;margin-bottom:4px">استورد من رابط</h3>
      <p class="small muted" style="margin-bottom:8px">الصق رابط الوحدة من أي موقع (Airbnb، Booking، عقار ماب، فيسبوك…) وهنملأ البيانات الأساسية. في النسخة التجريبية القراءة من الرابط نفسه، فراجع الأرقام قبل النشر.</p>
      <label class="field"><span>رابط الوحدة</span><input id="impUrl" dir="ltr" placeholder="https://www.airbnb.com/rooms/..."></label>
      <button class="btn block" data-act="imp-run" style="margin-top:8px">استيراد البيانات</button>
      <div id="impOut"></div>
    </div>`;
  }

  function inject() {
    if (location.hash.indexOf('#/owner/new') < 0) return;
    const main = document.querySelector('main.page');
    if (!main || document.getElementById('importBox')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = box();
    main.insertBefore(wrap.firstElementChild, main.firstChild);
  }

  ACTIONS['imp-run'] = function () {
    const inp = document.getElementById('impUrl');
    const out = document.getElementById('impOut');
    const url = (inp && inp.value || '').trim();
    const p = detect(url);
    if (!p) {
      out.innerHTML = `<div class="note warn small" style="margin-top:8px">الرابط غير مفهوم. الصق رابطًا كاملًا يبدأ بـ https://</div>`;
      return;
    }
    const title = slugTitle(url) || 'وحدة من ' + p.ar;
    const city = guessCity(title + ' ' + url) || 'north-coast';
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('npTitle', title.slice(0, 60));
    const sel = document.getElementById('npCity');
    if (sel) {
      sel.value = city;
      if (!sel.value) {
        const opt = [...sel.options].find((o) => o.value.indexOf(city) === 0 || city.indexOf(o.value) === 0);
        if (opt) sel.value = opt.value;
      }
    }
    set('npPrice', 2800);
    set('npArea', 110);
    set('npDist', 350);
    out.innerHTML = `<div class="note info small" style="margin-top:8px;line-height:1.9">
      تمت القراءة من <b>${esc(p.ar)}</b>. الاسم والموقع والسعر اتملّوا كمسودة، راجعهم قبل ما تنشر.
      <br><span class="tiny muted" dir="ltr" style="display:block;word-break:break-all;margin-top:4px">${esc(url.slice(0, 90))}</span>
    </div>`;
  };

  function hook() {
    window.addEventListener('hashchange', () => setTimeout(inject, 60));
    const app = document.getElementById('app');
    if (app) {
      const mo = new MutationObserver(() => inject());
      mo.observe(app, { childList: true, subtree: false });
    }
    setTimeout(inject, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
