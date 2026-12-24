/* ---------- التنبيهات (البند ٧) ---------- */
function nfDays(a, b) {
  const x = new Date(a + 'T00:00:00'), y = new Date(b + 'T00:00:00');
  return Math.round((x - y) / 86400000);
}
function nfAt(dateStr, hh, mm) {
  const d = (dateStr || todayCairo()) + 'T' + String(hh || 9).padStart(2, '0') + ':' + String(mm || 0).padStart(2, '0') + ':00';
  const t = new Date(d);
  return (isNaN(t.getTime()) ? new Date() : t).toISOString();
}
function nfHas(key) { return (DB.notifs || []).some((n) => n.key === key); }
function nfPush(to, key, text, link, kind, at) {
  if (nfHas(key)) return;
  DB.notifs.unshift({ id: uid('n'), to: to, key: key, kind: kind || 'info', text: text, link: link || '', at: at || new Date().toISOString(), read: false, local: true });
}
/* صيغة العدد */
function nfCount(n) {
  if (n === 0) return 'كله مقروء';
  if (n === 1) return 'تنبيه واحد جديد';
  if (n === 2) return 'تنبيهان جديدان';
  if (n <= 10) return toAr(n) + ' تنبيهات جديدة';
  return toAr(n) + ' تنبيهًا جديدًا';
}
/* تاريخ الاستحقاق الحقيقي لكل مرحلة */
function nfRealDue(b, st) {
  const c = PCFG();
  if (st.key === 'm1') return addDays(b.checkIn, -(c.MILESTONE_1_DAYS_BEFORE || 30));
  if (st.key === 'm2') return addDays(b.checkIn, -(c.MILESTONE_2_DAYS_BEFORE || 7));
  const created = (b.createdAt || '').slice(0, 10);
  return created || todayCairo();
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
    /* أي إلغاء أو رفض معناه الحجز خلص — لا يوجد تنبيهات سداد أو تأكيد عليه بعد كده */
    const done = b.state === 'completed' || /^cancelled/.test(b.state || '') || b.state === 'declined';

    if (mine && !done) {
      const sch = paySchedule(b.checkIn, b.nights, b.nightly);
      const steps = (sch.steps || []).filter((st) => {
        const paid = (b.pays || []).some((x) => x.stepKey === st.key && ['paid', 'held', 'released'].indexOf(x.status) > -1);
        return !paid;
      });
      const totalDue = steps.reduce((s, st) => s + st.amount, 0);
      // لو جدية الحجز غطّت الإجمالي كله، لا يوجد تنبيه سداد
      const covered = totalDue >= (b.total || 0) - 1;
      const dueSteps = steps.filter((st) => {
        const d = nfDays(nfRealDue(b, st), t);
        return d <= 7;
      });
      const earliest = steps.length ? steps.reduce((a, x) => (nfRealDue(b, x) < nfRealDue(b, a) ? x : a), steps[0]) : null;
      const lateDays = earliest ? nfDays(t, nfRealDue(b, earliest)) : 0;
      if (earliest && lateDays > 2) {
        nfPush(u.id, 'cx-' + b.id,
          'حجز ' + b.code + ' على «' + name + '» اتلغى — عدّت مهلة السداد (' + toAr(lateDays) + ' يوم).',
          '#/booking/' + b.id, 'info', nfAt(addDays(nfRealDue(b, earliest), 2), 11, 0));
        DB.bookings.forEach((bb) => { if (bb.id === b.id && bb.state !== 'cancelled') { bb.state = 'cancelled'; if (typeof pushBooking === 'function') pushBooking(bb); } });
        return;
      }
      if (dueSteps.length && !(steps.length === 1 && covered && b.nights <= 1)) {
        const first = dueSteps.reduce((a, x) => (nfRealDue(b, x) < nfRealDue(b, a) ? x : a), dueSteps[0]);
        const due = nfRealDue(b, first);
        const d = nfDays(due, t);
        const when = d < 0 ? 'متأخر ' + toAr(-d) + ' يوم' : d === 0 ? 'النهاردة' : 'بعد ' + toAr(d) + ' يوم';
        const amount = dueSteps.reduce((s, st) => s + st.amount, 0);
        const extra = dueSteps.length > 1 ? ' (' + toAr(dueSteps.length) + ' مراحل)' : '';
        nfPush(u.id, 'pay-' + b.id + '-' + first.key,
          'مستحق عليك ' + money(amount) + ' على حجز ' + b.code + extra + ' — ' + when + '.',
          '#/booking/' + b.id, d < 0 ? 'late' : 'due', nfAt(due, 9, 15));
      }
    }

    if (owns && !done) {
      const awaiting = ['awaiting_owner', 'pending', 'awaiting'].indexOf(b.state) > -1 || !b.ownerConfirmedAt;
      if (awaiting) {
        const created = (b.createdAt || '').slice(0, 10);
        const age = nfDays(t, created);
        /* تنبيه السيرفر وقت الحجز موجود بالفعل — مش بنكرر نفس الحدث بتنبيه تاني */
        const alreadyNotified = (DB.notifs || []).some((x) => x.to === u.id && String(x.text || '').indexOf('حجز جديد ' + b.code) > -1);
        if (age >= 0 && age <= 4 && !alreadyNotified) {
          nfPush(u.id, 'new-' + b.id,
            'حجز جديد ' + b.code + ' على «' + name + '» بانتظار تأكيدك خلال ٢٤ ساعة.',
            '#/booking/' + b.id, 'new', nfAt(created, 20, 40));
        }
      }
      if (b.state === 'awaiting_guarantee') {
        nfPush(u.id, 'grt-' + b.id,
          'ضمان المالك لم يُسجَّل بعد على أي حجز ' + b.code + ' — لن يُؤكَّد الحجز إلا بعد حجز الضمان.',
          '#/booking/' + b.id, 'due', nfAt((b.createdAt || '').slice(0, 10), 12, 5));
      }
    }

    const toCheckIn = nfDays(b.checkIn, t);
    if (!done && toCheckIn >= 0 && toCheckIn <= 2) {
      nfPush(u.id, 'ci-' + b.id,
        (mine ? 'موعد دخولك على «' : 'دخول مستأجر على «') + name + '» ' + (toCheckIn === 0 ? 'النهاردة.' : 'بعد ' + toAr(toCheckIn) + ' يوم.'),
        '#/booking/' + b.id, 'info', nfAt(addDays(b.checkIn, -1), 18, 30));
    }
  });
  saveDB();
}

