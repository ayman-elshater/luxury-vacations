/* ---------- البند ١٠: صفحة التحليلات (نسخة ٢) ---------- */
VIEWS.analytics = function () {
  const u = me();
  if (!u) return VIEWS.login();
  const props = u.role === 'owner' ? DB.properties.filter((p) => p.ownerId === u.id) : DB.properties;
  const ids = props.map((p) => p.id);

  // آخر ٦ شهور — نفس النافذة للكل
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const label = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][d.getMonth()];
    months.push({ key: key, label: label, val: 0, nights: 0, count: 0 });
  }
  const inWindow = DB.bookings.filter((b) => ids.indexOf(b.propertyId) > -1
    && ['completed', 'handed_over', 'confirmed'].indexOf(b.state) > -1
    && months.some((m) => m.key === (b.checkIn || '').slice(0, 7)));

  inWindow.forEach((b) => {
    const m = months.find((x) => x.key === (b.checkIn || '').slice(0, 7));
    if (!m) return;
    m.val += (b.total || 0);
    m.nights += (b.nights || 0);
    m.count += 1;
  });

  // كل الأرقام مشتقة من نفس المجموع
  const revenue = months.reduce((s, m) => s + m.val, 0);
  const nights = months.reduce((s, m) => s + m.nights, 0);
  const count = months.reduce((s, m) => s + m.count, 0);
  const avgNight = nights ? Math.round(revenue / nights) : 0;
  const avgStay = count ? (nights / count) : 0;
  const commission = inWindow.reduce((s, b) => s + (b.fee || 0), 0);   // نفس المصاريف اللي اتخصمت فعلًا
  const net = revenue - commission;
  const maxV = Math.max.apply(null, months.map((m) => m.val).concat([1]));

  const bars = months.map((m) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:100%">
      <div class="tiny" style="color:#0d5560;font-weight:700;font-size:9.5px">${m.val ? fmt(m.val) : '٠'}</div>
      <div style="width:100%;height:${Math.max(3, Math.round((m.val / maxV) * 86))}px;background:linear-gradient(180deg,#1e8e6a,#0d5560);border-radius:6px 6px 0 0"></div>
      <div class="tiny muted" style="font-size:9.5px">${m.label}</div>
    </div>`).join('');

  const perProp = props.map((p) => {
    const bs = inWindow.filter((b) => b.propertyId === p.id);
    return { p: p, n: bs.length, rev: bs.reduce((s, b) => s + (b.total || 0), 0) };
  }).sort((a, b) => b.rev - a.rev);

  const rows = perProp.map((r) => `<div class="card pad flat" style="display:flex;justify-content:space-between;gap:8px;align-items:center">
      <div><div class="small" style="font-weight:800">${esc(r.p.title)}</div>
      <div class="tiny muted">${toAr(r.n)} حجز · ${esc(locName(r.p.location))}</div></div>
      <div style="font-weight:800;color:var(--sea-500)">${money(r.rev)}</div>
    </div>`).join('');

  const html = shell(`
    <h1 style="font-size:19px;margin:4px 0 2px">التحليلات</h1>
    <p class="tiny muted" style="margin:0 0 10px">آخر ٦ شهور — كل الأرقام محسوبة من نفس الحجوزات</p>
    <div class="stats" style="grid-template-columns:1fr 1fr;gap:8px">
      <div class="stat"><b>${money(revenue)}</b><span>إجمالي المحصّل من الضيوف</span></div>
      <div class="stat"><b>${toAr(count)}</b><span>حجز مؤكد</span></div>
      <div class="stat"><b>${money(avgNight)}</b><span>متوسط الليلة</span></div>
      <div class="stat"><b>${toAr(avgStay.toFixed(1))}</b><span>متوسط الإقامة (ليلة)</span></div>
    </div>
    <div class="note info small" style="margin-top:10px;line-height:1.95">
      الإجمالي ده اللي دفعه الضيوف قبل خصم حاجة. عمولة التطبيق ١٠٪ = <b>${money(commission)}</b>، وصافي المالك = <b>${money(net)}</b>.
      <br><span class="tiny muted">الحساب: ${toAr(nights)} ليلة × ${money(avgNight)} = ${money(revenue)} · ${toAr(nights)} ليلة ÷ ${toAr(count)} حجز = ${toAr(avgStay.toFixed(1))} ليلة للحجز</span>
    </div>
    <h3 style="margin:16px 0 8px;font-size:15px">الإيراد آخر ٦ شهور</h3>
    <div class="card pad"><div style="display:flex;align-items:flex-end;gap:6px;height:150px">${bars}</div>
      <div class="tiny muted" style="text-align:center;margin-top:6px">مجموع الأعمدة = ${money(revenue)}</div></div>
    <h3 style="margin:16px 0 8px;font-size:15px">أداء الوحدات</h3>
    <div class="stack">${rows || '<div class="empty"><p>مفيش بيانات.</p></div>'}</div>
  `, { back: true, title: 'التحليلات', active: 'account' });
  return { html: html, title: 'التحليلات' };
};

/* لينك التحليلات + تصحيح عنوان صفحة إضافة العقار */
(function () {
  function inject() {
    const main = document.querySelector('main.page');
    if (!main) return;
    if (location.hash === '#/owner' || location.hash === '#/owner/') {
      if (!document.getElementById('analyticsLink')) {
        const a = document.createElement('a');
        a.id = 'analyticsLink';
        a.className = 'card pad row between';
        a.href = '#/analytics';
        a.style.cssText = 'color:inherit;margin-top:12px;display:flex;justify-content:space-between;align-items:center';
        a.innerHTML = '<span style="font-weight:800">التحليلات والإيرادات</span><span class="muted">›</span>';
        main.appendChild(a);
      }
    }
    if (location.hash.indexOf('#/owner/new') > -1) {
      const h = main.querySelector('h2');
      if (h && h.textContent.trim() === 'سجّل عقارك') h.textContent = 'بيانات العقار';
    }
  }
  window.addEventListener('hashchange', () => setTimeout(inject, 80));
  const app = document.getElementById('app');
  if (app) new MutationObserver(inject).observe(app, { childList: true, subtree: false });
  setTimeout(inject, 400);
})();
