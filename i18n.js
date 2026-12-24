/* build v115 */
/* ===========================================================
   ساحلي — الطبقة الثانية للغة (إنجليزي)
   الفكرة: النص العربي هو المصدر الوحيد في الكود، والقاموس هنا
   بيضيف المقابل الإنجليزي مرة واحدة لكل نص. الترجمة بتتم على
   الصفحة بعد الرسم (نصوص + placeholders + aria-label + title).
   =========================================================== */
'use strict';

const LANG_KEY = 'sahely_lang';
let LANG = 'ar';
try { LANG = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ar'; } catch (e) { LANG = 'ar'; }
const isEN = () => LANG === 'en';

/* قواعد للنصوص المركّبة (فيها أرقام أو أسماء متغيّرة) — من غير ما نكرر النص */
const EN_RULES = [
  [/^(\S+) حجز$/, (m, a) => a + (a === '1' ? ' booking' : ' bookings')],
  [/^تكملة لحد (\S+)٪ من الإجمالي$/, (m, a) => 'Top up to ' + a + '% of the total'],
  [/^فاضل (\S+) ساعة و(\S+) دقيقة$/, (m, a, b) => a + 'h ' + b + 'm left'],
  [/^فاضل (\S+) ساعة$/, (m, a) => a + 'h left'],
  [/^فاضل (\S+) دقيقة$/, (m, a) => a + 'm left'],
  [/^(\S+) م²$/, (m, a) => a + ' m²'],
  [/^أقل مدة (\S+) ليلة$/, (m, a) => 'Minimum ' + a + (a === '1' ? ' night' : ' nights')],
  [/^عرض ساري لحد (.+)$/, (m, a) => 'Offer valid until ' + tEnDeep(a)],
  [/^(\S+) ليالي$/, (m, a) => a + ' nights'],
  [/^(\S+) ليلة$/, (m, a) => a + (a === '1' ? ' night' : ' nights')],
  [/^(\S+) وحدة$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' unit' : ' units')],
  [/^(\S+) وحدات$/, (m, a) => a + ' units'],
  [/^(.*) · (\S+) ليالي$/, (m, a, b) => a + ' · ' + b + ' nights'],
  [/^(.*) · ليلتين$/, (m, a) => a + ' · 2 nights'],
  [/^ادفع (.+)$/, (m, a) => 'Pay ' + a],
  [/^من (\S+) ألف لـ(\S+) ألف$/, (m, a, b) => 'From ' + toLatinDigitsStr(a) + 'k to ' + toLatinDigitsStr(b) + 'k'],
  [/^من (\S+) ألف$/, (m, a) => 'From ' + toLatinDigitsStr(a) + 'k'],
  [/^لحد (\S+) ألف$/, (m, a) => 'Up to ' + toLatinDigitsStr(a) + 'k'],
  [/^من (\S+) حجز$/, (m, a) => 'from ' + a + (toLatinDigitsStr(a) === '1' ? ' booking' : ' bookings')],
  [/^(\S+) حجز في الفترة$/, (m, a) => a + ' bookings in the period'],
  [/^إقامة (\S+) \+ مصاريف (\S+)$/, (m, a, b) => 'stay ' + a + ' + fees ' + b],
  [/^إقامة (.+)$/, (m, a) => 'Stay ' + a],
  [/^من (\S+) وحدة$/, (m, a) => 'of ' + a + ' units'],
  [/^من (\S+) حجز$/, (m, a) => 'from ' + a + (toLatinDigitsStr(a) === '1' ? ' booking' : ' bookings')],
  [/^(\S+) ليلة · متوسط (.+)$/, (m, a, b) => a + ' nights · average ' + b],
  [/^(\S+) ملغي من (\S+)$/, (m, a, b) => a + ' cancelled of ' + b],
  [/^الأكثر حجزًا: (.+)$/, (m, a) => 'Most booked: ' + tEnDeep(a)],
  [/^الأعلى إيرادًا: (.+)$/, (m, a) => 'Highest earning: ' + tEnDeep(a)],
  [/^(\S+) حجز · (.+) · إيراد (.+)$/, (m, a, b, c) => a + ' bookings · ' + tEnDeep(b) + ' · revenue ' + c],
  [/^آخر (\S+) حجز من (\S+) في الفترة\. المصاريف = ١٠٪ من قيمة الإقامة، محسوبة بدالة واحدة على كل حجز\.$/,
    (m, a, b) => 'Last ' + a + ' of ' + b + ' bookings in the period. The fee is 10% of the stay value, calculated by one function on every booking.'],
  [/^من (.+)$/, (m, a) => 'of ' + a],
  [/^مالك العقار · عضو منذ (.+)$/, (m, a) => 'Property owner · Member since ' + a],
  [/^جدية الحجز: قيمة الليلة الأولى \+ (\S+) مصاريف إدارية للتطبيق\. المصاريف الإدارية لا تُسترد في أي حال من الأحوال\.?$/,
    (m, a) => 'Deposit: the first night price + ' + a + ' app admin fee. The admin fee is never refundable.'],
  [/^الحجوزات \((\S+)\)$/, (m, a) => 'Bookings (' + a + ')'],
  [/^عقاراتي \((\S+)\)$/, (m, a) => 'My listings (' + a + ')'],
  [/^(\S+) تنبيهات جديدة$/, (m, a) => a + ' new notifications'],
  [/^مستحق عليك (.+) على حجز (\S+) \((.+)\) — متأخر (\S+) يوم\.?$/, (m, a, b, c, d) => a + ' is due on booking ' + b + ' (' + tEnDeep(c) + ') — ' + d + (toLatinDigitsStr(d) === '1' ? ' day' : ' days') + ' overdue.'],
  [/^حجز (\S+) على «(.+)» اتلغى — عدّت مهلة السداد \((.+)\)\.?$/, (m, a, b, c) => 'Booking ' + a + ' for «' + tEnDeep(b) + '» was cancelled — the payment deadline passed (' + c + ').'],
  [/^تفاصيل الحجز (\S+)$/, (m, a) => 'Booking details ' + a],
  [/^إيجار (\S+) ليالي$/, (m, a) => 'Rent for ' + a + ' nights'],
  [/^(\S+) مراحل$/, (m, a) => a + ' stages'],
  [/^(\S+) نتيجة$/, (m, a) => a + ' results'],
  [/^(.+) \/ الليلة$/, (m, a) => a + ' / night'],
  [/^(\S+) وحدة$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' unit' : ' units')],
  [/^(.+) · (.+)$/, (m, a, b) => tEnDeep(a) + ' · ' + tEnDeep(b)],
  [/^حجز (\S+) اتلغى تلقائيًا لأن ضمان الوحدة ما اتدفعش خلال (\S+) ساعة\. الوحدة «(.+)» اتقفلت من العرض لحد ما ترفع ضمانها\.?$/,
    (m, a, b, c) => 'Booking ' + a + ' was cancelled automatically because the unit guarantee was not paid within ' + b + ' hours. The unit «' + tEnDeep(c) + '» is closed until its guarantee is topped up.'],
  [/^حجز جديد (\S+) على «(.+)» بانتظار تأكيدك خلال (\S+) ساعة\.?$/,
    (m, a, b, c) => 'New booking ' + a + ' for «' + tEnDeep(b) + '» — awaiting your confirmation within ' + c + ' hours.'],
  [/^حجز جديد (\S+) على «(.+)»\. جدية الحجز (\S+) ج\.م محتجزة ومضمونة لك[،,]?\s*(?:—\s*)?بانتظار تأكيدك\.?$/,
    (m, a, b, c) => 'New booking ' + a + ' for «' + tEnDeep(b) + '». The ' + c + ' EGP deposit is held and guaranteed for you — awaiting your confirmation.'],
  [/^أكدت (.+) استلام «(.+)»\. تم تحويل جدية الحجز لك وإرجاع (?:ضمانك|الضمان)\.?$/,
    (m, a, b) => tEnDeep(a) + ' confirmed handover of «' + tEnDeep(b) + '». The deposit was transferred to you and your guarantee returned.'],
  [/^تم تأكيد حجزك (\S+) على «(.+)»\. جديتك محتجزة، والمالك دفع ضمانه\.?$/,
    (m, a, b) => 'Your booking ' + a + ' for «' + tEnDeep(b) + '» is confirmed. Your deposit is held and the owner has paid the guarantee.'],
  [/^انتهت مهلة تأكيد المالك لحجزك (\S+) على «(.+)»/,
    (m, a, b) => 'The owner confirmation window for booking ' + a + ' on «' + tEnDeep(b) + '» has ended'],
  [/^نسخة تجريبية — البيانات وهمية ومفيش أي مدفوعات حقيقية\. متستخدمش بياناتك أو صورك الحقيقية\.?\s*(.*)$/,
    (m, rest) => 'Demo version — sample data only, no real payments. Please do not use your real details or photos.' + (rest ? ' ' + rest : '')],
  [/^الحجز بأسابيع كاملة من (.+) إلى (.+)، من أسبوع وحتى (.+) أسبوع\.$/, (m, a, b, c) => 'Booked in full weeks from ' + tEnDeep(a) + ' to ' + tEnDeep(b) + ', one week up to ' + c + ' weeks.'],
  [/^الحجز بأي عدد أيام من (.+) ليلة وحتى (.+) ليلة\.$/, (m, a, b) => 'Any number of nights from ' + a + ' to ' + b + ' nights.'],
  [/^شوف كل وحدات (.+)$/, (m, a) => 'See all units in ' + tEnDeep(a)],
  [/^(\S+) مناطق$/, (m, a) => a + ' areas'],
  [/^(\S+) أفراد$/, (m, a) => a + ' guests'],
  [/^من (.+) إلى (.+)$/, (m, a, b) => 'From ' + a + ' to ' + b],
  [/^(\S+) غرفة نوم$/, (m, a) => a + ' bedrooms'],
  [/^(\S+) حمام$/, (m, a) => a + ' bathrooms'],
  [/^عضو منذ (.+)$/, (m, a) => 'Member since ' + a],
  [/^باقي سداد (.+)$/, (m, a) => 'Remaining ' + a],
  [/^(\S+) م(تر)? من البحر$/, (m, a) => a + ' m from the sea'],
  [/^(\S+) م²$/, (m, a) => a + ' m²'],
  [/^(\S+) تقييم$/, (m, a) => a + ' reviews'],
  [/^(\S+) عقار$/, (m, a) => a + ' listings'],
  [/^(\S+) حجز يحتاج إجراء منك$/, (m, a) => a + ' bookings need your action'],
  [/^(\S+) ليلة$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights')],
  [/^أسبوع كامل من (.+)$/, (m, a) => 'Full week starting ' + a],
  [/^شوف كل وحدات (.+)$/, (m, a) => 'See all units in ' + a],
  [/^حجز بأي عدد أيام$/, () => 'Any number of nights'],
  [/^(\S+) ج\.م$/, (m, a) => 'EGP ' + a],
  [/^[\u200e\u200f]*[−-]?(\S+)٪$/, (m, a) => '-' + a + '%'],
  [/^(\S+) · (\S+) تقييم$/, (m, a, b) => a + ' · ' + b + ' reviews']
];

