/* ===========================================================
   ساحلي — لوحة الإدارة: توثيق العقارات، طلبات الفحص، الهويات، البوابة
   =========================================================== */

VIEWS.admin = function (parts) {
  const u = me();
  if (!u || u.role !== 'admin') {
    return {
      html: shell(`<div class="empty">${I.lock}
        <h2 style="font-size:18px;color:var(--ink);margin:6px 0 4px">لوحة الإدارة</h2>
        <p class="small">محتاجة حساب إدارة.</p>
        <button class="btn block" style="margin-top:14px" data-act="switch-demo" data-role="admin">دخول تجريبي كإدارة</button>
      </div>`, { active: '', back: true, title: 'الإدارة' }), title: 'الإدارة'
    };
  }
  const tab = ['inspections', 'ids', 'gateway', 'props', 'revenue'].indexOf(parts[0]) > -1 ? parts[0] : 'inspections';
  const props = DB.properties;
  const requests = DB.inspections.slice().sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));
  const paid = requests.filter((r) => r.status === 'paid');
  const inspected = props.filter((p) => p.verification === 'inspected');

  const tabs = `<div class="seg" style="margin-bottom:12px">
    <button class="${tab === 'inspections' ? 'on' : ''}" data-act="admin-tab" data-tab="inspections">الفحص (${paid.length})</button>
    <button class="${tab === 'props' ? 'on' : ''}" data-act="admin-tab" data-tab="props">العقارات</button>
    <button class="${tab === 'ids' ? 'on' : ''}" data-act="admin-tab" data-tab="ids">الهويات</button>
    <button class="${tab === 'revenue' ? 'on' : ''}" data-act="admin-tab" data-tab="revenue">الإيرادات</button>
    <button class="${tab === 'gateway' ? 'on' : ''}" data-act="admin-tab" data-tab="gateway">البوابة</button>
  </div>`;

  let body = '';

  if (tab === 'revenue') {
    const feeRows = [];
    DB.bookings.forEach((b) => (b.pays || []).forEach((x) => {
      if (x.kind === 'fee') feeRows.push({ at: x.at, code: b.code, property: (prop(b.propertyId) || {}).title || '', amount: x.amount, status: x.status });
    }));
    feeRows.sort((a, b) => (a.at < b.at ? 1 : -1));
    const feeTotal = feeRows.reduce((s2, r) => s2 + r.amount, 0);
    body = `<div class="card pad" style="margin-bottom:12px;background:#fff">
        <div class="small muted">إجمالي المصاريف الإدارية المحصّلة (١٠٪)</div>
        <div style="font-size:27px;font-weight:800;color:#127d3f;margin:2px 0 6px">+${money(feeTotal)}</div>
        <div class="tiny muted">${feeRows.length} عملية · المصاريف الإدارية إيراد التطبيق، لا تُسترد في أي حال من الأحوال، ومش بتدخل محفظة المالك.</div>
      </div>
      <div class="card pad">
        ${feeRows.length ? feeRows.map((r) => `<div class="kv">
          <span style="flex:1;min-width:0">${esc(r.property)}<div class="tiny muted">${fmtTime(r.at)} · ${esc(r.code)}</div></span>
          <b style="color:#127d3f;white-space:nowrap">+${money(r.amount)}</b>
        </div>`).join('') : '<p class="small muted">مفيش مصاريف محصّلة بعد.</p>'}
        <div class="kv total"><span>الإجمالي</span><b style="color:#127d3f">+${money(feeTotal)}</b></div>
      </div>`;
  }


  if (tab === 'inspections') {
    body = `<div class="stats" style="margin-bottom:12px">
        <div class="stat"><b>${paid.length}</b><span>طلب مدفوع</span></div>
        <div class="stat"><b>${inspected.length}</b><span>عقار موثق</span></div>
        <div class="stat"><b>${props.length - inspected.length}</b><span>غير موثق</span></div>
      </div>
      ${requests.length ? requests.map((r) => {
        const p = prop(r.propertyId);
        const st = r.status === 'paid' ? { l: 'مدفوع — بانتظار الزيارة', t: 'info' }
          : r.status === 'completed' ? { l: 'تم الفحص', t: 'ok' }
          : r.status === 'failed' ? { l: 'الفحص لم يطابق', t: 'danger' }
          : { l: 'غير مدفوع', t: 'warn' };
        return `<div class="card pad" style="margin-bottom:10px">
          <div class="row between">
            <span class="badge ${st.t}">${esc(st.l)}</span>
            <span class="tiny muted">${fmtTime(r.requestedAt)}</span>
          </div>
          <div style="font-weight:800;margin-top:8px">${esc(p ? p.title : '—')}</div>
          <div class="small muted">${esc(p ? locName(p.location) : '')} · رسوم ${money(r.fee)} · مفتش: ${esc(r.inspector || 'لم يُعيّن')}</div>
          ${r.notes ? `<div class="tiny muted" style="margin-top:4px">ملاحظات: ${esc(r.notes)}</div>` : ''}
          ${r.status === 'paid'
            ? `<button class="btn sm block" style="margin-top:9px" data-act="inspection-complete" data-id="${r.id}">تسجيل الزيارة وتوثيق العقار</button>`
            : ''}
        </div>`;
      }).join('') : `<div class="empty">${I.check}<p>مفيش طلبات فحص.</p></div>`}
      <div class="note info small">التوثيق مش بيتفعّل غير بعد: طلب اختياري من المالك ← دفع رسوم الفحص ← زيارة مسجلة من المفتش.</div>`;
  }

  if (tab === 'props') {
    body = props.map((p) => {
      const v = p.verification === 'inspected';
      return `<div class="card pad" style="margin-bottom:9px">
        <div class="row between">
          <div style="font-weight:800">${esc(p.title)}</div>
          <span class="${v ? 'badge ok' : 'unverified'}">${v ? '✓ ' + esc(CONFIG.VERIFICATION.BADGE_TEXT) : esc(CONFIG.VERIFICATION.UNVERIFIED_TEXT)}</span>
        </div>
        <div class="small muted">${esc(locName(p.location))} · ${esc(user(p.ownerId) ? user(p.ownerId).name : '')}</div>
        <div class="tiny muted" style="margin-top:4px">${v ? 'آخر فحص: ' + fmtTime(p.inspectedAt) : 'بيظهر في البحث بدون شارة'}</div>
      </div>`;
    }).join('');
  }

  if (tab === 'ids') {
    const users = DB.users.filter((x) => x.role !== 'admin');
    body = users.map((x) => {
      const doc = x.idDoc;
      const st = doc ? (ID_STATUS[doc.status] || { label: doc.status, tone: 'muted' }) : { label: 'لم يرفع', tone: 'muted' };
      return `<div class="card pad" style="margin-bottom:9px">
        <div class="row between">
          <div style="font-weight:800">${esc(x.name)}</div>
          <span class="badge ${st.tone}">${esc(st.label)}</span>
        </div>
        <div class="small muted">${x.role === 'owner' ? 'مالك' : 'مستأجر'}</div>
        <div class="row" style="gap:8px;margin-top:8px">
          ${doc ? `<button class="btn ghost sm" data-act="admin-view-id" data-id="${x.id}">عرض الصورة</button>` : ''}
          ${doc && doc.status !== 'verified' ? `<button class="btn sm" data-act="admin-verify-id" data-id="${x.id}">توثيق الهوية</button>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  if (tab === 'gateway') {
    body = `<div class="card pad">
        <div class="row between"><div style="font-weight:800">بوابة الدفع</div>
          <span class="badge ${GATEWAY.configured ? 'ok' : 'warn'}">${GATEWAY.configured ? 'مفعّلة' : 'غير مفعّلة — محاكاة'}</span></div>
        <p class="small muted" style="margin-top:6px">المزود الحالي: ${esc(GATEWAY.label)}. المفاتيح تتحفظ على الخادم فقط، ومش بتوصل للتطبيق ولا للمتصفح.</p>
        <div class="hr"></div>
        ${GATEWAY.requiredKeys.map(([k, n, d]) => `<div class="kv"><span>${esc(n)}<div class="tiny muted">${esc(d)}</div></span><b class="tiny" dir="ltr">${esc(k)}</b></div>`).join('')}
        <div class="kv"><span>Webhook<div class="tiny muted">يستقبل تغييرات الحالة من البوابة</div></span><b class="tiny" dir="ltr">${esc(GATEWAY.webhookUrl)}</b></div>
        <div class="kv"><span>Return URL</span><b class="tiny" dir="ltr">${esc(GATEWAY.returnUrl)}</b></div>
      </div>
      <div class="note warn small" style="margin-top:10px">
        لحد ما المفاتيح تتوفر، كل العمليات محاكاة محلية ومفيش أي فلوس بتتحرك. الـ webhook هو المصدر الوحيد لتغيير حالة الدفع،
        والتحقق من التوقيع (HMAC) بيحصل على الخادم.
      </div>
      <div class="section-title"><h2>سجل العمليات</h2></div>
      ${paymentsLogHTML(10)}
`;
  }

  const html = shell(`
    <div class="row between" style="margin-bottom:10px">
      <h2 style="font-size:19px">لوحة الإدارة</h2>
      <span class="badge info">${esc(u.name)}</span>
    </div>
    ${tabs}
    ${body}
  `, { active: '', back: true, title: 'الإدارة' });
  return { html, title: 'الإدارة' };
};

ACTIONS['admin-tab'] = function (t, d) { go('#/admin/' + d.tab); };
ACTIONS['admin-verify-id'] = function (t, d) {
  const u = user(d.id);
  u.idDoc.status = 'verified';
  u.verified = true;
  saveDB();
  pushNotif(u.id, 'تم توثيق هويتك من إدارة ساحلي.');
  toast('تم توثيق الهوية');
  render();
};
ACTIONS['admin-view-id'] = async function (t, d) {
  const doc = await docGet('id_' + d.id);
  const u = user(d.id);
  openSheet(`${sheetHead('صورة الرقم القومي — ' + u.name, 'وصول مقصور على الإدارة ومالك الحساب')}
    ${doc ? `<img src="${doc.dataUrl}" style="width:100%;border-radius:14px;border:1px solid var(--line)">` : '<p class="small muted">الصورة غير موجودة على هذا الجهاز.</p>'}
    <div class="note info small" style="margin-top:10px">في التشغيل الحقيقي الصورة متشفرة عند التخزين، ومتاحة للمالك والإدارة فقط، ومش بتتسجل في أي لوج.</div>`);
};

/* ---------- تسجيل زيارة المفتش ---------- */
ACTIONS['inspection-complete'] = function (t, d) {
  const r = DB.inspections.find((x) => x.id === d.id);
  if (!r) return;
  if (r.status !== 'paid') { toast('الزيارة مش مسموحة قبل دفع رسوم الفحص'); return; }
  const p = prop(r.propertyId);
  openSheet(`${sheetHead('تسجيل زيارة الفحص', p ? p.title : '')}
    <p class="small">الطلب مدفوع (${money(r.fee)}) — تقدر تسجل الزيارة دلوقتي.</p>
    <label class="field"><span>نتيجة الزيارة</span>
      <select id="inspResult"><option value="ok">العقار موجود ومطابق للوصف</option><option value="bad">غير مطابق / غير موجود</option></select>
    </label>
    <label class="field"><span>ملاحظات المفتش</span><input id="inspNotes" placeholder="مثال: تمت الزيارة والتأكد من الشاليه والصور"></label>
    <label class="field"><span>صور الزيارة (حتى ٤ صور)</span>
      <input type="file" id="inspPhotos" accept="image/*" multiple>
      <span class="hint">بتظهر للمستأجر في تقرير الزيارة على صفحة العقار.</span>
    </label>
    <label class="field"><span>فيديو الزيارة (اختياري)</span>
      <input type="file" id="inspVideo" accept="video/*">
      <span class="hint">حجم صغير قدر الإمكان — بيتحفظ على الجهاز في النسخة التجريبية.</span>
    </label>
    <button class="btn block" id="inspSave">حفظ نتيجة الزيارة</button>`, {
    onMount: (root) => {
      root.querySelector('#inspSave').addEventListener('click', async () => {
        const result = root.querySelector('#inspResult').value;
        const notes = root.querySelector('#inspNotes').value.trim();
        const photoFiles = Array.from((root.querySelector('#inspPhotos').files) || []).slice(0, 4);
        const videoFile = (root.querySelector('#inspVideo').files || [])[0] || null;
        const photos = [];
        for (const f of photoFiles) {
          try { photos.push({ dataUrl: await compressImage(f, 900) }); } catch (e) {}
        }
        let video = null;
        if (videoFile && videoFile.size < 12 * 1024 * 1024) {
          try {
            video = await new Promise((res, rej) => {
              const fr = new FileReader();
              fr.onload = () => res({ dataUrl: fr.result, name: videoFile.name });
              fr.onerror = rej;
              fr.readAsDataURL(videoFile);
            });
          } catch (e) {}
        }
        r.status = result === 'ok' ? 'completed' : 'failed';
        r.visitAt = new Date().toISOString();
        r.notes = notes;
        if (result === 'ok' && p) {
          p.verification = 'inspected';
          p.inspectedAt = r.visitAt;
        }
        r.report = { photos, video, summary: notes };
        saveDB();
        pushNotif(r.ownerId, result === 'ok'
          ? `تم فحص «${p.title}» وتوثيقه. الشارة ظاهرة على الإعلان الآن.`
          : `زيارة فحص «${p.title}» سجلت عدم مطابقة. راجع الملاحظات أو أعد الطلب.`);
        closeSheet(); toast('تم تسجيل الزيارة'); render();
      });
    }
  });
};
