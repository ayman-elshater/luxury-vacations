/* ===========================================================
   ساحلي — الشاشات: الحجوزات، لوحة المالك، الحساب، عن النسخة، الدخول
   =========================================================== */

/* ---------- كارت حجز ---------- */
function bookingCard(b, asOwner) {
  const p = prop(b.propertyId);
  const st = stateOfBooking(b);
  const other = user(asOwner ? b.tenantId : b.ownerId);
  return `
  <div class="card pad">
    <div class="row between">
      <span class="badge ${st.tone}" style="max-width:80%;line-height:1.35"><span class="pulse"></span>${esc(st.label)}</span>
      <span class="tiny muted" style="white-space:nowrap">${esc(b.code)}</span>
    </div>
    <div class="row" style="gap:10px;margin-top:10px">
      <div style="width:62px;height:48px;border-radius:10px;overflow:hidden;flex:0 0 auto">${propPhoto(p)}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:800">${esc(p.title)}</div>
        <div class="small muted">${esc(locName(p.location))} · ${fmtDateShort(b.checkIn)} ${dateArrow()} ${fmtDateShort(b.checkOut)} · ${nightsWord(b.nights)}</div>
      </div>
    </div>
    <div class="hr"></div>
    <div class="small" style="display:flex;flex-direction:column;gap:2px">
      <span class="muted">${asOwner ? 'المستأجر' : 'المالك'}: <b style="color:var(--ink)">${esc(other.name)}</b></span>
      ${asOwner
        ? `<span class="muted">${EN_ON() ? 'Your rent from the booking: ' : 'إيجارك من الحجز: '}<b style="color:var(--sea-800)">${money(b.base != null ? b.base : (b.rent || 0) - (b.fee || 0))}</b></span>
           <span class="muted">الليلة الأولى مضمونة لك: <b style="color:var(--m-hold)">${money(b.nightly || 0)}</b></span>`
        : `<span class="muted">المدفوع: <b style="color:var(--sea-800)">${money(paidAmount(b))}</b> من ${money(b.total)}</span>`}
    </div>
    ${(b.schedule && b.schedule.length && !asOwner) ? `
    <div class="sched">
      <div class="sched-h">جدول السداد · ${esc(CONFIG.POLICY.TZ_LABEL)}</div>
      ${b.schedule.map((st) => {
        const s2 = stepStatus(b, st);
        const tone = s2 === 'paid' ? 'ok' : s2 === 'late' ? 'danger' : s2 === 'due' ? 'warn' : 'muted';
        const lab = s2 === 'paid' ? 'مدفوع' : s2 === 'late' ? 'متأخر' : s2 === 'due' ? 'مستحق النهاردة' : 'تقدر تسدد الآن';
        return `<div class="sched-row">
          <div class="sched-l"><b>${esc(st.label)}</b><div class="tiny muted">${s2 === 'wait' ? 'آخر ميعاد للسداد: ' : ''}${fmtDate(st.due)}</div></div>
          <div class="sched-r"><b>${money(st.amount)}</b><span class="badge ${tone}" style="font-size:10px;padding:2px 6px">${lab}</span></div>
        </div>`;
      }).join('')}
    </div>
    ${!fullyPaid(b) && ['awaiting_owner', 'awaiting_guarantee', 'confirmed', 'handed_over'].indexOf(b.state) > -1 ? `<button class="btn sand sm" style="margin-top:8px" data-act="pay-step" data-id="${b.id}">سدّد الآن — الباقي ${money(Math.max(0, b.total - paidAmount(b)))}</button>` : ''}` : ''}
    ${b.state === 'awaiting_owner' ? `<div class="tiny" style="margin-top:8px;color:var(--m-hold)"><b>مهلة التأكيد ٢٤ ساعة:</b> <span>${deadlineText(b)}</span> — <span>لو ما اتدفعش ضمان الوحدة قبلها الحجز يتلغي ويُسترد للمستأجر المبلغ كامل.</span></div>` : ''}
    ${b.cancelRequest ? `<div class="tiny" style="margin-top:8px;color:var(--m-hold)"><b>طلب إلغاء بظروف قاهرة — ${esc(CONFIG.POLICY.FORCE_MAJEURE_STATUS)}</b><div class="muted">اتبعت ${cairoStamp(b.cancelRequest.at)} · استرداد كامل ١٠٠٪ لو اتوافق عليه</div></div>` : ''}
    <div class="row" style="gap:8px;margin-top:11px;flex-wrap:wrap">
      <button class="btn ghost sm" style="flex:1" data-act="booking-details" data-id="${b.id}">التفاصيل</button>
      <a class="btn ghost sm" href="#/chat/${b.id}">${chatUnlocked(b) ? 'المحادثة' : '🔒 المحادثة'}</a>
      ${bookingActions(b, asOwner)}
    </div>
    ${!chatUnlocked(b) ? `<div class="tiny muted" style="margin-top:7px">${esc(chatLockText(b, asOwner))}</div>` : ''}
  </div>`;
}

function bookingActions(b, asOwner) {
  if (asOwner) {
    if (b.cancelRequest) {
      return `<div class="tiny" style="color:var(--m-hold)">طلب إلغاء بالظروف القاهرة — القرار للإدارة.</div>`;
    }
    if (b.state === 'awaiting_owner') {
      return `<button class="btn danger sm" data-act="owner-decline" data-id="${b.id}">رفض</button>
              <button class="btn sm" style="flex:1 0 100%;white-space:nowrap" data-act="owner-confirm" data-id="${b.id}">تأكيد ودفع الضمان</button>`;
    }
    if (b.state === 'confirmed') {
      return `<button class="btn danger sm" data-act="owner-cancel" data-id="${b.id}">إلغاء</button>
              <button class="btn sm" style="flex:1.3" data-act="owner-handover" data-id="${b.id}">تم التسليم</button>`;
    }
    return '';
  }
  if (['awaiting_owner', 'awaiting_guarantee', 'confirmed'].indexOf(b.state) > -1) {
    if (b.cancelRequest) return `<span class="badge warn" style="font-size:10.5px;padding:4px 9px">طلب إلغاء — ${esc(CONFIG.POLICY.FORCE_MAJEURE_STATUS)}</span>`;
    return `<button class="btn ghost sm" style="flex:1" data-act="tenant-cancel" data-id="${b.id}">إلغاء الحجز</button>`;
  }
  if (b.state === 'handed_over') {
    return `<button class="btn sm" style="flex:1.4" data-act="tenant-received" data-id="${b.id}">أكدت الاستلام</button>`;
  }
  return '';
}

/* ---------- حجوزاتي ---------- */
VIEWS.bookings = function () {
  const u = me();
  if (!u) return { html: shell(loginPrompt('حجوزاتك'), { active: 'bookings' }), title: 'حجوزاتي' };
  const list = myBookings().slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const html = shell(`
    <h2 style="font-size:19px;margin-bottom:10px">حجوزاتي</h2>
    ${list.length ? `<div class="stack">${list.map((b) => bookingCard(b, false)).join('')}</div>`
      : `<div class="empty">${I.cal}<p>لا توجد حجوزات بعد.</p><a class="btn sm" href="#/search" style="margin-top:10px">ابحث عن شاليه</a></div>`}
  `, { active: 'bookings' });
  return { html, title: 'حجوزاتي' };
};

