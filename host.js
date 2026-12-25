/* ---------- بروفايل المالك (البند ٨) ---------- */
VIEWS.host = function (parts) {
  const id = parts && parts[0];
  const u = user(id);
  if (!u || u.role !== 'owner') {
    return { html: shell(`<div class="empty">${I.user}<p>المالك غير موجود.</p></div>`, { back: true, title: 'بروفايل المالك' }), title: 'بروفايل المالك' };
  }
  const props = DB.properties.filter((p) => p.ownerId === u.id);
  const ids = props.map((p) => p.id);
  const done = DB.bookings.filter((b) => b.ownerId === u.id && b.state === 'completed');
  const rated = props.filter((p) => p.rating);
  const avg = rated.length ? rated.reduce((s, p) => s + p.rating, 0) / rated.length : 0;
  const since = u.since ? fmtDateShort(u.since) : '—';

  const card = (p) => `<a class="prop" href="#/property/${p.id}">
      <div class="shot">${propPhoto(p).replace('loading="lazy"','loading="eager"')}</div>
      <div class="body">
        <h3>${esc(p.title)}</h3>
        <div class="meta"><span>${I.pin}${esc(locName(p.location))}</span><span>${I.star}${toAr(p.rating || '—')}</span></div>
        <div class="foot"><div class="price">${money(p.nightly)} <small>/ الليلة</small></div></div>
      </div>
    </a>`;

  const html = shell(`
    <div class="card pad" style="text-align:center">
      <div style="width:72px;height:72px;border-radius:50%;background:var(--aqua-soft);display:grid;place-items:center;margin:0 auto 8px;color:var(--sea-500)">${I.user}</div>
      <div style="font-size:17px;font-weight:800">${esc(u.name)} ${u.verified ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">موثّق</span>' : ''}</div>
      <div class="small muted" style="margin-top:2px">مالك عقارات · عضو منذ ${since}</div>
      <div class="stats" style="margin-top:12px;grid-template-columns:repeat(3,1fr)">
        <div class="stat"><b>${toAr(props.length)}</b><span>وحدة</span></div>
        <div class="stat"><b>${toAr(done.length)}</b><span>حجز مكتمل</span></div>
        <div class="stat"><b>${avg ? toAr(avg.toFixed(1)) : '—'}</b><span>تقييم</span></div>
      </div>
      <div class="note info small" style="margin-top:12px;text-align:start;line-height:1.9">
        كل وحدة هنا بتتأكد بحجز حقيقي، وجدية الحجز محتجزة حتى تأكيد الاستلام. لو المالك تراجع عن حجز بعد التأكيد، يرجع لك اللي دفعته ما عدا المصاريف الإدارية ١٠٪.
      </div>
    </div>
    <h3 style="margin:16px 0 8px;font-size:15px">وحداته (${toAr(props.length)})</h3>
    <div class="stack">${props.length ? props.map(card).join('') : `<div class="empty"><p>لا توجد وحدات منشورة.</p></div>`}</div>
  `, { back: true, title: 'بروفايل المالك' });
  return { html: html, title: 'بروفايل المالك' };
};
