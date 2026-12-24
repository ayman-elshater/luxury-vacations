/* ===========================================================
   ساحلي — حدود بوابة الدفع (Paymob / Fawry) + حالات الدفع + Webhook
   كل ده محاكاة محلية. المفاتيح الحقيقية تتحفظ على الخادم فقط.
   =========================================================== */

const GATEWAY = {
  provider: 'sandbox',
  label: 'بوابة تجريبية (Sandbox)',
  configured: false,
  requiredKeys: [
    ['api_key', 'API Key', 'سري — على الخادم فقط'],
    ['integration_id', 'Integration ID', 'من لوحة Paymob'],
    ['hmac_secret', 'HMAC Secret', 'للتحقق من صحة الـ webhook'],
    ['iframes_id', 'iFrame ID', 'لعرض صفحة الدفع داخل التطبيق']
  ],
  webhookUrl: '/api/webhooks/payments',
  returnUrl: '/#/payment/return'
};

const PAY_STATUS = {
  pending: { label: 'بانتظار الدفع', tone: 'warn' },
  paid: { label: 'مدفوع (callback)', tone: 'info' },
  held: { label: 'محتجز لدى البوابة', tone: 'info' },
  released: { label: 'محوّل للمالك', tone: 'ok' },
  refunded: { label: 'مُسترد', tone: 'muted' },
  kept: { label: 'لا تُسترد', tone: 'warn' },
  forfeited: { label: 'مُصادر لصالح المالك', tone: 'warn' },
  returned: { label: 'مُرجع للمالك', tone: 'ok' },
  deducted: { label: 'خُصم كتعويض', tone: 'danger' },
  failed: { label: 'فشل', tone: 'danger' }
};
const payLabel = (s) => (PAY_STATUS[s] || { label: s }).label;
const payTone = (s) => (PAY_STATUS[s] || { tone: 'muted' }).tone;

/* ---------- إنشاء نية دفع ---------- */
function payIntent(o) {
  const it = {
    id: 'pi_' + Math.random().toString(36).slice(2, 10),
    bookingId: o.bookingId || null,
    kind: o.kind,
    amount: o.amount,
    label: o.label || '',
    status: 'pending',
    provider: GATEWAY.provider,
    createdAt: new Date().toISOString(),
    events: []
  };
  DB.payments.unshift(it);
  saveDB();
  return it;
}

function intentById(id) { return DB.payments.find((x) => x.id === id); }

/* ---------- استقبال الـ webhook (المصدر الوحيد لتغيير الحالة) ---------- */
function fireWebhook(intentId, type, extra) {
  const it = intentById(intentId);
  if (!it) return null;
  const map = {
    'payment.succeeded': 'paid',
    'payment.failed': 'failed',
    'payment.held': 'held',
    'payment.released': 'released',
    'payment.refunded': 'refunded',
    'payment.forfeited': 'forfeited',
    'payment.returned': 'returned',
    'payment.deducted': 'deducted'
  };
  const payload = {
    type,
    provider: it.provider,
    data: {
      intent_id: it.id,
      amount: it.amount,
      currency: 'EGP',
      booking_id: it.bookingId,
      kind: it.kind,
      status: map[type] || it.status
    },
    received_at: new Date().toISOString()
  };
  if (map[type]) it.status = map[type];
  it.events.push({ at: payload.received_at, type, payload });
  saveDB();
  return it;
}

