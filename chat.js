/* ===========================================================
   ساحلي — الشات بين المستأجر والمالك
   قاعدة المشروع: لا يوجد تواصل غير بعد دفع التأمين، وممنوع تبادل
   أرقام التليفونات أو أي وسيلة تواصل خارج التطبيق.
   =========================================================== */

/* ---------- قرار صاحب المشروع: الأرقام ممنوعة في المحادثة من أساسها ----------
   مكان واحد بس للقرار: لو رجع في كلامه وسمح بأرقام مفردة، يتغيّر هنا. */
const CHAT_RULES = {
  banAnyDigit: true,                 // أي رقم عربي أو لاتيني يرفض الرسالة
  digitMessage: 'الأرقام ممنوعة في المحادثة. اكتب من غير أرقام، والتواصل من خلال التطبيق فقط.',
  minPaidPercent: 100                // المحادثة تفتح بعد سداد كامل المبلغ
};
const ANY_DIGIT_RE = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
function hasAnyDigit(text) { return ANY_DIGIT_RE.test(String(text || '')); }

/* ---------- كشف وسائل التواصل ---------- */
const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const normDigits = (s) => String(s || '').replace(/[٠-٩]/g, (d) => AR_DIGITS[d]);

const SOCIAL_WORDS = ['whatsapp', 'whats app', 'wa.me', 'telegram', 't.me', 'facebook', 'fb.com', 'instagram', 'insta', 'signal', 'snapchat', 'twitter', 'tiktok', 'واتساب', 'واتساب', 'واتس', 'تلجرام', 'تليجرام', 'فيسبوك', 'فيس بوك', 'انستجرام', 'إنستجرام', 'انستقرام', 'سيجنال', 'سناب', 'تويتر'];
const CONTACT_PHRASES = ['رقمي', 'رقمى', 'نمرتي', 'نمرتى', 'كلمني', 'كلمنى', 'كلميني', 'اتصل بي', 'اتصل بى', 'اتصلبي', 'كلمني على', 'كلمنى على', 'my number', 'call me', 'phone me', 'text me'];

function contactReason(text, history) {
  const raw = normDigits(text);
  const t = raw.toLowerCase();
  const compact = t.replace(/[\s\-\.\(\)\[\]_،,]/g, '');

  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(t)) return 'email';
  if (/https?:\/\/|www\./.test(t)) return 'link';
  if (SOCIAL_WORDS.some((w) => t.includes(w))) return 'social';
  if (/(^|\s)@[a-z0-9_.]{2,}/.test(t)) return 'username';

  const digitsOnly = compact.replace(/\D/g, '');
  if (/^(\+?20|0020)?1\d{9}$/.test(digitsOnly)) return 'phone';
  if (/1\d{9}/.test(digitsOnly)) return 'phone';
  if (/(\+20|0020)\d{8,}/.test(compact)) return 'phone';
  if (/\d{8,}/.test(digitsOnly)) return 'phone';

  if (CONTACT_PHRASES.some((w) => t.includes(w))) return 'phrase';

  // رقم مقسوم على أكتر من رسالة: نجمع أرقام آخر رسالتين مع الرسالة الجديدة
  const hist = (history || []).slice(-2).map((m) => normDigits(m.text).replace(/\D/g, '')).join('');
  const newDigits = digitsOnly.length;
  if (newDigits >= 2 && newDigits <= 7) {
    const combined = hist + digitsOnly;
    if (/\d{9,}/.test(combined)) return 'phone_split';
  }
  return null;
}

const BLOCK_MESSAGES = {
  phone: 'ممنوع تبادل أرقام الهواتف. التواصل من خلال التطبيق فقط.',
  phone_split: 'ممنوع تبادل أرقام الهواتف. التواصل من خلال التطبيق فقط.',
  email: 'ممنوع تبادل الإيميل. التواصل من خلال التطبيق فقط.',
  link: 'ممنوع إرسال الروابط. التواصل من خلال التطبيق فقط.',
  social: 'ممنوع مشاركة وسيلة تواصل خارج التطبيق. التواصل من خلال التطبيق فقط.',
  username: 'ممنوع مشاركة يوزرنيم. التواصل من خلال التطبيق فقط.',
  phrase: 'ممنوع طلب أو إعطاء وسيلة تواصل. التواصل من خلال التطبيق فقط.'
};

