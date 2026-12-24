/* build v175 */
/* ساحلي — service worker
   استراتيجية الشبكة أولًا: التطبيق بيجيب أحدث نسخة من الشبكة دايمًا،
   والكاش بيُستخدم للعمل بدون إنترنت فقط. رفع رقم الكاش مع كل نشر
   بيمسح النسخة القديمة من الأجهزة اللي فتحت التطبيق قبل كده. */
const CACHE = 'lv-v214';
const START_CACHE = 'lv-start-v1';
const START_PAGE = '/_start/start.html';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './data.js',
  './config.js',
  './locations.js',
  './api.js',
  './pricing.js',
  './unit-settings.js',
  './core.js',
  './identity.js',
  './payments.js',
  './views-a.js',
  './views-b.js',
  './views-c.js',
  './chat.js',
  './wallet.js',
  './flows.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './img/city-north-coast.jpg',
  './img/alamein-beach.jpg',
  './img/alamein-umbrellas.jpg',
  './img/alamein-hexa.jpg',
  './img/marassi-beach.jpg',
  './img/marassi-marina-1.jpg',
  './img/marassi-marina-2.jpg',
  './img/city-matrouh-corniche.jpg',
  './img/city-gouna.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}),
      /* شاشة «التطبيق بيشتغل» بنحفظها عندنا عشان تظهر لو السيرفر كان نايم */
      caches.open(START_CACHE).then((c) => c.add(new Request(START_PAGE, { cache: 'reload' }))).catch(() => {})
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const nav = req.mode === 'navigate';
  const startScreen = () => caches.open(START_CACHE).then((c) => c.match(START_PAGE)).then((hit) => hit || caches.match('./index.html'));

  e.respondWith(
    fetch(req)
      .then((res) => {
        /* السيرفر ردّ بخطأ ٥٠٢/٥٠٣/٥٠٤ = الحاوية لسه بتصحى: نعرض شاشة التشغيل
           بدل صفحة الخطأ، وهي بتحاول لوحدها وتفتح الصفحة اللي طلبها. */
        if (nav && res && res.status >= 500) return startScreen().then((p) => p || res);
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (nav ? startScreen() : null)))
  );
});
