/* ===========================================================
   ساحلي — المحفظة
   قواعد ثابتة:
   ١) كل رقم في الترويسة بيتجمع من سطور ظاهرة في السجل تحته،
      والسطر نفسه مكتوب تحت الرقم عشان صاحب المشروع يجمعه بنفسه.
   ٢) ضمان المالك مش فلوس في محفظة المستأجر ولا دخل ليه. ضمان
      الوحدة بيتعرض لوحده: قيمة ليلة لكل وحدة، واللي اتحصم منه
      لازم يتسدد، والوحدة تتقفل من العرض لحد ما يرجع كامل.
   =========================================================== */

const W_STATUS = { requested: 'بانتظار التحويل', paid: 'تم التحويل', rejected: 'مرفوض' };

/* ---------- ضمان الوحدة (قرار صاحب المشروع: لكل وحدة، بقيمة ليلة) ---------- */
function unitGuarantee(propertyId) {
  const p = prop(propertyId);
  if (!p) return null;
  const required = p.nightly;               // قيمة ليلة من إيجار الشاليه
  let held = 0, deducted = 0;
  DB.bookings.filter((b) => b.propertyId === propertyId).forEach((b) => {
    (b.pays || []).forEach((pay) => {
      if (pay.kind !== 'guarantee') return;
      if (pay.status === 'held') held += pay.amount;
      if (pay.status === 'deducted') deducted += pay.amount;
    });
  });
  const direct = (DB.unitGuaranteeFunds || [])
    .filter((f) => f.propertyId === propertyId)
    .reduce((s, f) => s + f.amount, 0);
  held += direct;
  const repaid = (DB.guaranteeRepays || [])
    .filter((r) => r.propertyId === propertyId)
    .reduce((s, r) => s + r.amount, 0);
  const shortfall = Math.max(0, deducted - repaid);          // اتخصم ولسه ما اترجعش (تاريخي)
  const gap = Math.max(0, required - held);                  // الناقص فعليًا دلوقتي
  return { required, held, deducted, repaid, shortfall, gap, locked: shortfall > 0 && gap > 0 };
}
const unitLocked = (p) => { const g = unitGuarantee(p.id); return !!((g && g.locked) || p.lockReason === 'owner_guarantee_unpaid'); };

