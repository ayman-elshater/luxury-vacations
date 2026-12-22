/* ---------- التنبيهات (البند ٧) ---------- */
function nfDays(a, b) {
  const x = new Date(a + 'T00:00:00'), y = new Date(b + 'T00:00:00');
  return Math.round((x - y) / 86400000);
}
function nfHas(key) { return (DB.notifs || []).some((n) => n.key === key); }
function nfPush(to, key, text, link, kind) {
  if (nfHas(key)) return;
  DB.notifs.unshift({ id: uid('n'), to: to, key: key, kind: kind || 'info', text: text, link: link || '', at: new Date().toISOString(), read: false });
}
function nfSync() {
  const u = me();
  if (!u) return;
  const t = todayCairo();
  (DB.bookings || []).forEach((b) => {
    const p = (DB.properties || []).find((x) => x.id === b.propertyId) || {};
    const name = p.title || 'الوحدة';
    const mine = b.tenantId === u.id, owns = b.ownerId === u.id;
    if (!mine && !owns) return;
    const done = b.state === 'completed' || b.state === 'cancelled';

    if (mine && !done) {
      const sch = paySchedule(b.checkIn, b.nights, b.nightly);
      (sch.steps || []).forEach((st) => {
        const paid = (b.pays || []).some((x) => x.stepKey === st.key && ['paid', 'held', 'released'].indexOf(x.status) > -1);
        if (paid) return;
        const d = nfDays(st.due, t);
        if (d > 7) return;
        const when = d < 0 ? 'متأخر ' + toAr(-d) + ' يوم' : d === 0 ? 'النهاردة' : 'بعد ' + toAr(d) + ' يوم';
        nfPush(u.id, 'pay-' + b.id + '-' + st.key,
          'مستحق عليك ' + money(st.amount) + ' (' + st.label + ') على حجز ' + b.code + ' — ' + when + '.',
          '#/booking/' + b.id, d < 0 ? 'late' : 'due');
      });
    }

    if (owns && !done) {
      if (b.state === 'pending' || b.state === 'awaiting' || !b.ownerConfirmedAt) {
        const age = nfDays(t, (b.createdAt || '').slice(0, 10));
        if (age >= 0 && age <= 3) {
          nfPush(u.id, 'new-' + b.id, 'حجز جديد ' + b.code + ' على «' + name + '» بانتظار تأكيدك خلال ٢٤ ساعة.', '#/booking/' + b.id, 'new');
        }
      }
    }

    const toCheckIn = nfDays(b.checkIn, t);
    if (!done && toCheckIn >= 0 && toCheckIn <= 2) {
      nfPush(u.id, 'ci-' + b.id,
        (mine ? 'موعد دخولك على «' : 'دخول مستأجر على «') + name + '» ' + (toCheckIn === 0 ? 'النهاردة.' : 'بعد ' + toAr(toCheckIn) + ' يوم.'),
        '#/booking/' + b.id, 'info');
    }
  });
  saveDB();
}

VIEWS.notifs = function () {
  const u = me();
  if (!u) return VIEWS.login();
  nfSync();
  const list = notifsFor(u.id).slice().sort((a, b) => (a.at < b.at ? 1 : -1));
  const fresh = list.filter((n) => !n.read);
  const old = list.filter((n) => n.read);
  const row = (n) => `<a class="card pad flat nf-row ${n.read ? '' : 'unread'}" href="${n.link || '#/notifs'}" data-act="nf-open" data-id="${n.id}">
      <span class="nf-dot ${n.kind || 'info'}"></span>
      <span class="nf-body"><span class="small">${esc(n.text)}</span>
      <span class="tiny muted" style="display:block;margin-top:4px">${fmtTime(n.at)}</span></span>
    </a>`;
  const html = shell(`
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 10px">
      <div><h1 style="font-size:18px;margin:0">التنبيهات</h1>
      <div class="tiny muted">${fresh.length ? toAr(fresh.length) + ' تنبيه جديد' : 'كله مقروء'}</div></div>
      ${fresh.length ? `<button class="btn ghost sm" data-act="nf-read-all">تعلّم الكل مقروء</button>` : ''}
    </div>
    ${fresh.length ? `<h3 style="margin:14px 0 8px;font-size:14px">جديد</h3><div class="stack">${fresh.map(row).join('')}</div>` : ''}
    ${old.length ? `<h3 style="margin:14px 0 8px;font-size:14px">أقدم</h3><div class="stack">${old.map(row).join('')}</div>` : ''}
    ${!list.length ? `<div class="empty">${I.bell}<p>مفيش تنبيهات دلوقتي.</p></div>` : ''}
  `, { active: 'account', back: true, title: 'التنبيهات' });
  return { html: html, title: 'التنبيهات' };
};

ACTIONS.notifs = function () { go('#/notifs'); };
ACTIONS['nf-open'] = function (t, d) {
  const n = (DB.notifs || []).find((x) => x.id === d.id);
  if (n && !n.read) { n.read = true; saveDB(); }
};
ACTIONS['nf-read-all'] = function () {
  const u = me();
  if (u) { notifsFor(u.id).forEach((n) => { n.read = true; }); saveDB(); }
  render();
  toast('اتعلّم كله مقروء');
};

setTimeout(() => { try { nfSync(); const u = me(); if (u) render(); } catch (e) {} }, 0);
