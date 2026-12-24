/* ===========================================================
   ساحلي — مسارات الحجز والدفع والتأكيد
   =========================================================== */

/* الدفع بقى في js/payments.js (بوابة موحدة + webhook) */

/* ---------- مسار الحجز ---------- */
ACTIONS['start-booking'] = function () {
  const p = prop(document.querySelector('[data-act="start-booking"]').dataset.id);
  const from = document.getElementById('qFrom').value;
  const to = document.getElementById('qTo').value;
  const q = quote(p, from, to);
  if (q.error) { toast(q.error); return; }
  const u = me();
  if (!u) { go('#/login'); return; }

  const reviewHtml = (b) => `
    ${sheetHead('مراجعة الحجز', 'راجع التفاصيل قبل الدفع')}
    <div class="card pad flat">
      <div class="row" style="gap:10px">
        <div style="width:64px;height:50px;border-radius:10px;overflow:hidden;flex:0 0 auto">${propPhoto(p)}</div>
        <div><div style="font-weight:800">${esc(p.title)}</div><div class="small muted">${esc(locName(p.location))}</div></div>
      </div>
      <div class="hr"></div>
      <div class="kv"><span>الوصول</span><b>${fmtDate(from)}</b></div>
      <div class="kv"><span>الخروج</span><b>${fmtDate(to)}</b></div>
      <div class="kv"><span>المدة</span><b>${nightsWord(q.nights)}</b></div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="kv"><span>${nightsWord(q.nights)} × ${money(q.nightly)}</span><b>${money(q.base)}</b></div>
      <div class="kv"><span>مصاريف إدارية ${toAr(CONFIG.POLICY.ADMIN_FEE_PERCENT)}٪ من إجمالي الإقامة — لا تُسترد</span><b>${money(q.fee)}</b></div>
      <div class="kv total"><span>إجمالي الحجز</span><b>${money(q.rent)}</b></div>
      <div class="kv"><span>المطلوب الآن</span><b style="color:var(--m-hold)">${money(q.total)}</b></div>
      ${q.rent - q.total > 0 ? `<div class="kv"><span>الباقي حسب جدول السداد</span><b>${money(q.rent - q.total)}</b></div>` : `<div class="tiny muted" style="margin:4px 0 2px">مفيش باقي — كل المبلغ مستحق مع الحجز.</div>`}
      <div class="hr"></div>
      <div class="tiny" style="font-weight:800;margin-bottom:4px">جدول السداد — ${esc(CONFIG.POLICY.TZ_LABEL)}</div>
      ${(() => {
        const allNow = q.schedule.every((st) => st.due <= todayCairo());
        if (allNow) return `<div class="kv" style="padding:5px 0"><span>كل المبلغ مستحق مع الحجز<div class="tiny muted">${fmtDate(todayCairo())}</div></span><b>${money(q.rent)}</b></div>`;
        return q.schedule.map((st) => `<div class="kv" style="padding:5px 0"><span>${esc(st.label)}<div class="tiny muted">${fmtDate(st.due)}${st.due <= todayCairo() ? ' — مستحق مع الحجز' : ''}</div></span><b>${money(st.amount)}</b></div>`).join('');
      })()}
    </div>

    <div class="note info small" style="margin-top:10px">
      جدية الحجز = قيمة الليلة الأولى شاملة نصيبها من المصاريف الإدارية. المصاريف الإدارية ١٠٪ من إجمالي قيمة الإقامة، ولا تُسترد.
      جدية الحجز بتفضل محتجزة، ومش بتتحول للمالك غير بعد ما تأكد استلام العقار في التطبيق.
    </div>

    <a class="btn ghost sm block" style="margin-top:10px" href="#/policy">اقرأ سياسة الحجز والإلغاء</a>

    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn" style="flex:1.5" id="toSign">التالي: التوقيع</button>
    </div>`;

  const signHtml = () => `
    ${sheetHead('التوقيع الإلكتروني', 'اقرأ الإقرار كامل ووافق عليه قبل الدفع')}
    <div class="card pad flat" style="font-size:13.5px;line-height:1.9">
      أُقر أنا <b>${esc(u.name)}</b> بأنني حجزت <b>${esc(p.title)}</b> من ${fmtDate(from)} إلى ${fmtDate(to)}
      (${nightsWord(q.nights)})، وأن المطلوب دفعه الآن <b>${money(q.total)}</b>. جدية حجز الليلة الأولى <b>${money(q.deposit)}</b>. إجمالي الحجز <b>${money(q.rent)}</b> (إيجار <b>${money(q.base)}</b> + مصاريف إدارية ١٠٪ <b>${money(q.fee)}</b>).
      <div class="hr"></div>
      <b>أقر بأن جدية الحجز تساوي قيمة الليلة الأولى من الإيجار، وأنها تُحوَّل لصاحب الشاليه كتعويض في حال إلغائي الحجز.</b>
      <div style="height:8px"></div>
      <b>وأقر بأن ١٠٪ من قيمة الحجز مصاريف إدارية للتطبيق، غير قابلة للاسترداد في أي حال من الأحوال.</b>
    </div>

    <label class="field" style="margin-top:12px"><span>الاسم بالكامل (زي البطاقة)</span>
      <input id="sigName" value="${esc(u.name)}" placeholder="اكتب اسمك">
    </label>

    <div class="field"><span>ارسم توقيعك (اختياري)</span>
      <canvas id="sigPad" class="sigpad"></canvas>
      <div class="sigline"><span>توقيع المستأجر</span><span>${fmtDate(today())}</span></div>
    </div>
    <label class="check" style="margin-top:6px">
      <input type="checkbox" id="sigAgree">
      <span><b>موافق على شروط سداد جدية الحجز</b> — النص كامل فوق في نفس الشاشة.</span>
    </label>

    <div class="note warn tiny" style="margin-top:10px">
      ده سجل قبول إلكتروني بالاسم والوقت داخل التطبيق، وليس توقيعًا موثقًا قانونيًا (زي توقيع مصر الرقمية).
    </div>

    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" id="backReview">رجوع</button>
      <button class="btn" style="flex:1.5" id="toPay" disabled>أوقع وادفع ${money(q.total)}</button>
    </div>`;

  openSheet(reviewHtml(), {
    onMount: (root) => {
      root.querySelector('#toSign').addEventListener('click', () => {
        root.querySelector('.sheet-in').innerHTML = signHtml();
        const cv = root.querySelector('#sigPad');
        initSigPad(cv);
        root.querySelector('#backReview').addEventListener('click', () => {
          root.querySelector('.sheet-in').innerHTML = reviewHtml();
          root.querySelector('#toSign').addEventListener('click', () => openAgain(root));
        });
        const agree = root.querySelector('#sigAgree');
        const payBtn = root.querySelector('#toPay');
        const syncPay = () => { payBtn.disabled = !agree.checked; };
        agree.addEventListener('change', syncPay); syncPay();
        root.querySelector('#toPay').addEventListener('click', () => {
          const name = root.querySelector('#sigName').value.trim();
          const agreed = root.querySelector('#sigAgree').checked;
          if (name.length < 3) { toast('اكتب اسمك بالكامل'); return; }
          if (!agreed) { toast('لازم توافق على شرط عدم الاسترداد'); return; }
          const sig = { name, at: new Date().toISOString(), ref: 'SIG-' + Math.random().toString(36).slice(2, 8).toUpperCase() };
          closeSheet();
          if (typeof saveCart === 'function') saveCart(p, from, to, q);
          const it = payIntent({ kind: 'deposit', amount: q.total, label: 'جدية حجز + مصاريف إدارية — ' + p.title });
          checkoutSheet({ intent: it, onDone: () => createBooking(p, from, to, q, sig, it) });
        });
      });
    }
  });
};

