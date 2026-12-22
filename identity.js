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

async function saveIdDoc(userId, file) {
  const dataUrl = await compressImage(file, 1000);
  await docPut('id_' + userId, { dataUrl, at: new Date().toISOString() });
  const u = user(userId);
  u.idDoc = { at: new Date().toISOString(), status: 'pending_review', ref: 'ID-' + Math.random().toString(36).slice(2, 7).toUpperCase() };
  saveDB();
  return u.idDoc;
}

const ID_STATUS = {
  pending_review: { label: 'بانتظار مراجعة الإدارة', tone: 'warn' },
  verified: { label: 'هوية موثقة', tone: 'ok' },
  rejected: { label: 'مرفوضة — أعد الرفع', tone: 'danger' }
};

ACTIONS['id-view'] = async function () {
  const u = me();
  if (!u) return;
  const doc = await docGet('id_' + u.id);
  openSheet(`${sheetHead('صورة بطاقة الرقم القومي')}
    <div class="demo-strip inside">${I.lock}<span>${DEMO_BANNER_TEXT} متستخدمش صورة بطاقتك الحقيقية.</span></div>
    ${doc ? `<img src="${doc.dataUrl}" style="width:100%;border-radius:14px;border:1px solid var(--line)">`
           : '<p class="small muted">مفيش صورة محفوظة على الجهاز ده.</p>'}
    <div class="note info small" style="margin-top:10px">محفوظة محليًا على جهازك في النسخة التجريبية. في التشغيل الحقيقي بتتخزن مشفرة، ومتاحة لك والإدارة فقط.</div>`);
};