const EN_KEYS_LONG_FIRST = Object.keys(EN_DICT).sort((a, b) => b.length - a.length);
function tEnDeep(str) {
  let out = String(str);
  EN_KEYS_LONG_FIRST.forEach((k) => {
    if (out.indexOf(k) > -1) out = out.split(k).join(EN_DICT[k]);
  });
  return out;
}

const normAr = (v) => String(v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]).replace(/\u066C/g, ',');
const EN_INDEX = {};
Object.keys(EN_DICT).forEach((k) => { EN_INDEX[normAr(k)] = EN_DICT[k]; });

function tEn(str) {
  const s = String(str);
  let key = s.trim();
  if (!key) return str;
  let hit = EN_DICT[key] != null ? EN_DICT[key] : EN_INDEX[normAr(key)];
  if (hit == null && /\s\s|\n/.test(key)) {
    const k2 = key.replace(/\s+/g, ' ');
    const h2 = EN_DICT[k2] != null ? EN_DICT[k2] : EN_INDEX[normAr(k2)];
    if (h2 != null) { key = k2; hit = h2; }
  }
  if (hit != null) {
    const lead = (s.match(/^\s*/) || [''])[0];
    const trail = (s.match(/\s*$/) || [''])[0];
    return lead + hit + trail;
  }
  const ruleKey = key.replace(/\s+/g, ' ');
  for (let i = 0; i < EN_RULES.length; i++) {
    const m = ruleKey.match(EN_RULES[i][0]);
    if (m) return s.replace(key, tEnDeep(EN_RULES[i][1].apply(null, m)));
  }
  return str;
}