/* ---------- حالة الشات ---------- */
function guaranteePaid(b) {
  return (b.pays || []).some((p) => p.kind === 'guarantee' && ['held', 'returned', 'deducted'].indexOf(p.status) > -1);
}
/* المحادثة تفتح بس بعد سداد ١٠٠٪ من قيمة الحجز، وفي حجز لسه قايم */
const CHAT_CLOSED_STATES = ['cancelled', 'cancelled_owner', 'cancelled_tenant', 'cancelled_auto', 'declined', 'rejected', 'expired'];
function chatPaidPercent(b) {
  const total = Number(b.total || 0);
  if (!total) return 0;
  return Math.min(100, Math.round((paidAmount(b) / total) * 100));
}
/* المحادثة بتفتح بتلاتة مع بعض: سداد ١٠٠٪ + تأكيد المالك + دفع ضمان الوحدة */
const CHAT_CONFIRMED_STATES = ['confirmed', 'handed_over', 'completed'];
function chatGuaranteePaid(b) {
  return (b.pays || []).some((x) => x.kind === 'guarantee' && ['held', 'returned', 'deducted'].indexOf(x.status) > -1);
}
function chatMissing(b) {
  if (!b) return 'payment';
  if (paidAmount(b) < (Number(b.total || 0) - 1)) return 'payment';
  if (CHAT_CONFIRMED_STATES.indexOf(b.state) === -1) return b.state === 'awaiting_guarantee' ? 'guarantee' : 'confirm';
  if (!chatGuaranteePaid(b)) return 'guarantee';
  return null;
}
function chatUnlocked(b) {
  if (!b) return false;
  if (CHAT_CLOSED_STATES.indexOf(b.state) > -1) return false;
  return chatMissing(b) === null;
}

function chatMessages(b) {
  return (DB.messages || []).filter((m) => m.bookingId === b.id);
}