function openAgain(root) {
  // بعد الرجوع من التوقيع للمراجعة: أعد فتح خطوة التوقيع
  const btn = document.querySelector('[data-act="start-booking"]');
  if (btn) btn.click();
}

function initSigPad(canvas) {
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.scale(dpr, dpr);
  ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0d5560';
  let drawing = false;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (e) => { drawing = true; const p2 = pos(e); ctx.beginPath(); ctx.moveTo(p2.x, p2.y); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drawing) return; const p2 = pos(e); ctx.lineTo(p2.x, p2.y); ctx.stroke(); });
  canvas.addEventListener('pointerup', () => { drawing = false; });
  canvas.addEventListener('pointerleave', () => { drawing = false; });
}

async function createBooking(p, from, to, q, sig, it) {
  const u = me();
  let b = null;
  try {
    const res = await apiReq('POST', '/api/bookings', {
      propertyId: p.id, checkIn: from, checkOut: to,
      base: q.base, fee: q.fee, rent: q.rent, deposit: q.deposit, guarantee: q.guarantee,
      schedule: q.schedule, summer: q.summer, sig: sig
    });
    b = res.booking;
  } catch (e) {
    toast(e.message || 'تعذر إتمام الحجز');
    if (e.status === 409 || e.status === 400) { await apiSync(); render(); }
    return;
  }
  it.bookingId = b.id;
  const code = b.code;
  DB.bookings.unshift(b);
  saveDB();
  if (typeof clearCart === 'function') clearCart();

  openSheet(`<div class="center" style="padding:8px 0 4px">
      <div style="width:70px;height:70px;border-radius:50%;background:var(--ok-soft);display:grid;place-items:center;margin:0 auto 10px;color:var(--ok)">
        <span style="width:34px;height:34px;display:block">${I.check}</span>
      </div>
      <h3 style="font-size:18px">تم إرسال طلب الحجز</h3>
      <p class="small muted">رقم الحجز <b>${esc(code)}</b></p>
    </div>
    <div class="card pad flat" style="margin-top:10px">
      <div class="kv"><span>جدية الحجز (محتجزة)</span><b>${money(q.deposit)}</b></div>
      <div class="kv"><span>الحالة</span><b>بانتظار تأكيد المالك</b></div>
      <div class="kv"><span>توقيع إلكتروني</span><b dir="ltr">${esc(sig.ref)}</b></div>
    </div>
    <div class="note info small" style="margin-top:10px">
      المالك استلم إشعار بالحجز وبأن جدية الحجز مضمونة له. لما يؤكد ويدفع ضمانه، الحجز يبقى مؤكد نهائيًا.
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">تمام</button>
      <button class="btn" style="flex:1.4" id="goBookings">شوف حجزي</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#goBookings').addEventListener('click', () => { closeSheet(); go('#/bookings'); render(); });
    }
  });
}

/* ---------- تفاصيل الحجز ---------- */
/* ---------- جدول السداد بنصيب المالك: نفس المواعيد، أرقام الإيجار بس ---------- */
const OWNER_STEP_LABEL = { dep: 'جدية الحجز — ليلة واحدة', m1: 'الدفعة الأولى', m2: 'الدفعة الثانية (الباقي)', full: 'سداد كامل قيمة الحجز' };
function ownerSchedule(b) {
  const total = Number(b.total || 0);
  const rent = Number(b.base != null ? b.base : (Number(b.rent || 0) - Number(b.fee || 0))) || 0;
  const steps = b.schedule || [];
  if (!steps.length || !total || !rent) return [];
  const ratio = rent / total;
  let acc = 0;
  return steps.map((st, i) => {
    const amt = i === steps.length - 1 ? Math.round(rent - acc) : Math.round(Number(st.amount || 0) * ratio);
    acc += amt;
    return { key: st.key, label: OWNER_STEP_LABEL[st.key] || st.label, due: st.due, amount: amt, paid: stepStatus(b, st) === 'paid' };
  });
}

const payKindLabel = (k) => (k === 'deposit' ? 'جدية الحجز' : k === 'guarantee' ? 'الضمان'
  : k === 'fee' ? 'مصاريف إدارية ١٠٪' : k === 'refund' ? 'مبلغ مرتجع' : 'دفعة');

/* ---------- ملخص الإلغاء: اللي رجع، اللي اتحوّل، واللي اتخصم ---------- */
function cancelSummaryCard(b, asOwner) {
  const sum = (kind, st) => (b.pays || [])
    .filter((x) => x.kind === kind && (!st || st.indexOf(x.status) > -1))
    .reduce((s, x) => s + (x.amount || 0), 0);
  const toOwner = sum('deposit', ['forfeited']);
  const appKeeps = sum('fee', ['kept']);
  const refund = sum('refund', ['refunded']);
  const guarReturned = sum('guarantee', ['returned']);
  const paid = toOwner + appKeeps + refund;
  const key = b.cancelPolicy || '';
  const why = key === 'free' ? 'إلغاء مجاني — بند ١'
    : key === 'late' ? 'إلغاء متأخر — بند ٢'
      : key === 'force' ? 'ظروف قاهرة — بند ٥'
        : b.state === 'cancelled_owner' ? 'إلغاء من المالك — بند ٦'
          : b.state === 'cancelled_timeout' ? 'إلغاء لعدم تأكيد المالك'
            : 'الحجز ملغي';
  const rows = asOwner
    ? `<div class="kv"><span>تعويض اتحوّل لك من جدية الحجز</span><b>${money(toOwner)}</b></div>
       <div class="kv"><span>ضمانك</span><b>${money(guarReturned)}</b></div>`
    : `<div class="kv"><span>المدفوع منك</span><b>${money(paid)}</b></div>
       <div class="kv"><span>يرجع لك</span><b>${money(refund)}</b></div>
       <div class="kv"><span>اتحوّل للمالك تعويض</span><b>${money(toOwner)}</b></div>
       <div class="kv"><span>مصاريف إدارية ١٠٪ غير مستردة</span><b>${money(appKeeps)}</b></div>`;
  return `<div class="card pad flat" style="margin-top:10px">
      <div class="row between" style="align-items:baseline">
        <div class="small" style="font-weight:800">ملخص الإلغاء</div>
        <span class="badge muted" style="font-size:10px;padding:2px 7px">${esc(why)}</span>
      </div>
      ${rows}
      <div class="tiny muted" style="margin-top:6px">${asOwner
        ? 'الأرقام دي نصيبك انت بس.'
        : 'الحجز ملغي، والأرقام دي تسوية الإلغاء النهائية.'}</div>
    </div>`;
}

ACTIONS['booking-details'] = function (t, d) {
  const b = booking(d.id);
  if (!b) return;
  const p = prop(b.propertyId);
  const st = stateOfBooking(b);
  const tenant = user(b.tenantId), owner = user(b.ownerId);
  const meNow = me();
  const asOwner = !!(meNow && meNow.role === 'owner' && b.ownerId === meNow.id);
  openSheet(`
    ${sheetHead('تفاصيل الحجز ' + b.code, p.title + ' · ' + locName(p.location))}
    <div class="row between" style="margin-bottom:10px">
      <span class="badge ${st.tone}">${esc(st.label)}</span>
      <span class="tiny muted">${fmtTime(b.createdAt)}</span>
    </div>

    <div class="card pad flat">
      <div class="kv"><span>الوصول</span><b>${fmtDate(b.checkIn)}</b></div>
      <div class="kv"><span>الخروج</span><b>${fmtDate(b.checkOut)}</b></div>
      <div class="kv"><span>المدة</span><b>${nightsWord(b.nights)}</b></div>
      <div class="kv"><span>المستأجر</span><b>${esc(tenant.name)}</b></div>
      <div class="kv"><span>المالك</span><b>${esc(owner.name)}</b></div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      ${asOwner ? `
      <div class="kv"><span>إيجارك من الحجز (${nightsWord(b.nights)})</span><b>${money(b.base != null ? b.base : b.rent - b.fee)}</b></div>
      <div class="kv"><span>الليلة الأولى مضمونة لك</span><b>${money(b.nightly || 0)}</b></div>
      <div class="kv"><span>ضمانك (قيمة يوم)</span><b>${money(b.guarantee)}</b></div>
      <div class="hr"></div>
      ${b.pays.filter((x) => x.kind === 'guarantee').map((x) => `<div class="kv"><span>ضمانك — ${esc(payLabel(x.status))}</span><b>${money(x.amount)}</b></div>`).join('') || '<div class="tiny muted">ضمانك لسه ما اتدفعش — بيتدفع وقت تأكيد الحجز.</div>'}` : `
      <div class="kv"><span>إيجار ${nightsWord(b.nights)}</span><b>${money(b.base != null ? b.base : b.rent - b.fee)}</b></div>
      <div class="kv"><span>مصاريف إدارية ١٠٪</span><b>${money(b.fee)}</b></div>
      <div class="kv"><span>إجمالي الحجز</span><b>${money(b.total)}</b></div>
      <div class="kv"><span>جدية الحجز (ليلة + ١٠٪)</span><b>${money(b.deposit)}</b></div>
      <div class="kv"><span>ضمان المالك (قيمة يوم)</span><b>${money(b.guarantee)}</b></div>
      <div class="hr"></div>
      ${b.pays.map((x) => `<div class="kv"><span>${esc(payKindLabel(x.kind))} — ${esc(payLabel(x.status))}</span><b>${money(x.amount)}</b></div>`).join('')}`}
    </div>

    ${['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined', 'cancelled_late_payment'].indexOf(b.state) > -1 ? cancelSummaryCard(b, asOwner) : ''}

    ${asOwner && ownerSchedule(b).length ? `
    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:4px">جدول السداد — نصيبك</div>
      ${ownerSchedule(b).map((st) => `<div class="kv"><span>${esc(st.label)}<span class="tiny muted"> · ${fmtDate(st.due)}</span></span><b>${money(st.amount)} ${st.paid ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">اتسدد</span>' : '<span class="badge muted" style="font-size:10px;padding:2px 6px">لسه</span>'}</b></div>`).join('')}
      <div class="hr"></div>
      <div class="kv"><span>إجمالي نصيبك من الحجز</span><b>${money(b.base != null ? b.base : b.rent - b.fee)}</b></div>
      <div class="tiny muted" style="margin-top:6px">نفس مواعيد جدول المستأجر، والأرقام دي نصيبك انت بس — إيجار الليالي من غير أي مصاريف أو عمولة.</div>
    </div>` : ''}

    <div class="card pad flat" style="margin-top:10px">
      <div class="row between">
        <div class="small" style="font-weight:800">المحادثة</div>
        <a class="btn ghost sm" href="#/chat/${b.id}">${chatUnlocked(b) ? 'افتح المحادثة' : '🔒 المحادثة'}</a>
      </div>
      <div class="tiny muted" style="margin-top:5px">${esc(chatRuleText(b, asOwner))}</div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:4px">التوقيع الإلكتروني</div>
      <div class="tiny muted">${esc(b.sig.name)} · ${fmtTime(b.sig.at)} · <span dir="ltr">${esc(b.sig.ref)}</span></div>
      <div class="tiny muted" style="margin-top:2px">إقرار بقيمة جدية الحجز وشرط عدم الاسترداد.</div>
    </div>

    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:2px">سجل الحجز</div>
      <ul class="tl">${b.log.map((l) => `<li>${esc(l.text)}<span class="t">${fmtTime(l.at)}</span></li>`).join('')}</ul>
    </div>
  `);
};

/* ---------- إجراءات المالك ---------- */
ACTIONS['owner-confirm'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  openSheet(`
    ${sheetHead('تأكيد الحجز ودفع الضمان', b.code)}
    <div class="card pad flat">
      <div class="kv"><span>العقار</span><b>${esc(p.title)}</b></div>
      <div class="kv"><span>التواريخ</span><b>${fmtDateShort(b.checkIn)} ${dateArrow()} ${fmtDateShort(b.checkOut)}</b></div>
      <div class="kv"><span>جدية المستأجر (محتجزة ومضمونة لك)</span><b>${money(b.deposit)}</b></div>
      <div class="kv total"><span>ضمان المالك المطلوب الآن</span><b>${money(b.guarantee)}</b></div>
    </div>
    <div class="note warn small" style="margin-top:10px">
      <div>الضمان بيُحتجز ومش بيرجع لك غير بعد ما المستأجر يأكد استلام العقار بنفس الحالة المذكورة في الإعلان. ولو تراجعت عن التسليم او لغيت الحجز، بيتخصم الضمان تعويضًا للمستأجر ويحول له.</div>
      <div style="margin-top:6px">وتأكيدك الحجز وسدادك الضمان يعتبر اقرار منك بالموافقة على هذا الشرط.</div>
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">إلغاء</button>
      <button class="btn" style="flex:1.4" id="ownerPay">ادفع الضمان وأكد</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#ownerPay').addEventListener('click', () => {
        closeSheet();
        const it = payIntent({ bookingId: b.id, kind: 'guarantee', amount: b.guarantee, label: 'ضمان مالك — ' + p.title });
        checkoutSheet({
          intent: it,
          onDone: () => {
            b.state = 'confirmed';
            b.pays.push({ kind: 'guarantee', amount: b.guarantee, status: 'held', ref: it.id, intentId: it.id, at: new Date().toISOString() });
            unlockUnit(b.propertyId);
            b.log.push({ at: new Date().toISOString(), text: 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).' });
            pushNotif(b.tenantId, `تم تأكيد حجزك ${b.code} على «${p.title}». جديتك محتجزة، والمالك دفع ضمانه.`);
            pushBooking(b); saveDB();
            toast('تم تأكيد الحجز');
            render();
          }
        });
      });
    }
  });
};

ACTIONS['owner-decline'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  openSheet(`
    ${sheetHead('رفض الحجز', b.code)}
    <p class="small">لو رفضت الحجز قبل التأكيد، جدية المستأجر بترجع له كاملة، ومفيش تعويض لأنه لسه مفيش ضمان مدفوع منك.</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn danger" style="flex:1.2" id="doDecline">ارفض وأرجع جدية الحجز</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doDecline').addEventListener('click', () => {
        b.state = 'declined';
        b.pays.forEach((x) => { if (x.kind === 'deposit') x.status = 'refunded'; });
        b.log.push({ at: new Date().toISOString(), text: 'رفض المالك الحجز: تم رد جدية الحجز كاملة للمستأجر.' });
        pushNotif(b.tenantId, `رفض المالك حجزك ${b.code} على «${p.title}». جديتك (${money(b.deposit)}) هترجع لك كاملة.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم رفض الحجز ورد جدية الحجز'); render();
      });
    }
  });
};

ACTIONS['owner-cancel'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  /* نفس حساب الإلغاء المستخدم في كل التطبيق — مفيش رقم محسوب بإيد هنا */
  const oc = cancelOutcome(b, { ownerCancel: true });
  openSheet(`
    ${sheetHead('إلغاء من المالك', b.code)}
    <div class="note danger small">
      إلغاء الحجز بعد التأكيد معناه إن المستأجر مش هستلم العقار. حسب قواعد التطبيق:
      <br>• يترد له كل اللي دفعه ما عدا ١٠٪ من الإيجار (${money(oc.fee)} من أصل ${money(oc.paid)} مدفوعة): <b>${money(oc.refund)}</b>.
      <br>• ويتعوّض ليلة واحدة من ضمان المالك: <b>${money(oc.compensation)}</b>.
      <br>• الوحدة تتقفل من العرض لحد ما تغطّي النقص في ضمانها.
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn danger" style="flex:1.2" id="doCancel">ألغِ واعوّض المستأجر</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doCancel').addEventListener('click', () => {
        b.state = 'cancelled_owner';
        b.pays.forEach((x) => {
          if (x.kind === 'deposit') x.status = 'refunded';
          if (x.kind === 'guarantee') x.status = 'deducted';
        });
        b.log.push({ at: new Date().toISOString(), text: 'ألغى المالك الحجز: يُرد للمستأجر ' + money(oc.refund) + ' (ما عدا المصاريف الإدارية)، ويتعوّض ' + money(oc.compensation) + ' من ضمان المالك.' });
        pushNotif(b.tenantId, `ألغى المالك حجزك ${b.code} على «${p.title}». هيرجع لك ${money(oc.refund)} + تعويض ${money(oc.compensation)} من ضمان المالك.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم الإلغاء ورد المبلغ والتعويض'); render();
      });
    }
  });
};

ACTIONS['owner-handover'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  openSheet(`
    ${sheetHead('تأكيد تسليم العقار', b.code)}
    <p class="small">بعد ما تسلّم العقار للمستأجر، اضغط تأكيد. المستأجر هيوصله إشعار يطلب منه تأكيد الاستلام، وبعدها بس تتحوّل لك جدية الحجز.</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn" style="flex:1.2" id="doHandover">أكد التسليم</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doHandover').addEventListener('click', () => {
        b.state = 'handed_over';
        b.log.push({ at: new Date().toISOString(), text: 'أبلغ المالك بتسليم العقار للمستأجر.' });
        pushNotif(b.tenantId, `المالك أبلغ بتسليم «${p.title}» لحجزك ${b.code}. أكد الاستلام في التطبيق عشان جدية الحجز تتحول له.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم تسجيل التسليم'); render();
      });
    }
  });
};

/* ---------- إجراءات المستأجر ---------- */
/* ---------- إلغاء المستأجر: الأرقام بتتحسب من سياسة الحجز ---------- */
ACTIONS['tenant-cancel'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  let kind = 'normal';

  const numRows = (k) => {
    const o = cancelOutcome(b, { forceMajeure: k === 'force' });
    const sign = (v, tone, sg) => amt(v, sg === '+' ? 'in' : 'out', tone);
    return `
      <div class="kv" style="padding-top:0"><span>المدفوع منك حتى الآن (جدية + مصاريف)</span><b>${money(o.paid)}</b></div>
      <div class="kv"><span>يُرد لك</span>${sign(o.refund, 'var(--m-in)', '+')}</div>
      <div class="kv"><span>يُخصم ويُحوّل للمالك</span>${sign(o.toOwner, 'var(--m-out)', '−')}</div>
      <div class="kv"><span>مصاريف إدارية تبقى للتطبيق — لا تُرد</span>${sign(o.appKeeps, 'var(--m-out)', '−')}</div>
      <div class="hr"></div>
      <div class="tiny"><b>مين بياخد إيه:</b> أنت ${money(o.refund)} · المالك ${money(o.toOwner)} · التطبيق ${money(o.appKeeps)}</div>
      <div class="tiny muted" style="margin-top:2px">${money(o.paid)} = ${money(o.refund)} + ${money(o.toOwner)} + ${money(o.appKeeps)}</div>
      ${k !== 'force' && o.refund === 0 ? `<div class="tiny muted" style="margin-top:6px">مفيش باقي مدفوع في الحجز ده، فمفيش مبلغ هيرجع لك. المدفوع كله = جدية الليلة الأولى + المصاريف الإدارية.</div>` : ''}`;
  };

  const clauseHtml = (k) => {
    if (k === 'force') {
      return `<div class="note warn small"><b>بند ٥ — الظروف القاهرة</b>
        <span class="badge warn" style="font-size:10px;padding:2px 7px">${esc(CONFIG.POLICY.FORCE_MAJEURE_STATUS)}</span><br>
        رجوع كامل ١٠٠٪ (جدية الحجز + المصاريف الإدارية). الطلب بيتبعت للمالك يراجعه، والمبلغ ما بيرجعش غير بعد موافقته.</div>`;
    }
    const o = cancelOutcome(b);
    return `<div class="note ${o.free ? 'ok' : 'warn'} small"><b>${esc(o.title)} — بند ${toAr(o.clause)}</b><br>${esc(cancelClauseText(b))}</div>`;
  };

  openSheet(`
    ${sheetHead('إلغاء الحجز', b.code)}
    <div id="cclause">${clauseHtml(kind)}</div>
    <div class="seg" id="cKind" style="margin:10px 0">
      <button class="on" data-k="normal">إلغاء عادي</button>
      <button data-k="force">ظروف قاهرة</button>
    </div>
    <div class="card pad flat" id="cNums">${numRows(kind)}</div>
    <div class="tiny muted" style="margin-top:8px">الحساب ${cairoStamp(new Date().toISOString())} · <a href="#/policy">سياسة الحجز والإلغاء</a></div>
    <label class="check" style="margin-top:10px">
      <input type="checkbox" id="cAgree"><span>فاهم المبالغ اللي فوق، وموافق على الإلغاء.</span>
    </label>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn danger" style="flex:1.4" id="doTCancel">تأكيد الإلغاء</button>
    </div>`, {
    onMount: (root) => {
      const seg = root.querySelector('#cKind');
      seg.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-k]');
        if (!btn) return;
        kind = btn.dataset.k;
        $$('#cKind button', root).forEach((x) => x.classList.toggle('on', x === btn));
        root.querySelector('#cclause').innerHTML = clauseHtml(kind);
        root.querySelector('#cNums').innerHTML = numRows(kind);
        root.querySelector('#doTCancel').textContent = kind === 'force' ? 'ابعت الطلب للمالك' : 'تأكيد الإلغاء';
      });

      root.querySelector('#doTCancel').addEventListener('click', () => {
        if (!root.querySelector('#cAgree').checked) { toast('فعّل الإقرار الأول'); return; }
        const now = new Date().toISOString();
        b.log = b.log || [];

        if (kind === 'force') {
          const paid = tenantPaid(b);
          b.cancelRequest = { kind: 'force_majeure', at: now, by: me().id, status: 'pending' };
          b.log.push({ at: now, text: 'طلب المستأجر إلغاء بظروف قاهرة — بانتظار قرار المالك (رجوع كامل ١٠٠٪ لو اتوافق).' });
          pushNotif(b.ownerId, `طلب إلغاء بظروف قاهرة على حجز ${b.code} — «${p.title}». لو وافقت، يرجع للمستأجر المبلغ كامل ${money(paid)}.`);
          pushBooking(b); saveDB(); closeSheet(); toast('تم إرسال الطلب للمالك'); render();
          return;
        }

        const o = cancelOutcome(b);
        b.state = 'cancelled_tenant';
        b.cancelPolicy = o.key;
        b.cancelledAt = now;
        settleCancellation(b, o, now);
        b.log.push({ at: now, text: 'ألغى المستأجر الحجز (' + o.title + '): يُرد له ' + money(o.refund) + '، وللمالك ' + money(o.toOwner) + '، وللتطبيق ' + money(o.appKeeps) + '.' });
        saveDB(); closeSheet();
        toast('تم إلغاء الحجز — هيرجع لك ' + money(o.refund));
        render();
        /* السيرفر بيسجّل الحجز ويبعت تنبيه واحد للمالك وتنبيه واحد للمستأجر،
           وبعدها بنزامن عشان التنبيهات تظهر في شاشة التنبيهات على الجهازين. */
        if (typeof pushBookingNow === 'function') {
          pushBookingNow(b).then(() => (typeof apiSync === 'function' ? apiSync() : null)).then(() => render()).catch(() => {});
        } else { pushBooking(b); }
      });
    }
  });
};

/* ---------- المالك: قرار في طلب الإلغاء بظروف قاهرة ---------- */
ACTIONS['owner-approve-cancel'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  const paid = tenantPaid(b);
  openSheet(`
    ${sheetHead('قبول طلب الإلغاء', b.code)}
    <div class="note warn small">
      قبول الطلب معناه <b>رجوع كامل ١٠٠٪</b> للمستأجر:
      <div class="kv"><span>جدية الحجز</span><b>${money(b.deposit)}</b></div>
      <div class="kv"><span>المصاريف الإدارية</span><b>${money(b.fee)}</b></div>
      <div class="kv total"><span>الإجمالي اللي هيرجع له</span><b>${amt(paid, 'in')}</b></div>
      المبلغ ده مش هيتحوّل لك، والوحدة ترجع متاحة للحجز.
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn" style="flex:1.4" id="doApprove">موافقة ورد ${money(paid)}</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doApprove').addEventListener('click', () => {
        const now = new Date().toISOString();
        b.state = 'cancelled_tenant';
        b.cancelPolicy = 'force';
        b.cancelledAt = now;
        (b.pays || []).forEach((x) => {
          if (x.kind === 'deposit' || x.kind === 'fee') x.status = 'refunded';
          if (x.kind === 'guarantee') x.status = 'returned';
        });
        b.log = b.log || [];
        b.log.push({ at: now, text: 'وافق المالك على طلب الإلغاء بظروف قاهرة: رجوع كامل ' + money(paid) + ' (جدية الحجز + المصاريف الإدارية).' });
        delete b.cancelRequest;
        pushNotif(b.tenantId, `وافق المالك على طلب إلغاء حجزك ${b.code} بظروف قاهرة. هيرجع لك المبلغ كامل ${money(paid)} (جدية الحجز + المصاريف الإدارية).`);
        pushBooking(b); saveDB(); closeSheet(); toast('تمت الموافقة ورد المبلغ كامل'); render();
      });
    }
  });
};

ACTIONS['owner-reject-cancel'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  openSheet(`
    ${sheetHead('رفض طلب الإلغاء', b.code)}
    <div class="note danger small">رفض الطلب معناه إن الحجز فاضل زي ما هو، والمستأجر يقدر يلغي إلغاء عادي بقواعد السياسة (جدية الليلة الأولى تتحوّل لك بعد ميعاد الإلغاء المجاني).</div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
      <button class="btn danger" style="flex:1.3" id="doReject">رفض الطلب</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doReject').addEventListener('click', () => {
        const now = new Date().toISOString();
        b.log = b.log || [];
        b.log.push({ at: now, text: 'رفض المالك طلب الإلغاء بظروف قاهرة. الحجز زي ما هو.' });
        delete b.cancelRequest;
        pushNotif(b.tenantId, `المالك رفض طلب إلغاء حجزك ${b.code} بظروف قاهرة. الحجز زي ما هو، وتقدر تلغي إلغاء عادي من «حجوزاتي» بقواعد السياسة.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم رفض الطلب'); render();
      });
    }
  });
};