/* أرقام: عربي في العربي، لاتيني في الإنجليزي */
const LATIN = '0123456789';
function toLatinDigitsStr(v) {
  return String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, (d) => LATIN[d.charCodeAt(0) - 0x0660]);
}
function toArabicDigitsStr(v) {
  return String(v == null ? '' : v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}
function digitsForLang(v) { return isEN() ? toLatinDigitsStr(v) : toArabicDigitsStr(v); }

/* عناصر مابنترجمهاش */
const NO_TRANSLATE = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1 };
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

function translateDOM(root) {
  if (!isEN()) return;
  const el = root || document.body;
  if (!el || !document.createTreeWalker) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => {
    const p = n.parentElement;
    if (!p || NO_TRANSLATE[p.tagName]) return;
    if (p.closest('[data-noloc]')) return;
    const v = n.nodeValue;
    if (!v || !/[\u0600-\u06FF]/.test(v)) return;
    const nv = tEn(v);
    if (nv !== v) n.nodeValue = nv;
  });
  try { Array.prototype.forEach.call(el.querySelectorAll('[placeholder],[aria-label],[title],[alt]'), (e) => {
    ATTRS.forEach((a) => {
      const v = e.getAttribute(a);
      if (v && /[\u0600-\u06FF]/.test(v)) {
        const nv = tEn(v);
        if (nv !== v) e.setAttribute(a, nv);
      }
    });
  }); } catch (e) {}
  try {
    if (document.title && /[\u0600-\u06FF]/.test(document.title)) {
      const nt = tEn(document.title);
      if (nt !== document.title) document.title = nt;
    }
  } catch (e) {}
}