/* ---------- نص القفل: واحد للعرض في كل مكان (شاشة الشات، الكارت، التفاصيل) ---------- */
function chatGone(b) { return CHAT_CLOSED_STATES.indexOf(b.state) > -1; }
function chatLockText(b, asOwner) {
  const isEn = (typeof EN_ON === 'function' && EN_ON());
  if (chatGone(b)) return isEn ? 'The chat is closed because the booking is cancelled.' : 'أُقفلت المحادثة لأن الحجز ملغي.';
  const miss = chatMissing(b);
  const pct = isEn ? String(chatPaidPercent(b)) : toAr(chatPaidPercent(b));
  if (miss === 'payment') {
    if (isEn) {
      if (asOwner) return 'The chat opens when the tenant pays the full booking value. The tenant has paid ' + pct + '% so far, and there is no contact between you and them until the booking is paid 100%. The chat opens automatically for both sides once payment is complete.';
      return 'The chat opens after the full booking value is paid. Paid so far ' + pct + '%, and ' + money(Math.max(0, Number(b.total || 0) - paidAmount(b))) + ' left to pay. As soon as payment is complete, the chat opens automatically for both sides.';
    }
    if (asOwner) return 'تُفتَح المحادثة عندما يسدد المستأجر كامل قيمة الحجز. المستأجر سدّد ' + pct + '٪ حتى الآن، ولا يوجد تواصل بينك وبينه قبل سداد الحجز ١٠٠٪ — تُفتَح المحادثة تلقائيًا للطرفين عند اكتمال السداد.';
    return 'تُفتَح المحادثة بعد سداد كامل قيمة الحجز. المدفوع حتى الآن ' + pct + '٪، وفاضل عليك ' + money(Math.max(0, Number(b.total || 0) - paidAmount(b))) + '. بمجرد اكتمال السداد، تُفتَح المحادثة تلقائيًا للطرفين.';
  }
  if (miss === 'confirm') {
    if (isEn) {
      return asOwner
        ? 'The tenant has paid the booking in full, and the booking is waiting for your confirmation. The chat opens when you confirm the booking and pay the unit guarantee.'
        : 'The booking is paid in full. The chat opens when the owner confirms the booking and pays the unit guarantee.';
    }
    return asOwner
      ? 'سدّد المستأجر قيمة الحجز بالكامل، والحجز بانتظار تأكيدك. تُفتَح المحادثة عندما تؤكد الحجز وتدفع ضمان الوحدة.'
      : 'تم سداد الحجز بالكامل. تُفتَح المحادثة عندما يؤكد المالك الحجز ويدفع ضمان الوحدة.';
  }
  if (isEn) {
    return asOwner
      ? 'The booking is confirmed, and the unit guarantee is still due. The chat opens when you pay the unit guarantee.'
      : 'The booking is paid and confirmed. The chat opens when the owner pays the unit guarantee.';
  }
  return asOwner
    ? 'الحجز متأكد، وفاضل ضمان الوحدة. الشات يفتح لما تدفع ضمان الوحدة.'
    : 'تم سداد الحجز وتأكيده. تُفتَح المحادثة عندما يدفع المالك ضمان الوحدة.';
}
function chatLockTitle(b, asOwner) {
  const isEn = (typeof EN_ON === 'function' && EN_ON());
  if (chatGone(b)) return isEn ? 'Chat closed, the booking is cancelled' : 'المحادثة مقفولة — الحجز ملغي';
  const miss = chatMissing(b);
  if (isEn) {
    if (miss === 'payment') return asOwner ? 'The chat opens when the tenant pays the full booking value' : 'The chat opens after the full booking value is paid';
    if (miss === 'confirm') return asOwner ? 'The chat opens when you confirm the booking and pay the guarantee' : 'The chat opens when the owner confirms the booking';
    return 'The chat opens when the owner pays the unit guarantee';
  }
  if (miss === 'payment') return asOwner ? 'الشات يفتح لما المستأجر يسدد كامل قيمة الحجز' : 'الشات يفتح بعد سداد كامل قيمة الحجز';
  if (miss === 'confirm') return asOwner ? 'الشات يفتح لما تأكد الحجز وتدفع الضمان' : 'الشات يفتح لما المالك يأكد الحجز';
  return 'الشات يفتح لما المالك يدفع ضمان الوحدة';
}
function chatRuleText(b, asOwner) {
  const isEn = (typeof EN_ON === 'function' && EN_ON());
  if (chatUnlocked(b)) return isEn ? 'The chat is open, the booking is paid in full.' : 'المحادثة مفتوحة — تم سداد الحجز بالكامل.';
  return chatLockText(b, asOwner);
}