/* ---------- لوحة المالك ---------- */
VIEWS.owner = function (parts) {
  const u = me();
  if (!u) return { html: shell(loginPrompt('لوحة المالك'), { active: 'account' }), title: 'لوحة المالك' };
  if (u.role !== 'owner' && u.role !== 'company') {
    return { html: shell(`<div class="empty">${I.user}<p>الحساب الحالي حساب مستأجر. سجّل دخول كمالك من صفحة الحساب.</p>
      <button class="btn sm" data-act="switch-demo" data-role="owner" style="margin-top:10px">دخول تجريبي كمالك</button></div>`, { active: 'account' }), title: 'لوحة المالك' };
  }

  const tab = parts[0] === 'props' ? 'props' : (parts[0] === 'new' ? 'new' : (parts[0] === 'bookings' ? 'bookings' : (parts[0] === 'analytics' ? 'analytics' : 'mine')));
  if (tab === 'new') return viewAddProperty();

  const props = ownerProps(u.id);
  const bookings = DB.bookings.filter((b) => b.ownerId === u.id).slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const needAction = bookings.filter((b) => ['awaiting_owner', 'awaiting_guarantee', 'handed_over'].indexOf(b.state) > -1);
  const liveN = bookings.filter((b) => ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'].indexOf(b.state) === -1).length;
  const cancN = bookings.length - liveN;
  const liveNights = bookings.filter((b) => ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'].indexOf(b.state) === -1).reduce((s2, b) => s2 + (b.nights || 0), 0);

  const mineRows = (function () {
    const live = DB.bookings.filter((b) => b.ownerId === u.id && ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'].indexOf(b.state) === -1);
    return props.map((p) => {
      const bs = live.filter((b) => b.propertyId === p.id);
      const rev = bs.reduce((s2, b) => s2 + (b.base != null ? b.base : (b.rent || 0) - (b.fee || 0)), 0);
      const nights = bs.reduce((s2, b) => s2 + (b.nights || 0), 0);
      return { p, n: bs.length, rev, nights, bs };
    }).sort((a, b) => b.rev - a.rev);
  })();
  const mineTotal = mineRows.reduce((s2, r) => s2 + r.rev, 0);
  const mineN = mineRows.reduce((s2, r) => s2 + r.n, 0);
  const mineNights = mineRows.reduce((s2, r) => s2 + r.nights, 0);
  const mineMax = Math.max.apply(null, mineRows.map((r) => r.rev).concat([1]));
  const mineHtml = `<div class="card pad" style="margin-bottom:12px">
      <div class="tiny muted">إجمالي إيراد وحداتك</div>
      <div style="font-size:30px;font-weight:800;margin-top:4px;letter-spacing:.5px">${money(mineTotal)}</div>
      <div class="tiny muted" style="margin-top:2px">${fmt(props.length)} وحدة · ${fmt(mineN)} حجز · ${fmt(mineNights)} ليلة</div>
      <div class="tiny muted" style="margin-top:4px">إيجار الليالي اللي بيوصلك من حجوزات وحداتك.</div>
    </div>
    <div class="card pad">
      <div class="row between" style="align-items:baseline;margin-bottom:6px">
        <b style="font-size:14px">إيراد كل وحدة</b><span class="tiny muted">الأعلى أولًا</span>
      </div>
      ${mineRows.map((r) => `<div style="padding:9px 0;border-top:1px solid var(--line)">
        <a href="#/property/${r.p.id}" style="display:block;color:inherit">
          <div class="row between" style="align-items:baseline;gap:8px">
            <span style="font-weight:700;font-size:13.5px">${esc(r.p.title)}</span>
            <b style="font-size:16.5px">${money(r.rev)}</b>
          </div>
          <div class="tiny muted" style="margin-top:2px">${esc(locName(r.p.location))} · ${fmt(r.n)} حجز · ${fmt(r.nights)} ليلة · ${money(r.p.nightly)} / الليلة</div>
          <div style="height:6px;border-radius:99px;background:var(--line);margin-top:5px;overflow:hidden">
            <div style="height:100%;width:${Math.max(2, Math.round(r.rev / mineMax * 100))}%;background:var(--sea-700)"></div>
          </div>
        </a>
        ${r.bs && r.bs.length ? `<div style="margin-top:6px">${r.bs.map((b) => `<a href="#/owner/bookings" class="row between" style="color:inherit;padding:5px 0;font-size:12.5px;gap:8px">
          <span><b>${esc(b.code)}</b> · ${fmtDateShort(b.checkIn)} ${dateArrow()} ${fmtDateShort(b.checkOut)}</span>
          <b style="color:var(--m-in)">${money(b.base != null ? b.base : (b.rent || 0) - (b.fee || 0))}</b>
        </a>`).join('')}</div>` : ''}
      </div>`).join('')}
    </div>`;

  const tabsHtml = `<div class="seg tight" style="margin-bottom:12px">
    <button class="${tab === 'mine' ? 'on' : ''}" data-act="owner-tab" data-tab="mine">وحداتي</button>
    <button class="${tab === 'bookings' ? 'on' : ''}" data-act="owner-tab" data-tab="bookings">الحجوزات</button>
    <button class="${tab === 'props' ? 'on' : ''}" data-act="owner-tab" data-tab="props">عقاراتي</button>
    <button class="${tab === 'analytics' ? 'on' : ''}" data-act="owner-tab" data-tab="analytics">التحليلات</button>
  </div>`;

  const body = tab === 'analytics' ? (typeof anInner === 'function' ? anInner(u, true) : '<p class="small muted">التحليلات غير متاحة.</p>') : tab === 'mine' ? mineHtml : tab === 'props' 
    ? `<div class="stack">
        ${props.map((p) => `<div class="card pad">
          <div class="row" style="gap:10px">
            <div style="width:70px;height:52px;border-radius:10px;overflow:hidden;flex:0 0 auto">${propPhoto(p)}</div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:800">${esc(p.title)}</div>
              <div class="small muted"><span>${esc(locName(p.location))}</span> · <span>${activeOffer(p) ? `<s>${money(p.nightly)}</s> <b style="color:var(--m-in)">${money(activeOffer(p).price)}</b>` : money(p.nightly)} / الليلة</span> · <span>${fmt(p.area)} م²</span></div>
              ${activeOffer(p) ? `<div class="tiny" style="color:var(--m-in);margin-top:2px"><span>عرض ساري حتى ${fmtDateShort(activeOffer(p).to)}</span> · <span>أقل مدة ${activeOffer(p).minNights} ليلة</span></div>` : ''}
              <div style="margin-top:4px">${unitLocked(p) ? `<span class="badge danger" style="font-size:10px;padding:2px 6px">مقفولة حتى السداد</span>` : ''}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
              <a class="btn ghost sm" href="#/property/${p.id}">عرض</a>
              <button class="btn ghost sm" data-act="share" data-id="${p.id}">${I.share} شير</button>
              <button class="btn sand sm" data-act="offer-open" data-id="${p.id}">${activeOffer(p) ? 'عدّل العرض' : 'اعمل عرض'}</button>
            </div>
          </div>
        </div>`).join('')}
        <a class="btn block" href="#/owner/new">${I.plus} أضف عقار جديد</a>
      </div>`
    : `<div class="stats" style="margin-bottom:12px">
        <div class="stat"><b>${fmt(needAction.length)}</b><span>يحتاج إجراء</span></div>
        <div class="stat"><b>${fmt(liveNights)}</b><span>ليالي محجوزة</span></div>
        <div class="stat"><b>${fmt(liveN)}</b><span>حجوزات قائمة</span>${cancN ? `<div class="tiny muted">+${fmt(cancN)} ${EN_ON() ? 'cancelled' : 'ملغي'}</div>` : ''}</div>
      </div>
      ${bookings.length ? `<div class="stack">${bookings.map((b) => bookingCard(b, true)).join('')}</div>`
        : `<div class="empty">${I.cal}<p>لا توجد حجوزات على عقاراتك بعد.</p></div>`}`;

  const html = shell(`
    <div class="row between" style="margin-bottom:10px">
      <h2 style="font-size:19px">لوحة المالك</h2>
      <span class="badge info">${esc(u.name)}</span>
    </div>
    ${tabsHtml}
    ${body}
    <div class="note info small" style="margin-top:14px">
      رسالة التطبيق للمالك عند كل حجز: <b>«جدية الحجز محتجزة ومضمونة لك»</b> — بتوصل في التنبيهات (أيقونة الجرس فوق).
    </div>
  `, { active: 'owner' });
  return { html, title: 'لوحة المالك' };
};

/* ---------- إضافة عقار ---------- */
function viewAddProperty() {
  const _u = me();
  const _co = (_u && _u.role === 'company') ? (_u.company || {}) : null;
  const _blocked = !!_co && _co.status !== 'approved';
  const _blockCard = _blocked ? `<div class="card pad" style="margin-bottom:12px;border:1px solid var(--danger);background:var(--danger-soft)">
      <b style="color:var(--danger);font-size:14px">النشر متاح بعد توثيق الشركة</b>
      <p class="small" style="margin-top:4px;line-height:1.9">حساب الشركة لسه مش متوثّق، فمينفعش تضيف وحدة تظهر للناس. ارفع السجل التجاري والبطاقة الضريبية من صفحة الشركة واستنى موافقة الإدارة.</p>
      <a class="btn block" href="#/company" style="margin-top:8px">افتح صفحة الشركة والتوثيق</a>
    </div>` : '';
  const html = shell(`
    ${_blockCard}
    <h2 style="font-size:19px;margin-bottom:4px">سجّل عقارك</h2>
    <p class="small muted" style="margin-bottom:14px">بيانات العقار وصوره وسياسة الحجز. البيانات الحساسة (الرقم القومي) في النسخة التجريبية متخزنة محليًا على جهازك فقط.</p>

    <div class="card pad">
      <label class="field"><span>اسم العقار</span><input id="npTitle" placeholder="مثال: شاليه بانوراما البحر"></label>
      <label class="field"><span>الموقع على الساحل</span>
        <select id="npCity">${LOCATIONS.map((l) => `<option value="${l.id}">${esc(l.ar)} — ${esc(l.en)}</option>`).join('')}</select>
      </label>
      <div class="grid2">
        <label class="field"><span>المساحة (م²)</span><input id="npArea" type="number" inputmode="numeric" value="100"></label>
        <label class="field"><span>المسافة من البحر (م)</span><input id="npDist" type="number" inputmode="numeric" value="300"></label>
      </div>
      <label class="field"><span>سعر الليلة (ج.م)</span><input id="npPrice" type="number" inputmode="numeric" value="2500"></label>
      <div class="grid3">
        <label class="field"><span>غرف نوم</span><input id="npBeds" type="number" value="2"></label>
        <label class="field"><span>حمامات</span><input id="npBaths" type="number" value="1"></label>
        <label class="field"><span>أفراد</span><input id="npGuests" type="number" value="4"></label>
      </div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:8px">سياسة الحجز</h3>
      <div class="seg" id="npMode" style="margin-bottom:10px">
        <button class="on" data-mode="days">أي عدد أيام</button>
        <button data-mode="weeks">أسابيع كاملة</button>
      </div>
      <div id="modeDays">
        <div class="grid2">
          <label class="field"><span>أقل مدة (ليالي)</span><input id="npMin" type="number" value="1"></label>
          <div class="field"><span>أقصى مدة</span><b class="small">بلا حد أقصى</b>
            <span class="hint">أي عدد ليالي — الحجز متاح طول ما الوحدة فاضية</span></div>
        </div>
      </div>
      <div id="modeWeeks" style="display:none">
        <label class="field"><span>يوم بداية الأسبوع</span>
          <select id="npWeek">${WEEKDAYS.map((w, i) => `<option value="${i}" ${i === 5 ? 'selected' : ''}>${w}</option>`).join('')}</select>
        </label>
        <label class="field"><span>أقصى مدة (أسابيع)</span><input id="npWeeks" type="number" value="4">
          <span class="hint">١٣ أسبوع = الموسم الصيفي كامل</span>
        </label>
      </div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:8px">وسائل الراحة</h3>
      <div class="pill-row">${AMENITIES.map((a) => `<label class="chip tiny" style="display:inline-flex;align-items:center;gap:5px">
        <input type="checkbox" class="npAmen" value="${esc(a)}" style="accent-color:var(--aqua)">${esc(a)}</label>`).join('')}</div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:4px">صور العقار</h3>
      <p class="small muted" style="margin-bottom:8px">اختار ٣ صور توضيحية مؤقتة، واستبدلها بصور عقارك الحقيقية بعد ربط التطبيق بالخادم.</p>
      <div class="pill-row">${Object.keys(SCENE_NAMES).map((k) => `<label class="chip tiny" style="display:inline-flex;align-items:center;gap:5px">
        <input type="checkbox" class="npScene" value="${k}" style="accent-color:var(--aqua)">${SCENE_NAMES[k]}</label>`).join('')}</div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:8px">بيانات المالك للتحويل</h3>
      <label class="field"><span>الرقم القومي (١٤ رقم)</span><input id="npNid" inputmode="numeric" placeholder="٢٩٠٠١٠١٠١٠٠٠١١" maxlength="14">
        <span class="hint">يُستخدم للتحقق من الهوية فقط. في النسخة التجريبية متخزن على جهازك.</span>
      </label>
      <label class="field"><span>رقم إنستاباي للتحويل</span><input id="npInsta" placeholder="name@instapay أو 01xxxxxxxxx">
        <span class="hint">هذا رقم استلام مستحقاتك، وليس وسيلة تحصيل من المستأجر.</span>
      </label>
    </div>

    <button class="btn block" style="margin-top:14px" data-act="save-property">${I.check} حفظ العقار</button>
    <p class="footnote">الحفظ في هذه النسخة على جهازك فقط (Local Storage) — لا يوجد خادم.</p>
  `, { active: 'owner', back: true, title: 'سجّل عقارك' });

  return {
    html, title: 'سجّل عقارك',
    mount: () => {
      const seg = document.getElementById('npMode');
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-mode]');
        if (!b) return;
        $$('#npMode button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        document.getElementById('modeDays').style.display = b.dataset.mode === 'days' ? '' : 'none';
        document.getElementById('modeWeeks').style.display = b.dataset.mode === 'weeks' ? '' : 'none';
      });
    }
  };
}

/* ---------- الحساب ---------- */
VIEWS.account = function () {
  const u = me();
  if (!u) return { html: shell(loginPrompt('حسابك'), { active: 'account' }), title: 'حسابي' };
  const html = shell(`
    <div class="card pad" style="text-align:center">
      <div style="width:66px;height:66px;border-radius:50%;background:var(--aqua-soft);display:grid;place-items:center;margin:0 auto 8px;color:var(--sea-500)">${I.user}</div>
      <h2 style="font-size:18px">${esc(u.name)}</h2>
      <div class="small muted">${u.role === 'owner' ? 'مالك عقار' : u.role === 'admin' ? 'إدارة Luxury Vacations' : 'مستأجر'} · ${esc(u.phone)}</div>
      <div class="row" style="justify-content:center;gap:6px;margin-top:8px">
        ${u.verified ? `<span class="badge ok">${I.check} هوية موثقة</span>` : ''}
        <span class="badge muted">نسخة تجريبية</span>
      </div>
    </div>

      ${u.role === 'company' ? `<a class="card pad" href="#/company" style="color:inherit;display:flex;align-items:center;gap:10px;border:1px solid var(--sea-500);background:var(--card)">
        <div style="width:36px;height:36px;border-radius:10px;background:var(--aqua-soft);display:grid;place-items:center;color:var(--sea-500)">${I.user}</div>
        <div style="flex:1"><div style="font-weight:800">صفحة الشركة</div><div class="tiny muted">التوثيق والمستندات ووحدات الشركة</div></div>
        <span class="muted">›</span></a>` : ''}
      ${u.role === 'admin' ? `<a class="card pad" href="#/admin" style="color:inherit;display:flex;align-items:center;gap:10px;border:1px solid var(--sea-500);background:var(--card)">
        <span style="width:38px;height:38px;border-radius:12px;background:var(--sea-800);color:#fff;display:grid;place-items:center;flex:0 0 auto">${I.check}</span>
        <span style="flex:1;min-width:0"><span style="font-weight:800;display:block">لوحة الإدارة</span><span class="tiny muted">الإيرادات والتحليلات · الحجوزات · الهويات</span></span>
        <span class="muted">›</span>
      </a>` : ''}

    <div class="card pad" style="margin-top:12px">
      <div class="row between"><b style="font-size:13.5px">المظهر</b><span class="tiny muted">${currentTheme() === 'dark' ? 'داكن' : 'فاتح'}</span></div>
      <div class="seg" style="margin-top:8px">
        <button class="${currentTheme() !== 'dark' ? 'on' : ''}" data-act="set-theme" data-t="light">فاتح</button>
        <button class="${currentTheme() === 'dark' ? 'on' : ''}" data-act="set-theme" data-t="dark">داكن</button>
      </div>
      <div class="tiny muted" style="margin-top:6px">الاختيار بيتحفظ ويفضل معاك في كل الشاشات.</div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row between"><b style="font-size:13.5px">${esc(lg('الإشعارات', 'Notifications'))}</b><span class="tiny muted">${notifOn() ? esc(lg('مفتوحة', 'On')) : esc(lg('مقفولة', 'Off'))}</span></div>
      <button class="row between" data-act="toggle-notifs" style="width:100%;text-align:start;background:none;border:0;padding:0;margin-top:10px;cursor:pointer">
        <span style="text-align:start"><span style="font-weight:800;display:block;font-size:13.5px">${esc(lg('تنبيهات الحجوزات', 'Booking alerts'))}</span><span class="tiny muted">${esc(lg('عند إيقافها، لن يُظهر جرس التنبيهات عدّادًا.', 'When off, the bell shows no counter.'))}</span></span>
        <span class="sw ${notifOn() ? 'on' : ''}"><i></i></span>
      </button>
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="kv"><span>الرقم القومي</span><b dir="ltr">••••••••••${esc(String(u.nationalId).slice(-3))}</b></div>
      ${u.role === 'owner' ? `<div class="kv"><span>إنستاباي</span><b dir="ltr">${esc(u.instaPay || '—')}</b></div>` : ''}
      <div class="kv"><span>عضو منذ</span><b>${fmtMonthYear(u.since)}</b></div>
    </div>

    <div class="card pad" style="margin-top:12px">
      <div class="row between">
        <h3 style="font-size:15px">بطاقة الرقم القومي</h3>
        <span class="badge ${(u.idDoc ? (ID_STATUS[u.idDoc.status] || { tone: 'muted' }).tone : 'muted')}">${u.idDoc ? esc((ID_STATUS[u.idDoc.status] || { label: u.idDoc.status }).label) : 'لم تُرفع'}</span>
      </div>
      <p class="small muted" style="margin-top:5px">مكان للوش ومكان للضهر، كل واحد لوحده. أول مرة لازم الاتنين مع بعض. الصور محفوظة على جهازك في هذه النسخة؛ في التشغيل الحقيقي: مشفرة عند التخزين، ومتاحة لك والإدارة فقط، ومش بتتسجل في أي لوج.</p>
      <div class="id-slots">
        ${idSlotBox(u, 'front', 'idFileFront')}
        ${idSlotBox(u, 'back', 'idFileBack')}
      </div>
      <div class="row" style="gap:8px;margin-top:10px">
        ${u.idDoc ? `<button class="btn ghost sm" data-act="id-view">عرض الوش والضهر</button>` : ''}
        ${u.idDoc && u.idDoc.status === 'incomplete' ? `<span class="tiny" style="color:var(--danger);font-weight:700">${u.idDoc.front ? 'فاضل الضهر' : 'فاضل الوش'}</span>` : ''}
      </div>
    </div>

    <div class="acc-h">${esc(lg('الحجوزات والوحدات', 'Bookings and units'))}</div>
    <div class="stack">
      ${u.role === 'owner'
        ? `<a class="card pad row between" href="#/owner" style="color:inherit"><span style="font-weight:800">لوحة المالك</span><span class="muted">›</span></a>
           <a class="card pad row between" href="#/owner/new" style="color:inherit"><span style="font-weight:800">أضف عقار</span><span class="muted">›</span></a>`
        : `<a class="card pad row between" href="#/bookings" style="color:inherit"><span style="font-weight:800">حجوزاتي</span><span class="muted">›</span></a>`}
      <a class="card pad row between" href="#/wallet" style="color:inherit"><span style="font-weight:800">المحفظة</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/favorites" style="color:inherit"><span style="font-weight:800">المفضلة</span><span class="muted">›</span></a>
    </div>

    <div class="acc-h">${esc(lg('المساعدة والقانونية', 'Help and legal'))}</div>
    <div class="stack">
      <a class="card pad row between" href="#/help" style="color:inherit"><span style="font-weight:800">${esc(lg('مساعدة ودعم', 'Help and support'))}</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/privacy" style="color:inherit"><span style="font-weight:800">${esc(lg('سياسة الخصوصية', 'Privacy Policy'))}</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/terms" style="color:inherit"><span style="font-weight:800">${esc(lg('الشروط والأحكام', 'Terms and Conditions'))}</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/policy" style="color:inherit"><span style="font-weight:800">${esc(lg('سياسة الحجز والإلغاء', 'Booking and cancellation policy'))}</span><span class="muted">›</span></a>
    </div>

    <div class="acc-h">${esc(lg('عن النسخة', 'About this version'))}</div>
    <div class="stack">
      <a class="card pad row between" href="#/about" style="color:inherit"><span style="font-weight:800">${esc(lg('عن النسخة التجريبية', 'About the demo'))}</span><span class="muted">›</span></a>
      <button class="card pad row between" data-act="switch-demo" data-role="owner" style="width:100%;text-align:start"><span style="font-weight:800">${esc(lg('جرّب حساب المالك', 'Try the owner account'))}</span><span class="muted">›</span></button>
      <button class="card pad row between" data-act="switch-demo" data-role="tenant" style="width:100%;text-align:start"><span style="font-weight:800">${esc(lg('جرّب حساب المستأجر', 'Try the renter account'))}</span><span class="muted">›</span></button>
      <button class="card pad row between" data-act="reset-demo" style="width:100%;text-align:start;align-items:flex-start"><span><span style="font-weight:800;color:var(--danger);display:block">${esc(lg('إعادة ضبط البيانات التجريبية', 'Reset demo data'))}</span><span class="tiny muted" style="display:block;margin-top:2px">${esc(lg('يحذف أي حجوزات أو وحدات أنشأتها بنفسك على هذا الجهاز، ويُعيد النسخة التجريبية الأصلية كما في أول مرة.', 'Clears anything you created on this device and puts the demo back as it was.'))}</span></span><span class="muted">›</span></button>
    </div>

    <div class="acc-h">${esc(lg('الحساب', 'Account'))}</div>
    <div class="stack">
      <button class="card pad row between" data-act="change-pass" style="width:100%;text-align:start"><span style="font-weight:800">${esc(lg('تغيير كلمة المرور', 'Change password'))}</span><span class="muted">›</span></button>
      <button class="card pad row between" data-act="logout" style="width:100%;text-align:start"><span style="font-weight:800">${esc(lg('تسجيل الخروج', 'Log out'))}</span><span class="muted">›</span></button>
    </div>

    <p class="tiny muted" style="text-align:center;margin-top:18px">${esc(lg('الإصدار', 'Version'))} ${esc(APP_VERSION)} · ${esc(lg('بيلد', 'build'))} ${esc(APP_BUILD)}</p>
  `, { active: 'account' });
  return {
    html, title: 'حسابي',
    mount: () => {
      /* لكل ناحية طريقين: الكاميرا أو المعرض/السحابة */
      [['front', 'cam_front'], ['front', 'idFileFront'], ['back', 'cam_back'], ['back', 'idFileBack']].forEach(([side, id]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', async () => {
          const file = el.files && el.files[0];
          if (!file) return;
          if (!/^image\//.test(file.type)) { toast('اختار صورة'); return; }
          toast('جاري الحفظ…');
          try {
            const doc = await saveIdDoc(u.id, file, side);
            toast(doc.status === 'pending_review' ? 'تم حفظ الوش والضهر'
              : (side === 'front' ? 'تم حفظ الوش — فاضل الضهر' : 'تم حفظ الضهر — فاضل الوش'));
            render();
          } catch (e) { toast('تعذر حفظ الصورة'); }
        });
      });
      /* المعاينة والحالة بتتحمّلوا بعد الرسم لأن الصور في مخزن الجهاز */
      (async () => {
        try {
          const derived = await reconcileIdState(u.id);
          const curStatus = u.idDoc ? u.idDoc.status : null;
          const nextStatus = derived ? derived.status : null;
          if (curStatus !== nextStatus) {
            u.idDoc = derived;
            saveDB();
            render();
            /* الرسم التاني بيجي بعد ترجمة الصفحة، فبنعيد الترجمة على النص الجديد */
            if (typeof translateDOM === 'function' && isEN()) translateDOM(document.getElementById('app'));
            return;
          }
          for (const side of ['front', 'back']) {
            const box = document.getElementById('slot_' + side);
            if (!box) continue;
            const d = await docGet(idKey(u.id, side));
            if (d && d.dataUrl && box.isConnected) box.innerHTML = '<img src="' + d.dataUrl + '" alt="">';
          }
        } catch (e) { /* ignore */ }
      })();
    }
  };
};