VIEWS.notifs = function () {
  const u = me();
  if (!u) return VIEWS.login();
  nfSync();
  const list = notifsFor(u.id).slice().sort((a, b) => nfTs(b.at) - nfTs(a.at));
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
      <div class="tiny muted">${nfCount(fresh.length)}</div></div>
      ${fresh.length ? `<button class="btn ghost sm" data-act="nf-read-all">تعلّم الكل مقروء</button>` : ''}
    </div>
    ${fresh.length ? `<h3 style="margin:14px 0 8px;font-size:14px">جديد</h3><div class="stack">${fresh.map(row).join('')}</div>` : ''}
    ${old.length ? `<h3 style="margin:14px 0 8px;font-size:14px">أقدم</h3><div class="stack">${old.map(row).join('')}</div>` : ''}
    ${!list.length ? `<div class="empty">${I.bell}<p>لا توجد تنبيهات الآن.</p></div>` : ''}
  `, { active: 'account', back: true, title: 'التنبيهات' });
  return { html: html, title: 'التنبيهات' };
};

ACTIONS.notifs = function () { go('#/notifs'); };
ACTIONS['nf-open'] = function (t, d) {
  const n = (DB.notifs || []).find((x) => x.id === d.id);
  if (n && !n.read) { n.read = true; saveDB(); }
  /* تنبيه محادثة: يتعلّم مقروء على السيرفر أيضًا، عشان مايفضلش فاتح على جهاز تاني */
  if (n && n.bookingId && typeof apiReq === 'function') {
    apiReq('POST', '/api/notifs/read', { bookingId: n.bookingId }).catch(() => {});
  }
  /* الضغط على التنبيه يفتح اللي هو عنه: المحادثة لو تنبيه شات، وإلا الرابط بتاعه */
  if (n && n.bookingId) { go('#/chat/' + n.bookingId); return; }
  if (n && n.link) { go(n.link); return; }
  render();
};
ACTIONS['nf-read-all'] = function () {
  const u = me();
  if (u) { notifsFor(u.id).forEach((n) => { n.read = true; }); saveDB(); }
  if (typeof apiReq === 'function') { apiReq('POST', '/api/notifs/read', {}).catch(() => {}); }
  render();
  toast('تعليم الكل كمقروء');
};

setTimeout(() => { try { nfSync(); const u = me(); if (u) render(); } catch (e) {} }, 0);
