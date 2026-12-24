/* ===========================================================
   ساحلي — صور بطاقة الرقم القومي (محفوظة محليًا على الجهاز)
   في التشغيل الحقيقي: تشفير عند التخزين + مساحة خاصة + صلاحية للمالك والإدارة فقط
   =========================================================== */

const IDB_NAME = 'sahely_docs';
let _idb = null;

function idb() {
  if (_idb) return _idb;
  _idb = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('docs'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _idb;
}

async function docPut(key, value) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('docs', 'readwrite');
    tx.objectStore('docs').put(value, key);
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
}
async function docGet(key) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('docs').objectStore('docs').get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}
async function docDel(key) {
  const db = await idb();
  return new Promise((resolve) => {
    const tx = db.transaction('docs', 'readwrite');
    tx.objectStore('docs').delete(key);
    tx.oncomplete = resolve;
  });
}

/* ضغط الصورة قبل الحفظ حتى لا تكبر قاعدة البيانات المحلية */
function compressImage(file, maxSide) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, (maxSide || 1000) / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = fr.result;
    };
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

/* الوش والضهر بيتحفظوا في مكانين منفصلين، وكل واحد ليه مفتاحه */
const ID_SIDES = { front: 'الوش', back: 'الضهر' };
function idKey(userId, side) { return 'id_' + (side === 'back' ? 'back' : 'front') + '_' + userId; }

async function saveIdDoc(userId, file, side) {
  const s = side === 'back' ? 'back' : 'front';
  const dataUrl = await compressImage(file, 1000);
  const at = new Date().toISOString();
  await docPut(idKey(userId, s), { dataUrl, at });
  const u = user(userId);
  const prev = u.idDoc || {};
  const front = s === 'front' ? at : (prev.front || null);
  const back = s === 'back' ? at : (prev.back || null);
  u.idDoc = {
    front: front,
    back: back,
    at: at,
    /* أول رفع لازم الوش والضهر مع بعض: الحالة تفضل ناقصة حتى الاتنين يوصلوا */
    status: (front && back) ? 'pending_review' : 'incomplete',
    ref: prev.ref || ('ID-' + Math.random().toString(36).slice(2, 7).toUpperCase())
  };
  saveDB();
  return u.idDoc;
}

/* الحقيقة هي اللي محفوظ في مخزن الجهاز: بنشتق منها الحالة كل مرة،
   عشان الحالة تفضل صح بعد إعادة تحميل الصفحة أو فتح التطبيق تاني. */
async function reconcileIdState(userId) {
  const u = user(userId);
  if (!u) return null;
  const f = await docGet(idKey(userId, 'front'));
  const b = await docGet(idKey(userId, 'back'));
  const hasF = !!(f && f.dataUrl);
  const hasB = !!(b && b.dataUrl);
  const cur = u.idDoc || {};
  if (!hasF && !hasB) return null;
  const verified = cur.status === 'verified' && hasF && hasB;
  return {
    front: hasF ? (cur.front || (f.at || new Date().toISOString())) : null,
    back: hasB ? (cur.back || (b.at || new Date().toISOString())) : null,
    at: cur.at || (hasB ? b.at : f.at) || new Date().toISOString(),
    status: verified ? 'verified' : ((hasF && hasB) ? 'pending_review' : 'incomplete'),
    ref: cur.ref || ('ID-' + Math.random().toString(36).slice(2, 7).toUpperCase())
  };
}

/* مكانين منفصلين للبطاقة: مكان للوش ومكان للضهر، كل واحد برفع لوحده */
const ID_LABELS = {
  front: { title: 'الوش', upload: 'ارفع صورة الوش', replace: 'استبدل صورة الوش' },
  back: { title: 'الضهر', upload: 'ارفع صورة الضهر', replace: 'استبدل صورة الضهر' }
};

function idSlotBox(u, side, inputId) {
  const L = ID_LABELS[side === 'back' ? 'back' : 'front'];
  const has = !!(u && u.idDoc && u.idDoc[side]);
  return `
  <div class="id-slot">
    <div class="id-slot-head">${L.title}${has ? ' <span class="ok-tick">✓</span>' : ''}</div>
    <div class="id-slot-box" id="slot_${side}">${has ? '' : '<span class="tiny muted">مكان الصورة</span>'}</div>
    <div class="id-slot-actions">
      <label class="btn ghost sm">صوّر
        <input type="file" accept="image/*" capture="environment" id="cam_${side}" style="position:absolute;inset:0;opacity:0;font-size:0">
      </label>
      <label class="btn ghost sm">من المعرض
        <input type="file" accept="image/*" id="${inputId}" style="position:absolute;inset:0;opacity:0;font-size:0">
      </label>
    </div>
  </div>`;
}