/* ---------- المحفظة ---------- */
function walletOf(userId) {
  const u = user(userId);
  const isOwnerRole = !!u && u.role === 'owner';
  const myB = DB.bookings.filter((b) => (isOwnerRole ? b.ownerId === userId : b.tenantId === userId));

  const rows = [];            // سجل الحركات: فلوس بس
  const availParts = [];      // مكوّنات «متاح للسحب»
  const heldParts = [];       // مكوّنات «جدية الحجز محتجزة»
  const movedParts = [];      // مكوّنات «اتحوّل للمالك» (للمستأجر)
  const guaranteeHeld = [];   // للمستأجر: ضمان محتجز لصالحه (مش رصيد ليه)

  myB.forEach((b) => {
    const p = prop(b.propertyId);
    const pTitle = p ? p.title : '';
    (b.pays || []).forEach((pay) => {
      const base = { at: pay.at, booking: b.code, property: pTitle };
      if (pay.kind === 'deposit') {
        if (pay.status === 'held') {
          heldParts.push(pay.amount);
          rows.push(Object.assign(base, { label: 'جدية حجز محتجزة', amount: pay.amount, dir: 'hold' }));
        } else if (pay.status === 'released') {
          if (isOwnerRole) {
            availParts.push({ v: pay.amount, label: 'جدية محوّلة لك' });
            rows.push(Object.assign(base, { label: 'جدية حجز محوّلة لك', amount: pay.amount, dir: 'in' }));
          } else {
            movedParts.push(pay.amount);
            rows.push(Object.assign(base, { label: 'جدية حجز اتحوّلت للمالك', amount: pay.amount, dir: 'out' }));
          }
        } else if (pay.status === 'refunded') {
          if (isOwnerRole) {
            // الفلوس دي رجعت للمستأجر، مش دخل للمالك
            rows.push(Object.assign(base, { label: 'جدية حجز رجعت للمستأجر', amount: pay.amount, dir: 'neutral' }));
          } else {
            availParts.push({ v: pay.amount, label: 'جدية مرتجعة' });
            rows.push(Object.assign(base, { label: 'جدية حجز مرتجعة', amount: pay.amount, dir: 'in' }));
          }
        } else if (pay.status === 'forfeited') {
          if (isOwnerRole) {
            availParts.push({ v: pay.amount, label: 'جدية مصادرة لصالحك' });
            rows.push(Object.assign(base, { label: 'جدية حجز مصادرة لصالحك', amount: pay.amount, dir: 'in' }));
          } else {
            movedParts.push(pay.amount);
            rows.push(Object.assign(base, { label: 'جدية حجز مصادرة (غير مستردة)', amount: pay.amount, dir: 'out' }));
          }
        }
      }
      if (pay.kind === 'fee') {
        const feeRefunded = pay.status === 'refunded';
        if (isOwnerRole) {
          // المصاريف الإدارية فلوس المنصة مش فلوس المالك — مالهاش أي سطر في محفظته
        } else if (feeRefunded) {
          availParts.push({ v: pay.amount, label: 'مصاريف إدارية مرتجعة' });
          rows.push(Object.assign(base, { label: 'مصاريف إدارية ١٠٪ مرتجعة (ظروف قاهرة)', amount: pay.amount, dir: 'in' }));
        } else {
          rows.push(Object.assign(base, { label: 'مصاريف إدارية ١٠٪ — لا تُسترد', amount: pay.amount, dir: 'out' }));
        }
      }
      if (pay.kind === 'refund') {
        if (isOwnerRole) {
          // مبلغ رجع للمستأجر — مش دخل ولا خصم للمالك
          rows.push(Object.assign(base, { label: 'مبلغ رجع للمستأجر', amount: pay.amount, dir: 'neutral' }));
        } else {
          availParts.push({ v: pay.amount, label: 'مبلغ مرتجع' });
          rows.push(Object.assign(base, { label: 'مبلغ مرتجع من الإلغاء', amount: pay.amount, dir: 'in' }));
        }
      }
      if (pay.kind === 'guarantee' && !isOwnerRole) {
        // ضمان المالك عمره ما يظهر كدخل للمستأجر. التعويض بس هو اللي بيوصله.
        if (pay.status === 'held') {
          guaranteeHeld.push({ property: pTitle, booking: b.code, amount: pay.amount });
        } else if (pay.status === 'deducted') {
          availParts.push({ v: pay.amount, label: 'تعويض من ضمان المالك' });
          rows.push(Object.assign(base, { label: 'تعويض من ضمان المالك', amount: pay.amount, dir: 'in' }));
        }
      }
    });
  });

  // رسوم الفحص على المالك
  if (isOwnerRole) {
    DB.inspections.filter((r) => r.ownerId === userId && r.status !== 'unpaid').forEach((r) => {
      availParts.push({ v: r.fee, label: 'رسوم فحص', neg: true });
      rows.push({ at: r.paidAt || r.requestedAt, booking: '—', property: (prop(r.propertyId) || {}).title || '', label: 'رسوم فحص', amount: r.fee, dir: 'out' });
    });
  }

  const withdrawals = (DB.withdrawals || []).filter((w) => w.userId === userId);
  const withdrawn = withdrawals.filter((w) => w.status !== 'rejected').reduce((s, w) => s + w.amount, 0);
  if (withdrawn) availParts.push({ v: withdrawn, label: 'مسحوب', neg: true });

  const rawAvailable = availParts.reduce((s, x) => s + (x.neg ? -x.v : x.v), 0);
  const available = Math.max(0, rawAvailable);
  const heldDeposits = heldParts.reduce((s, n) => s + n, 0);
  const movedToOwner = movedParts.reduce((s, n) => s + n, 0);

  rows.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { isOwnerRole, rows, availParts, available, rawAvailable, heldParts, heldDeposits, movedParts, movedToOwner, guaranteeHeld, withdrawals, withdrawnTotal: withdrawn };
}