ACTIONS['tenant-received'] = function (t, d) {
  const b = booking(d.id);
  const p = prop(b.propertyId);
  openSheet(`
    ${sheetHead('تأكيد استلام العقار', b.code)}
    <p class="small">بتأكيدك للاستلام: جدية الحجز تتحوّل للمالك كجزء من الإيجار، وضمانه يترجع له. الإجراء ده نهائي.</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" id="notReceived">لم أستلم / غير مطابق</button>
      <button class="btn" style="flex:1.2" id="doReceived">أكدت الاستلام</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#doReceived').addEventListener('click', () => {
        b.state = 'completed';
        b.pays.forEach((x) => {
          if (x.kind === 'deposit') x.status = 'released';
          if (x.kind === 'guarantee') x.status = 'returned';
        });
        b.log.push({ at: new Date().toISOString(), text: 'أكد المستأجر الاستلام: تم تحويل جدية الحجز للمالك وإرجاع ضمانه.' });
        pushNotif(b.ownerId, `أكد المستأجر استلام «${p.title}» (${b.code}). تم تحويل جدية الحجز ${money(b.deposit)} لك وإرجاع ضمانك.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم تأكيد الاستلام'); render();
      });
      root.querySelector('#notReceived').addEventListener('click', () => {
        b.state = 'cancelled_owner';
        b.pays.forEach((x) => {
          if (x.kind === 'deposit') x.status = 'refunded';
          if (x.kind === 'guarantee') x.status = 'deducted';
        });
        b.log.push({ at: new Date().toISOString(), text: 'أبلغ المستأجر بعدم الاستلام: تم رد جدية الحجز كاملة + تعويض من ضمان المالك.' });
        pushNotif(b.ownerId, `أبلغ المستأجر بعدم استلام «${p.title}» (${b.code}). تم رد جدية ${money(b.deposit)} له وتعويضه ${money(b.guarantee)} من ضمانك.`);
        pushBooking(b); saveDB(); closeSheet(); toast('تم تسجيل عدم الاستلام'); render();
      });
    }
  });
};