/* ---------- عن النسخة ---------- */
VIEWS.about = function () {
  const html = shell(`
    <h2 style="font-size:19px;margin-bottom:6px">عن النسخة التجريبية</h2>
    <p class="small muted" style="margin-bottom:12px">دي نسخة شغالة للعرض والتجربة، بتشرح الفكرة كاملة من غير ما تلمس فلوس حقيقية.</p>

    <div class="card pad">
      <h3 style="font-size:15px;color:var(--ok);margin-bottom:6px">شغال فعليًا</h3>
      <ul class="small" style="padding-inline-start:18px;line-height:1.9;margin:0">
        <li>تسجيل مالك بعقاره وصوره وسياسة الحجز (أيام / أسابيع بيوم محدد).</li>
        <li>بحث بالمدينة والسعر والمساحة والمسافة من البحر والتواريخ المتاحة.</li>
        <li>حساب جدية الحجز (ليلة واحدة شاملة نصيبها من الـ١٠٪)، والمصاريف الإدارية ١٠٪ من إجمالي الإقامة، والضمان (قيمة يوم للمالك).</li>
        <li>توقيع إلكتروني على شرط عدم استرداد جدية الحجز، وسجل بوقت القبول.</li>
        <li>مسار الحجز كامل: جدية ← تأكيد المالك وضمانه ← تسليم ← تأكيد استلام ← تحويل.</li>
        <li>إلغاء المستأجر (جدية الحجز لا تسترد) وإلغاء المالك (استرداد كامل + تعويض من ضمانه).</li>
        <li><b>مهلة تأكيد المالك ٢٤ ساعة:</b> لو صاحب الشاليه ما أكدش الحجز خلال ٢٤ ساعة، الحجز يتلغي ويُسترد لك المبلغ كامل بما فيه المصاريف الإدارية، والوحدة تتقفل من العرض حتى يرفع ضمانها.</li>
      </ul>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;color:var(--warn);margin-bottom:6px">محاكاة — مش حقيقي</h3>
      <ul class="small" style="padding-inline-start:18px;line-height:1.9;margin:0">
        <li><b>الدفع:</b> كل خطوات الدفع محاكاة، لا يوجد مفاتيح بوابة متوصلة ولا يوجد فلوس بتتحرك. حدود التكامل جاهزة: صفحة checkout، تحويل/callback، webhook هو المصدر الوحيد لتغيير حالة الدفع، وحالات: pending / paid / held / released / refunded.</li>
        <li><b>ربط Paymob أو Fawry:</b> محتاج API Key وIntegration ID وHMAC Secret — بتتحفظ على الخادم فقط، وعمرها ما توصل للمتصفح.</li>
        <li><b>حفظ أموال الناس</b> (جدية الحجز والضمان) نشاط منظم ومحتاج ترخيص؛ البوابة المرخصة هي اللي تحتفظ بالمبلغ، والتطبيق يستقبل التأكيد فقط.</li>
        <li><b>بطاقة الدفع:</b> رقم الكارت ما بيتخزنش ولا بيتبعت لسيرفر التطبيق. بيتدخل جوه صفحة البوابة فقط.</li>
        <li><b>بطاقة الرقم القومي:</b> بتترفع كصورة. في النسخة دي محفوظة على جهازك فقط. في التشغيل الحقيقي: مشفرة عند التخزين (at rest)، مساحة خاصة مش public، والوصول للمالك والإدارة فقط، ومن غير تسجيل في اللوجز.</li>
        <li><b>التوقيع الإلكتروني:</b> سجل قبول بالاسم والوقت. مش توقيع موثق قانونيًا زي توقيع مصر الرقمية.</li>
                <li><b>الصور:</b> صور حقيقية (مقدَّمة من صاحب المشروع أو صور مرخصة)، ومكتوب عليها «صورة توضيحية» حتى تتحول لصور العقارات الحقيقية.</li>
        <li><b>إنستاباي:</b> رقم استلام للمالك فقط، وليس وسيلة تحصيل من المستأجر.</li>
      </ul>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:6px">إعادة ضبط البيانات التجريبية</h3>
      <p class="small muted" style="margin:0 0 8px">التطبيق في النسخة دي بيحفظ البيانات على متصفحك. لو عايز ترجع الديمو الأصلي من الأول، اضغط الزر ده — هيمسح أي حجوزات أو عقارات عملتها بنفسك.</p>
      <button class="btn danger block" data-act="reset-demo">إعادة ضبط البيانات التجريبية</button>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:6px">النشر على المتاجر</h3>
      <p class="small">النسخة الحالية PWA — تتثبت على الشاشة الرئيسية من المتصفح من غير متاجر ولا رسوم. لما تقرر النشر:
      App Store (٩٩$ سنويًا) وGoogle Play (٢٥$ مرة واحدة)، ومراجعة، وسياسة خصوصية، وتغليف التطبيق (Capacitor) أو إعادة بنائه.
      الهيكل الحالي متقسم بشاشات منفصلة عشان يتغلف بسهولة. لا يوجد أي خطوة اتعملت ناحية المتاجر ولا أي مبلغ اتصرف.</p>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:6px">صور المدن</h3>
      <p class="small" style="line-height:1.9;margin:0">كروت المدن في الرئيسية بصور حقيقية من ويكيميديا كومنز، برخص حرة (CC BY / CC BY-SA)، وكل صورة موثّق مصدرها ومؤلفها ورخصتها في ملف <code>IMAGE-CREDITS.md</code> في الريبو. الصور لمناظر وعمارة المدن، بدون أشخاص.</p>
    </div>

    <a class="card pad row between" href="#/policy" style="color:inherit;margin-top:14px"><span style="font-weight:800">سياسة الحجز والإلغاء</span><span class="muted">›</span></a>

    <a class="btn block" style="margin-top:10px" href="#/home">رجوع للرئيسية</a>
  `, { active: '', back: true, title: 'عن النسخة' });
  return { html, title: 'عن النسخة' };
};

