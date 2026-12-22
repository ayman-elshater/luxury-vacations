/* ===========================================================
   ساحلي — المحفظة
   كل الأرقام مشتقة من موديل الدفع الموجود في التطبيق نفسه:
   عربون = ليلة + ١٠٪، ضمان المالك = قيمة ليلة، الاسترداد، التعويض،
   ورسوم الفحص. مفيش عمولة ولا رسوم مخترعة.
   =========================================================== */

function walletOf(userId) {
  const u = user(userId);
  const isOwnerRole = u && u.role === 'owner';
  const myBookings = DB.bookings.filter((b) => (isOwnerRole ? b.ownerId === userId : b.tenantId === userId));

  const rows = [];
  let heldDeposits = 0;      // عربون محتجز (لسه ما اتحولش)
  let heldGuarantee = 0;     // ضمان المالك المحتجز
  let available = 0;         // رصيد متاح للسحب
  let pendingRelease = 0;    // مستني الإفراج

  myBookings.forEach((b) => {
    const p = prop(b.propertyId);
    (b.pays || []).forEach((pay) => {
      const isDeposit = pay.kind === 'deposit';
      const isGuarantee = pay.kind === 'guarantee';
      const label = isDeposit ? 'جدية حجز' : isGuarantee ? 'ضمان المالك' : 'رسوم فحص';
      rows.push({
        at: pay.at, booking: b.code, property: p ? p.title : '',
        label, amount: pay.amount, status: pay.status,
        dir: (isDeposit && isOwnerRole) || (isGuarantee && !isOwnerRole) ? 'in' : 'out'
      });

      if (isOwnerRole) {
        if (isDeposit && pay.status === 'held') { heldDeposits += pay.amount; pendingRelease += pay.amount; }
        if (isDeposit && pay.status === 'released') available += pay.amount;
        if (isGuarantee && pay.status === 'held') heldGuarantee += pay.amount;
      } else {
        if (isDeposit && pay.status === 'held') { heldDeposits += pay.amount; }
        if (isDeposit && pay.status === 'refunded') available += pay.amount;
        if (isGuarantee && pay.status === 'deducted') available += pay.amount; // تعويض للمستأجر من ضمان المالك
      }
    });
  });

  // رسوم الفحص يدفعها المالك
  if (isOwnerRole) {
    DB.inspections.filter((r) => r.ownerId === userId && r.status !== 'unpaid').forEach((r) => {
      rows.push({ at: r.paidAt || r.requestedAt, booking: '—', property: (prop(r.propertyId) || {}).title || '', label: 'رسوم فحص', amount: r.fee, status: 'paid', dir: 'out' });
      available -= r.fee;
    });
  }

  const withdrawals = (DB.withdrawals || []).filter((w) => w.userId === userId);
  const withdrawn = withdrawals.filter((w) => w.status !== 'rejected').reduce((s, w) => s + w.amount, 0);
  available = Math.max(0, available - withdrawn);

  rows.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { heldDeposits, heldGuarantee, available, pendingRelease, rows, withdrawals, isOwnerRole };
}

const W_STATUS = { requested: 'بانتظار التحويل', paid: 'تم التحويل', rejected: 'مرفوض' };

VIEWS.wallet = function () {
  const u = me();
  if (!u) return { html: shell(loginPrompt('المحفظة'), { active: 'account' }), title: 'المحفظة' };
  const w = walletOf(u.id);

  const rowsHtml = w.rows.length ? w.rows.map((r) => `<div class="kv">
      <span>${esc(r.label)} — ${esc(r.property)}<div class="tiny muted">${fmtTime(r.at)} · ${esc(r.booking)}</div></span>
      <b style="color:${r.dir === 'in' ? 'var(--ok)' : 'var(--sea-800)'}">${r.dir === 'in' ? '+' : '−'}${money(r.amount)}</b>
    </div>`).join('') : '<p class="small muted">مفيش حركات بعد.</p>';

  const wd = w.withdrawals.length ? w.withdrawals.map((x) => `<div class="kv">
      <span>طلب سحب<div class="tiny muted">${fmtTime(x.at)}</div></span>
      <b>${money(x.amount)} · <span class="tiny">${esc(W_STATUS[x.status] || x.status)}</span></b>
    </div>`).join('') : '<p class="small muted">مفيش طلبات سحب.</p>';

  return {
    html: shell(`
      <div class="row between" style="margin-bottom:10px">
        <h2 style="font-size:19px">المحفظة</h2>
        <span class="badge info">${w.isOwnerRole ? 'مالك' : 'مستأجر'}</span>
      </div>

      <div class="card pad" style="background:linear-gradient(150deg,#0d5560,#08333c);color:#fff">
        <div class="small" style="opacity:.85">الرصيد المتاح للسحب</div>
        <div style="font-size:26px;font-weight:800;margin:2px 0 8px">${money(w.available)}</div>
        <div class="row" style="gap:8px">
          <button class="btn sand sm" data-act="withdraw" ${w.available <= 0 ? 'disabled' : ''}>اطلب سحب</button>
        </div>
      </div>

      <div class="stats" style="margin-top:12px">
        <div class="stat"><b>${fmt(w.heldDeposits)}</b><span>${w.isOwnerRole ? 'عربون محتجز لك' : 'عربونك المحتجز'}</span></div>
        <div class="stat"><b>${fmt(w.isOwnerRole ? w.heldGuarantee : w.pendingRelease)}</b><span>${w.isOwnerRole ? 'ضمانك المحتجز' : 'مستني الإفراج'}</span></div>
        <div class="stat"><b>${fmt(w.available)}</b><span>متاح للسحب</span></div>
      </div>

      <div class="section-title"><h2>سجل الحركات</h2></div>
      <div class="card pad">${rowsHtml}</div>

      <div class="section-title"><h2>طلبات السحب</h2></div>
      <div class="card pad">${wd}</div>

      <div class="note info small" style="margin-top:12px">
        كل الأرقام دي محسوبة من عمليات التطبيق نفسها: الجدية (ليلة + ١٠٪)، ضمان المالك، الاسترداد، التعويض، ورسوم الفحص.
        مفيش عمولة ولا رسوم مضافة. التحويل الفعلي محتاج بوابة دفع مرخصة، وطلب السحب هنا بيتسجل كطلب.
      </div>
    `, { active: 'account', back: true, title: 'المحفظة' }),
    title: 'المحفظة'
  };
};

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