/* ---------- تجميع مكوّنات الرصيد بنوعها ----------
   قبل كده كان كل مكوّن بيتكتب في سطر واحد ملزوق (+ ٢٨٥٠ + ٣٢٠٠ + ١٩٨٠٠ …)
   فالمحفظة كانت بتملأ الشاشة أرقام ورا بعض. دلوقتي كل نوع ليه سطر:
   النوع، عدد الحركات، والإجمالي. */
function groupParts(parts) {
  const map = new Map();
  parts.forEach((x) => {
    const k = x.label + '|' + (x.neg ? '-' : '+');
    if (!map.has(k)) map.set(k, { label: x.label, neg: !!x.neg, count: 0, total: 0 });
    const g = map.get(k);
    g.count += 1;
    g.total += x.v;
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/* ---------- تجميع سجل الحركات بالشهر ---------- */
function validISO(iso) { const t = Date.parse(iso); return isNaN(t) ? '' : iso; }
function monthKeyOf(iso) {
  const k = String(validISO(iso) || '').slice(0, 7);
  return /^\d{4}-\d{2}$/.test(k) ? k : 'undated';
}
function monthLabelOf(key) {
  if (key === 'undated') return 'من غير تاريخ';
  const d = new Date(key + '-01T12:00:00');
  try { return new Intl.DateTimeFormat(EN_ON() ? 'en-GB' : 'ar-EG', { month: 'long', year: 'numeric' }).format(d); } catch (e) { return key; }
}
function ledgerMonths(rows) {
  const map = new Map();
  rows.forEach((r) => {
    const k = monthKeyOf(r.at);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  });
  /* الأحدث الأول، والشهر المجهول في الآخر */
  return [...map.entries()].sort((a, b) => {
    if (a[0] === 'undated') return 1;
    if (b[0] === 'undated') return -1;
    return a[0] < b[0] ? 1 : -1;
  });
}

/* ---------- بلوك ضمان الوحدات ---------- */
function unitsGuaranteeBlock(u) {
  if (!u) return '';
  const items = ownerProps(u.id).map((p) => ({ p, g: unitGuarantee(p.id) }));
  if (!items.length) return '';
  const reqAll = items.reduce((s, x) => s + x.g.required, 0);
  const gapAll = items.reduce((s, x) => (x.g.locked || x.p.lockReason === 'owner_guarantee_unpaid') ? s + x.g.gap : s, 0);
  const heldAll = items.reduce((s, x) => s + x.g.held, 0);
  const lockedN = items.filter((x) => x.g.locked || x.p.lockReason === 'owner_guarantee_unpaid').length;

  const cards = items.map(({ p, g }) => {
    const remaining = g.gap;                                   // المتبقي = المطلوب − المحتجز
    const timeoutLock = p.lockReason === 'owner_guarantee_unpaid';
    const locked = g.locked || timeoutLock;
    const state = locked ? 'locked' : (remaining === 0 ? 'funded' : 'idle');
    const badge = state === 'locked' ? ['danger', timeoutLock ? 'مقفولة — ما اتأكدش في ٢٤ ساعة' : 'مقفولة لحد السداد']
      : state === 'funded' ? ['ok', 'متاحة للعرض — الضمان مرفوع']
      : ['warn', 'متاحة للعرض — الضمان لسه ما اترفعش'];
    return `
    <div class="card pad flat" style="margin-bottom:8px;border:1px solid ${state === 'locked' ? 'var(--m-out)' : 'var(--line)'};background:${state === 'locked' ? 'var(--danger-soft)' : 'var(--card)'}">
      <div class="row between" style="align-items:flex-start">
        <b style="font-size:13.5px">${esc(p.title)}</b>
        <span class="badge ${badge[0]}" style="font-size:10.5px;padding:3px 8px">${badge[1]}</span>
      </div>
      <div class="kv" style="margin-top:6px"><span>الضمان المطلوب (ليلة)</span><b>${money(g.required)}</b></div>
      <div class="kv"><span>محتجز حاليًا</span><b style="color:${g.held ? 'var(--m-in)' : 'var(--m-hold)'}">${money(g.held)}</b></div>
      <div class="kv"><span>المتبقي (المطلوب − المحتجز)</span>
        <b style="color:${remaining === 0 ? 'var(--m-in)' : (state === 'locked' ? 'var(--m-out)' : 'var(--m-hold)')}">${money(remaining)}</b></div>
      ${g.deducted ? `<div class="kv"><span>اتخصم من الضمان قبل كده</span><b style="color:var(--m-out)">${money(g.deducted)}</b></div>` : ''}
      ${g.repaid ? `<div class="kv"><span>اتسدد من الخصم</span><b>${money(g.repaid)}</b></div>` : ''}
      ${(locked && remaining > 0) ? `<button class="btn sand sm" style="margin-top:8px" data-act="fund-unit" data-id="${p.id}">ارفع ضمان الوحدة ${money(remaining)} وافتحها للعرض</button>` : ''}
      ${(locked && timeoutLock) ? `<div class="tiny" style="margin-top:6px;color:var(--m-out)">الوحدة مقفولة من العرض لأن حجز عليها اتلغى بعد ٢٤ ساعة بدون تأكيدك.</div>` : ''}
      ${state === 'idle' ? `<div class="tiny muted" style="margin-top:6px">الضمان بيترفع مع تأكيد أول حجز على الوحدة، والوحدة متاحة للعرض في الوقت ده.</div>` : ''}
    </div>`;
  }).join('');

  return `
    <div class="section-title"><h2>ضمان الوحدات</h2></div>
    <div class="card pad">
      <p class="tiny muted" style="margin-bottom:8px">لكل وحدة ضمان لوحده = قيمة ليلة من إيجارها. لو اتحصم منه مبلغ، الوحدة بتتقفل من العرض لحد ما الضمان يرجع كامل.</p>
      ${cards}
      <div class="hr"></div>
      <div class="kv"><span>إجمالي الضمان المطلوب (${items.length} وحدة)</span><b>${money(reqAll)}</b></div>
      <div class="kv"><span>المحتجز فعليًا</span><b style="color:var(--m-in)">${money(heldAll)}</b></div>
      <div class="kv"><span>الناقص المطلوب سداده (المقفولة)</span><b style="color:${gapAll ? 'var(--m-out)' : 'var(--m-in)'}">${money(gapAll)}</b></div>
      <div class="kv"><span>وحدات مقفولة من العرض</span><b>${lockedN} من ${items.length}</b></div>
    </div>`;
}

/* ---------- الشاشة ---------- */
VIEWS.wallet = function () {
  const u = me();
  if (!u) return { html: shell(loginPrompt('المحفظة'), { active: 'account' }), title: 'المحفظة' };
  const w = walletOf(u.id);

  /* سطر واحد لكل حركة: النوع، التاريخ، كود الحجز، الوحدة، المبلغ، والحالة — كل حاجة في سطرها */
  const ROW_ST = { in: ['داخل الرصيد', 'var(--m-in)'], out: ['مخصوم', 'var(--m-out)'], hold: ['محتجز', 'var(--m-hold)'], neutral: ['معلومة — مش في الرصيد', 'var(--muted)'] };
  const rowHtml = (r) => {
    const st = ROW_ST[r.dir] || ROW_ST.neutral;
    return `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:11px 2px;border-bottom:1px solid var(--line)">
      <div style="min-width:0;flex:1">
        <div style="font-size:13px;font-weight:700;line-height:1.55">${esc(r.label)}</div>
        <div class="tiny muted" style="line-height:1.7">${validISO(r.at) ? fmtDateShort(isoDate(r.at)) : 'من غير تاريخ'}${r.booking && r.booking !== '—' ? ' · ' + esc(r.booking) : ''}${r.property ? ' · ' + esc(r.property) : ''}</div>
        <div class="tiny" style="color:${st[1]};font-weight:700;margin-top:2px">${st[0]}</div>
      </div>
      <div style="text-align:end;white-space:nowrap;padding-top:1px"><b style="font-size:13.5px">${amt(r.amount, r.dir)}</b></div>
    </div>`;
  };
  const months = ledgerMonths(w.rows);
  const ledgerHtml = months.length ? months.map(([k, rs], idx) => {
    const mIn = rs.filter((r) => r.dir === 'in').reduce((s, r) => s + r.amount, 0);
    const mOut = rs.filter((r) => r.dir === 'out').reduce((s, r) => s + r.amount, 0);
    const mHold = rs.filter((r) => r.dir === 'hold').reduce((s, r) => s + r.amount, 0);
    return `<details ${idx === 0 ? 'open' : ''} style="margin-bottom:10px">
      <summary class="w-sum">
        <b style="font-size:12.5px">${monthLabelOf(k)}</b>
        <span class="tiny muted">${fmt(rs.length)} حركة</span>
      </summary>
      <div style="padding:2px 4px 0">
        ${rs.map(rowHtml).join('')}
        ${mIn ? `<div class="kv total" style="margin-top:6px"><span>داخل في الشهر</span><b style="color:var(--m-in)">${amt(mIn, 'in')}</b></div>` : ''}
        ${mOut ? `<div class="kv"><span>مخصوم في الشهر</span><b>${amt(mOut, 'out')}</b></div>` : ''}
        ${mHold ? `<div class="kv"><span>محتجز في الشهر</span><b>${amt(mHold, 'hold')}</b></div>` : ''}
        ${(!mIn && !mOut && !mHold) ? `<div class="kv"><span>الشهر ده مفيهوش مبالغ داخلة الرصيد</span><b style="color:var(--muted)">${money(0)}</b></div>` : ''}
      </div>
    </details>`;
  }).join('') : '<p class="small muted">مفيش حركات على المحفظة بعد.</p>';

  /* تجميع مكوّنات الرصيد: نوع الحركة + عدده + إجماليه (بدون لزق أرقام) */
  const partsGroups = groupParts(w.availParts);
  const partsHtml = partsGroups.length ? partsGroups.map((g) => `<div class="kv">
      <span>${esc(g.label)}<div class="tiny muted">${fmt(g.count)} حركة</div></span>
      <b style="color:${g.neg ? 'var(--m-out)' : 'var(--m-in)'};white-space:nowrap">${(g.neg ? '−' : '+') + money(g.total)}</b>
    </div>`).join('') : '<p class="small muted">مفيش مبالغ في الرصيد.</p>';
  const partsIn = partsGroups.filter((g) => !g.neg).reduce((s, g) => s + g.total, 0);
  const partsOut = partsGroups.filter((g) => g.neg).reduce((s, g) => s + g.total, 0);

  const wd = w.withdrawals.length ? w.withdrawals.map((x) => `<div class="kv">
      <span>طلب سحب<div class="tiny muted">${fmtTime(x.at)}</div></span>
      <b>${money(x.amount)} · <span class="tiny">${esc(W_STATUS[x.status] || x.status)}</span></b>
    </div>`).join('') : '<p class="small muted">مفيش طلبات سحب.</p>';

  const tenantGuarantee = (!w.isOwnerRole && w.guaranteeHeld.length) ? `
    <div class="section-title"><h2>ضمان المالك المحتجز لصالحك</h2></div>
    <div class="card pad">
      ${w.guaranteeHeld.map((g) => `<div class="kv">
        <span>${esc(g.property)}<div class="tiny muted">${esc(g.booking)} · من المالك</div></span>
        <b style="color:var(--m-hold);white-space:nowrap;margin-inline-start:6px">${money(g.amount)}</b>
      </div>`).join('')}
      <div class="note info small" style="margin-top:8px">الأرقام دي <b>مش رصيد ليك ومش بتتحسب في محفظتك</b>: هي ضمان محتجز من المالك لصالحك، بيتحوّل لك تعويض لو المالك أخل بالحجز. عمرها ما بتظهر كدخل في سجل حركاتك.</div>
    </div>` : '';

  const tile = (label, num, sub, wide) => `<div class="wtile${wide ? ' wtile-wide' : ''}">
      <div class="wtile-l">${label}</div>
      <div class="wtile-n">${num}</div>
      ${sub ? `<div class="wtile-s">${sub}</div>` : ''}
    </div>`;

  const stats = w.isOwnerRole
    ? tile('جدية حجزك محتجزة لك', fmtNum(w.heldDeposits), fmt(w.heldParts.length) + ' حجز')
      + tile('متاح للسحب', amt(w.available, 'in', null, true), fmt(w.availParts.length) + ' حركة')
    : tile('جدية حجزك المحتجزة', fmtNum(w.heldDeposits), fmt(w.heldParts.length) + ' حجز')
      + tile('اتحوّل للمالك', amt(w.movedToOwner, 'out', null, true), fmt(w.movedParts.length) + ' حجز')
      + tile('متاح للسحب', amt(w.available, 'in', null, true), fmt(w.availParts.length) + ' حركة', true);

  return {
    html: shell(`
      <div class="card pad" style="background:var(--card)">
        <div class="row between" style="align-items:center">
          <span class="small muted">الرصيد المتاح للسحب</span>
          <span class="badge info">${w.isOwnerRole ? 'مالك' : 'مستأجر'}</span>
        </div>
        <div style="font-size:27px;font-weight:800;margin:2px 0 8px">${amt(w.available, 'in')}</div>
        <div class="row" style="gap:8px">
          <button class="btn sand sm" data-act="withdraw" ${w.available <= 0 ? 'disabled' : ''}>اطلب سحب</button>
        </div>
      </div>

      <div class="wallet-tiles">
        ${stats}
      </div>

      ${unitsGuaranteeBlock(w.isOwnerRole ? u : null) || ''}
      ${tenantGuarantee}

      <div class="section-title"><h2>من إيه الرصيد ده</h2></div>
      <div class="card pad">
        ${partsHtml}
        <div class="hr"></div>
        <div class="kv"><span>داخل الرصيد (${fmt(partsGroups.filter((g) => !g.neg).reduce((s, g) => s + g.count, 0))} حركة)</span><b>${amt(partsIn, 'in')}</b></div>
        <div class="kv"><span>مخصوم (${fmt(partsGroups.filter((g) => g.neg).reduce((s, g) => s + g.count, 0))} حركة)</span><b style="color:${partsOut ? 'var(--m-out)' : 'var(--muted)'}">${partsOut ? '−' + money(partsOut) : money(0)}</b></div>
        <div class="kv total"><span>المتاح للسحب</span><b>${amt(w.available, 'in')}</b></div>
      </div>

      <div class="section-title"><h2>سجل الحركات</h2></div>
      <div class="card pad">
        <p class="tiny muted" style="margin-bottom:10px">كل حركة في سطر لوحدها: النوع، التاريخ، كود الحجز، الوحدة، والمبلغ وحالته. السجل مجمّع بالشهر — دوس على الشهر تفتحه.</p>
        ${ledgerHtml}
        <div class="hr"></div>
        <div class="kv"><span>إجمالي الحركات المسجلة</span><b>${fmt(w.rows.length)} حركة</b></div>
        <div class="tiny muted" style="margin-top:8px">السطور بحالة «محتجز» أو «معلومة» مش بتتحسب في الرصيد المتاح: العربي محتجز لصالح الحجز، والمبالغ اللي اتحوّلت للمالك خرجت من حسابك.</div>
      </div>

      <div class="section-title"><h2>طلبات السحب</h2></div>
      <div class="card pad">${wd}</div>

      <div class="card pad" style="margin-top:12px;background:var(--sand-50)">
        <div style="font-weight:800;font-size:12.5px;margin-bottom:4px">مفتاح الألوان</div>
        <div class="tiny" style="line-height:2">
          <b style="color:var(--m-out)">أحمر −</b> = مبلغ مخصوم منك &nbsp;·&nbsp;
          <b style="color:var(--m-in)">أخضر +</b> = رصيد لك &nbsp;·&nbsp;
          <b style="color:var(--m-hold)">أصفر</b> = محتجز أو معلّق
        </div>
      </div>

      <div class="note info small" style="margin-top:12px">
        كل الأرقام دي محسوبة من عمليات التطبيق نفسها: جدية الحجز (ليلة + ١٠٪)، الاسترداد، التعويض، ضمان الوحدة، ورسوم الفحص.
        مفيش عمولة ولا رسوم مضافة. التحويل الفعلي محتاج بوابة دفع مرخصة، وطلب السحب هنا بيتسجل كطلب.
      </div>
    `, { active: 'account', back: true, title: 'المحفظة' }),
    title: 'المحفظة'
  };
};

/* ---------- سداد الضمان الناقص ---------- */
ACTIONS['repay-unit'] = function (el) {
  const pid = el.dataset.id;
  const p = prop(pid);
  const g = unitGuarantee(pid);
  if (!p || !g || !g.locked) return;
  const amount = g.shortfall;
  const it = payIntent({ kind: 'guarantee_topup', amount, label: 'سداد ضمان ناقص — ' + p.title });
  checkoutSheet({
    intent: it,
    onDone: () => {
      DB.guaranteeRepays = DB.guaranteeRepays || [];
      DB.guaranteeRepays.push({ id: uid('gr'), propertyId: pid, ownerId: p.ownerId, amount, at: new Date().toISOString(), ref: it.id });
      saveDB();
      pushNotif(p.ownerId, `تم سداد ${money(amount)} ضمان ناقص لوحدة «${p.title}». الوحدة رجعت للعرض.`);
      render();
      toast('تم السداد — الوحدة رجعت للعرض');
    }
  });
};

/* ---------- رفع ضمان الوحدة بعد قفلها بمهلة الـ٢٤ ساعة ---------- */
ACTIONS['fund-unit'] = function (el) {
  const pid = el.dataset.id;
  const p = prop(pid);
  const g = unitGuarantee(pid);
  if (!p || !g) return;
  const amount = Math.max(0, g.required - g.held);
  const it = payIntent({ kind: 'guarantee', amount, label: 'ضمان وحدة — ' + p.title });
  checkoutSheet({
    intent: it,
    onDone: () => {
      DB.unitGuaranteeFunds = DB.unitGuaranteeFunds || [];
      DB.unitGuaranteeFunds.push({ id: uid('ug'), propertyId: pid, ownerId: p.ownerId, amount, at: new Date().toISOString(), ref: it.id });
      unlockUnit(pid);
      saveDB();
      pushNotif(p.ownerId, 'تم رفع ضمان وحدة «' + p.title + '» بمبلغ ' + money(amount) + '. الوحدة رجعت للعرض.');
      render();
      toast('تم رفع الضمان — الوحدة رجعت للعرض');
    }
  });
};

/* ---------- طلب سحب ---------- */
ACTIONS.withdraw = function () {
  const u = me();
  if (!u) return;
  const w = walletOf(u.id);
  if (w.available <= 0) { toast('مفيش رصيد متاح'); return; }
  openSheet(`${sheetHead('طلب سحب', 'الرصيد المتاح: ' + money(w.available))}
    <label class="field"><span>المبلغ المطلوب</span><input id="wdAmount" type="number" inputmode="numeric" value="${Math.floor(w.available)}"></label>
    <div class="note info small">التحويل الفعلي محتاج بوابة دفع مرخصة. الطلب بيتسجل بحالته، ورقم التحويل بيظهر هنا بعد التنفيذ.</div>
    <button class="btn block" style="margin-top:10px" id="wdGo">تأكيد الطلب</button>`, {
    onMount: (root) => {
      root.querySelector('#wdGo').addEventListener('click', () => {
        const amount = Number(root.querySelector('#wdAmount').value);
        if (!amount || amount <= 0) { toast('اكتب مبلغ صحيح'); return; }
        if (amount > w.available) { toast('المبلغ أكبر من المتاح'); return; }
        DB.withdrawals = DB.withdrawals || [];
        DB.withdrawals.unshift({ id: uid('wd'), userId: u.id, amount, at: new Date().toISOString(), status: 'requested' });
        saveDB();
        closeSheet();
        toast('تم تسجيل طلب السحب');
        render();
      });
    }
  });
};