/* ---------- حفظ عقار جديد ---------- */
ACTIONS['save-property'] = async function () {
  const u = me();
  if (!u) { go('#/login'); return; }
  if (u.role !== 'owner') { toast('سجّل دخول كمالك الأول'); return; }
  const v = (id) => (document.getElementById(id) || {}).value || '';
  const title = v('npTitle').trim();
  const area = Number(v('npArea')) || 0;
  const dist = Number(v('npDist')) || 0;
  const price = Number(v('npPrice')) || 0;
  const nid = v('npNid').trim();
  const insta = v('npInsta').trim();
  const mode = document.querySelector('#npMode button.on').dataset.mode;
  const scenes = $$('.npScene:checked').map((x) => x.value);
  const amenities = $$('.npAmen:checked').map((x) => x.value);

  if (title.length < 3) { toast('اكتب اسم العقار'); return; }
  if (area < 30) { toast('اكتب مساحة صحيحة'); return; }
  if (price < 200) { toast('اكتب سعر ليلة صحيح'); return; }
  if (nid.length !== 14) { toast('الرقم القومي لازم ١٤ رقم'); return; }
  if (!insta) { toast('اكتب رقم إنستاباي للتحويل'); return; }
  if (scenes.length < 1) { toast('اختار صورة واحدة على الأقل'); return; }

  const p = {
    id: uid('p'), ownerId: u.id, title,
    location: v('npCity'), area, distance: dist, nightly: price,
    bedrooms: Number(v('npBeds')) || 1, bathrooms: Number(v('npBaths')) || 1, guests: Number(v('npGuests')) || 2,
    scenes: scenes.length >= 3 ? scenes.slice(0, 3) : scenes.concat(['beach', 'sunset']).slice(0, 3),
    amenities: amenities.length ? amenities : ['تكييف'],
    mode,
    minNights: mode === 'weeks' ? 7 : (Number(v('npMin')) || 1),
    maxNights: mode === 'weeks' ? (Number(v('npWeeks')) || 4) * 7 : 0,
    weekStart: Number(v('npWeek')) || 5,
    maxWeeks: mode === 'weeks' ? (Number(v('npWeeks')) || 4) : 0,
    desc: 'عقار مسجّل من التطبيق. الصور توضيحية، وتُستبدل بصور العقار الحقيقية بعد ربط الخادم.',
    rating: 4.5, reviews: 0, active: true
  };
  try {
    const res = await apiReq('POST', '/api/properties', { property: p });
    const saved = res.property;
    DB.properties.unshift(saved);
    await apiSync();
    toast('تم حفظ العقار');
    go('#/property/' + saved.id);
    render();
  } catch (e) {
    toast(e.message || 'تعذر حفظ العقار');
  }
};