/* ---------- شاشة الدفع ---------- */
function checkoutSheet(opt) {
  const { intent, onDone } = opt;
  const methods = [
    ['card', 'بطاقة بنكية', 'فيزا / ماستركارد — البيانات تُدخل داخل البوابة فقط'],
    ['wallet', 'محفظة إلكترونية', 'فودافون كاش / إتصالات كاش'],
    ['instapay', 'إنستاباي', 'تحويل فوري من حسابك']
  ];

  const hosted = () => `
    <div style="background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden">
      <div style="background:#0b3b45;color:#fff;padding:10px 12px;display:flex;align-items:center;gap:8px">
        <span style="width:26px;height:26px;border-radius:8px;background:rgba(255,255,255,.15);display:grid;place-items:center">${I.lock}</span>
        <div style="flex:1"><div style="font-weight:800;font-size:13px">صفحة الدفع المستضافة</div>
          <div style="font-size:10.5px;opacity:.8">paymob.example / sandbox</div></div>
        <span style="font-size:10px;background:rgba(255,255,255,.16);padding:3px 7px;border-radius:7px">محاكاة</span>
      </div>
      <div style="padding:12px">
        <div class="kv"><span>المبلغ</span><b>${money(intent.amount)}</b></div>
        <div class="kv"><span>رقم العملية</span><b dir="ltr" style="font-size:12px">${esc(intent.id)}</b></div>
        <div class="hr"></div>
        <p class="tiny muted" style="margin-bottom:8px">في التشغيل الحقيقي، الحقول دي جوه صفحة البوابة، ورقم البطاقة ما بيوصلش لسيرفر التطبيق ولا بيتخزن.</p>
        <div class="field"><span>رقم البطاقة</span><input value="•••• •••• •••• 4242" disabled style="background:var(--surface-2);color:var(--muted)"></div>
        <div class="grid2">
          <label class="field"><span>تاريخ الانتهاء</span><input value="12 / 30" disabled style="background:var(--surface-2);color:var(--muted)"></label>
          <label class="field"><span>CVV</span><input value="•••" disabled style="background:var(--surface-2);color:var(--muted)"></label>
        </div>
        <button class="btn block" id="gwPayNow">ادفع ${money(intent.amount)}</button>
      </div>
    </div>`;

  openSheet(`
    ${sheetHead('الدفع', 'دفع داخل بوابة تجريبية (Sandbox)')}
    <div class="demo-strip inside">${I.lock}<span>${DEMO_BANNER_TEXT}</span><span style="flex:1 0 100%">لا يوجد بوابة دفع حقيقية متوصلة.</span></div>
    <div class="note warn small" style="margin-bottom:12px">
      بوابة تجريبية: لا يوجد مفاتيح Paymob/Fawry متوصلة، ولا يوجد أي مبلغ حقيقي بيتحصل. الشاشة دي بتوضح مسار الدفع الكامل: checkout ← redirect/callback ← webhook ← تغيير حالة الحجز.
    </div>
    <div id="gwStage">${hosted()}</div>
    <div class="row" style="gap:8px;margin-top:10px">
      <button class="btn ghost block" data-act="close-sheet">إلغاء</button>
    </div>`, {
    onMount: (root) => {
      const stage = root.querySelector('#gwStage');
      root.querySelector('#gwPayNow').addEventListener('click', () => {
        stage.innerHTML = `<div class="center" style="padding:26px 0">
          <div class="spinner"></div>
          <p style="font-weight:800;margin-top:8px">جاري تنفيذ العملية…</p>
          <p class="small muted">توجيه إلى صفحة البوابة</p></div>`;
        setTimeout(() => {
          fireWebhook(intent.id, 'payment.succeeded');
          fireWebhook(intent.id, 'payment.held');
          stage.innerHTML = `
            <div class="center" style="padding:6px 0">
              <div style="width:60px;height:60px;border-radius:50%;background:var(--ok-soft);display:grid;place-items:center;margin:0 auto 8px;color:var(--ok)">
                <span style="width:30px;height:30px;display:block">${I.check}</span>
              </div>
              <h3 style="font-size:16px">تم الدفع (محاكاة)</h3>
              <p class="small muted">المبلغ مسجّل كمحتجز.</p>
            </div>
            <div class="card pad flat" style="margin-top:10px">
              <div class="kv"><span>رقم العملية</span><b dir="ltr" style="font-size:12px">${esc(intent.id)}</b></div>
              <div class="kv"><span>حالة الدفع</span><b>${payLabel(intent.status)}</b></div>
            </div>
            <div class="card pad flat" style="margin-top:8px">
              <div class="small" style="font-weight:800;margin-bottom:4px">ما حدث خلف الكواليس</div>
              <ul class="tl">
                <li>checkout جاهز<span class="t">نية دفع ${esc(intent.id)}</span></li>
                <li>callback: payment.succeeded<span class="t">البوابة أكدت الدفع</span></li>
                <li>webhook: payment.held<span class="t">المبلغ محتجز باسم الحجز</span></li>
              </ul>
            </div>
            <button class="btn block" style="margin-top:12px" id="gwDone">تمام</button>`;
          stage.querySelector('#gwDone').addEventListener('click', () => { closeSheet(); onDone(intent); });
        }, 1000);
      });
    }
  });
}

/* ---------- سجل عمليات البوابة ---------- */
function paymentsLogHTML(limit) {
  const list = DB.payments.slice(0, limit || 8);
  if (!list.length) return '<p class="small muted">لا توجد عمليات بعد.</p>';
  return list.map((it) => `<div class="card pad flat" style="margin-bottom:8px">
    <div class="row between">
      <span class="badge ${payTone(it.status)}">${esc(payLabel(it.status))}</span>
      <span class="tiny muted" dir="ltr">${esc(it.id)}</span>
    </div>
    <div class="small" style="margin-top:6px">${esc(it.label)}</div>
    <div class="tiny muted">${money(it.amount)} · ${fmtTime(it.createdAt)}</div>
    <div class="tiny muted" style="margin-top:4px">آخر حدث: ${it.events.length ? esc(it.events[it.events.length - 1].type) : '—'}</div>
  </div>`).join('');
}
