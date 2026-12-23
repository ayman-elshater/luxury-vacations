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
  [/^(\S+) ليالي$/, (m, a) => a + ' nights'],
  [/^(\S+) ليلة$/, (m, a) => a + (a === '1' ? ' night' : ' nights')],
  [/^(\S+) وحدة$/, (m, a) => a + ' units'],
  [/^(\S+) وحدات$/, (m, a) => a + ' units'],
  [/^(.*) · (\S+) ليالي$/, (m, a, b) => a + ' · ' + b + ' nights'],
  [/^(.*) · ليلتين$/, (m, a) => a + ' · 2 nights'],
  [/^ادفع (.+)$/, (m, a) => 'Pay ' + a],
  [/^من (.+)$/, (m, a) => 'of ' + a],
  [/^مالك العقار · عضو منذ (.+)$/, (m, a) => 'Property owner · Member since ' + a],
  [/^الجدية: قيمة الليلة الأولى \+ (\S+) مصاريف إدارية للتطبيق\. المصاريف الإدارية لا تُسترد في أي حال من الأحوال\.?$/,
    (m, a) => 'Deposit: the first night price + ' + a + ' app admin fee. The admin fee is never refundable.'],
  [/^آخر فحص: (.+)$/, (m, a) => 'Inspected on ' + a],
  [/^الحجوزات \((\S+)\)$/, (m, a) => 'Bookings (' + a + ')'],
  [/^عقاراتي \((\S+)\)$/, (m, a) => 'My listings (' + a + ')'],
  [/^(\S+) تنبيهات جديدة$/, (m, a) => a + ' new notifications'],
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
  [/^(\S+) ليلة$/, (m, a) => a + ' nights'],
  [/^أسبوع كامل من (.+)$/, (m, a) => 'Full week starting ' + a],
  [/^شوف كل وحدات (.+)$/, (m, a) => 'See all units in ' + a],
  [/^حجز بأي عدد أيام$/, () => 'Any number of nights'],
  [/^(\S+) ج\.م$/, (m, a) => 'EGP ' + a],
  [/^[\u200e\u200f]*[−-]?(\S+)٪$/, (m, a) => '-' + a + '%'],
  [/^[✓✔]?\s*موثّق بالفحص$/, () => '✓ Verified by inspection'],
  [/^(\S+) · (\S+) تقييم$/, (m, a, b) => a + ' · ' + b + ' reviews']
];

function tEnDeep(str) {
  let out = String(str);
  Object.keys(EN_DICT).forEach((k) => {
    if (out.indexOf(k) > -1) out = out.split(k).join(EN_DICT[k]);
  });
  return out;
}

const normAr = (v) => String(v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
const EN_INDEX = {};
Object.keys(EN_DICT).forEach((k) => { EN_INDEX[normAr(k)] = EN_DICT[k]; });

function tEn(str) {
  const s = String(str);
  const key = s.trim();
  if (!key) return str;
  const hit = EN_DICT[key] != null ? EN_DICT[key] : EN_INDEX[normAr(key)];
  if (hit != null) return hit;
  for (let i = 0; i < EN_RULES.length; i++) {
    const m = key.match(EN_RULES[i][0]);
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
    + '<span data-noloc>' + (isEN() ? 'ع' : 'EN') + '</span></button>';
}

applyLangAttrs();
