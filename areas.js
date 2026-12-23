/* ---------- المناطق التلاتة + القرى (تضييق النطاق) ---------- */
window.AREA_VILLAGES = {
  'alamein': ['ألماظة باي', 'تلال', 'مزارين', 'بورتوجولف', 'أبراج العلمين', 'داون تاون العلمين'],
  'north-coast': ['مراسي', 'هاسيندا باي', 'ماونتن ڤيو', 'لافيستا', 'هايد بارك'],
  'gouna': ['أبو تيج مارينا', 'داون تاون الجونة']
};

/* أي مدينة قديمة تتوجه لأقرب منطقة من التلاتة */
window.CITY_REMAP = {
  alex: 'north-coast', matrouh: 'north-coast', raselbar: 'north-coast', portsaid: 'north-coast',
  sokhna: 'gouna', hurghada: 'gouna', safaga: 'gouna', marsaalam: 'gouna',
  sharm: 'gouna', dahab: 'gouna', nuweiba: 'gouna', ismailia: 'gouna', suez: 'gouna'
};

(function () {
  function remap() {
    let changed = false;
    (DB.properties || []).forEach(function (p) {
      if (window.CITY_REMAP[p.city]) { p.city = window.CITY_REMAP[p.city]; changed = true; }
    });
    (DB.bookings || []).forEach(function (b) {
      if (b.city && window.CITY_REMAP[b.city]) { b.city = window.CITY_REMAP[b.city]; changed = true; }
    });
    if (changed) saveDB();
  }

  function chips() {
    if (location.hash && location.hash !== '#/home' && location.hash !== '' && location.hash !== '#/') return;
    const cards = document.querySelectorAll('.city-card');
    cards.forEach(function (c) {
      const id = c.getAttribute('data-city');
      const list = window.AREA_VILLAGES[id];
      if (!list) return;
      const box = c.parentElement;
      if (!box || box.querySelector('.villages[data-for="' + id + '"]')) return;
      const el = document.createElement('div');
      el.className = 'villages';
      el.setAttribute('data-for', id);
      el.innerHTML = list.map(function (v) { return '<span class="v-chip">' + v + '</span>'; }).join('');
      box.insertBefore(el, c.nextSibling);
    });
  }

  const css = document.createElement('style');
  css.textContent = '.city-row{display:flex!important;flex-direction:column;gap:12px}'
    + '.city-card{width:100%!important;display:block!important;text-align:start;overflow:hidden}'
    + '.city-card img{width:100%!important;height:150px!important;object-fit:cover;display:block!important}'
    + '.city-card .cc-ph{display:none!important}'
    + '.city-card{background:var(--card)!important}'
    + '.city-card .cc-body{background:var(--card)}'
    + '.city-card .cc-body{display:block!important;padding:9px 12px}'
    + '.villages{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 14px}'
    + '.v-chip{font-size:11.5px;padding:4px 9px;border-radius:999px;background:#eef7f9;color:#0d5560;border:1px solid #d5e9ee;font-weight:700}';
  document.head.appendChild(css);

  function boot() { try { remap(); chips(); } catch (e) {} }
  window.addEventListener('hashchange', function () { setTimeout(boot, 100); });
  const app = document.getElementById('app');
  if (app) new MutationObserver(boot).observe(app, { childList: true, subtree: false });
  setTimeout(boot, 600);
})();
