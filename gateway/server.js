// Gateway: one origin, three apps.
//   chalet hostname -> booking app (its own hostname, root paths)
//   /tracker*       -> tracker (prefix stripped)
//   everything else -> portal
//
// Cold start: on Railway's Free plan the whole container sleeps and wakes on the
// first request. While it wakes, the gateway itself can be up before the app it
// proxies to, so a request would otherwise hit a dead port and the visitor would
// see a raw "bad gateway". Instead we hold the request and retry the upstream for
// a short window, and if it still is not answering we serve a small bilingual
// "starting up" screen that keeps retrying and reloads into the page that was
// asked for. /_start/* is served by the gateway itself and never proxied.
const http = require('http');

const PORT = parseInt(process.env.PORT || '8080', 10);
const PORTAL = process.env.PORTAL_URL || 'http://127.0.0.1:3100';
const TRACKER = process.env.TRACKER_URL || 'http://127.0.0.1:3200';
const CHALET = process.env.CHALET_URL || 'http://127.0.0.1:3300';
const PREFIX = '/tracker';
const CHALET_HOSTS = (process.env.CHALET_HOSTS || 'luxury-vacations').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

const START_PREFIX = '/_start';
const RETRY_WINDOW_MS = 10000;   // كم مرة نحاول نوصل للتطبيق قبل ما نعرض الشاشة
const RETRY_EVERY_MS = 400;
const BODY_CAP = 2 * 1024 * 1024;

function hostOf(req) {
  const raw = req.headers['x-forwarded-host'] || req.headers.host || '';
  return String(raw).split(',')[0].trim().toLowerCase().split(':')[0];
}

function target(req) {
  const host = hostOf(req);
  for (const h of CHALET_HOSTS) {
    if (host === h || host.startsWith(h + '.') || host.startsWith(h + '-')) {
      return { base: CHALET, path: req.url, prefix: '' };
    }
  }
  if (req.url === PREFIX || req.url.startsWith(PREFIX + '/') || req.url.startsWith(PREFIX + '?')) {
    return { base: TRACKER, path: req.url.slice(PREFIX.length) || '/', prefix: PREFIX };
  }
  return { base: PORTAL, path: req.url, prefix: '' };
}

/* ---------- شاشة «التطبيق بيشتغل» ---------- */
const START_HTML = `<!doctype html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>لحظة… · One moment…</title>
<style>
:root{--bg:#f4f6f5;--card:#fff;--ink:#0d2f33;--muted:#5c7a7d;--sea:#0d5560;--gold:#c8a24a}
@media (prefers-color-scheme:dark){:root{--bg:#0b1416;--card:#12222a;--ink:#e8f1f1;--muted:#9fb6b8;--sea:#7fd3d3}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);
font-family:system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif;padding:24px}
.card{background:var(--card);border-radius:18px;padding:28px 24px;max-width:420px;width:100%;text-align:center;
box-shadow:0 10px 30px rgba(0,0,0,.08)}
.spin{width:44px;height:44px;margin:0 auto 16px;border-radius:50%;border:3px solid rgba(13,85,96,.18);
border-top-color:var(--sea);animation:sp 1s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
h1{font-size:19px;margin:0 0 6px}
p{margin:0;color:var(--muted);font-size:13.5px;line-height:1.6}
.en{display:block;font-size:12.5px;margin-top:2px;direction:ltr}
.retry{margin-top:16px;display:none}
button{border:0;border-radius:12px;padding:11px 20px;font-size:14px;font-weight:700;cursor:pointer;
background:var(--sea);color:#fff;font-family:inherit}
.slow{display:none;margin-top:12px;font-size:12.5px;color:var(--muted)}
</style></head><body>
<div class="card">
  <div class="spin" id="spin"></div>
  <h1>التطبيق بيشتغل، لحظة…<span class="en">Starting up, one moment…</span></h1>
  <p>السيرفر كان نايم وبيصحى دلوقتي. الصفحة هتفتح لوحدها في ثواني.<span class="en">The server was asleep and is waking now. This page will open by itself in a few seconds.</span></p>
  <div class="slow" id="slow">لسه بيصحى… ممكن تاخد لحد دقيقة على الخطة المجانية.<span class="en">Still waking — on the free plan this can take up to a minute.</span></div>
  <div class="retry" id="retryWrap"><button id="retry">حاول تاني<span class="en">Try again</span></button></div>
</div>
<script>
(function(){
  var started = Date.now(), ready = false;
  var slow = document.getElementById('slow'), wrap = document.getElementById('retryWrap'), spin = document.getElementById('spin');
  function check(){
    if (ready) return;
    var ctl = new AbortController();
    var t = setTimeout(function(){ ctl.abort(); }, 8000);
    fetch('/_start/ready?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal })
      .then(function(r){ clearTimeout(t); if (r.ok) { ready = true; location.reload(); } })
      .catch(function(){ clearTimeout(t); });
    if (Date.now() - started > 12000) slow.style.display = 'block';
    if (Date.now() - started > 60000) { spin.style.display = 'none'; wrap.style.display = 'block'; return; }
    setTimeout(check, 2000);
  }
  document.getElementById('retry').addEventListener('click', function(){ location.reload(); });
  setTimeout(check, 1200);
})();
</script>
</body></html>`;

