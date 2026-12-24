/* ===========================================================
   ساحلي — تقرير إيرادات المالك للضرائب (طباعة + إكسيل)
   نفس أرقام الشاشة: الوحدة/القرية، عدد الليالي، الإيراد، الصافي.
   مفيش هنا أي حاجة عن مصاريف التطبيق أو عمولته — دي فلوس المنصة،
   والمستأجر اللي بيدفعها، ومش بتتخصم من إيراد المالك.
   =========================================================== */

/* الحالة اللي بتتحسب إيراد: كل حجز مش ملغي */
const TAX_DEAD_STATES = ['cancelled_tenant', 'cancelled_owner', 'cancelled_timeout', 'declined'];

function taxRentOf(b) { return (b.base != null ? b.base : (b.rent || 0) - (b.fee || 0)); }

/* نفس الفترة اللي على شاشة التحليلات بالظبط */
function ownerTaxData(u) {
  const props = DB.properties.filter((p) => p.ownerId === u.id);
  const pids = props.map((p) => p.id);
  const mine = anLive().filter((b) => pids.indexOf(b.propertyId) > -1);
  const nowD = new Date(today() + 'T12:00:00');
  const defFrom = isoOf(new Date(nowD.getFullYear(), nowD.getMonth() - 11, 1));
  const from = (typeof AN_FROM !== 'undefined' && AN_FROM) || defFrom;
  const to = (typeof AN_TO !== 'undefined' && AN_TO) || anDefaultTo(mine);
  const rows = mine
    .filter((b) => anIn(b, from, to))
    .filter((b) => TAX_DEAD_STATES.indexOf(b.state) === -1)
    .slice()
    .sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1))
    .map((b) => {
      const p = prop(b.propertyId) || {};
      return {
        code: b.code || b.id,
        unit: p.title || '',
        area: locName(p.location),
        checkIn: b.checkIn || '',
        checkOut: b.checkOut || '',
        nights: b.nights || 0,
        rent: taxRentOf(b),
        state: b.state || ''
      };
    });
  const nights = rows.reduce((s, r) => s + r.nights, 0);
  const rent = rows.reduce((s, r) => s + r.rent, 0);
  return { from: from, to: to, rows: rows, nights: nights, rent: rent, count: rows.length, owner: u };
}

const TAX_STATE_AR = {
  awaiting_owner: 'منتظر تأكيد المالك',
  awaiting_guarantee: 'مؤكد — ضمان المالك ناقص',
  confirmed: 'مؤكد',
  handed_over: 'اتسلّم',
  completed: 'خلص',
  awaiting_payment: 'منتظر السداد'
};
function taxStateLabel(s) { return TAX_STATE_AR[s] || (s || '—'); }

function taxPeriodLabel(d) {
  return anDay(d.from) + ' — ' + anDay(d.to);
}