/* الحجز مقفول حتى البطاقة (الوش والضهر) تترفع — للمستأجر بس */
async function idReadyForBooking(userId) {
  const doc = await reconcileIdState(userId);
  return !!(doc && doc.front && doc.back);
}

const ID_DEMO = (typeof API_DEMO === 'undefined') ? true : !!API_DEMO;

/* نموذج بطاقة تجريبي — صور من عندنا، مفيش صور حقيقية في الديمو */
function sampleIdImage(label) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 400;
  const x = c.getContext('2d');
  x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, 640, 400);
  x.strokeStyle = '#c9c5b9'; x.lineWidth = 6; x.strokeRect(12, 12, 616, 376);
  x.fillStyle = '#0b3b45'; x.direction = 'rtl'; x.textAlign = 'center';
  x.font = 'bold 28px sans-serif'; x.fillText(label, 320, 80);
  x.font = '19px sans-serif'; x.fillStyle = '#5b6b6e';
  x.fillText('نموذج تجريبي — بيانات وهمية', 320, 118);
  x.strokeStyle = '#e3ded2'; x.lineWidth = 2;
  for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(90, 165 + i * 30); x.lineTo(550, 165 + i * 30); x.stroke(); }
  x.fillStyle = '#dfeae9'; x.fillRect(70, 150, 110, 140);
  x.font = 'bold 15px sans-serif'; x.fillStyle = '#2fc3bd';
  x.fillText('Luxury Vacations', 320, 360);
  return c.toDataURL('image/jpeg', 0.85);
}

ACTIONS['id-sample'] = async function () {
  const u = me();
  if (!u) return;
  try {
    const at = new Date().toISOString();
    await docPut(idKey(u.id, 'front'), { dataUrl: sampleIdImage('بطاقة الرقم القومي — الوش'), at: at });
    await docPut(idKey(u.id, 'back'), { dataUrl: sampleIdImage('بطاقة الرقم القومي — الضهر'), at: at });
    u.idDoc = { front: at, back: at, at: at, status: 'pending_review', ref: 'ID-DEMO' };
    saveDB();
    closeSheet();
    toast('تم استخدام نموذج بطاقة تجريبي');
    render();
  } catch (e) { toast('تعذر تجهيز النموذج'); }
};

function openIdGateSheet() {
  openSheet(`${sheetHead('بطاقتك قبل الحجز', 'مطلوبة مرة واحدة قبل أول حجز')}
    <p class="small">لازم ترفع صورة بطاقة الرقم القومي — الوش والضهر — قبل ما تحجز. ده شرط لحماية المالك والمستأجر، وبيترفع مرة واحدة بس.</p>
    <div class="note info small" style="margin-top:10px">تقدر تصوّرها بكاميرا الموبايل، أو تختارها من معرض الصور أو من السحابة.</div>
    ${ID_DEMO ? '<button class="btn block" data-act="id-sample" style="margin-top:12px">استخدام نموذج بطاقة تجريبي</button><div class="tiny muted" style="margin-top:4px;text-align:center">في النسخة التجريبية بنستخدم نموذج جاهز — متستخدمش صورة بطاقتك الحقيقية.</div>' : ''}
    <button class="btn ghost block" data-act="go-account" style="margin-top:8px">افتح حسابي وارفع البطاقة</button>`);
}

ACTIONS['go-account'] = function () {
  closeSheet();
  go('#/account');
};

const ID_STATUS = {
  incomplete: { label: 'ناقصة — لازم الوش والضهر', tone: 'danger' },
  pending_review: { label: 'بانتظار مراجعة الإدارة', tone: 'warn' },
  verified: { label: 'هوية موثقة', tone: 'ok' },
  rejected: { label: 'مرفوضة — أعد الرفع', tone: 'danger' }
};

ACTIONS['id-view'] = async function () {
  const u = me();
  if (!u) return;
  const front = await docGet(idKey(u.id, 'front'));
  const back = await docGet(idKey(u.id, 'back'));
  const box = (side, label, doc) => `
    <div class="id-slot">
      <div class="id-slot-head">${label}</div>
      <div class="id-slot-box">${doc && doc.dataUrl
        ? `<img src="${doc.dataUrl}" alt="">`
        : '<span class="tiny muted">غير مرفوعة</span>'}</div>
    </div>`;
  openSheet(`${sheetHead('بطاقة الرقم القومي — الوش والضهر')}
    <div class="demo-strip inside">${I.lock}<span>${DEMO_BANNER_TEXT} متستخدمش صورة بطاقتك الحقيقية.</span></div>
    <div class="id-slots">
      ${box('front', 'الوش', front)}
      ${box('back', 'الضهر', back)}
    </div>
    <div class="note info small" style="margin-top:10px">محفوظة محليًا على جهازك في النسخة التجريبية. في التشغيل الحقيقي بتتخزن مشفرة، ومتاحة لك والإدارة فقط.</div>`);
};
