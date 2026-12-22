/* ---------- البند ١٠: صفحة التحليلات ---------- */
VIEWS.analytics = function () {
  const u = me();
  if (!u) return VIEWS.login();
  const props = u.role === 'owner' ? DB.properties.filter((p) => p.ownerId === u.id) : DB.properties;
  const ids = props.map((p) => p.id);
  const bks = DB.bookings.filter((b) => ids.indexOf(b.propertyId) > -1);
  const active = bks.filter((b) => ['completed', 'handed_over', 'confirmed'].indexOf(b.state) > -1);
  const revenue = active.reduce((s, b) => s + (b.total || 0), 0);
  const nights = active.reduce((s, b) => s + (b.nights || 0), 0);
  const avgNight = nights ? Math.round(revenue / nights) : 0;
  const avgStay = active.length ? (nights / active.length).toFixed(1) : 0;

  // آخر ٦ شهور
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const label = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][d.getMonth()];
    const val = active.filter((b) => (b.checkIn || '').slice(0, 7) === key).reduce((s, b) => s + (b.total || 0), 0);
    months.push({ label: label, val: val });
  }
  const maxV = Math.max.apply(null, months.map((m) => m.val).concat([1]));

  const perProp = props.map((p) => {
    const bs = active.filter((b) => b.propertyId === p.id);
    return { p: p, n: bs.length, rev: bs.reduce((s, b) => s + (b.total || 0), 0) };
  }).sort((a, b) => b.rev - a.rev);

  const bars = months.map((m) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
      <div class="tiny muted">${m.val ? fmt(m.val) : ''}</div>
      <div style="width:100%;height:${Math.max(4, Math.round((m.val / maxV) * 90))}px;background:linear-gradient(180deg,#1e8e6a,#0d5560);border-radius:6px 6px 0 0"></div>
      <div class="tiny muted">${m.label}</div>
    </div>`).join('');

  const rows = perProp.map((r) => `<div class="card pad flat" style="display:flex;justify-content:space-between;gap:8px;align-items:center">
      <div><div class="small" style="font-weight:800">${esc(r.p.title)}</div>
      <div class="tiny muted">${toAr(r.n)} حجز · ${esc(locName(r.p.location))}</div></div>
      <div style="font-weight:800;color:var(--sea-500)">${money(r.rev)}</div>
    </div>`).join('');

  const html = shell(`
    <h1 style="font-size:19px;margin:4px 0 10px">التحليلات</h1>
    <div class="stats" style="grid-template-columns:1fr 1fr;gap:8px">
      <div class="stat"><b>${money(revenue)}</b><span>إجمالي الإيراد</span></div>
      <div class="stat"><b>${toAr(active.length)}</b><span>حجز مؤكد</span></div>
      <div class="stat"><b>${money(avgNight)}</b><span>متوسط الليلة</span></div>
      <div class="stat"><b>${toAr(avgStay)}</b><span>متوسط الإقامة (ليلة)</span></div>
    </div>
    <h3 style="margin:16px 0 8px;font-size:15px">الإيراد آخر ٦ شهور</h3>
    <div class="card pad"><div style="display:flex;align-items:flex-end;gap:6px;height:130px">${bars}</div></div>
    <h3 style="margin:16px 0 8px;font-size:15px">أداء الوحدات</h3>
    <div class="stack">${rows || '<div class="empty"><p>مفيش بيانات.</p></div>'}</div>
    <div class="note info small" style="margin-top:12px;line-height:1.9">الأرقام محسوبة من الحجوزات المؤكدة والمكتملة في النسخة التجريبية. ١٠٪ مصاريف التطبيق مش داخلة في الإيراد ده.</div>
  `, { back: true, title: 'التحليلات', active: 'account' });
  return { html: html, title: 'التحليلات' };
};

/* لينك سريع في لوحة المالك */
(function () {
  function inject() {
    if (location.hash !== '#/owner' && location.hash !== '#/owner/') return;
    const main = document.querySelector('main.page');
    if (!main || document.getElementById('analyticsLink')) return;
    const a = document.createElement('a');
    a.id = 'analyticsLink';
    a.className = 'card pad row between';
    a.href = '#/analytics';
    a.style.cssText = 'color:inherit;margin-top:12px;display:flex;justify-content:space-between;align-items:center';
    a.innerHTML = '<span style="font-weight:800">التحليلات والإيرادات</span><span class="muted">›</span>';
    main.appendChild(a);
  }
  window.addEventListener('hashchange', () => setTimeout(inject, 80));
  const app = document.getElementById('app');
  if (app) new MutationObserver(inject).observe(app, { childList: true, subtree: false });
  setTimeout(inject, 400);
})();