/* الـservice worker: بيغطي الحالة اللي الحاوية كلها نايمة فيها، فالطلب عمره ما بيوصل
   للجيت واي والحد بيرجّع صفحة خطأ. بيخلي المتصفح يعرض نفس شاشة التشغيل دي. */
const START_SW = `/* cold-start guard */
const CACHE = 'start-screen-v1';
const PAGE = '/_start/start.html';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(PAGE, { cache: 'reload' }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
function timeout(ms) {
  return new Promise((res, rej) => { setTimeout(() => rej(new Error('timeout')), ms); });
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/_start/') === 0) return;
  if (req.mode !== 'navigate') return;
  e.respondWith((async () => {
    try {
      const r = await Promise.race([fetch(req), timeout(25000)]);
      if (r && r.status < 500) return r;
      throw new Error('upstream ' + (r && r.status));
    } catch (err) {
      const c = await caches.open(CACHE);
      const cached = await c.match(PAGE);
      if (cached) return cached;
      return new Response('', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
  })());
});`;

/* السكربت اللي بيتحط في صفحات البوابة والتراكر: بيسجّل الـSW، وبيغطي أول طلب
   بعد النوم لو الصفحة نفسها كانت محمّلة بالفعل. */
const START_CLIENT = `<script>
(function(){
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/_start/sw.js', { scope: '/' }); } catch (e) {}
  var overlay = null;
  function show() {
    if (overlay || document.getElementById('startOverlay')) return;
    overlay = document.createElement('div');
    overlay.id = 'startOverlay';
    overlay.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#f4f6f5;color:#0d2f33;display:grid;place-items:center;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif');
    overlay.innerHTML = '<div style="max-width:420px;text-align:center"><div style="width:44px;height:44px;margin:0 auto 16px;border-radius:50%;border:3px solid rgba(13,85,96,.18);border-top-color:#0d5560;animation:sp 1s linear infinite"></div><style>@keyframes sp{to{transform:rotate(360deg)}}</style><h1 style="font-size:19px;margin:0 0 6px">التطبيق بيشتغل، لحظة…<span style="display:block;font-size:12.5px;direction:ltr;color:#5c7a7d">Starting up, one moment…</span></h1><p style="margin:0;color:#5c7a7d;font-size:13.5px;line-height:1.6">السيرفر كان نايم وبيصحى دلوقتي. الصفحة هتفتح لوحدها.<span style="display:block;font-size:12.5px;direction:ltr">The server was asleep and is waking now.</span></p></div>';
    document.body.appendChild(overlay);
    var started = Date.now();
    (function poll() {
      fetch('/_start/ready?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (r.ok) location.reload(); else throw 0; })
        .catch(function () {
          if (Date.now() - started > 60000) { if (overlay) overlay.innerHTML = '<div style="max-width:420px;text-align:center"><h1 style="font-size:19px;margin:0 0 6px">لسه بيصحى<span style="display:block;font-size:12.5px;direction:ltr;color:#5c7a7d">Still starting</span></h1><p style="margin:0 0 14px;color:#5c7a7d;font-size:13.5px">ممكن تاخد لحد دقيقة على الخطة المجانية.<span style="display:block;font-size:12.5px;direction:ltr">On the free plan this can take up to a minute.</span></p><button onclick="location.reload()" style="border:0;border-radius:12px;padding:11px 20px;font-size:14px;font-weight:700;background:#0d5560;color:#fff">حاول تاني · Try again</button></div>'; return; }
          setTimeout(poll, 2000);
        });
    })();
  }
  window.__startGuard = show;
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (input, init) {
      return origFetch.apply(this, arguments).then(function (r) {
        if (r && (r.status === 502 || r.status === 503 || r.status === 504)) show();
        return r;
      }).catch(function (e) { show(); throw e; });
    };
  }
  window.addEventListener('unhandledrejection', function (e) {
    var m = String((e && e.reason && (e.reason.message || e.reason)) || '');
    if (/failed to fetch|networkerror|load failed/i.test(m)) show();
  });
})();
</script>`;