/* ---------- شاشة الشات ---------- */
VIEWS.chat = function (parts) {
  const b = booking(parts[0]);
  const u = me();
  if (!b || !u) return { html: shell(`<div class="empty">المحادثة غير متاحة</div>`, { active: '' }), title: 'المحادثة' };
  if (b.tenantId !== u.id && b.ownerId !== u.id) return { html: shell(`<div class="empty">المحادثة غير متاحة</div>`, { active: '' }), title: 'المحادثة' };

  const p = prop(b.propertyId);
  const otherId = b.tenantId === u.id ? b.ownerId : b.tenantId;
  const other = publicUser(user(otherId));
  const locked = !chatUnlocked(b);

  const head = `<div class="card pad" style="margin-bottom:10px">
    <div class="row between">
      <div>
        <div style="font-weight:800">${esc(other.name)}</div>
        <div class="tiny muted">${esc(p.title)} · ${esc(b.code)}</div>
      </div>
      <span class="badge ${locked ? 'warn' : 'ok'}">${locked ? 'مقفولة' : 'مفتوحة'}</span>
    </div>
  </div>`;

  if (locked) {
    const asOwnerNow = b.ownerId === u.id;
    const lockTitle = chatLockTitle(b, asOwnerNow);
    return {
      html: shell(`${head}
        <div class="card pad" style="text-align:center;padding:26px 16px">
          <div style="width:58px;height:58px;border-radius:50%;background:var(--surface-2);display:grid;place-items:center;margin:0 auto 10px;color:var(--muted)">
            <span style="width:26px;height:26px;display:block">${I.lock}</span>
          </div>
          <h3 style="font-size:17px">${lockTitle}</h3>
          <p class="small muted" style="margin-top:6px">${chatLockText(b, asOwnerNow)}</p>
        </div>
        <div class="note info small" style="margin-top:10px">
          السبب: منع تبادل أرقام التليفونات والاتفاق خارج التطبيق.
        </div>`, { active: 'bookings', back: true, title: 'المحادثة' }),
      title: 'المحادثة'
    };
  }

  const msgs = chatMessages(b);
  const list = msgs.length ? msgs.map((m) => {
    const mine = m.from === u.id;
    const sender = user(m.from) || {};
    const isOwner = sender.role === 'owner';
    return `<div class="msg ${mine ? 'mine' : 'theirs'}">
      <div class="msg-in">
        <span class="msg-av ${isOwner ? 'av-owner' : 'av-tenant'}" title="${isOwner ? 'المالك' : 'المستأجر'}">${isOwner ? I.home : I.user}</span>
        <div class="bubble">${esc(m.text)}</div>
      </div>
      <div class="tiny muted" style="margin-top:2px">${isOwner ? 'المالك' : 'المستأجر'} · ${fmtTime(m.at)}</div>
    </div>`;
  }).join('') : `<div class="empty" style="padding:20px">${I.check}<p class="small">لا يوجد رسائل بعد. ابدأ المحادثة.</p></div>`;

  return {
    html: shell(`${head}
      <div id="chatList" class="chat-list">${list}</div>
      <div id="chatErr"></div>
      <div class="chat-bar">
        <input id="chatInput" placeholder="اكتب رسالة…" autocomplete="off">
        <button class="btn" data-act="chat-send" data-id="${b.id}">إرسال</button>
      </div>
      <p class="tiny muted" style="text-align:center;margin-top:8px">الأرقام ممنوعة في المحادثة، وكذلك أي وسيلة تواصل خارج التطبيق — الرسائل بتتراجع تلقائيًا.</p>
    `, { active: 'bookings', back: true, title: 'المحادثة' }),
    title: 'المحادثة',
    mount: () => {
      if (typeof markChatRead === 'function') markChatRead(b.id);
      const l = document.getElementById('chatList');
      if (l) l.scrollTop = l.scrollHeight;
      const inp = document.getElementById('chatInput');
      if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ACTIONS['chat-send'](); });
    }
  };
};

ACTIONS['chat-send'] = function () {
  const inp = document.getElementById('chatInput');
  const errBox = document.getElementById('chatErr');
  if (!inp) return;
  const text = (inp.value || '').trim();
  if (!text) return;
  const raw = (location.hash || '').split('/');
  const b = booking(raw[raw.length - 1]);
  const u = me();
  if (!b || !u) return;
  if (!chatUnlocked(b)) { toast('المحادثة تفتح بعد سداد كامل المبلغ'); return; }

  if (CHAT_RULES.banAnyDigit && hasAnyDigit(text)) {
    errBox.innerHTML = `<div class="note danger small" style="margin:8px 0">${esc(CHAT_RULES.digitMessage)}</div>`;
    inp.focus();
    try { const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
    return;
  }

  const reason = contactReason(text, chatMessages(b));
  if (reason) {
    errBox.innerHTML = `<div class="note danger small" style="margin:8px 0">${esc(BLOCK_MESSAGES[reason] || BLOCK_MESSAGES.phrase)}</div>`;
    inp.focus();
    return;
  }
  errBox.innerHTML = '';
  const sendBtn = document.querySelector('[data-act="chat-send"]');
  if (sendBtn) sendBtn.disabled = true;
  (async () => {
    try {
      const res = await apiReq('POST', '/api/bookings/' + encodeURIComponent(b.id) + '/messages', { text });
      if (res && res.message) DB.messages.push(res.message);
      saveDB();
      inp.value = '';
      render();
    } catch (e) {
      errBox.innerHTML = `<div class="note danger small" style="margin:8px 0">${esc(e.message || 'تعذر إرسال الرسالة')}</div>`;
    } finally {
      const btn2 = document.querySelector('[data-act="chat-send"]');
      if (btn2) btn2.disabled = false;
    }
  })();
};