/* ---------- Booking & cancellation policy — English rendering ---------- */
function policyEnHtml(c, pay, fullDateEn) {
  const en = (num, title, body, extra) => `
    <div class="pol-item">
      <div class="pol-num">${num}</div>
      <div class="pol-body">
        <h3>${esc(title)} ${extra || ''}</h3>
        ${body}
      </div>
    </div>`;
  const HOL = {
    'عيد الميلاد المجيد': 'Coptic Christmas',
    'عيد الشرطة وثورة ٢٥ يناير': 'Police Day and 25 January Revolution',
    'عيد الفطر': 'Eid al-Fitr',
    'عيد تحرير سيناء': 'Sinai Liberation Day',
    'عيد العمال': 'Labour Day',
    'شم النسيم': 'Sham El-Nessim',
    'وقفة عرفات وعيد الأضحى': 'Arafat Day and Eid al-Adha',
    'رأس السنة الهجرية': 'Islamic New Year',
    'ثورة ٣٠ يونيو': '30 June Revolution',
    'ثورة ٢٣ يوليو': '23 July Revolution',
    'المولد النبوي': "Prophet's Birthday",
    'عيد القوات المسلحة': 'Armed Forces Day'
  };
  const holName = (h) => HOL[h] || h || 'Official holiday';
  const dayEn = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00'));
  return `
    <h2 style="font-size:19px;margin-bottom:4px">Booking and cancellation policy</h2>
    <p class="small muted" style="margin-bottom:12px">Five-star hotel standard · Last updated: ${fullDateEn(c.LAST_UPDATED)}</p>

    <div class="card pad" style="margin-bottom:12px">
      <div class="kv" style="padding-top:0"><span>All times are in</span><b>Egypt time</b></div>
      <div class="kv"><span>Seasons</span><b>May – September + official holidays</b></div>
      <div class="kv"><span>Free cancellation</span><b>Up to ${c.FREE_CANCEL_DAYS_NORMAL} days before check-in</b></div>
      <div class="kv"><span>Admin fee</span><b>${c.ADMIN_FEE_PERCENT}% — non-refundable</b></div>
      <p class="tiny muted" style="margin-top:8px">The clock shown in the app is labelled "Cairo time".</p>
    </div>

    ${en(1, 'Free cancellation',
      `<p>You can cancel with no deduction if you cancel <b>${c.FREE_CANCEL_DAYS_NORMAL} days</b> before check-in, in every season.</p>
       <p style="margin-top:6px"><b>The booking deposit is refunded in full</b>, and the ${c.ADMIN_FEE_PERCENT}% admin fee is not refunded.</p>`)}
    ${en(2, 'Late cancellation',
      `<p>After the deadline: <b>the first night is deducted and goes to the owner</b>, the rest of what you paid is refunded, and the ${c.ADMIN_FEE_PERCENT}% admin fee is not refunded.</p>`)}
    ${en(3, 'No-show',
      `<p>Same as a late cancellation: one night to the owner, the rest of what you paid is refunded, and the admin fee is not refunded.</p>`)}
    ${en(4, 'Changing the dates',
      `<p>Once, <b>free of charge</b>, up to ${c.FREE_MODIFY_DAYS} days before check-in, provided the unit is available on the new dates and the new price is not lower than the old one.</p>
       <p style="margin-top:6px">A second change, or a change after the deadline, counts as a cancellation and a new booking under the cancellation rules.</p>`)}
    ${en(5, 'Exceptional circumstances',
      `<p>Death, illness with documents, or an official travel ban: <b>full 100% refund</b> of the booking deposit and the admin fee.</p>
       <p style="margin-top:6px">The request goes to the owner for review, and the money is refunded only after his approval.</p>`,
      `<span class="badge warn" style="font-size:10.5px;padding:3px 8px">Pending the owner's decision</span>`)}
    ${en(6, 'Owner cancellation',
      `<p>If the owner cancels after confirmation: <b>your booking deposit is refunded in full</b>, you are compensated with one night from the owner guarantee, and the unit is taken off the listing until its guarantee covers the shortfall.</p>`)}
    ${en(7, 'Chat between tenant and owner',
      `<p>The chat opens only after 100% of the booking value is paid, including the admin fee. Before that the chat is closed to both sides: the tenant sees how much is still due, and the owner sees that payment is not complete yet.</p>
       <p style="margin-top:6px">Exchanging phone numbers or any contact outside the app is not allowed, and messages are checked automatically.</p>`)}

    <div class="section-title"><h2>Payment schedule</h2></div>
    <div class="card pad">
      <p class="small" style="line-height:1.9;margin:0">
        Booking total = number of nights × (the owner's nightly price + ${c.ADMIN_FEE_PERCENT}% admin fee).
        In <b>summer (May – September)</b>, and the season is set by the arrival date:
      </p>
      <div class="kv"><span>At booking</span><b>Deposit = one night's price including the ${c.ADMIN_FEE_PERCENT}%</b></div>
      <div class="kv"><span>${pay.MILESTONE_1_DAYS_BEFORE} days before check-in</span><b>Paid reaches ${pay.MILESTONE_1_PCT}% of the total</b></div>
      <div class="kv"><span>${pay.MILESTONE_2_DAYS_BEFORE} days before check-in</span><b>Paid reaches ${pay.MILESTONE_2_PCT}% (paid in full)</b></div>
      <div class="kv"><span>Rest of the year</span><b>100% of the total at booking</b></div>
      <div class="small" style="margin-top:10px;line-height:1.7"><b>A summer booking that contains an official holiday:</b> still ${pay.MILESTONE_1_PCT}% ${pay.MILESTONE_1_DAYS_BEFORE} days before check-in and ${pay.MILESTONE_2_PCT}% ${pay.MILESTONE_2_DAYS_BEFORE} days before check-in. Summer overrides the holiday.</div>
      <div class="small" style="margin-top:6px;line-height:1.7"><b>An official holiday in a booking outside summer:</b> 100% at booking.</div>
      <p class="small" style="line-height:1.9;margin-top:8px">
        Any deadline that has already passed at the time of booking is due immediately with the booking, and if the booking deposit alone covers ${pay.MILESTONE_1_PCT}% the first stage is skipped.
        <b>The deadline is the last day to pay, not the only day:</b> you can pay any stage, or the whole balance, at any time before its deadline, with no penalty, and the paid amount, the balance and the schedule update at once.
        A booking is <b>fully confirmed</b> only at 100%, and before that it is "awaiting payment".
        The owner's number, the unit address and the check-in details open at 100%.
      </p>
      <div class="note danger small" style="margin-top:8px">Any stage that passes its deadline unpaid: the booking is cancelled automatically under the late cancellation rule — the first night goes to the owner, the rest of what was paid is refunded to the tenant, the admin fee is not refunded, and the unit goes back to the listing.</div>
      <div class="hr"></div>
      <div class="tiny" style="font-weight:800;margin-bottom:6px">Example: 3 nights × ${money(1000)} a night (summer)</div>
      <div class="kv" style="padding:5px 0"><span>Total (3 × ${money(1100)})</span><b>${money(3300)}</b></div>
      <div class="kv" style="padding:5px 0"><span>At booking</span><b>${money(1100)}</b></div>
      <div class="kv" style="padding:5px 0"><span>30 days before</span><b>${money(550)} <span class="muted tiny">(paid ${money(1650)} = 50%)</span></b></div>
      <div class="kv" style="padding:5px 0"><span>7 days before</span><b>${money(1650)} <span class="muted tiny">(paid ${money(3300)} = 100%)</span></b></div>
      <div class="kv" style="padding:5px 0"><span>The same booking in the rest of the year</span><b>${money(3300)} at booking</b></div>
    </div>

    <div class="section-title"><h2>Official holidays 2027</h2></div>
    <div class="card pad">
      <p class="small muted" style="margin-bottom:6px">Any night that falls on an official holiday in a booking outside summer = 100% of the total at booking. A booking that starts in summer follows 50/50 even if a holiday falls inside it.</p>
      ${(CONFIG.PAYMENT.HOLIDAY_DATES || []).map((h) => `<div class="kv" style="padding:6px 0"><span>${esc(holName(h.name))}${h.tentative ? ' <span class="badge warn" style="font-size:10px;padding:2px 6px">Tentative, subject to moon sighting</span>' : ''}</span><b style="font-weight:700">${dayEn(h.date || h)}</b></div>`).join('')}
    </div>

    <div class="section-title"><h2>General rules</h2></div>
    <div class="card pad">
      <ul class="small" style="padding-inline-start:18px;line-height:1.9;margin:0">
        <li>All deadlines are calculated in <b>Egypt time</b>, including the last day for free cancellation.</li>
        <li>The cancellation screen shows you, <b>before you confirm</b>: what is refunded, what is deducted, and who gets what.</li>
        <li>The ${c.ADMIN_FEE_PERCENT}% admin fee is non-refundable in all cases, except exceptional circumstances.</li>
        <li>Booking deposit = the first night's price including its share of the admin fee, and the admin fee = ${c.ADMIN_FEE_PERCENT}% of the total stay value (number of nights × the nightly price).</li>
        <li><b>The owner has 24 hours to confirm:</b> if the chalet owner does not confirm the booking within 24 hours, the booking is cancelled, the full amount including the admin fee is refunded to you, and the unit is taken off the listing. <a href="#/about">Details in "About this version"</a>.</li>
        <li>Changes and cancellations are made from the "My bookings" screen in the app.</li>
        <li>Chat is closed to both sides until 100% of the booking value is paid, and opens automatically when payment is complete.</li>
      </ul>
    </div>

    <div class="row no-print" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="print-policy">Print / save PDF</button>
      <a class="btn" style="flex:1" href="#/about">About this version</a>
    </div>
    <p class="footnote">Booking and cancellation policy · Last updated: ${fullDateEn(c.LAST_UPDATED)} · ${esc(c.TZ_LABEL)}</p>
  `;
}

/* ---------- سياسة الحجز والإلغاء ---------- */
VIEWS.policy = function () {
  const c = CONFIG.POLICY;
  const pay = CONFIG.PAYMENT || {};
  const fullDate = (iso) => new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00'));
  const item = (n, title, body, extra) => `
    <div class="pol-item">
      <div class="pol-num">${toAr(n)}</div>
      <div class="pol-body">
        <h3>${esc(title)} ${extra || ''}</h3>
        ${body}
      </div>
    </div>`;

  const fullDateEn = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00'));
  const html = shell(EN_ON() ? policyEnHtml(c, pay, fullDateEn) : `
    <h2 style="font-size:19px;margin-bottom:4px">سياسة الحجز والإلغاء</h2>
    <p class="small muted" style="margin-bottom:12px">على نمط فنادق الخمس نجوم · آخر تحديث: ${fullDate(c.LAST_UPDATED)}</p>

    <div class="card pad" style="margin-bottom:12px">
      <div class="kv" style="padding-top:0"><span>المواعيد كلها بتوقيت</span><b>مصر</b></div>
      <div class="kv"><span>المواسم</span><b>مايو – سبتمبر + الأعياد الرسمية</b></div>
      <div class="kv"><span>إلغاء مجاني</span><b>حتى ${toAr(c.FREE_CANCEL_DAYS_NORMAL)} أيام قبل الدخول</b></div>
      <div class="kv"><span>المصاريف الإدارية</span><b>${toAr(c.ADMIN_FEE_PERCENT)}٪ — لا تُرد</b></div>
      <p class="tiny muted" style="margin-top:8px">الساعة اللي بتظهر لك في التطبيق مكتوب جانبها «${esc(c.TZ_LABEL)}».</p>
    </div>

    ${item(1, 'الإلغاء المجاني',
      `<p>تقدر تلغي من غير أي خصم لو ألغيت قبل الدخول بـ<b>${toAr(c.FREE_CANCEL_DAYS_NORMAL)} أيام</b>، في كل المواسم.</p>
       <p style="margin-top:6px"><b>جدية الحجز تُسترد كاملة</b>، والمصاريف الإدارية ${toAr(c.ADMIN_FEE_PERCENT)}٪ لا تُسترد.</p>`)}
    ${item(2, 'الإلغاء المتأخر',
      `<p>بعد الميعاد: <b>الليلة الأولى تُخصم وتتحوّل للمالك</b>، والباقي المدفوع تسترده، والمصاريف الإدارية ${toAr(c.ADMIN_FEE_PERCENT)}٪ لا تُسترد.</p>`)}
    ${item(3, 'عدم الحضور',
      `<p>نفس حكم الإلغاء المتأخر: ليلة واحدة للمالك، والباقي المدفوع يُسترد، والمصاريف الإدارية لا تُسترد.</p>`)}
    ${item(4, 'تعديل التواريخ',
      `<p>مرة واحدة <b>مجانًا</b> حتى ${toAr(c.FREE_MODIFY_DAYS)} أيام قبل الدخول، بشرط الوحدة تبقى متاحة في التواريخ الجديدة والسعر الجديد مش أقل من القديم.</p>
       <p style="margin-top:6px">التعديل التاني، أو التعديل بعد الميعاد = إلغاء وإعادة حجز بقواعد الإلغاء.</p>`)}
    ${item(5, 'الظروف القاهرة',
      `<p><b>بقرار من الإدارة فقط</b></p>
       <p style="margin-top:6px">وفاة، أو مرض بمستند، أو منع سفر رسمي: <b>استرداد كامل ١٠٠٪</b> لجدية الحجز والمصاريف الإدارية.</p>
       <p style="margin-top:6px">ولا يستحق المالك أي تعويض.</p>
       <p style="margin-top:6px">الطلب بيتبعت للإدارة تراجعه، والمبلغ لا يُسترد إلا بعد موافقتها.</p>`)}
    ${item(6, 'إلغاء المالك',
      `<p>لو المالك لغى الحجز بعد التأكيد: <b>جدية الحجز كاملة تُسترد لك</b>، ويتعوّض لك ليلة من ضمان المالك، والوحدة تتقفل من العرض حتى يغطي النقص في ضمانها.</p>`)}
    ${item(7, 'المحادثة بين المستأجر والمالك',
      `<p>المحادثة بتفتح بس بعد سداد ١٠٠٪ من قيمة الحجز، شاملة المصاريف الإدارية. قبل ذلك الشات مقفول للطرفين: المستأجر بيشوف فاضل عليه كام، والمالك بيشوف إن السداد لسه ما اكتملش.</p>
       <p style="margin-top:6px">ممنوع تبادل أرقام التليفونات أو أي وسيلة تواصل خارج التطبيق، والرسائل بتتراجع تلقائيًا.</p>`)}

    <div class="section-title"><h2>جدول السداد</h2></div>
    <div class="card pad">
      <p class="small" style="line-height:1.9;margin:0">
        إجمالي الحجز = عدد الليالي × (سعر ليلة المالك + ${toAr(c.ADMIN_FEE_PERCENT)}٪ مصاريف إدارية).
        في <b>الصيف (مايو – سبتمبر)</b> — وتُحدَّد المواسم بتاريخ الوصول:
      </p>
      <div class="kv"><span>عند الحجز</span><b>جدية = سعر ليلة واحدة شامل الـ${toAr(c.ADMIN_FEE_PERCENT)}٪</b></div>
      <div class="kv"><span>قبل ${toAr(pay.MILESTONE_1_DAYS_BEFORE)} يوم من الدخول</span><b>يوصل المدفوع ${toAr(pay.MILESTONE_1_PCT)}٪ من الإجمالي</b></div>
      <div class="kv"><span>قبل ${toAr(pay.MILESTONE_2_DAYS_BEFORE)} أيام من الدخول</span><b>يوصل المدفوع ${toAr(pay.MILESTONE_2_PCT)}٪ (سداد كامل)</b></div>
      <div class="kv"><span>باقي السنة</span><b>${toAr(100)}٪ من الإجمالي عند الحجز</b></div>
      <div class="kv"><span>حجز في الصيف فيه إجازة رسمية</span><b>أيضًا ${toAr(pay.MILESTONE_1_PCT)}٪ قبل ${toAr(pay.MILESTONE_1_DAYS_BEFORE)} يوم و${toAr(pay.MILESTONE_2_PCT)}٪ قبل ${toAr(pay.MILESTONE_2_DAYS_BEFORE)} أيام — الصيف يغلب الإجازة</b></div>
      <div class="kv"><span>إجازة رسمية في حجز برّه الصيف</span><b>${toAr(100)}٪ عند الحجز</b></div>
      <p class="small" style="line-height:1.9;margin-top:8px">
        أي ميعاد فات وقت الحجز يبقى مستحق فورًا مع الحجز، ولو جدية الحجز لوحدها غطّت ${toAr(pay.MILESTONE_1_PCT)}٪ بتتخطى المرحلة الأولى.
        <b>الميعاد آخر يوم للسداد مش اليوم الوحيد:</b> تقدر تسدد أي مرحلة أو الباقي كله في أي وقت قبل ميعادها، من غير أي غرامة، والمدفوع والباقي وجدول السداد بيتحدّثوا على طول.
        الحجز يبقى <b>مؤكد نهائي</b> عند ${toAr(100)}٪ بس، وقبل ذلك «بانتظار السداد».
        رقم المالك وعنوان الوحدة وتفاصيل الدخول بتتفتح عند ${toAr(100)}٪.
      </p>
      <div class="note danger small" style="margin-top:8px">أي مرحلة تعدّي ميعادها من غير سداد: الحجز يتلغي تلقائيًا بحكم الإلغاء المتأخر — الليلة الأولى تتحول للمالك، والباقي المدفوع يُسترد للمستأجر، والمصاريف الإدارية لا تُسترد، والوحدة ترجع للعرض.</div>
      <div class="hr"></div>
      <div class="tiny" style="font-weight:800;margin-bottom:6px">مثال: ٣ ليالي × ${money(1000)} ليلة (الصيف)</div>
      <div class="kv" style="padding:5px 0"><span>الإجمالي (٣ × ${money(1100)})</span><b>${money(3300)}</b></div>
      <div class="kv" style="padding:5px 0"><span>عند الحجز</span><b>${money(1100)}</b></div>
      <div class="kv" style="padding:5px 0"><span>قبل ٣٠ يوم</span><b>${money(550)} <span class="muted tiny">(المدفوع ${money(1650)} = ٥٠٪)</span></b></div>
      <div class="kv" style="padding:5px 0"><span>قبل ٧ أيام</span><b>${money(1650)} <span class="muted tiny">(المدفوع ${money(3300)} = ١٠٠٪)</span></b></div>
      <div class="kv" style="padding:5px 0"><span>نفس الحجز في باقي السنة</span><b>${money(3300)} عند الحجز</b></div>
    </div>

    <div class="section-title"><h2>الإجازات الرسمية ٢٠٢٧</h2></div>
    <div class="card pad">
      <p class="small muted" style="margin-bottom:6px">أي ليلة واقعة في إجازة رسمية في حجز برّه الصيف = ١٠٠٪ من الإجمالي عند الحجز. الحجز اللي بيبدأ في الصيف بيمشي ٥٠/٥٠ حتى لو فيه إجازة.</p>
      ${(CONFIG.PAYMENT.HOLIDAY_DATES || []).map((h) => `<div class="kv" style="padding:6px 0"><span>${esc(h.name || 'إجازة رسمية')}${h.tentative ? ' <span class="badge warn" style="font-size:10px;padding:2px 6px">مبدئي — حسب رؤية الهلال</span>' : ''}</span><b style="font-weight:700">${fmtDate(h.date || h)}</b></div>`).join('')}
    </div>

    <div class="section-title"><h2>قواعد عامة</h2></div>
    <div class="card pad">
      <ul class="small" style="padding-inline-start:18px;line-height:1.9;margin:0">
        <li>كل المواعيد بتتحسب <b>بتوقيت مصر</b>، بما فيها ميعاد آخر يوم للإلغاء المجاني.</li>
        <li>شاشة الإلغاء بتعرض لك <b>قبل التأكيد</b>: المبلغ اللي هيُسترد، المبلغ اللي هيتخصم، ومين بياخد إيه.</li>
        <li>المصاريف الإدارية ${toAr(c.ADMIN_FEE_PERCENT)}٪ غير مستردة في كل الحالات، ما عدا الظروف القاهرة.</li>
        <li>جدية الحجز = قيمة الليلة الأولى شاملة نصيبها من المصاريف الإدارية، والمصاريف الإدارية = ${toAr(c.ADMIN_FEE_PERCENT)}٪ من إجمالي قيمة الإقامة (عدد الليالي × سعر الليلة).</li>
        <li><b>مهلة تأكيد المالك ٢٤ ساعة:</b> لو صاحب الشاليه ما أكدش الحجز خلال ٢٤ ساعة، الحجز يتلغي ويُسترد لك المبلغ كامل شامل المصاريف الإدارية، والوحدة تتقفل من العرض. <a href="#/about">التفاصيل في «عن النسخة»</a>.</li>
        <li>التعديل والإلغاء بيتم من شاشة «حجوزاتي» في التطبيق.</li>
        <li>المحادثة مقفولة للطرفين حتى سداد ١٠٠٪ من قيمة الحجز، وبتتفتح أوتوماتيك لما يكتمل السداد.</li>
      </ul>
    </div>

    <div class="row no-print" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="print-policy">طباعة / حفظ PDF</button>
      <a class="btn" style="flex:1" href="#/about">عن النسخة</a>
    </div>
    <p class="footnote">سياسة الحجز والإلغاء · آخر تحديث: ${fullDate(c.LAST_UPDATED)} · ${esc(c.TZ_LABEL)}</p>
  `, { active: '', back: true, title: EN_ON() ? 'Booking and cancellation policy' : 'سياسة الحجز والإلغاء' });
  return { html, title: EN_ON() ? 'Booking and cancellation policy' : 'سياسة الحجز والإلغاء' };
};

ACTIONS['print-policy'] = function () { try { window.print(); } catch (e) { toast('الطباعة غير متاحة على هذا الجهاز'); } };

/* ---------- الدخول ---------- */
function loginPrompt(title) {
  return `<div class="empty" style="padding-top:26px">
    ${I.lock}
    <h2 style="font-size:18px;color:var(--ink);margin:6px 0 4px">${esc(title)} محتاجة تسجيل دخول</h2>
    <p class="small">ادخل بحساب تجريبي بضغطة واحدة.</p>
    <div class="stack" style="margin-top:14px;text-align:start">
      ${(typeof API_DEMO === 'undefined' || API_DEMO) ? `<button class="btn block" data-act="switch-demo" data-role="tenant">دخول تجريبي كمستأجر — سلمى فتحي</button>
      <button class="btn aqua block" data-act="switch-demo" data-role="owner">دخول تجريبي كمالك — عادل منصور</button>` : `<button class="btn block" data-act="login">تسجيل الدخول</button>`}
    </div>
    <p class="tiny muted" style="margin-top:12px">أو سجّل حساب جديد من صفحة الدخول.</p>
  </div>`;
}

VIEWS.login = function () {
  const html = shell(`
    <div style="text-align:center;padding:10px 0 4px">
      <div style="width:64px;height:64px;border-radius:18px;background:linear-gradient(160deg,#19b0ab,#0d5560);display:grid;place-items:center;margin:0 auto 10px">
        <span style="width:34px;height:34px;display:block">${I.logo}</span>
      </div>
      <h2 style="font-size:20px">أهلًا بك في <span class="goldshine">Luxury Vacations</span></h2>
      <p class="small muted">سجّل دخول أو اعمل حساب جديد</p>
    </div>

    <div class="card pad" style="margin-top:12px">
      ${(typeof API_DEMO === 'undefined' || API_DEMO) ? `<h3 style="font-size:14px;margin-bottom:8px">دخول تجريبي سريع</h3>` : `<h3 style="font-size:14px;margin-bottom:8px">دخول</h3>`}
      ${(typeof API_DEMO === 'undefined' || API_DEMO) ? `<button class="btn block" data-act="switch-demo" data-role="tenant">مستأجر — سلمى فتحي · 01000000014</button>
      <button class="btn aqua block" style="margin-top:8px" data-act="switch-demo" data-role="owner">مالك — عادل منصور · 01000000013</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="switch-demo" data-role="company">شركة — ساحل للاستثمار العقاري · 01000000020</button>
      <p class="tiny muted" style="margin-top:8px;text-align:center">الدخول التجريبي بضغطة واحدة — من غير كلمة مرور.</p>` : `<p class="tiny muted" style="margin:0">أدخل اسم المستخدم وكلمة المرور الخاصة بك.</p>`}
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:14px;margin-bottom:8px">دخول بحساب موجود</h3>
      <label class="field"><span>اسم المستخدم (رقم الموبايل)</span><input id="lgUser" inputmode="numeric" autocomplete="username" placeholder="01xxxxxxxxx"></label>
      <label class="field"><span>كلمة المرور</span><input id="lgPass" type="password" autocomplete="current-password" placeholder="••••••"></label>
      <button class="btn block" data-act="do-login">دخول</button>
      <p class="tiny muted" style="margin-top:6px">كل حساب له كلمة مروره الخاصة. بيانات الدخول محفوظة على السيرفر مش على الجهاز.</p>
    </div>

    <div class="card pad" style="margin-top:12px">
      <h3 style="font-size:14px;margin-bottom:8px">حساب جديد</h3>
      <label class="field"><span>الاسم بالكامل</span><input id="rgName" placeholder="الاسم زي البطاقة"></label>
      <label class="field"><span>رقم الموبايل</span><input id="rgPhone" inputmode="numeric" placeholder="01xxxxxxxxx"></label>
      <label class="field"><span>الرقم القومي (١٤ رقم)</span><input id="rgNid" inputmode="numeric" maxlength="14" placeholder="٢٩xxxxxxxxxxxx"></label>
      <label class="field"><span>نوع الحساب</span>
        <select id="rgRole"><option value="tenant">مستأجر</option><option value="owner">مالك عقار</option><option value="company">شركة (بتعرض وحدات)</option></select>
      </label>
      <label class="field"><span>كلمة المرور (٦ حروف على الأقل)</span><input id="rgPass" type="password" autocomplete="new-password" placeholder="••••••"></label>
      <button class="btn block" data-act="do-register">إنشاء الحساب</button>
      <p class="tiny muted" style="margin-top:6px">الحساب والحجوزات بتتخزن على السيرفر، وتقدر تدخل من أي جهاز.</p>
    </div>
  `, { active: '', back: true, title: 'الدخول' });
  return { html, title: 'الدخول' };
};

/* ---------- التنبيهات ---------- */
ACTIONS.notifs = function () {
  const u = me();
  if (!u) { go('#/login'); return; }
  const list = notifsFor(u.id).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  openSheet(`${sheetHead('آخر التحديثات')}
    ${list.length ? `<div class="stack">${list.map((n) => {
      const clickable = n.link || n.bookingId;
      const inner = `<div class="small">${esc(n.text)}</div>
        <div class="tiny muted" style="margin-top:4px">${fmtTime(n.at)}${clickable ? ' · اضغط للفتح' : ''}</div>`;
      return clickable
        ? `<button class="card pad flat" style="width:100%;text-align:start" data-act="notif-open" data-id="${esc(n.id)}" data-link="${esc(n.link || ('#/chat/' + n.bookingId))}">${inner}</button>`
        : `<div class="card pad flat">${inner}</div>`;
    }).join('')}</div>` : `<div class="empty">${I.bell}<p>لا يوجد تنبيهات.</p></div>`}
  `);
  list.forEach((n) => { n.read = true; });
  saveDB();
  if (typeof apiReq === 'function') { apiReq('POST', '/api/notifs/read', {}).catch(() => {}); }
};

ACTIONS['notif-open'] = function (t, d) {
  const link = d.link || '';
  closeSheet();
  const n = (DB.notifs || []).find((x) => x.id === d.id);
  if (n) { n.read = true; saveDB(); }
  if (link) go(link);
  render();
};

ACTIONS['set-theme'] = function (el) { applyTheme(el.dataset.t); render(); };
ACTIONS['owner-tab'] = function (t, d) { go(d.tab === 'props' ? '#/owner/props' : (d.tab === 'bookings' ? '#/owner/bookings' : (d.tab === 'analytics' ? '#/owner/analytics' : '#/owner'))); };
ACTIONS['switch-demo'] = async function (t, d) {
  const role = d.role || 'tenant';
  const uname = role === 'owner' ? '01000000013' : (role === 'company' ? '01000000020' : '01000000014');
  try {
    await apiLogin(uname, '123456');
  } catch (e) { toast(e.message || 'الدخول التجريبي متوقف'); return; }
  closeSheet();
  go(role === 'owner' ? '#/owner' : role === 'admin' ? '#/admin' : (role === 'company' ? '#/company' : '#/home'));
  const u = me();
  if (typeof isEN === 'function' && isEN()) {
    toast('Demo: signed in as ' + (role === 'owner' ? 'owner' : role === 'admin' ? 'admin' : 'tenant') + (u ? ', ' + u.name : ''));
  } else {
  toast('تجربة: دخلت بحساب ' + (role === 'owner' ? 'مالك' : role === 'admin' ? 'إدارة' : (role === 'company' ? 'شركة' : 'مستأجر')) + (u ? ' — ' + u.name : ''));
  }
  render();
};
ACTIONS.logout = async function () {
  await apiLogout();
  go('#/home');
  toast('تم تسجيل الخروج');
  render();
};
ACTIONS['reset-demo'] = function () {
  openSheet(`${sheetHead('تصفير البيانات التجريبية')}
    <p class="small">هيرجع كل شيء زي الأول: العقارات والحجوزات والحسابات التجريبية. أي حجز عملته بنفسك هيتشال.</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">إلغاء</button>
      <button class="btn danger" style="flex:1" data-act="reset-confirm">امسح وأعد التهيئة</button>
    </div>`);
};
ACTIONS['reset-confirm'] = async function () {
  closeSheet();
  toast('البيانات بقت على السيرفر — بنحدّثها من هناك');
  await apiSync();
  go('#/home');
  render();
};
ACTIONS['do-login'] = async function () {
  const username = toLatinDigits((document.getElementById('lgUser').value || '').trim());
  const pass = (document.getElementById('lgPass').value || '').trim();
  if (!username || !pass) { toast('اكتب اسم المستخدم وكلمة المرور'); return; }
  try {
    const r = await apiLogin(username, pass);
    const u = (r && r.user) || me();
    go(u && u.role === 'owner' ? '#/owner' : '#/home');
    toast((typeof isEN === 'function' && isEN() ? 'Welcome, ' : 'أهلًا ') + ((u && u.name) || ''));
    render();
  } catch (e) {
    toast(e.message || 'تعذر تسجيل الدخول');
  }
};
ACTIONS['do-register'] = async function () {
  const name = (document.getElementById('rgName').value || '').trim();
  const phone = toLatinDigits((document.getElementById('rgPhone').value || '').trim());
  const nid = toLatinDigits((document.getElementById('rgNid').value || '').trim());
  const pass = (document.getElementById('rgPass').value || '').trim();
  const role = document.getElementById('rgRole').value;
  if (name.length < 3) { toast('اكتب الاسم بالكامل'); return; }
  if (!/^01\d{9}$/.test(phone)) { toast('رقم الموبايل لازم ١١ رقم يبدأ بـ 01'); return; }
  if (nid && nid.length !== 14) { toast('الرقم القومي لازم ١٤ رقم'); return; }
  if (pass.length < 6) { toast('كلمة المرور ٦ حروف على الأقل'); return; }
  try {
    await apiReq('POST', '/api/register', { name: name, phone: phone, password: pass, role: role, nationalId: nid });
    await apiSync();
    toast('تم إنشاء الحساب');
    go(role === 'owner' ? '#/owner/new' : (role === 'company' ? '#/company' : '#/home'));
    render();
  } catch (e) {
    toast(e.message || 'تعذر إنشاء الحساب');
  }
};

ACTIONS['change-pass'] = function () {
  const u = me();
  if (!u) { go('#/login'); return; }
  openSheet(`${sheetHead('تغيير كلمة المرور', 'الحساب: ' + (u.username || u.phone || ''))}
    <label class="field"><span>كلمة المرور الحالية</span><input id="cpOld" type="password" autocomplete="current-password"></label>
    <label class="field"><span>كلمة المرور الجديدة (٦ حروف على الأقل)</span><input id="cpNew" type="password" autocomplete="new-password"></label>
    <label class="field"><span>تأكيد كلمة المرور الجديدة</span><input id="cpNew2" type="password" autocomplete="new-password"></label>
    <div class="note info small" style="margin-top:6px">لما تحفظ، أي جهاز تاني داخل بنفس الحساب هيتقفل، وهتفضل إنت داخل على الجهاز ده.</div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn ghost" style="flex:1" data-act="close-sheet">إلغاء</button>
      <button class="btn" style="flex:1.4" id="cpSave">حفظ كلمة المرور</button>
    </div>`, {
    onMount: (root) => {
      root.querySelector('#cpSave').addEventListener('click', async () => {
        const cur = root.querySelector('#cpOld').value;
        const nx = root.querySelector('#cpNew').value;
        const nx2 = root.querySelector('#cpNew2').value;
        if (!cur) { toast('اكتب كلمة المرور الحالية'); return; }
        if (nx.length < 6) { toast('كلمة المرور الجديدة ٦ حروف على الأقل'); return; }
        if (nx !== nx2) { toast('التأكيد غير مطابق'); return; }
        const btn = root.querySelector('#cpSave');
        btn.disabled = true;
        try {
          await apiReq('POST', '/api/password', { current: cur, next: nx });
          closeSheet();
          toast('تم تغيير كلمة المرور');
        } catch (e) {
          btn.disabled = false;
          toast(e.message || 'تعذر تغيير كلمة المرور');
        }
      });
    }
  });
};
