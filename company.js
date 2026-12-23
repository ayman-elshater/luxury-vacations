/* ---------- البنود ١١–١٣: حسابات الشركات ---------- */
(function () {
  function ensureCompany() {
    if (typeof DB === 'undefined' || !DB || !DB.users) return null;
    DB.users = DB.users || [];
    let c = DB.users.find((u) => u.role === 'company');
    if (!c) {
      c = { id: 'u-company1', name: 'شركة ساحل للاستثمار العقاري', phone: '01000000001', role: 'company',
        since: '2026-11-01', verified: false, company: { legal: '', cr: '', tax: '', lic: '', docs: [], status: 'none', note: '' } };
      DB.users.push(c);
      saveDB();
    }
    if (!c.company) { c.company = { legal: '', cr: '', tax: '', lic: '', docs: [], status: 'none', note: '' }; }
    return c;
  }
  // وحدتين تجريبيتين للشركة عشان البروفايل يبان فيه شغل
  (function seedCompanyProps() {
    const c = ensureCompany();
    if (!c) return;
    const mine = DB.properties.filter((p) => p.ownerId === c.id);
    if (!mine.length) {
      const take = DB.properties.filter((p) => p.ownerId !== c.id).slice(-2);
      take.forEach((p) => { p.ownerId = c.id; });
      saveDB();
    }
  })();
  window.companyOf = ensureCompany;

  function companyProps(id) { return DB.properties.filter((p) => p.ownerId === id); }

  VIEWS.company = function (parts) {
    const c = ensureCompany();
    const u = me();
    const mine = u && u.id === c.id;
    const props = companyProps(c.id);
    const co = c.company;
    const statusText = { none: 'مش متوثّقة', pending: 'طلب التوثيق تحت المراجعة', approved: 'موثّقة', rejected: 'الطلب مرفوض' }[co.status] || 'مش متوثّقة';

    const form = `<div class="card pad" style="margin-top:12px">
      <h3 style="font-size:15px;margin-bottom:8px">توثيق الشركة</h3>
      <label class="field"><span>اسم الكيان القانوني</span><input id="coLegal" value="${esc(co.legal)}"></label>
      <label class="field"><span>رقم السجل التجاري</span><input id="coCr" inputmode="numeric" value="${esc(co.cr)}"></label>
      <label class="field"><span>الرقم الضريبي</span><input id="coTax" inputmode="numeric" value="${esc(co.tax)}"></label>
      <label class="field"><span>رقم الترخيص (اختياري)</span><input id="coLic" value="${esc(co.lic)}"></label>
      <div class="small muted" style="margin:8px 0 4px">مستندات مطلوبة: البطاقة الضريبية، السجل التجاري، والترخيص (اختياري)</div>
      <div class="stack" style="gap:6px">
        ${['البطاقة الضريبية', 'السجل التجاري', 'الترخيص'].map((n, i) => `<label class="card pad flat row between" style="align-items:center;gap:8px">
          <span class="small">${n}</span>
          <span class="tiny ${(co.docs || []).indexOf(i) > -1 ? 'badge ok' : 'muted'}">${(co.docs || []).indexOf(i) > -1 ? 'مرفوع' : 'ارفع صورة'}</span>
          <input type="file" accept="image/*" data-act="co-doc" data-i="${i}" style="display:none">
          <button class="btn ghost sm" data-act="co-pick" data-i="${i}">اختيار</button>
        </label>`).join('')}
      </div>
      <button class="btn block" data-act="co-submit" style="margin-top:10px">إرسال طلب التوثيق</button>
      <div class="tiny muted" style="margin-top:6px">النسخة التجريبية: المستندات بتتسجل بالاسم بس، مفيش صور حقيقية بتترفع.</div>
    </div>`;

    const list = props.map((p) => `<div class="card pad flat" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div><div class="small" style="font-weight:800">${esc(p.title)}</div>
        <div class="tiny muted">${esc(locName(p.location))} · ${p.suspended ? 'موقوفة' : 'منشورة'}</div></div>
        <div class="row" style="gap:6px">
          <a class="btn ghost sm" href="#/property/${p.id}">عرض</a>
          <button class="btn ghost sm" data-act="co-suspend" data-id="${p.id}">${p.suspended ? 'تنشيط' : 'إيقاف'}</button>
        </div>
      </div>`).join('');

    const html = shell(`
      <div class="card pad" style="text-align:center">
        <div style="width:64px;height:64px;border-radius:16px;background:var(--aqua-soft);display:grid;place-items:center;margin:0 auto 8px;color:var(--sea-500)">${I.user}</div>
        <div style="font-size:17px;font-weight:800">${esc(c.name)} ${co.status === 'approved' ? '<span class="badge ok" style="font-size:10px;padding:2px 6px">موثّق</span>' : ''}</div>
        <div class="small muted" style="margin-top:2px">حساب شركة · ${statusText}</div>
        <div class="stats" style="margin-top:12px;grid-template-columns:1fr 1fr">
          <div class="stat"><b>${toAr(props.length)}</b><span>وحدة</span></div>
          <div class="stat"><b>${toAr(DB.bookings.filter((b) => props.some((p) => p.id === b.propertyId)).length)}</b><span>حجز</span></div>
        </div>
      </div>
      <h3 style="margin:16px 0 8px;font-size:15px">وحدات الشركة</h3>
      <div class="stack">${list || '<div class="empty"><p>مفيش وحدات.</p></div>'}</div>
      <a class="btn block" href="#/owner/new" style="margin-top:10px">${I.plus} أضف وحدة</a>
      ${mine ? form : ''}
    `, { back: true, title: 'بروفايل الشركة', active: 'account' });
    return { html: html, title: 'بروفايل الشركة' };
  };

  ACTIONS['co-pick'] = function (t, d) {
    const inp = document.querySelector('input[data-act="co-doc"][data-i="' + d.i + '"]');
    if (inp) inp.click();
  };
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el || el.getAttribute('data-act') !== 'co-doc') return;
    const c = ensureCompany();
    const i = Number(el.getAttribute('data-i'));
    c.company.docs = c.company.docs || [];
    if (c.company.docs.indexOf(i) < 0) c.company.docs.push(i);
    saveDB();
    render();
    toast('اتسجل اسم المستند (نسخة تجريبية)');
  });
  ACTIONS['co-submit'] = function () {
    const c = ensureCompany();
    const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    c.company.legal = v('coLegal'); c.company.cr = v('coCr'); c.company.tax = v('coTax'); c.company.lic = v('coLic');
    if (!c.company.legal || !c.company.cr || !c.company.tax) { toast('اكمل اسم الكيان والسجل والرقم الضريبي'); return; }
    if ((c.company.docs || []).length < 2) { toast('ارفع البطاقة الضريبية والسجل التجاري'); return; }
    c.company.status = 'pending';
    saveDB();
    (DB.users || []).filter((u) => u.role === 'admin').forEach((a) => pushNotif(a.id, 'طلب توثيق شركة جديد: ' + c.name));
    render();
    toast('طلب التوثيق اتبعت للمراجعة');
  };
  ACTIONS['co-suspend'] = function (t, d) {
    const p = DB.properties.find((x) => x.id === d.id);
    if (!p) return;
    p.suspended = !p.suspended;
    saveDB(); render();
    toast(p.suspended ? 'الوحدة اتوقفت' : 'الوحدة اتنشطت');
  };
  ACTIONS['co-approve'] = function (t, d) {
    const c = user(d.id);
    if (!c) return;
    c.company.status = 'approved';
    c.verified = true;
    saveDB(); render();
    pushNotif(c.id, 'تم توثيق شركتك — البادج ظهر على بروفايلك وعلى كل وحداتك.');
    toast('اتوثقت الشركة');
  };
  ACTIONS['co-reject'] = function (t, d) {
    const c = user(d.id);
    if (!c) return;
    c.company.status = 'rejected';
    c.verified = false;
    saveDB(); render();
    pushNotif(c.id, 'طلب توثيق شركتك اترفض — راجع البيانات والمستندات وابعت تاني.');
    toast('الطلب اترفض');
  };

  /* إضافات للشاشات: زر دخول الشركة + قسم المراجعة في لوحة الإدارة */
  function inject() {
    const main = document.querySelector('main.page');
    if (!main) return;
    const h = location.hash;
    if ((h === '#/login' || h === '') && !document.getElementById('companyLogin')) {
      const box = document.createElement('div');
      box.id = 'companyLogin';
      box.className = 'card pad';
      box.style.marginTop = '12px';
      box.innerHTML = '<div class="small" style="font-weight:800;margin-bottom:6px">حساب شركة</div>' +
        '<div class="tiny muted" style="margin-bottom:8px">الشركات بتعرض وحداتها للإيجار وتوثّق نفسها بالسجل التجاري والبطاقة الضريبية.</div>' +
        '<button class="btn block" data-act="login-company">دخول كشركة (تجريبي)</button>';
      main.appendChild(box);
    }
    if (h.indexOf('#/admin') > -1 && !document.getElementById('coReview')) {
      const c = ensureCompany();
      const box = document.createElement('div');
      box.id = 'coReview';
      box.className = 'card pad';
      box.style.marginTop = '12px';
      const st = c.company.status;
      box.innerHTML = '<h3 style="font-size:15px;margin-bottom:6px">طلبات توثيق الشركات</h3>' +
        (st === 'pending' ? `<div class="small">${esc(c.name)} — ${esc(c.company.legal || '—')} · سجل ${esc(c.company.cr || '—')} · ضريبي ${esc(c.company.tax || '—')}</div>
          <div class="row" style="gap:8px;margin-top:8px">
            <button class="btn sm" data-act="co-approve" data-id="${c.id}">قبول</button>
            <button class="btn ghost sm" data-act="co-reject" data-id="${c.id}">رفض</button>
          </div>` : '<div class="tiny muted">مفيش طلبات جديدة.</div>');
      main.appendChild(box);
    }
  }
  window.addEventListener('hashchange', () => setTimeout(inject, 90));
  const app = document.getElementById('app');
  if (app) new MutationObserver(inject).observe(app, { childList: true, subtree: false });
  setTimeout(function () { try { ensureCompany(); inject(); } catch (e) {} }, 500);
})();
