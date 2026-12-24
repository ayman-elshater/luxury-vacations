/* ===========================================================
   حسابات الشركات: تسجيل، توثيق بالسجل التجاري والبطاقة الضريبية،
   ومراجعة الإدارة. الوحدات مبتنشرش غير بعد التوثيق.
   البيانات كلها على السيرفر (accounts.data.company).
   =========================================================== */
(function () {
  const DOC_NAMES = ['البطاقة الضريبية', 'السجل التجاري', 'الترخيص'];
  const STATUS = {
    none: { label: 'غير موثّقة', tone: 'muted' },
    pending: { label: 'طلب التوثيق تحت المراجعة', tone: 'warn' },
    approved: { label: 'موثّقة', tone: 'ok' },
    rejected: { label: 'الطلب مرفوض', tone: 'danger' }
  };
  const coOf = (u) => (u && u.company) || {};
  const coStatus = (u) => coOf(u).status || 'none';
  const coLabel = (s) => (STATUS[s] || STATUS.none).label;
  const coTone = (s) => (STATUS[s] || STATUS.none).tone;

  /* تصغير الصورة قبل الرفع عشان تتحفظ في مكان واحد وتفتح عند الإدارة */
  function shrinkImage(file, cb) {
    const fr = new FileReader();
    fr.onload = function () {
      const img = new Image();
      img.onload = function () {
        const max = 1000;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * k));
        cv.height = Math.max(1, Math.round(img.height * k));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = function () { cb(null); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(null); };
    fr.readAsDataURL(file);
  }

  function docsOf(u) { const d = coOf(u).docs || []; return [d[0] || null, d[1] || null, d[2] || null]; }

  const DEMO_DOCS = (typeof API_DEMO === 'undefined') ? true : !!API_DEMO;

  function docRow(u, i) {
    const d = docsOf(u)[i];
    const tail = DEMO_DOCS
      ? '<span class="tiny muted">نموذج تجريبي</span>'
      : '<input type="file" accept="image/*" data-act="co-doc" data-i="' + i + '" style="display:none">' +
        '<button class="btn ghost sm" data-act="co-pick" data-i="' + i + '">' + (d ? 'تغيير' : 'اختيار') + '</button>';
    return '<div class="card pad flat row between" style="align-items:center;gap:8px">' +
      '<span class="small">' + DOC_NAMES[i] + '</span>' +
      '<span class="tiny ' + (d ? 'badge ok' : 'muted') + '">' + (d ? 'مرفوع' : (DEMO_DOCS ? 'لسه' : 'ارفع صورة')) + '</span>' +
      tail +
      '</div>';
  }

  VIEWS.company = function () {
    const u = me();
    if (!u) {
      return { html: shell('<div class="empty"><p>سجّل الدخول أولًا لعرض صفحة الشركة.</p><a class="btn" href="#/login">دخول</a></div>', { back: true, title: 'الشركة' }), title: 'الشركة' };
    }
    if (u.role !== 'company') {
      return { html: shell('<div class="empty"><p>هذه الصفحة مخصصة لحسابات الشركات فقط.</p><a class="btn" href="#/account">حسابي</a></div>', { back: true, title: 'الشركة', active: 'account' }), title: 'الشركة' };
    }
    const co = coOf(u);
    const st = coStatus(u);
    const approved = st === 'approved';
    const units = DB.properties.filter((p) => p.ownerId === u.id);
    const bookings = DB.bookings.filter((b) => units.some((p) => p.id === b.propertyId));

    const form = '<div class="card pad" style="margin-top:12px">' +
      '<h3 style="font-size:15px;margin-bottom:4px">توثيق الشركة</h3>' +
      '<p class="tiny muted" style="margin-bottom:8px">' + (approved ? 'الشركة موثقة — يمكنك تعديل البيانات والمستندات، وأي تعديل يُعيد الطلب للمراجعة.' : 'التوثيق مطلوب قبل نشر أي وحدة. تُرسَل البيانات إلى الإدارة للمراجعة.') + '</p>' +
      '<label class="field"><span>اسم الكيان القانوني</span><input id="coLegal" value="' + esc(co.legal || u.name || '') + '"></label>' +
      '<label class="field"><span>رقم السجل التجاري</span><input id="coCr" inputmode="numeric" value="' + esc(co.cr || '') + '"></label>' +
      '<label class="field"><span>الرقم الضريبي</span><input id="coTax" inputmode="numeric" value="' + esc(co.tax || '') + '"></label>' +
      '<label class="field"><span>رقم الترخيص (اختياري)</span><input id="coLic" value="' + esc(co.lic || '') + '"></label>' +
      '<div class="small muted" style="margin:8px 0 4px">مستندات مطلوبة: البطاقة الضريبية والسجل التجاري (الترخيص اختياري)</div>' +
      '<div class="stack" style="gap:6px">' + [0, 1, 2].map((i) => docRow(u, i)).join('') + '</div>' +
      (DEMO_DOCS ? '<button class="btn ghost block" data-act="co-sample" style="margin-top:8px">استخدام النماذج التجريبية للمستندات</button>' +
        '<div class="tiny muted" style="margin-top:4px">النسخة التجريبية بتستخدم نماذج جاهزة، ومفيش رفع صور حقيقية.</div>' : '') +
      '<button class="btn block" data-act="co-submit" style="margin-top:10px">' + (st === 'pending' ? 'تحديث الطلب' : 'إرسال طلب التوثيق') + '</button>' +
      '<div class="tiny muted" style="margin-top:6px">تُحفَظ المستندات مع حساب الشركة على السيرفر، ولا تظهر لغير الإدارة.</div>' +
      '</div>';

    const list = units.map((p) => '<div class="card pad flat" style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<div><div class="small" style="font-weight:800">' + esc(p.title) + '</div>' +
        '<div class="tiny muted">' + esc(locName(p.location)) + ' · ' + (approved ? (p.suspended ? 'موقوفة' : 'منشورة') : 'مخفي حتى التوثيق') + '</div></div>' +
        '<a class="btn ghost sm" href="#/property/' + p.id + '">عرض</a>' +
      '</div>').join('');

    const note = st === 'rejected' && co.note ? '<div class="note warn small" style="margin-top:10px">سبب الرفض: ' + esc(co.note) + '</div>' : '';
    const pendingNote = st === 'pending' ? '<div class="note info small" style="margin-top:10px">وصل طلبك إلى الإدارة وهو بانتظار المراجعة. ستصل إليك رسالة بمجرد صدور القرار.</div>' : '';
    const blockNote = !approved ? '<div class="note warn small" style="margin-top:10px">النشر متاح بعد التوثيق. وإلى أن توافق الإدارة، لن تظهر أي وحدة تضيفها في البحث أو الصفحة الرئيسية.</div>' : '';

    const html = shell('<div class="card pad" style="text-align:center">' +
        '<div style="width:64px;height:64px;border-radius:16px;background:var(--aqua-soft);display:grid;place-items:center;margin:0 auto 8px;color:var(--sea-500)">' + I.user + '</div>' +
        '<div style="font-size:17px;font-weight:800">' + esc(u.name) + ' ' + (approved ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">موثّق</span>' : '') + '</div>' +
        '<div class="small muted" style="margin-top:2px">حساب شركة · <span class="badge ' + coTone(st) + '" style="font-size:11px">' + coLabel(st) + '</span></div>' +
        '<div class="stats" style="margin-top:12px;grid-template-columns:1fr 1fr">' +
          '<div class="stat"><b>' + toAr(units.length) + '</b><span>وحدة</span></div>' +
          '<div class="stat"><b>' + toAr(bookings.length) + '</b><span>حجز</span></div>' +
        '</div>' +
      '</div>' + note + pendingNote + blockNote +
      '<h3 style="margin:16px 0 8px;font-size:15px">وحدات الشركة</h3>' +
      '<div class="stack">' + (list || '<div class="empty"><p>لا توجد وحدات بعد.</p></div>') + '</div>' +
      '<a class="btn block" href="#/owner/new" style="margin-top:10px">' + I.plus + ' أضف وحدة</a>' +
      form,
      { back: true, title: 'بروفايل الشركة', active: 'account' });
    return { html, title: 'بروفايل الشركة' };
  };

  /* ---------- رفع المستندات ---------- */
  ACTIONS['co-pick'] = function (t, d) {
    const inp = document.querySelector('input[data-act="co-doc"][data-i="' + d.i + '"]');
    if (inp) inp.click();
  };
  document.addEventListener('change', function (e) {
    const el = e.target;
    if (!el || el.getAttribute('data-act') !== 'co-doc') return;
    const file = el.files && el.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('اختار صورة'); return; }
    toast('جارٍ رفع الصورة…');
    shrinkImage(file, async function (dataUrl) {
      if (!dataUrl) { toast('الصورة غير واضحة — جرّب صورة أخرى'); return; }
      try {
        await apiReq('POST', '/api/company/doc', { index: Number(el.getAttribute('data-i')), name: file.name, dataUrl });
        await apiSync();
        render();
        toast('تم رفع المستند');
      } catch (err) { toast(err.message || 'الرفع فشل'); }
    });
  });

  /* نماذج مستندات جاهزة للنسخة التجريبية (مفيش رفع صور حقيقية) */
  function sampleDoc(title, sub) {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 400;
    const x = c.getContext('2d');
    x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, 640, 400);
    x.strokeStyle = '#c9c5b9'; x.lineWidth = 6; x.strokeRect(12, 12, 616, 376);
    x.fillStyle = '#0b3b45';
    x.font = 'bold 30px sans-serif'; x.direction = 'rtl'; x.textAlign = 'center';
    x.fillText(title, 320, 90);
    x.font = '20px sans-serif'; x.fillStyle = '#5b6b6e';
    x.fillText(sub, 320, 135);
    x.strokeStyle = '#e3ded2'; x.lineWidth = 2;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(80, 185 + i * 28); x.lineTo(560, 185 + i * 28); x.stroke(); }
    x.beginPath(); x.arc(520, 330, 42, 0, Math.PI * 2); x.strokeStyle = '#2fc3bd'; x.lineWidth = 3; x.stroke();
    x.font = 'bold 15px sans-serif'; x.fillStyle = '#2fc3bd';
    x.fillText('نموذج', 520, 328); x.fillText('تجريبي', 520, 348);
    return c.toDataURL('image/jpeg', 0.85);
  }

  ACTIONS['co-sample'] = async function () {
    const subs = ['نموذج تجريبي — بيانات وهمية', 'نموذج تجريبي — بيانات وهمية', 'نموذج تجريبي — بيانات وهمية'];
    try {
      for (let i = 0; i < 3; i++) {
        const dataUrl = sampleDoc(DOC_NAMES[i], subs[i]);
        await apiReq('POST', '/api/company/doc', { index: i, name: 'sample-' + (i + 1) + '.jpg', dataUrl: dataUrl });
      }
      await apiSync();
      render();
      toast('تم تجهيز النماذج التجريبية');
    } catch (e) { toast(e.message || 'تعذر تجهيز النماذج'); }
  };

  ACTIONS['co-submit'] = async function () {
    const v = (id) => { const x = document.getElementById(id); return x ? x.value.trim() : ''; };
    try {
      await apiReq('POST', '/api/company/submit', { legal: v('coLegal'), cr: v('coCr'), tax: v('coTax'), lic: v('coLic') });
      await apiSync();
      render();
      toast('أُرسِل طلب التوثيق للمراجعة');
    } catch (e) { toast(e.message || 'لا أستطيع أبعت الطلب'); }
  };

  /* ---------- دخول الشركة ---------- */
  ACTIONS['login-company'] = async function () {
    const u = me();
    if (u && u.role === 'company') { go('#/company'); return; }
    if (u && u.role !== 'company') { toast('أنت مسجّل الدخول بحساب آخر — اخرج أولًا لتسجيل الدخول كشركة'); return; }
    if (typeof API_DEMO !== 'undefined' && API_DEMO) {
      try {
        await apiLogin('01000000020', '123456');
        closeSheet();
        go('#/company');
        render();
        toast('دخلت بحساب شركة تجريبي');
        return;
      } catch (e) { toast(e.message || 'الدخول التجريبي متوقف'); return; }
    }
    go('#/login');
  };

  /* ---------- قسم المراجعة في لوحة الإدارة ---------- */
  let CO_LIST = null;
  async function loadCompanies(force) {
    if (CO_LIST && !force) return CO_LIST;
    try { const r = await apiReq('GET', '/api/admin/companies'); CO_LIST = r.companies || []; } catch (e) { CO_LIST = []; }
    return CO_LIST;
  }

  function coReviewHtml(list) {
    if (!list.length) return '<div class="tiny muted">لا توجد شركات مسجلة.</div>';
    return list.map((c) => {
      const st = (c.company || {}).status || 'none';
      const docs = (c.company || {}).docs || [];
      const thumbs = [0, 1, 2].map((i) => {
        const d = docs[i];
        if (!d) return '<div class="tiny muted" style="flex:1">' + DOC_NAMES[i] + ': —</div>';
        return '<div style="flex:1;text-align:center"><img src="' + d.dataUrl + '" alt="" style="width:100%;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line)"><div class="tiny muted" style="margin-top:2px">' + DOC_NAMES[i] + '</div></div>';
      }).join('');
      const actions = st === 'pending'
        ? '<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-act="co-approve" data-id="' + c.id + '">قبول</button><button class="btn ghost sm" data-act="co-reject" data-id="' + c.id + '">رفض</button></div>'
        : '<div class="tiny muted" style="margin-top:6px">الحالة: ' + coLabel(st) + '</div>';
      return '<div class="card pad flat" style="margin-top:8px">' +
        '<div class="row between"><b class="small">' + esc(c.name) + '</b><span class="badge ' + coTone(st) + '" style="font-size:10px">' + coLabel(st) + '</span></div>' +
        '<div class="tiny muted" style="margin-top:3px">' + esc(c.company.legal || '—') + ' · سجل ' + esc(c.company.cr || '—') + ' · ضريبي ' + esc(c.company.tax || '—') + ' · ' + toAr(c.units || 0) + ' وحدة</div>' +
        '<div class="row" style="gap:6px;margin-top:8px">' + thumbs + '</div>' +
        actions + '</div>';
    }).join('');
  }

  function paintAdmin(box, list) {
    box.innerHTML = '<h3 style="font-size:15px;margin-bottom:6px">طلبات توثيق الشركات</h3>' + coReviewHtml(list);
  }

  function inject() {
    const main = document.querySelector('main.page');
    if (!main) return;
    const h = location.hash;
    if ((h === '#/login' || h === '') && !document.getElementById('companyLogin') && !(me() && me().role === 'company')) {
      const box = document.createElement('div');
      box.id = 'companyLogin';
      box.className = 'card pad';
      box.style.marginTop = '12px';
      box.innerHTML = '<div class="small" style="font-weight:800;margin-bottom:6px">حساب شركة</div>' +
        '<div class="tiny muted" style="margin-bottom:8px">تعرض الشركات وحداتها للإيجار بعد توثيق السجل التجاري والبطاقة الضريبية.</div>' +
        '<button class="btn block" data-act="login-company">دخول كشركة (تجريبي)</button>';
      main.appendChild(box);
    }
    if (h.indexOf('#/admin') > -1 && isAdmin() && !document.getElementById('fmReview')) {
      const fbox = document.createElement('div');
      fbox.id = 'fmReview';
      fbox.className = 'card pad';
      fbox.style.marginTop = '12px';
      fbox.innerHTML = fmReviewHtml();
      main.appendChild(fbox);
    }
    if (h.indexOf('#/admin') > -1 && isAdmin() && !document.getElementById('coReview')) {
      const box = document.createElement('div');
      box.id = 'coReview';
      box.className = 'card pad';
      box.style.marginTop = '12px';
      box.innerHTML = '<div class="tiny muted">جارٍ تحميل طلبات الشركات…</div>';
      main.appendChild(box);
      loadCompanies(true).then((list) => paintAdmin(box, list));
    }
  }

  ACTIONS['co-approve'] = async function (t, d) {
    try {
      await apiReq('POST', '/api/admin/companies/review', { id: d.id, decision: 'approved' });
      await apiSync();
      const box = document.getElementById('coReview');
      const list = await loadCompanies(true);
      if (box) paintAdmin(box, list);
      toast('تم توثيق الشركة');
    } catch (e) { toast(e.message || 'لا أستطيع أوثق'); }
  };
  ACTIONS['co-reject'] = async function (t, d) {
    try {
      await apiReq('POST', '/api/admin/companies/review', { id: d.id, decision: 'rejected', note: 'مستندات غير واضحة — ارفع صور أوضح' });
      await apiSync();
      const box = document.getElementById('coReview');
      const list = await loadCompanies(true);
      if (box) paintAdmin(box, list);
      toast('تم رفض الطلب');
    } catch (e) { toast(e.message || 'لا أستطيع أرفض'); }
  };

  window.addEventListener('hashchange', () => setTimeout(inject, 90));
  const app = document.getElementById('app');
  if (app) new MutationObserver(inject).observe(app, { childList: true, subtree: false });
  setTimeout(function () { try { inject(); } catch (e) {} }, 500);
  /* ---------- طلبات الإلغاء بالظروف القاهرة (قرار الإدارة) ---------- */
  function fmPending() {
    return (DB.bookings || []).filter((b) => b.cancelRequest && b.cancelRequest.status === 'pending');
  }

  function fmReviewHtml() {
    const list = fmPending();
    let html = '<h3 style="font-size:15px;margin-bottom:6px">طلبات إلغاء بالظروف القاهرة</h3>';
    if (!list.length) return html + '<div class="tiny muted">لا توجد طلبات مفتوحة.</div>';
    html += list.map((b) => {
      const p = prop(b.propertyId) || { title: '—' };
      const t = (DB.users || []).filter((x) => x.id === b.tenantId)[0] || { name: '—' };
      const o = cancelOutcome(b, { forceMajeure: true });
      return '<div class="card pad flat" style="margin-top:8px">' +
        '<div class="row between"><b class="small">' + esc(b.code) + '</b><span class="badge warn" style="font-size:10px">بانتظار قرار الإدارة</span></div>' +
        '<div class="tiny muted" style="margin-top:3px">' + esc(p.title) + ' · ' + esc(t.name) + ' · ' + fmtDateShort(b.checkIn) + ' ' + dateArrow() + ' ' + fmtDateShort(b.checkOut) + '</div>' +
        '<div class="tiny" style="margin-top:4px">المدفوع: <b>' + money(o.paid) + '</b> · في حال الموافقة: يُسترد له <b>' + money(o.refund) + '</b> كاملة، وللمالك <b>' + money(o.toOwner) + '</b></div>' +
        '<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-act="fm-approve" data-id="' + b.id + '">موافقة — استرداد كامل ١٠٠٪</button><button class="btn ghost sm" data-act="fm-reject" data-id="' + b.id + '">رفض الطلب</button></div>' +
        '</div>';
    }).join('');
    return html;
  }

  function fmRepaint() {
    const box = document.getElementById('fmReview');
    if (box) box.innerHTML = fmReviewHtml();
  }

  ACTIONS['fm-approve'] = async function (t, d) {
    try {
      await apiReq('POST', '/api/bookings/' + encodeURIComponent(d.id) + '/cancel-decision', { decision: 'approve' });
      await apiSync();
      toast('تمت الموافقة — استرداد كامل');
      render();
    } catch (e) { toast(e.message || 'تعذر تنفيذ الموافقة'); }
  };

  ACTIONS['fm-reject'] = async function (t, d) {
    try {
      await apiReq('POST', '/api/bookings/' + encodeURIComponent(d.id) + '/cancel-decision', { decision: 'reject' });
      await apiSync();
      toast('تم رفض الطلب');
      render();
    } catch (e) { toast(e.message || 'تعذر رفض الطلب'); }
  };
})();