/* ---------- التقرير المطبوع ---------- */
function taxReportHtml(d) {
  const u = d.owner;
  const now = new Date();
  const printDate = fmtDate(isoDate(now.toISOString())) + ' · ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const rowHtml = d.rows.map((r, i) => `<tr>
      <td>${fmt(i + 1)}</td>
      <td>${esc(r.checkIn)}</td>
      <td>${esc(r.code)}</td>
      <td>${esc(r.unit)}</td>
      <td>${esc(r.area)}</td>
      <td>${fmt(r.nights)}</td>
      <td class="num">${money(r.rent)}</td>
      <td>${esc(taxStateLabel(r.state))}</td>
    </tr>`).join('');
  return `
  <div class="tax-head">
    <div class="tax-brand">
      <span class="tax-logo">${I.logo}</span>
      <div>
        <b>Luxury Vacations</b>
        <span class="tiny">ساحلي — حجز شاليهات وفيلات السواحل</span>
      </div>
    </div>
    <div class="tax-title">
      <h1>تقرير إيرادات المالك</h1>
      <div class="small">لتقديمه في إقرار ضريبة الدخل</div>
    </div>
  </div>

  <div class="tax-meta">
    <div><span>المالك</span><b>${esc(u.name)}</b></div>
    <div><span>الفترة</span><b>${taxPeriodLabel(d)}</b></div>
    <div><span>عدد الحجوزات</span><b>${fmt(d.count)}</b></div>
    <div><span>عدد الليالي</span><b>${fmt(d.nights)}</b></div>
  </div>

  <table class="tax-table">
    <thead>
      <tr>
        <th>#</th><th>تاريخ الوصول</th><th>رقم الحجز</th><th>الوحدة</th>
        <th>القرية / المنطقة</th><th>الليالي</th><th>الإيراد (ج.م)</th><th>حالة الحجز</th>
      </tr>
    </thead>
    <tbody>${rowHtml || '<tr><td colspan="8">مفيش حجوزات في الفترة دي.</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td colspan="5"><b>الإجمالي</b></td>
        <td><b>${fmt(d.nights)}</b></td>
        <td class="num"><b>${money(d.rent)}</b></td>
        <td></td>
      </tr>
    </tfoot>
  </table>

  <div class="tax-sum">
    <div><span>إجمالي إيراد الفترة (إيجار)</span><b>${money(d.rent)}</b></div>
    <div><span>صافي المستحق للمالك</span><b>${money(d.rent)}</b></div>
  </div>

  <p class="tax-note">المبالغ دي إيجار وحداتك اللي بيوصلك من الحجوزات على التطبيق في الفترة المختارة. المصاريف الإدارية للتطبيق يدفعها المستأجر زيادة على الإيجار، ومش بتتخصم من إيرادك ومش داخلة في الأرقام دي.</p>
  <p class="tax-note">الحجوزات الملغية مش داخلة في التقرير.</p>

  <div class="tax-foot">
    <span>Luxury Vacations — نسخة تجريبية (بيانات وهمية)</span>
    <span>تاريخ الطباعة: ${printDate}</span>
  </div>`;
}

ACTIONS['tax-print'] = function () {
  const u = me();
  if (!u) return;
  const d = ownerTaxData(u);
  let el = document.getElementById('taxPrint');
  if (el) el.remove();
  el = document.createElement('div');
  el.id = 'taxPrint';
  el.className = 'tax-print';
  el.innerHTML = taxReportHtml(d);
  document.body.appendChild(el);
  document.body.classList.add('printing-tax');
  const done = () => {
    document.body.classList.remove('printing-tax');
    const n = document.getElementById('taxPrint');
    if (n) n.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => { try { window.print(); } catch (e) { done(); } }, 150);
};

/* ---------- ملف إكسيل (.xlsx) من غير أي مكتبة خارجية ---------- */
function taxCrc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/* ZIP بسيط بطريقة store (من غير ضغط) — إكسيل بيفتحه عادي */
function taxZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  files.forEach((f) => {
    const name = enc.encode(f.name);
    const data = f.data;
    const crc = taxCrc32(data);
    const lh = new Uint8Array(30 + name.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
    lh.set(name, 30);
    parts.push(lh, data);
    const cd = new Uint8Array(46 + name.length);
    const d2 = new DataView(cd.buffer);
    d2.setUint32(0, 0x02014b50, true); d2.setUint16(4, 20, true); d2.setUint16(6, 20, true); d2.setUint16(8, 0x0800, true);
    d2.setUint16(10, 0, true); d2.setUint16(12, 0, true); d2.setUint16(14, 0x21, true);
    d2.setUint32(16, crc, true); d2.setUint32(20, data.length, true); d2.setUint32(24, data.length, true);
    d2.setUint16(28, name.length, true); d2.setUint16(30, 0, true); d2.setUint16(32, 0, true);
    d2.setUint16(34, 0, true); d2.setUint16(36, 0, true); d2.setUint32(38, 0, true); d2.setUint32(42, offset, true);
    cd.set(name, 46);
    central.push(cd);
    offset += lh.length + data.length;
  });
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const d3 = new DataView(eocd.buffer);
  d3.setUint32(0, 0x06054b50, true);
  d3.setUint16(8, files.length, true); d3.setUint16(10, files.length, true);
  d3.setUint32(12, cdSize, true); d3.setUint32(16, offset, true);
  const all = parts.concat(central, [eocd]);
  const total = all.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  all.forEach((p) => { out.set(p, o); o += p.length; });
  return out;
}

function taxXmlEsc(v) {
  /* أرقام عربية-هندية (٠-٩ / ۰-۹) بتتحول لأرقام عادية جوه الإكسيل عشان الملف يفتح صح في كل البرامج */
  return String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48))
    .replace(/[\u06F0-\u06F9]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x06F0 + 48))
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/[^\x00-\x7F]/g, (c) => '&#' + c.charCodeAt(0) + ';');
}

function taxCell(ref, v, bold) {
  if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + (bold ? '3' : '2') + '"><v>' + v + '</v></c>';
  return '<c r="' + ref + '"' + (bold ? ' s="1"' : '') + ' t="inlineStr"><is><t xml:space="preserve">' + taxXmlEsc(v) + '</t></is></c>';
}

function taxXlsxBytes(d) {
  const u = d.owner;
  const now = new Date();
  const stamp = isoDate(now.toISOString()) + ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const rows = [];
  const add = (cells, bold) => rows.push({ cells: cells, bold: !!bold });
  add(['Luxury Vacations — ساحلي'], true);
  add(['تقرير إيرادات المالك — لتقديمه في إقرار ضريبة الدخل'], true);
  add(['المالك', u.name]);
  add(['الفترة', d.from + ' — ' + d.to]);
  add(['عدد الحجوزات', d.count]);
  add(['عدد الليالي', d.nights]);
  add(['إجمالي إيراد الفترة (إيجار) ج.م', d.rent]);
  add(['صافي المستحق للمالك ج.م', d.rent]);
  add(['تاريخ التصدير', stamp]);
  add([]);
  add(['', '', '#', 'تاريخ الوصول', 'تاريخ الخروج', 'رقم الحجز', 'الوحدة', 'القرية / المنطقة', 'عدد الليالي', 'الإيراد (ج.م)', 'حالة الحجز'], true);
  d.rows.forEach((r, i) => {
    add(['', '', i + 1, r.checkIn, r.checkOut, r.code, r.unit, r.area, r.nights, r.rent, taxStateLabel(r.state)]);
  });
  add(['', '', '', '', '', '', 'الإجمالي', '', d.nights, d.rent, ''], true);
  add([]);
  add(['ملاحظة: المبالغ هي إيراد المالك من الحجوزات. المصاريف الإدارية للتطبيق يدفعها المستأجر ولا تُخصم من هذا الإيراد. الحجوزات الملغية غير محتسبة.']);
  add(['نسخة تجريبية — بيانات وهمية']);

  const sheetRows = rows.map((r, ri) => {
    if (r.merge === 'all') merges.push('A' + (ri + 1) + ':J' + (ri + 1));
    else if (r.merge === 'val' && r.cells.length > 1) merges.push('B' + (ri + 1) + ':J' + (ri + 1));
    const cells = r.cells.map((v, ci) => {
      const col = String.fromCharCode(65 + ci);
      return taxCell(col + (ri + 1), v, r.bold);
    }).join('');
    return '<row r="' + (ri + 1) + '">' + cells + '</row>';
  }).join('');

  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    '<cols><col min="1" max="1" width="34"/><col min="2" max="2" width="28"/><col min="3" max="3" width="6"/>' +
    '<col min="4" max="6" width="14"/><col min="7" max="7" width="40"/><col min="8" max="8" width="18"/>' +
    '<col min="9" max="9" width="11"/><col min="10" max="10" width="15"/><col min="11" max="11" width="20"/></cols>' +
    '<sheetData>' + sheetRows + '</sheetData>' +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';

  const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets><sheet name="إيرادات المالك" sheetId="1" r:id="rId1"/></sheets></workbook>';

  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';

  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '</Types>';

  const enc = new TextEncoder();
  return taxZip([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rootRels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(wbRels) },
    { name: 'xl/styles.xml', data: enc.encode(styles) },
    { name: 'xl/worksheets/sheet1.xml', data: enc.encode(sheet) }
  ]);
}

function taxFileName(d) {
  return 'luxury-vacations-owner-income-' + d.from.slice(0, 7) + '_' + d.to.slice(0, 7) + '.xlsx';
}

ACTIONS['tax-xlsx'] = function () {
  const u = me();
  if (!u) return;
  const d = ownerTaxData(u);
  try {
    const bytes = taxXlsxBytes(d);
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = taxFileName(d);
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('تم تجهيز ملف الإكسيل: ' + fmt(d.count) + ' حجز · ' + money(d.rent));
  } catch (e) {
    toast('تعذر تجهيز الملف');
  }
};

/* ===========================================================
   تحميل التقرير كملف PDF — نفس ورقة الطباعة بالحرف
   بنرسم الورقة على canvas (عربي بيتشكّل صح على أندرويد وآيفون)
   وبعدين نلفّها في PDF بسيط من غير أي مكتبة خارجية.
   =========================================================== */

const TAX_PDF_W = 1240, TAX_PDF_H = 1754, TAX_PDF_M = 56;
const TAX_PDF_COLS = [
  { key: 'idx', w: 44, align: 'center', label: '#' },
  { key: 'checkIn', w: 118, align: 'center', label: 'تاريخ الوصول' },
  { key: 'code', w: 138, align: 'center', label: 'رقم الحجز' },
  { key: 'unit', w: 268, align: 'right', label: 'الوحدة' },
  { key: 'area', w: 168, align: 'right', label: 'القرية / المنطقة' },
  { key: 'nights', w: 64, align: 'center', label: 'الليالي' },
  { key: 'rent', w: 128, align: 'center', label: 'الإيراد (ج.م)' },
  { key: 'state', w: 200, align: 'right', label: 'حالة الحجز' }
];
const TAX_PDF_ROW_H = 34, TAX_PDF_HEAD_H = 42, TAX_PDF_BOTTOM_RESERVE = 214;

function taxPdfFont(px, weight) {
  return (weight || 400) + ' ' + px + 'px system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif';
}

function taxPdfText(ctx, s, x, y, opt) {
  opt = opt || {};
  ctx.font = opt.font || taxPdfFont(15);
  ctx.fillStyle = opt.color || '#0f2e33';
  ctx.textAlign = opt.align || 'right';
  ctx.textBaseline = opt.baseline || 'middle';
  ctx.fillText(s == null ? '' : String(s), x, y);
}

function taxPdfBox(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function taxPdfWrap(ctx, text, maxW, font) {
  ctx.font = font;
  const words = String(text || '').split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

function taxPdfPrintStamp() {
  const now = new Date();
  return fmtDate(isoDate(now.toISOString())) + ' · ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
}

function taxPdfPageHead(ctx, d, first) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, TAX_PDF_W, TAX_PDF_H);
  ctx.fillStyle = '#08333c';
  ctx.fillRect(0, 0, TAX_PDF_W, 10);

  const lgX = TAX_PDF_W - TAX_PDF_M - 46;
  taxPdfBox(ctx, lgX, 36, 46, 46, 12, '#0d5560');
  taxPdfText(ctx, 'LV', lgX + 23, 60, { font: taxPdfFont(17, 800), color: '#ffffff', align: 'center' });
  const brandR = lgX - 12;
  taxPdfText(ctx, 'Luxury Vacations', brandR, 48, { font: taxPdfFont(21, 800), color: '#08333c' });
  taxPdfText(ctx, 'ساحلي — حجز شاليهات وفيلات السواحل', brandR, 72, { font: taxPdfFont(13), color: '#5c7a7d' });

  taxPdfText(ctx, 'تقرير إيرادات المالك', TAX_PDF_M, 50, { font: taxPdfFont(23, 800), color: '#08333c', align: 'left' });
  taxPdfText(ctx, first ? 'لتقديمه في إقرار ضريبة الدخل' : 'تكملة — ' + taxPeriodLabel(d), TAX_PDF_M, 74, { font: taxPdfFont(13), color: '#5c7a7d', align: 'left' });

  ctx.strokeStyle = '#d7e3e4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(TAX_PDF_M, 100);
  ctx.lineTo(TAX_PDF_W - TAX_PDF_M, 100);
  ctx.stroke();
}

function taxPdfMeta(ctx, d) {
  const boxW = (TAX_PDF_W - TAX_PDF_M * 2 - 3 * 10) / 4;
  const items = [
    ['المالك', d.owner.name],
    ['الفترة', taxPeriodLabel(d)],
    ['عدد الحجوزات', fmt(d.count)],
    ['عدد الليالي', fmt(d.nights)]
  ];
  items.forEach((it, i) => {
    const x = TAX_PDF_W - TAX_PDF_M - boxW - i * (boxW + 10);
    taxPdfBox(ctx, x, 118, boxW, 58, 10, '#f2f7f8', '#d7e3e4');
    taxPdfText(ctx, it[0], x + boxW - 12, 136, { font: taxPdfFont(12), color: '#5c7a7d' });
    taxPdfText(ctx, it[1], x + boxW - 12, 158, { font: taxPdfFont(14, 700), color: '#08333c' });
  });
}

function taxPdfTableHead(ctx, top) {
  ctx.fillStyle = '#eef5f6';
  ctx.fillRect(TAX_PDF_M, top, TAX_PDF_W - TAX_PDF_M * 2, TAX_PDF_HEAD_H);
  ctx.strokeStyle = '#cddde0';
  ctx.lineWidth = 1;
  ctx.strokeRect(TAX_PDF_M + 0.5, top + 0.5, TAX_PDF_W - TAX_PDF_M * 2 - 1, TAX_PDF_HEAD_H - 1);
  let right = TAX_PDF_W - TAX_PDF_M;
  TAX_PDF_COLS.forEach((c) => {
    const cx = right - c.w / 2;
    taxPdfText(ctx, c.label, cx, top + TAX_PDF_HEAD_H / 2, { font: taxPdfFont(12.5, 700), color: '#0d3b42', align: 'center' });
    right -= c.w;
  });
  return top + TAX_PDF_HEAD_H;
}

function taxPdfRow(ctx, r, i, top) {
  let right = TAX_PDF_W - TAX_PDF_M;
  ctx.strokeStyle = '#e6eeee';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(TAX_PDF_M, top + TAX_PDF_ROW_H);
  ctx.lineTo(TAX_PDF_W - TAX_PDF_M, top + TAX_PDF_ROW_H);
  ctx.stroke();
  const vals = {
    idx: fmt(i + 1), checkIn: r.checkIn, code: r.code, unit: r.unit,
    area: r.area, nights: fmt(r.nights), rent: money(r.rent), state: taxStateLabel(r.state)
  };
  TAX_PDF_COLS.forEach((c) => {
    const x = c.align === 'right' ? right - 10 : right - c.w / 2;
    taxPdfText(ctx, vals[c.key], x, top + TAX_PDF_ROW_H / 2, { font: taxPdfFont(13), color: '#123035', align: c.align });
    right -= c.w;
  });
  return top + TAX_PDF_ROW_H;
}

function taxPdfTotals(ctx, d, top) {
  const fullW = TAX_PDF_W - TAX_PDF_M * 2;
  let right = TAX_PDF_W - TAX_PDF_M;
  ctx.fillStyle = '#f6f4ee';
  ctx.fillRect(TAX_PDF_M, top, fullW, TAX_PDF_ROW_H + 2);
  ctx.strokeStyle = '#cddde0';
  ctx.strokeRect(TAX_PDF_M + 0.5, top + 0.5, fullW - 1, TAX_PDF_ROW_H + 1);
  let span = 0;
  for (let i = 0; i < 5; i++) span += TAX_PDF_COLS[i].w;
  taxPdfText(ctx, 'الإجمالي', right - 10, top + TAX_PDF_ROW_H / 2, { font: taxPdfFont(13.5, 800), color: '#08333c' });
  right -= span;
  taxPdfText(ctx, fmt(d.nights), right - TAX_PDF_COLS[5].w / 2, top + TAX_PDF_ROW_H / 2, { font: taxPdfFont(13, 800), color: '#08333c', align: 'center' });
  right -= TAX_PDF_COLS[5].w;
  taxPdfText(ctx, money(d.rent), right - TAX_PDF_COLS[6].w / 2, top + TAX_PDF_ROW_H / 2, { font: taxPdfFont(13, 800), color: '#08333c', align: 'center' });
  return top + TAX_PDF_ROW_H + 2;
}

function taxPdfSummary(ctx, d, top) {
  const boxW = 300, gap = 10;
  const items = [
    ['إجمالي إيراد الفترة (إيجار)', money(d.rent)],
    ['صافي المستحق للمالك', money(d.rent)]
  ];
  items.forEach((it, i) => {
    const x = TAX_PDF_W - TAX_PDF_M - boxW - i * (boxW + gap);
    taxPdfBox(ctx, x, top, boxW, 56, 10, '#ffffff', '#cddde0');
    taxPdfText(ctx, it[0], x + boxW - 12, top + 18, { font: taxPdfFont(12), color: '#5c7a7d' });
    taxPdfText(ctx, it[1], x + boxW - 12, top + 38, { font: taxPdfFont(15, 800), color: '#0d5560' });
  });
  return top + 56;
}

function taxPdfNotes(ctx, top) {
  const font = taxPdfFont(12.5);
  const lines = taxPdfWrap(ctx, 'المبالغ دي إيجار وحداتك اللي بيوصلك من الحجوزات على التطبيق في الفترة المختارة. المصاريف الإدارية للتطبيق يدفعها المستأجر زيادة على الإيجار، ومش بتتخصم من إيرادك ومش داخلة في الأرقام دي. الحجوزات الملغية مش داخلة في التقرير.', TAX_PDF_W - TAX_PDF_M * 2, font);
  let y = top + 22;
  lines.forEach((ln) => { taxPdfText(ctx, ln, TAX_PDF_W - TAX_PDF_M, y, { font: font, color: '#5c7a7d' }); y += 19; });
  return y;
}

function taxPdfFoot(ctx, pageNo, pages) {
  const y = TAX_PDF_H - 44;
  ctx.strokeStyle = '#d7e3e4';
  ctx.beginPath();
  ctx.moveTo(TAX_PDF_M, y - 14);
  ctx.lineTo(TAX_PDF_W - TAX_PDF_M, y - 14);
  ctx.stroke();
  taxPdfText(ctx, 'Luxury Vacations — نسخة تجريبية (بيانات وهمية)', TAX_PDF_W - TAX_PDF_M, y, { font: taxPdfFont(11.5), color: '#7c9295' });
  taxPdfText(ctx, 'تاريخ الطباعة: ' + taxPdfPrintStamp(), TAX_PDF_M, y, { font: taxPdfFont(11.5), color: '#7c9295', align: 'left' });
  taxPdfText(ctx, 'صفحة ' + fmt(pageNo) + ' من ' + fmt(pages), TAX_PDF_W / 2, y, { font: taxPdfFont(11.5), color: '#7c9295', align: 'center' });
}

function taxPdfCanvases(d) {
  const bottom = TAX_PDF_H - TAX_PDF_M - TAX_PDF_BOTTOM_RESERVE;
  const capFirst = Math.max(4, Math.floor((bottom - 200 - TAX_PDF_HEAD_H) / TAX_PDF_ROW_H));
  const capNext = Math.max(6, Math.floor((bottom - 116 - TAX_PDF_HEAD_H) / TAX_PDF_ROW_H));
  const rows = d.rows.length ? d.rows : [];
  const pages = [];
  let idx = 0;
  do {
    const cap = pages.length === 0 ? capFirst : capNext;
    pages.push(rows.slice(idx, idx + cap));
    idx += cap;
  } while (idx < rows.length);

  return pages.map((pageRows, pi) => {
    const cv = document.createElement('canvas');
    cv.width = TAX_PDF_W;
    cv.height = TAX_PDF_H;
    const ctx = cv.getContext('2d');
    ctx.direction = 'rtl';
    ctx.textBaseline = 'middle';
    taxPdfPageHead(ctx, d, pi === 0);
    let y = 100;
    if (pi === 0) { taxPdfMeta(ctx, d); y = 190; } else { y = 110; }
    y = taxPdfTableHead(ctx, y);
    if (!pageRows.length) {
      taxPdfText(ctx, 'مفيش حجوزات في الفترة دي.', TAX_PDF_W / 2, y + TAX_PDF_ROW_H / 2, { font: taxPdfFont(13), color: '#5c7a7d', align: 'center' });
      y += TAX_PDF_ROW_H;
    } else {
      const before = pages.slice(0, pi).reduce((s, p) => s + p.length, 0);
      pageRows.forEach((r, ri) => { y = taxPdfRow(ctx, r, before + ri, y); });
    }
    if (pi === pages.length - 1) {
      y = taxPdfTotals(ctx, d, y + 2);
      y = taxPdfSummary(ctx, d, y + 14);
      taxPdfNotes(ctx, y + 4);
    }
    taxPdfFoot(ctx, pi + 1, pages.length);
    return cv;
  });
}

function taxPdfJpeg(cv) {
  const url = cv.toDataURL('image/jpeg', 0.82);
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function taxPdfBuild(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  let size = 0;
  const put = (u8) => { chunks.push(u8); size += u8.length; };
  const putStr = (s) => put(enc.encode(s));
  const offs = [];
  const obj = (num, body) => { offs[num] = size; putStr(num + ' 0 obj\n' + body + '\nendobj\n'); };
  const total = 2 + pages.length * 3;

  putStr('%PDF-1.4\n');
  const kids = pages.map((p, i) => (3 + i * 3) + ' 0 R').join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>');
  pages.forEach((p, i) => {
    const pageNum = 3 + i * 3, contNum = pageNum + 1, imgNum = pageNum + 2;
    obj(pageNum, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ' +
      '/Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> /ProcSet [/PDF /ImageC] >> ' +
      '/Contents ' + contNum + ' 0 R >>');
    const content = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
    obj(contNum, '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
    offs[imgNum] = size;
    putStr(imgNum + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.data.length + ' >>\nstream\n');
    put(p.data);
    putStr('\nendstream\nendobj\n');
  });

  const xrefAt = size;
  let xref = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
  for (let n = 1; n <= total; n++) xref += String(offs[n] || 0).padStart(10, '0') + ' 00000 n \n';
  putStr(xref);
  putStr('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n');

  const out = new Uint8Array(size);
  let o = 0;
  chunks.forEach((c) => { out.set(c, o); o += c.length; });
  return out;
}

function taxPdfBytes(d) {
  return taxPdfBuild(taxPdfCanvases(d).map((cv) => ({ data: taxPdfJpeg(cv), w: cv.width, h: cv.height })));
}

function taxPdfName(d) {
  return 'luxury-vacations-owner-income-' + d.from.slice(0, 7) + '_' + d.to.slice(0, 7) + '.pdf';
}

ACTIONS['tax-pdf'] = function () {
  const u = me();
  if (!u) return;
  const d = ownerTaxData(u);
  try {
    const bytes = taxPdfBytes(d);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = taxPdfName(d);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast('تم تجهيز ملف PDF: ' + fmt(d.count) + ' حجز · ' + money(d.rent));
  } catch (e) {
    toast('تعذر تجهيز ملف PDF');
  }
};