/* تحويل أي رقم عربي لاتيني في النصوص الإنجليزية (بعد الترجمة) */
function latinizeNumbers(root) {
  if (!isEN()) return;
  const el = root || document.body;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => {
    const p = n.parentElement;
    if (!p || NO_TRANSLATE[p.tagName]) return;
    const v = n.nodeValue;
    if (!v || !/[\u0660-\u0669\u066C]/.test(v)) return;
    n.nodeValue = toLatinDigitsStr(v).replace(/\u066C/g, ',');
  });
}

function applyLangAttrs() {
  const html = document.documentElement;
  html.setAttribute('lang', isEN() ? 'en' : 'ar');
  html.setAttribute('dir', isEN() ? 'ltr' : 'rtl');
}

function setLang(lang) {
  LANG = lang === 'en' ? 'en' : 'ar';
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) {}
  applyLangAttrs();
  if (typeof render === 'function') render();
}

ACTIONS.lang = function () { setLang(isEN() ? 'ar' : 'en'); };

/* أيقونة/زر التبديل */
function langBtn() {
  return '<button class="icon-btn lang-btn" data-act="lang" aria-label="' + (isEN() ? 'العربية' : 'English') + '">'
    + '<span data-noloc>' + (isEN() ? 'AR' : 'EN') + '</span></button>';
}

applyLangAttrs();