/* ---------- طلب فحص العقار (خدمة مدفوعة) ---------- */
ACTIONS['request-inspection'] = function (t, d) {
  const p = prop(d.id);
  if (!p) return;
  const u = me();
  if (!u || u.id !== p.ownerId) { toast('الفحص بيتطلب من مالك العقار'); return; }
  let r = inspFor(p.id);
  const fee = CONFIG.INSPECTION_FEE_EGP;

  const goPay = (req) => {
    const it = payIntent({ kind: 'inspection', amount: req.fee, label: 'رسوم فحص — ' + p.title });
    checkoutSheet({
      intent: it,
      onDone: () => {
        req.status = 'paid';
        req.paidAt = new Date().toISOString();
        req.intentId = it.id;
        req.inspector = 'طارق منصور';
        saveDB();
        pushNotif('u-admin', `طلب فحص مدفوع: «${p.title}» — ${money(req.fee)}. مطلوب زيارة المفتش.`);
        toast('تم دفع رسوم الفحص، المفتش هيتواصل معاك');
        render();
      }
    });
  };

  if (r && r.status === 'unpaid') { goPay(r); return; }

  openSheet(`${sheetHead('طلب فحص العقار', p.title)}
    <div class="card pad flat">
      <div class="kv"><span>رسوم الفحص</span><b>${money(fee)}</b></div>
      <div class="kv"><span>تُدفع من</span><b>المالك</b></div>
      <div class="kv"><span>طريقة الدفع</span><b>عبر بوابة الدفع (محاكاة)</b></div>
    </div>
    <div class="note info small" style="margin-top:10px">
      الفحص اختياري: عقارك بيظهر ويتحجز عادي من غيره. لو حبيت تزوّد ثقة المستأجرين، بعد دفع الرسوم يتم تعيين مفتش،
      وبعد زيارة العقار وتسجيلها تتفعّل شارة <b>«${esc(CONFIG.VERIFICATION.BADGE_TEXT)}»</b> على الإعلان.
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">إلغاء</button>
      <button class="btn" style="flex:1.4" id="payInsp">ادفع ${money(fee)} واطلب الفحص</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#payInsp').addEventListener('click', () => {
        const req = r && r.status !== 'completed' && r.status !== 'failed' ? r : {
          id: uid('ins'), propertyId: p.id, ownerId: p.ownerId, status: 'unpaid', fee,
          intentId: null, inspector: '', requestedAt: new Date().toISOString(), paidAt: null, visitAt: null, notes: ''
        };
        if (DB.inspections.indexOf(req) === -1) DB.inspections.unshift(req);
        saveDB();
        closeSheet();
        goPay(req);
      });
    }
  });
};

/* ---------- سداد مرحلة من جدول السداد ---------- */
ACTIONS['pay-step'] = function (t, d) {
  const b = booking(d.id);
  if (!b) return;
  const left = Math.max(0, Number(b.total || 0) - paidAmount(b));
  if (left < 1) { toast('الحجز مسدد بالكامل'); return; }
  const unpaid = (b.schedule || []).filter((x) => stepStatus(b, x) !== 'paid');
  const today = todayCairo();
  const rowHtml = (st) => {
    const stt = stepStatus(b, st);
    const early = st.due > today;
    const note = early ? 'آخر ميعاد للسداد: ' + fmtDate(st.due) + ' — تقدر تسدد دلوقتي' : (stt === 'late' ? 'الميعاد فات (' + fmtDate(st.due) + ')' : 'مستحق النهاردة (' + fmtDate(st.due) + ')');
    return `<div class="kv" style="align-items:flex-start;gap:10px">
      <span style="flex:1"><b>${esc(st.label)}</b><div class="tiny muted" style="margin-top:2px">${note}</div></span>
      <b>${money(st.amount)}</b>
      <button class="btn sm" data-act="pay-one" data-id="${b.id}" data-key="${esc(st.key)}">ادفع</button>
    </div>`;
  };
  openSheet(`
    ${sheetHead('سداد الحجز ' + b.code, 'الميعاد آخر يوم للسداد — تقدر تسدد أي مرحلة أو الباقي كله في أي وقت')}
    <div class="card pad flat">
      <div class="kv" style="padding-top:0"><span>المدفوع من إجمالي ${money(b.total)}</span><b>${money(paidAmount(b))}</b></div>
      <div class="kv"><span>الباقي عليك</span><b style="color:var(--m-hold)">${money(left)}</b></div>
    </div>
    <div class="card pad flat" style="margin-top:10px">
      <div class="small" style="font-weight:800;margin-bottom:6px">المراحل المتبقية</div>
      ${unpaid.map(rowHtml).join('') || '<div class="tiny muted">مفيش مراحل متبقية</div>'}
      <div class="hr"></div>
      <button class="btn block" data-act="pay-all" data-id="${b.id}">سدّد الباقي كله — ${money(left)}</button>
      <div class="tiny muted" style="margin-top:6px">السداد المبكر مله أي غرامة، وبيحدّث المدفوع والباقي وجدول السداد على طول.</div>
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">رجوع</button>
    </div>`);
};

function payNow(b, key, all) {
  const stage = all ? null : (b.schedule || []).filter((x) => x.key === key)[0];
  const amount = all ? Math.max(0, Number(b.total || 0) - paidAmount(b)) : Number(stage ? stage.amount : 0);
  if (!amount) { toast('مفيش مبلغ للسداد'); return; }
  const label = all ? ('الباقي بالكامل — ' + b.code) : (stage.label + ' — ' + b.code);
  const it = payIntent({ bookingId: b.id, kind: all ? 'balance' : (key === 'dep' ? 'deposit' : 'balance'), amount: amount, label: label });
  checkoutSheet({ intent: it, onDone: async () => {
    try {
      const res = await apiReq('POST', '/api/bookings/' + encodeURIComponent(b.id) + '/pay', all ? { all: true } : { key: key });
      const i = DB.bookings.findIndex((x) => x.id === b.id);
      if (i > -1 && res && res.booking) DB.bookings[i] = res.booking;
      saveDB();
      toast('تم السداد');
      render();
    } catch (e) {
      toast(e.message || 'تعذر تسجيل السداد');
    }
  }});
}

ACTIONS['pay-one'] = function (t, d) {
  const b = booking(d.id);
  if (!b) return;
  closeSheet();
  payNow(b, d.key, false);
};

ACTIONS['pay-all'] = function (t, d) {
  const b = booking(d.id);
  if (!b) return;
  closeSheet();
  payNow(b, null, true);
};