function wantsHTML(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const a = String(req.headers.accept || '');
  return a.indexOf('text/html') > -1 || a === '' || a === '*/*';
}

function sendStartPage(res, status) {
  res.writeHead(status || 503, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store, must-revalidate',
    'retry-after': '2'
  });
  res.end(START_HTML);
}

/* هل التطبيق ورا الجيت واي ردّ؟ بنسأله هو نفسه، مش بنفترض. */
function probe(t, cb) {
  const u = new URL(t.base);
  const req = http.request({ hostname: u.hostname, port: u.port, method: 'GET', path: '/', timeout: 6000, headers: { host: u.host } }, (r) => {
    r.resume();
    cb(true);
  });
  req.on('timeout', () => { req.destroy(); cb(false); });
  req.on('error', () => cb(false));
  req.end();
}

function readBody(req, cb) {
  const chunks = [];
  let size = 0;
  let done = false;
  req.on('data', (c) => {
    size += c.length;
    if (size > BODY_CAP) { done = true; cb(null); req.destroy(); return; }
    if (!done) chunks.push(c);
  });
  req.on('end', () => { if (!done) { done = true; cb(Buffer.concat(chunks)); } });
  req.on('error', () => { if (!done) { done = true; cb(null); } });
}

const server = http.createServer((req, res) => {
  /* مسارات الجيت واي نفسه */
  if (req.url === START_PREFIX + '/start.html') return sendStartPage(res, 200);
  if (req.url === START_PREFIX + '/sw.js') {
    res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store', 'service-worker-allowed': '/' });
    return res.end(START_SW);
  }
  if (req.url.indexOf(START_PREFIX + '/ready') === 0) {
    return probe(target(req), (ok) => {
      res.writeHead(ok ? 204 : 503, { 'cache-control': 'no-store' });
      res.end();
    });
  }

  const t = target(req);
  const u = new URL(t.base);
  const path = t.path.startsWith('/') ? t.path : '/' + t.path;
  const isHTML = wantsHTML(req);
  const headers = { ...req.headers, host: u.host, 'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'http' };
  if (t.prefix) headers['x-forwarded-prefix'] = t.prefix;
  if (isHTML) { delete headers['accept-encoding']; delete headers['if-none-match']; delete headers['if-modified-since']; }
  const startedAt = Date.now();

  function attempt(body) {
    let settled = false;
    const up = http.request({ hostname: u.hostname, port: u.port, method: req.method, path, headers }, (ur) => {
      settled = true;
      if (isHTML && ur.statusCode === 200 && String(ur.headers['content-type'] || '').indexOf('text/html') === 0) {
        /* نحقن سكربت الحراسة في صفحات البوابة والتراكر (الشاليه عنده الـSW بتاعه) */
        const chunks = [];
        ur.on('data', (c) => chunks.push(c));
        ur.on('end', () => {
          let html = Buffer.concat(chunks).toString('utf8');
          if (html.indexOf('__startGuard') === -1 && html.indexOf('</body>') > -1) {
            html = html.replace('</body>', START_CLIENT + '</body>');
          }
          const h = { ...ur.headers };
          delete h['content-length'];
          delete h['content-encoding'];
          delete h['etag'];
          h['content-type'] = 'text/html; charset=utf-8';
          res.writeHead(ur.statusCode || 200, h);
          res.end(html);
        });
        ur.on('error', () => { try { res.end(); } catch (e) {} });
        return;
      }
      res.writeHead(ur.statusCode || 502, ur.headers);
      ur.pipe(res);
    });
    up.on('error', (e) => {
      if (settled) return;
      settled = true;
      const left = RETRY_WINDOW_MS - (Date.now() - startedAt);
      if (left > RETRY_EVERY_MS) {
        setTimeout(() => attempt(body), RETRY_EVERY_MS);
        return;
      }
      /* التطبيق لسه بيصحى: صفحة تشغيل للتصفح، ورد قصير لأي طلب بيانات */
      if (isHTML) return sendStartPage(res, 503);
      res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '2' });
      res.end(JSON.stringify({ error: 'starting', message: 'التطبيق بيشتغل، لحظة…' }));
    });
    up.setTimeout(30000, () => { up.destroy(new Error('upstream timeout')); });
    if (body && body.length) up.end(body); else up.end();
  }

  if (req.method === 'GET' || req.method === 'HEAD') return attempt(null);
  readBody(req, (body) => {
    if (body === null) {
      res.writeHead(413, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('too large');
    }
    attempt(body);
  });
});
server.listen(PORT, () => console.log('gateway on ' + PORT + ' portal=' + PORTAL + ' tracker=' + TRACKER + ' chalet=' + CHALET + ' chaletHosts=' + CHALET_HOSTS.join(',')));
