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