/* ---- قواعد الصفحات: المحفظة · أضف عقار · سياسة الحجز ---- */
const pct = (v) => String(v).replace(/\u066A/g, '%');
// --- analytics fragments (composed strings) ---
EN_RULES.unshift(
  [/^([\d,.]+) م$/, (m,a) => a + ' m']
);

EN_RULES.unshift(
  [/^الحساب: (.+)$/, (m,a) => 'Account: ' + a]
);

EN_RULES.unshift(
  [/^الرصيد المتاح: (.+)$/, (m,a) => 'Available balance: ' + a],
  [/^من تاريخ$/, () => 'From date'],
  [/^إلى تاريخ$/, () => 'To date'],
  [/^السعر من \((.+)\)$/, (m,a) => 'Price from (' + tEnDeep(a) + ')'],
  [/^السعر إلى \((.+)\)$/, (m,a) => 'Price up to (' + tEnDeep(a) + ')']
);

EN_RULES.unshift(
  [/^\s*— إجمالي الفترة: (.+)$/, (m,a) => ' — period total: ' + a],
  [/^(.+) · (\S+) حجز · (\S+) ليلة · (\S+)٪ من إيجار الفترة$/, (m,a,b,c,d) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights') + ' · ' + d + '% of period rent'],
  [/^(.+) · (\S+) حجز · (\S+) ليلة · (.+) إيجار$/, (m,a,b,c,d) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights') + ' · ' + d + ' rent'],
  [/^(.+) · (\S+) حجز · (\S+) ليلة · (.+) إيجار تطبيق$/, (m,a,b,c,d) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights') + ' · ' + d + ' app rent'],
  [/^(.+) · (\S+)٪ من إيجار الفترة · (\S+) ليلة$/, (m,a,b,c) =>
     a + ' · ' + b + '% of period rent · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights')],
  [/^(.+) · (\S+) حجز · (\S+) ليلة$/, (m,a,b,c) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights')]
);

EN_RULES.unshift(
  [/^(.+) — إجمالي الفترة: (.+)$/, (m,a,b) => a + ' — period total: ' + b],
  [/^(.+) · (\S+) حجز · (\S+) ليلة · (\S+)٪ من إيراد الفترة$/, (m,a,b,c,d) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights') + ' · ' + d + '% of period revenue'],
  [/^(.+) · (\S+) حجز · (\S+) ليلة · إيراد تطبيق$/, (m,a,b,c) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights') + ' · app revenue'],
  [/^(.+) · (\S+) حجز · (\S+) ليلة$/, (m,a,b,c) =>
     a + ' · ' + b + (toLatinDigitsStr(b)==='1'?' booking':' bookings') + ' · ' + c + (toLatinDigitsStr(c)==='1'?' night':' nights')],
  [/^(.+)٪ من إيراد الفترة$/, (m,a) => a + '% of period revenue'],
  [/^(.+)٪ من إيراد التطبيق$/, (m,a) => a + '% of app revenue'],
  [/^إجمالي الفترة: (.+)$/, (m,a) => 'period total: ' + a],
  [/^الفترة المختارة: ?(.*)$/, (m,a) => 'Selected period: ' + a],
  [/^أعلى منطقة: (.+)$/, (m,a) => 'Top area: ' + tEnDeep(a)],
  [/^أعلى وحدة: (.+)$/, (m,a) => 'Top unit: ' + tEnDeep(a)],
  [/^من إيراد الفترة$/, () => 'of period revenue'],
  [/^إيراد الفترة$/, () => 'period revenue'],
  [/^إيراد تطبيق$/, () => 'app revenue'],
  [/^إجمالي إيجار وحداتك$/, () => 'Total rent from your units'],
  [/^متوسط سعر الليلة$/, () => 'Average nightly price'],
  [/^قيمة الإقامة المبيعة$/, () => 'Value of stays sold'],
  [/^إيراد التطبيق ١٠٪$/, () => 'App revenue 10%'],
  [/^إجمالي الفترة$/, () => 'Period total']
);

EN_RULES.unshift(
  [/^الذروة (.+)$/, (m, a) => 'Peak: ' + a],
  [/^(\S+) حجز · خلال ٢٤ ساعة$/, (m, a) => a + ' bookings · within 24 hours'],
  [/^(.+) إيراد الفترة$/, (m, a) => tEnDeep(a) + ' period revenue'],
  [/^(\S+) حجز$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' booking' : ' bookings')],
  [/^أعلى منطقة: (.+)$/, (m, a) => 'Top area: ' + tEnDeep(a)],
  [/^أعلى وحدة: (.+)$/, (m, a) => 'Top unit: ' + tEnDeep(a)],
  [/^(.+) · (\S+)٪ من إيراد الفترة · (\S+) ليلة$/, (m, a, b, c) => tEnDeep(a) + ' · ' + b + '% of the period revenue · ' + c + ' nights'],
  [/^(\S+) · (\S+)٪$/, (m, a, b) => a + ' · ' + b + '%'],
  [/^(\S+) ليلة$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights')],
  [/^(\S+)\s*·\s*(\S+)\s+تقييم$/, (m, a, b) => a + ' · ' + b + ' reviews'],
  [/^من (.+) إلى (.+) \((\S+) ليالي\)، وأن المطلوب دفعه الآن$/, (m, a, b, c) => 'from ' + a + ' to ' + b + ' (' + c + ' nights), and the amount due now is'],
  [/^أوقع وادفع (.+)$/, (m, a) => 'Sign and pay ' + a],
  [/^المفتش: (.+)$/, (m, a) => 'Inspector: ' + tEnDeep(a)],
  [/^(\S+) ليالي × (.+)$/, (m, a, b) => a + ' nights × ' + b],
  [/^(\S+) ليلة × (.+)$/, (m, a, b) => a + (a === '1' ? ' night × ' : ' nights × ') + b],
  [/^(.+) — مستحق مع الحجز$/, (m, a) => tEnDeep(a) + ' — due at booking'],
  [/^(.+) — Luxury Vacations$/, (m, a) => tEnDeep(a) + ' — Luxury Vacations'],
  [/^Luxury Vacations — حجز شاليهات وفيلات$/, () => 'Luxury Vacations — Chalet and villa booking'],
  [/^مصاريف إدارية (\S+) مرتجعة \((.+)\) — (.+)$/, (m, a, b, c) => 'Admin fee ' + pct(a) + ' refunded (' + tEnDeep(b) + ') — ' + tEnDeep(c)],
  [/^مصاريف إدارية (\S+) — لا تُسترد — (.+)$/, (m, a, b) => 'Admin fee ' + pct(a) + ' — not refunded — ' + tEnDeep(b)],
  [/^جدية حجز مرتجعة — (.+)$/, (m, a) => 'Booking deposit refunded — ' + tEnDeep(a)],
  [/^جدية حجز اتحوّلت للمالك — (.+)$/, (m, a) => 'Booking deposit transferred to the owner — ' + tEnDeep(a)],
  [/^تعويض من ضمان المالك — (.+)$/, (m, a) => 'Compensation from the owner guarantee — ' + tEnDeep(a)],

  [/^(\S+) عقار · (\S+) حجز يحتاج إجراء منك$/, (m, a, b) => a + ' properties · ' + b + ' bookings need your action'],
  [/^=\s*مبلغ مخصوم منك\s*·$/, () => '= an amount deducted from you  ·'],
  [/^=\s*رصيد لك\s*·$/, () => '= a balance for you  ·'],
  [/^تجربة: دخلت بحساب (\S+) — (.+)$/, (m, a, b) => 'Demo: signed in as ' + (a === 'مالك' ? 'the owner' : a === 'مستأجر' ? 'the tenant' : tEnDeep(a)) + ' — ' + tEnDeep(b)],

  [/^(\S+) من (\S+)$/, (m, a, b) => a + ' of ' + b],
  [/^الحساب: (.+)$/, (m, a) => 'Balance: ' + a],
  [/^سدّد المتبقي (.+)$/, (m, a) => 'Pay the remaining ' + a],
  [/^ارفع ضمان الوحدة (.+) وافتحها للعرض$/, (m, a) => 'Raise the unit guarantee of ' + a + ' and open it for listing'],
  [/^إجمالي الضمان المطلوب \((.+)\)$/, (m, a) => 'Total guarantee required (' + a + ')'],
  [/^جدية حجز محوّلة لك — (.+)$/, (m, a) => 'Booking deposit transferred to you — ' + tEnDeep(a)],
  [/^جدية حجز محتجزة — (.+)$/, (m, a) => 'Booking deposit held — ' + tEnDeep(a)],
  [/^جدية حجز رجعت للمستأجر — (.+)$/, (m, a) => 'Booking deposit refunded to the tenant — ' + tEnDeep(a)],
  [/^مصاريف إدارية (\S+) دفعها المستأجر للتطبيق — اتردّت للمستأجر \((.+)\) — (.+)$/,
    (m, a, b, c) => 'Admin fee ' + pct(a) + ' paid by the tenant to the app — refunded to the tenant (' + tEnDeep(b) + ') — ' + tEnDeep(c)],
  [/^مصاريف إدارية (\S+) دفعها المستأجر للتطبيق — (.+)$/,
    (m, a, b) => 'Admin fee ' + pct(a) + ' paid by the tenant to the app — ' + tEnDeep(b)],
  [/^(\S+) أسبوع = الموسم الصيفي كامل$/, (m, a) => a + ' weeks = the whole summer season'],
  [/^(\S+) أيام$/, (m, a) => a + ' days'],
  [/^(\S+) يوم$/, (m, a) => a + ' days'],
  [/^الشات يفتح بعد سداد كامل قيمة الحجز\. المدفوع لحد دلوقتي (\S+)٪، وفاضل عليك (.+)\. أول ما يكتمل السداد، الشات بيتفتح أوتوماتيك للطرفين\.$/,
    (m, a, b) => 'Chat opens after the booking is paid in full. You have paid ' + a + '% so far, ' + b + ' left. Once payment is complete, chat opens for both sides automatically.'],
  [/^الشات يفتح لما المستأجر يسدد كامل قيمة الحجز\. المستأجر سدّد (\S+)٪ لحد دلوقتي، ومفيش تواصل بينك وبينه قبل ما الحجز يتسدد ١٠٠٪ — الشات بيتفتح أوتوماتيك للطرفين لما يكتمل السداد\.$/,
    (m, a) => 'Chat opens when the renter pays the booking in full. The renter has paid ' + a + '% so far, and there is no contact between you before the booking is fully paid — chat opens for both sides automatically once payment is complete.']
);

/* ---- الدفعة: شرائح إنجليزي كاملة (المحفظة · لوحة المالك · التحليلات · الإشعارات) ---- */
EN_RULES.unshift(
  [/^(\S+) حركة · الأحدث فوق$/, (m, a) => a + (toLatinDigitsStr(a) === '1' ? ' movement' : ' movements') + ' · newest first'],
  [/^داخل الرصيد \((\S+) حركة\)$/, (m, a) => 'Into the balance (' + a + (toLatinDigitsStr(a) === '1' ? ' movement' : ' movements') + ')'],
  [/^مخصوم \((\S+) حركة\)$/, (m, a) => 'Deducted (' + a + (toLatinDigitsStr(a) === '1' ? ' movement' : ' movements') + ')'],
  [/^محتجز (.+) من (.+)$/, (m, a, b) => 'Held ' + a + ' of ' + b],
  [/^المحتجز فعليًا (.+)$/, (m, a) => 'Actually held ' + a],
  [/^المحتجز فعليًا (.+) · ناقص (.+)$/, (m, a, b) => 'Actually held ' + a + ' · short by ' + b],
  [/^الفترة المختارة: (.+) — (.+) · (\S+) ليلة$/, (m, a, b, c) => 'Selected period: ' + a + ' — ' + b + ' · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights')],
  [/^مجموع الأعمدة: (.+) — إجمالي الفترة: (.+)$/, (m, a, b) => 'Column total: ' + a + ' — period total: ' + b],
  [/^مجموع الأعمدة: (.+)$/, (m, a) => 'Column total: ' + a],
  [/^إجمالي الفترة: (.+)$/, (m, a) => 'Period total: ' + a],
  [/^(\S+) booking · (\S+) nights · (.+) إيجار$/, (m, a, b, c) => a + ' booking · ' + b + ' nights · ' + c + ' rent'],
  [/^(\S+) · (\S+)٪ من إيراد الفترة · (\S+) ليلة$/, (m, a, b, c) => a + ' · ' + b + '% of the period rent · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights')],
  [/^الحجز بأي عدد أيام من (.+) ليلة، بدون حد أقصى\.$/, (m, a) => 'Book any number of nights from ' + a + ', with no maximum.'],
  [/^حجز جديد (\S+) على «(.+)» من (.+) إلى (.+)\. جدية الحجز (\S+) ج\.م محتجزة ومضمونة لك، بانتظار تأكيدك\.$/,
    (m, a, b, c, d, e) => 'New booking ' + a + ' for «' + b + '» from ' + c + ' to ' + d + '. The ' + e + ' EGP deposit is held and guaranteed for you, awaiting your confirmation.'],
  [/^حجز جديد (\S+) على «(.+)» من ([^.]+) إلى ([^.]+)\.$/, (m, a, b, c, d) => 'New booking ' + a + ' for «' + b + '» from ' + c + ' to ' + d + '.'],
  [/^المستأجر لغى حجز (\S+) على «(.+)»\. جدية الحجز اتحوّلت لك تعويض: (.+) ج\.م\.$/,
    (m, a, b, c) => 'The renter cancelled booking ' + a + ' for «' + b + '». The deposit became your compensation: ' + c + ' EGP.'],
  [/^(\S+) عقار · (\S+) حجز$/, (m, a, b) => a + ' properties · ' + b + ' bookings']
);

/* ---- شرائح صغيرة متبقية (شريط ألوان المحفظة · التحليلات) ---- */
EN_RULES.unshift(
  [/^· (\S+) ليلة$/, (m, a) => '· ' + a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights')],
  [/^(\S+) ليلة · (\S+) حجز$/, (m, a, b) => a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights') + ' · ' + b + ' bookings']
);

EN_RULES.unshift(
  [/^(.+) · (\S+) حجز · (\S+) ليلة · (\S+)٪ من إيراد الفترة$/, (m, a, b, c, d) =>
    a + ' · ' + b + (toLatinDigitsStr(b) === '1' ? ' booking' : ' bookings') + ' · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights') + ' · ' + d + '% of the period rent'],
  [/^(.+) · (\S+) حجز · (\S+) ليلة$/, (m, a, b, c) =>
    a + ' · ' + b + (toLatinDigitsStr(b) === '1' ? ' booking' : ' bookings') + ' · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights')],
  [/^(\S+) ليلة · (\S+) حجز · (.+) إيراد$/, (m, a, b, c) =>
    a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights') + ' · ' + b + (toLatinDigitsStr(b) === '1' ? ' booking' : ' bookings') + ' · ' + c + ' rent']
);

EN_RULES.unshift(
  [/^· (\S+) حجز · (\S+) ليلة · (\S+)٪ من إيراد الفترة$/, (m, b, c, d) =>
    '· ' + b + (toLatinDigitsStr(b) === '1' ? ' booking' : ' bookings') + ' · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights') + ' · ' + d + '% of the period rent'],
  [/^· (\S+) حجز · (\S+) ليلة$/, (m, b, c) =>
    '· ' + b + (toLatinDigitsStr(b) === '1' ? ' booking' : ' bookings') + ' · ' + c + (toLatinDigitsStr(c) === '1' ? ' night' : ' nights')],
  [/^· (\S+) ليلة$/, (m, a) => '· ' + a + (toLatinDigitsStr(a) === '1' ? ' night' : ' nights')]
);
